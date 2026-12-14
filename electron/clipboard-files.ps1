param(
  [Parameter(Mandatory = $true)][ValidateSet('set', 'get')][string]$Mode,
  [switch]$Cut,
  [string[]]$Paths
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms

function Invoke-ClipboardAction([scriptblock]$Action) {
  $last = $null
  for ($i = 0; $i -lt 6; $i++) {
    try { return (& $Action) } catch { $last = $_; Start-Sleep -Milliseconds 90 }
  }
  throw $last
}

if ($Mode -eq 'set') {
  $col = New-Object System.Collections.Specialized.StringCollection
  foreach ($p in @($Paths)) {
    if (-not $p) { continue }
    try {
      $full = [System.IO.Path]::GetFullPath($p)
      if ([System.IO.File]::Exists($full) -or [System.IO.Directory]::Exists($full)) {
        [void]$col.Add($full)
      }
    } catch { }
  }

  $data = New-Object System.Windows.Forms.DataObject
  $data.SetFileDropList($col)

  $effectValue = if ($Cut.IsPresent) { 2 } else { 1 }
  $stream = New-Object System.IO.MemoryStream
  $writer = New-Object System.IO.BinaryWriter($stream)
  $writer.Write([int]$effectValue)
  $writer.Flush()
  $stream.Position = 0
  $data.SetData('Preferred DropEffect', $stream)

  Invoke-ClipboardAction { [System.Windows.Forms.Clipboard]::SetDataObject($data, $true) } | Out-Null
  Write-Output '{"ok":true}'
  exit 0
}

$paths = @()
$isCut = $false

$obj = Invoke-ClipboardAction { [System.Windows.Forms.Clipboard]::GetDataObject() }
if ($obj) {
  if ($obj.GetDataPresent([System.Windows.Forms.DataFormats]::FileDrop)) {
    foreach ($item in [System.Windows.Forms.Clipboard]::GetFileDropList()) {
      if ($item) { $paths += [string]$item }
    }
  }
  if ($obj.GetDataPresent('Preferred DropEffect')) {
    $raw = $obj.GetData('Preferred DropEffect')
    if ($raw -is [System.IO.Stream]) {
      $raw.Position = 0
      $bytes = New-Object byte[] 4
      $read = $raw.Read($bytes, 0, 4)
      if ($read -ge 4) {
        $effect = [System.BitConverter]::ToInt32($bytes, 0)
        if (($effect -band 2) -ne 0) { $isCut = $true }
      }
    }
  }
}

[pscustomobject]@{ paths = $paths; cut = $isCut } | ConvertTo-Json -Compress
