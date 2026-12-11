param(
  [Parameter(Mandatory = $true)][string]$Path,
  [Parameter(Mandatory = $true)][string]$Out
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$full = [System.IO.Path]::GetFullPath($Path)
$ico = [System.Drawing.Icon]::ExtractAssociatedIcon($full)
if (-not $ico) { exit 2 }
try {
  $bmp = $ico.ToBitmap()
  $dir = Split-Path $Out -Parent
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
} finally {
  $ico.Dispose()
}
