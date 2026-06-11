Add-Type -AssemblyName System.Drawing

$src = Join-Path $PSScriptRoot "..\icons\icon-source.png"
$outDir = Join-Path $PSScriptRoot "..\icons"

if (-not (Test-Path $src)) {
  $fallback = Join-Path $outDir "icon128.png"
  if (Test-Path $fallback) { Copy-Item $fallback $src -Force }
}

function Resize-Icon([string]$dest, [int]$size) {
  $img = [System.Drawing.Image]::FromFile($src)
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($img, 0, 0, $size, $size)
  $tmp = "$dest.tmp"
  $bmp.Save($tmp, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $img.Dispose()
  Move-Item -Force $tmp $dest
}

Resize-Icon (Join-Path $outDir "icon128.png") 128
Resize-Icon (Join-Path $outDir "icon48.png") 48
Resize-Icon (Join-Path $outDir "icon16.png") 16

Get-ChildItem $outDir -Filter "icon*.png" | Select-Object Name, Length
