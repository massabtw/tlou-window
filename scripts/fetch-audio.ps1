$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$AudioDir = Join-Path $Root "public\audio"
$PrimaryUrl = "http://www.youtube.com/watch?v=BFYaCiA2dVQ"
$PrimaryOut = Join-Path $AudioDir "01-all-gone.mp3"

New-Item -ItemType Directory -Force -Path $AudioDir | Out-Null

# 1. Primary track: All Gone (Gustavo Santaolalla)
Write-Host "[fetch-audio] Downloading primary track (All Gone)..."
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
yt-dlp --no-playlist -x --audio-format mp3 --audio-quality 2 -o (Join-Path $AudioDir "01-all-gone.%(ext)s") $PrimaryUrl
$code = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($code -ne 0 -or -not (Test-Path $PrimaryOut)) {
  throw "Failed to download primary audio track (exit code $code)"
}

$PrimarySize = [math]::Round((Get-Item $PrimaryOut).Length / 1MB, 2)
Write-Host "[fetch-audio] Saved $PrimaryOut ($PrimarySize MB)"

# Inspect leading silence / guitar onset
Write-Host "[fetch-audio] Analyzing first 20s for silence/onset..."
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$SilenceOut = ffmpeg -hide_banner -i $PrimaryOut -t 20 -af "silencedetect=noise=-42dB:d=0.25" -f null - 2>&1 | Out-String
$ErrorActionPreference = $prevEAP

$SilenceLines = ($SilenceOut -split "`r?`n") | Where-Object { $_ -match "silence_" }
if ($SilenceLines.Count -gt 0) {
  Write-Host "[fetch-audio] Silence detection:"
  $SilenceLines | ForEach-Object { Write-Host "  $_" }
} else {
  Write-Host "[fetch-audio] No leading silence below -42dB detected in first 20s."
}

$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$VolOut = ffmpeg -hide_banner -i $PrimaryOut -t 15 -af "ebur128=peak=true" -f null - 2>&1 | Out-String
$ErrorActionPreference = $prevEAP
$EbuLines = ($VolOut -split "`r?`n") | Where-Object { $_ -match "Summary:|I:|LRA:|Peak:|t:\s*[0-9]+\.[0-9]+.*M:\s*-?[0-9]" } | Select-Object -First 25
if ($EbuLines.Count -gt 0) {
  Write-Host "[fetch-audio] Loudness probe (ebur128 sample):"
  $EbuLines | ForEach-Object { Write-Host "  $_" }
}

# 2. Optional dark drone track (non-fatal)
Write-Host "[fetch-audio] Attempting optional dark drone (Mac Quayle - Cordyceps)..."
try {
  $prevEAP = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  yt-dlp --no-playlist -x --audio-format mp3 --audio-quality 2 -o (Join-Path $AudioDir "02-dark-drone.%(ext)s") "ytsearch1:Mac Quayle Cordyceps The Last of Us Part II"
  $droneCode = $LASTEXITCODE
  $ErrorActionPreference = $prevEAP

  $DronePath = Join-Path $AudioDir "02-dark-drone.mp3"
  if ($droneCode -eq 0 -and (Test-Path $DronePath)) {
    $DroneSize = [math]::Round((Get-Item $DronePath).Length / 1MB, 2)
    Write-Host "[fetch-audio] Saved optional $DronePath ($DroneSize MB)"
  } else {
    Write-Host "[fetch-audio] Optional drone unavailable (exit code $droneCode). SpatialAudioEngine will synthesize it procedurally."
  }
} catch {
  Write-Host "[fetch-audio] Optional drone failed ($($_.Exception.Message)). Procedural fallback will be used."
}
