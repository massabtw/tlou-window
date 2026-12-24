$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$imagesDir = Join-Path $repoRoot "public\images"
New-Item -ItemType Directory -Path $imagesDir -Force | Out-Null

$headers = @{
  "User-Agent" = "tlou-window-dev/1.0 (https://github.com/massabtw/tlou-window)"
}

$logos = @(
  @{ file = "tlou-logo.svg";      title = "File:The_Last_of_Us_logo.svg" },
  @{ file = "fireflies-logo.svg"; title = "File:The_Last_of_Us_Fireflies_Logo.svg" }
)

foreach ($logo in $logos) {
  $apiUrl = "https://commons.wikimedia.org/w/api.php?action=query&titles=$($logo.title)&prop=imageinfo&iiprop=url&format=json"
  Write-Host "Querying Wikimedia Commons for $($logo.title) ..." -ForegroundColor Cyan
  $res = Invoke-RestMethod -Uri $apiUrl -Headers $headers -TimeoutSec 20
  $pages = $res.query.pages.PSObject.Properties.Value
  $svgUrl = $null
  foreach ($p in $pages) {
    if ($p.imageinfo -and $p.imageinfo[0].url) {
      $svgUrl = $p.imageinfo[0].url
      break
    }
  }
  if (-not $svgUrl) {
    throw "Could not resolve SVG URL for $($logo.title)"
  }

  $outPath = Join-Path $imagesDir $logo.file
  Write-Host "  Downloading $svgUrl ..." -ForegroundColor DarkGray
  Invoke-WebRequest -Uri $svgUrl -Headers $headers -OutFile $outPath -UseBasicParsing -TimeoutSec 20

  $head = Get-Content -LiteralPath $outPath -Raw -Encoding UTF8
  $trimmed = $head.TrimStart()
  if (-not ($trimmed.StartsWith("<svg") -or $trimmed.StartsWith("<?xml"))) {
    Remove-Item -LiteralPath $outPath -Force -ErrorAction SilentlyContinue
    throw "Downloaded file $($logo.file) is not valid SVG XML!"
  }

  $bytes = (Get-Item -LiteralPath $outPath).Length
  Write-Host "  VALID SVG: $($logo.file) ($bytes bytes)" -ForegroundColor Green
}
