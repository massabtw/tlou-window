param(
  [switch]$KeepRefFrame,
  [string]$StartOffset = "00:00:04",
  [int]$Duration = 14
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$TempDir = Join-Path $Root "temp-media"
$OutDir = Join-Path $Root "public\media"
$OutFile = Join-Path $OutDir "window-loop.mp4"
$Url = "http://www.youtube.com/watch?v=MwggcQA8HC0"

New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# Locate or download raw source
$RawFile = Get-ChildItem -Path $TempDir -Filter "window-raw.*" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $RawFile) {
  Write-Host "[fetch-media] Downloading source video..."
  $prevEAP = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  yt-dlp --no-playlist -f "bv*[height<=1080][ext=mp4]/bv*[height<=1080]/b" -o (Join-Path $TempDir "window-raw.%(ext)s") $Url
  $code = $LASTEXITCODE
  $ErrorActionPreference = $prevEAP
  if ($code -ne 0) {
    throw "yt-dlp failed with exit code $code"
  }
  $RawFile = Get-ChildItem -Path $TempDir -Filter "window-raw.*" | Select-Object -First 1
}

if (-not $RawFile) {
  throw "Downloaded raw video not found in $TempDir"
}

Write-Host "[fetch-media] Source: $($RawFile.FullName)"
Write-Host "[fetch-media] Cutting ${Duration}s loop starting at $StartOffset..."

function Invoke-Encode {
  param([int]$Crf)
  $prevEAP = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  ffmpeg -y -ss $StartOffset -i $RawFile.FullName -t $Duration `
    -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080" `
    -c:v libx264 -preset slow -crf $Crf -pix_fmt yuv420p -movflags +faststart -an `
    $OutFile
  $code = $LASTEXITCODE
  $ErrorActionPreference = $prevEAP
  if ($code -ne 0) {
    throw "ffmpeg encode failed with exit code $code"
  }
}

Invoke-Encode -Crf 17

$SizeMB = [math]::Round((Get-Item $OutFile).Length / 1MB, 2)
Write-Host "[fetch-media] Encoded size (CRF 17): $SizeMB MB"
if ($SizeMB -gt 45) {
  Write-Host "[fetch-media] Size > 45 MB, re-encoding at CRF 20..."
  Invoke-Encode -Crf 20
  $SizeMB = [math]::Round((Get-Item $OutFile).Length / 1MB, 2)
  Write-Host "[fetch-media] Encoded size (CRF 20): $SizeMB MB"
} elseif ($SizeMB -gt 30) {
  Write-Host "[fetch-media] Note: output video is $SizeMB MB (> 30 MB)."
}

# Validate with ffprobe
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$ProbeJson = ffprobe -v quiet -print_format json -show_format -show_streams $OutFile
$probeCode = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($probeCode -ne 0) {
  throw "ffprobe validation failed"
}

$Probe = $ProbeJson | ConvertFrom-Json
$VideoStream = $Probe.streams | Where-Object { $_.codec_type -eq "video" } | Select-Object -First 1
$AudioStreams = @($Probe.streams | Where-Object { $_.codec_type -eq "audio" })
$DurationSec = [math]::Round([double]$Probe.format.duration, 2)

Write-Host "[fetch-media] Validated: $($VideoStream.codec_name) $($VideoStream.width)x$($VideoStream.height) | duration=${DurationSec}s | audio_streams=$($AudioStreams.Count) | size=${SizeMB}MB"

if ($VideoStream.width -ne 1920 -or $VideoStream.height -ne 1080) {
  throw "Unexpected dimensions: $($VideoStream.width)x$($VideoStream.height)"
}
if ($AudioStreams.Count -ne 0) {
  throw "Expected 0 audio streams, found $($AudioStreams.Count)"
}

# Extract inspection frames
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
ffmpeg -y -ss 0.2 -i $OutFile -vframes 1 -q:v 2 (Join-Path $TempDir "frame-start.png") 2>$null
ffmpeg -y -ss ([math]::Round($Duration / 2.0, 1)) -i $OutFile -vframes 1 -q:v 2 (Join-Path $TempDir "ref-frame.png") 2>$null
ffmpeg -y -ss ([math]::Round($Duration - 0.2, 1)) -i $OutFile -vframes 1 -q:v 2 (Join-Path $TempDir "frame-end.png") 2>$null
$ErrorActionPreference = $prevEAP

Write-Host "[fetch-media] Extracted frame-start.png, ref-frame.png, frame-end.png in temp-media/"

if (-not $KeepRefFrame) {
  Remove-Item -Recurse -Force $TempDir
  Write-Host "[fetch-media] Cleaned temp-media/"
}
