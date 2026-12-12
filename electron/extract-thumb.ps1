param(
  [Parameter(Mandatory = $true)][string]$Path,
  [Parameter(Mandatory = $true)][int]$Size = 256,
  [Parameter(Mandatory = $true)][string]$Out
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$full = [System.IO.Path]::GetFullPath($Path)
$ico = [System.Drawing.Icon]::ExtractAssociatedIcon($full)
if (-not $ico) { exit 2 }
try {
  $bmp = $ico.ToBitmap()
  $canvas = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($canvas)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $x = [int](($Size - $bmp.Width) / 2)
  $y = [int](($Size - $bmp.Height) / 2)
  if ($x -lt 0) { $x = 0 }
  if ($y -lt 0) { $y = 0 }
  $g.DrawImage($bmp, $x, $y)
  $g.Dispose()
  $bmp.Dispose()
  $dir = Split-Path $Out -Parent
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $canvas.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Dispose()
  exit 0
} finally {
  $ico.Dispose()
}
