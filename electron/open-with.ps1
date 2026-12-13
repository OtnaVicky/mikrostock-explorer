param(
  [Parameter(Mandatory = $true)][string]$Path
)

$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'

$script:records = New-Object System.Collections.ArrayList
$script:seen = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
$script:exeMap = @{}

function Get-DefaultValue([string]$Key) {
  $k = Get-Item -LiteralPath $Key -ErrorAction SilentlyContinue
  if ($k) {
    $v = $k.GetValue('')
    if ($null -ne $v) { return [string]$v }
  }
  return $null
}

function Get-NamedValue([string]$Key, [string]$Name) {
  $k = Get-Item -LiteralPath $Key -ErrorAction SilentlyContinue
  if ($k) {
    $v = $k.GetValue($Name)
    if ($null -ne $v) { return [string]$v }
  }
  return $null
}

function Resolve-Exe([string]$name) {
  if (-not $name) { return $null }
  $n = $name.Trim().Trim('"')
  if (-not $n) { return $null }
  if ($n -match '^[a-zA-Z]:\\' -or $n -match '^\\\\') {
    if (Test-Path -LiteralPath $n) { return (Resolve-Path -LiteralPath $n).Path }
    return $null
  }
  $appKey = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\' + $n
  $v = Get-DefaultValue $appKey
  if ($v) {
    $v = [Environment]::ExpandEnvironmentVariables($v.Trim('"'))
    if (Test-Path -LiteralPath $v) { return $v }
  }
  $cmd = Get-Command -Name $n -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cmd -and $cmd.Source -and ($cmd.Source -match '\.exe$')) { return [string]$cmd.Source }
  return $null
}

function Get-FriendlyName([string]$exe, [string]$fallback) {
  if ($exe -and (Test-Path -LiteralPath $exe)) {
    $vi = (Get-Item -LiteralPath $exe).VersionInfo
    if ($vi.FileDescription -and $vi.FileDescription.Trim()) { return $vi.FileDescription.Trim() }
    if ($vi.ProductName -and $vi.ProductName.Trim()) { return $vi.ProductName.Trim() }
  }
  if ($fallback) { return $fallback }
  if ($exe) { return [IO.Path]::GetFileNameWithoutExtension($exe) }
  return $null
}

function Add-Record([string]$Label, [string]$Exe, [string]$ProgId, [string]$AppId, [string]$Command) {
  if (-not $ProgId -and -not $AppId -and -not $Exe) { return }
  if ($Exe) {
    $exeKey = 'e:' + $Exe.ToLowerInvariant()
    if ($script:exeMap.ContainsKey($exeKey)) {
      $existing = $script:exeMap[$exeKey]
      if (-not $existing.label -and $Label) { $existing.label = $Label }
      if (-not $existing.progId -and $ProgId) { $existing.progId = $ProgId }
      if (-not $existing.command -and $Command) { $existing.command = $Command }
      if (-not $existing.appId -and $AppId) { $existing.appId = $AppId }
      return
    }
  }
  $key = if ($ProgId) { 'p:' + $ProgId.ToLowerInvariant() }
    elseif ($AppId) { 'a:' + $AppId.ToLowerInvariant() }
    else { 'e:' + $Exe.ToLowerInvariant() }
  if (-not $script:seen.Add($key)) { return }
  $record = [pscustomobject]@{
    label   = $Label
    exe     = $Exe
    progId  = $ProgId
    appId   = $AppId
    command = $Command
  }
  [void]$script:records.Add($record)
  if ($Exe) { $script:exeMap['e:' + $Exe.ToLowerInvariant()] = $record }
}

$ext = [IO.Path]::GetExtension($Path)
if (-not $ext) {
  '[]'
  exit 0
}
$ext = $ext.ToLowerInvariant()

# --- Apps listed in the per-user / per-machine "Open with" list -------------
$openWithListKeys = @(
  "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\$ext\OpenWithList",
  "Registry::HKEY_CLASSES_ROOT\$ext\OpenWithList"
)
foreach ($key in $openWithListKeys) {
  $k = Get-Item -LiteralPath $key -ErrorAction SilentlyContinue
  if (-not $k) { continue }
  $names = @()
  $mru = [string]$k.GetValue('MRUList')
  if ($mru) {
    foreach ($ch in $mru.ToCharArray()) {
      $v = [string]$k.GetValue([string]$ch)
      if ($v -and ($names -notcontains $v)) { $names += $v }
    }
  }
  foreach ($n in $k.GetValueNames()) {
    if (-not $n -or $n -eq 'MRUList') { continue }
    $v = [string]$k.GetValue($n)
    if ($v -and ($names -notcontains $v)) { $names += $v }
  }
  foreach ($n in $names) {
    $exe = Resolve-Exe $n
    if (-not $exe) { continue }
    Add-Record (Get-FriendlyName $exe $null) $exe '' '' ''
  }
}

# --- ProgIDs registered for the extension -----------------------------------
$progIds = @()
$progIdKeys = @(
  "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\$ext\OpenWithProgids",
  "Registry::HKEY_CLASSES_ROOT\$ext\OpenWithProgids"
)
foreach ($key in $progIdKeys) {
  $k = Get-Item -LiteralPath $key -ErrorAction SilentlyContinue
  if (-not $k) { continue }
  foreach ($n in $k.GetValueNames()) {
    if ($n -and $n -notmatch '^MRUList' -and ($progIds -notcontains $n)) { $progIds += $n }
  }
}

foreach ($progId in $progIds) {
  $base = 'Registry::HKEY_CLASSES_ROOT\' + $progId
  $command = Get-DefaultValue ($base + '\shell\open\command')
  $appId = Get-NamedValue ($base + '\Application') 'AppUserModelId'
  if (-not $command -and -not $appId) { continue }

  $exe = $null
  if ($command) {
    if ($command -match '^\s*"([^"]+\.exe)"') {
      $exe = $matches[1]
    } elseif ($command -match '^\s*(.+?\.exe)(?=\s|$)') {
      $exe = $matches[1]
    }
    if ($exe) {
      $exe = [Environment]::ExpandEnvironmentVariables($exe)
      if (-not (Test-Path -LiteralPath $exe)) {
        $exe = Resolve-Exe ([IO.Path]::GetFileName($exe))
      }
    }
  }

  $label = $null
  if ($exe) { $label = Get-FriendlyName $exe $null }
  if (-not $label) {
    $label = Get-DefaultValue $base
    if ($label -match '^(AppX|Applications\\|SystemFileAssociations)') { $label = $null }
  }
  Add-Record $label $exe $progId $appId $command
}

# --- Resolve friendly names for packaged (AppX) apps ------------------------
$needAppx = @($script:records | Where-Object {
    $_.appId -and (-not $_.label -or $_.label -match '^AppX' -or $_.label -match '^@\{')
  })
if ($needAppx.Count -gt 0) {
  $names = @{}
  try {
    $shell = New-Object -ComObject Shell.Application
    $appsFolder = $shell.Namespace('shell:AppsFolder')
    if ($appsFolder) {
      foreach ($item in $appsFolder.Items()) {
        $p = [string]$item.Path
        $n = [string]$item.Name
        if ($p) { $names[$p.ToLowerInvariant()] = $n }
      }
    }
  } catch {}
  foreach ($r in $needAppx) {
    $key = ([string]$r.appId).ToLowerInvariant()
    if ($names.ContainsKey($key)) {
      $r.label = $names[$key]
    } elseif (-not $r.label -or $r.label -match '^@\{') {
      $r.label = (([string]$r.appId) -split '!')[0]
    }
  }
}

# --- Deduplicate by application identity and clean up labels ----------------
$final = New-Object System.Collections.ArrayList
$seenApp = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
foreach ($r in $script:records) {
  $label = [string]$r.label
  if (-not $label -or $label -match '^@\{' -or $label -match 'ms-resource:') {
    if ($r.exe) { $label = [IO.Path]::GetFileNameWithoutExtension($r.exe) }
    elseif ($r.appId) { $label = ([string]$r.appId -split '!')[0] }
  }
  if (-not $label) { continue }
  if ($label -match '^Microsoft\.[A-Za-z0-9.]+_[a-z0-9]{13}$') { continue }
  $identity = if ($r.appId) { 'a:' + ([string]$r.appId).ToLowerInvariant() }
    elseif ($r.exe) { 'e:' + ([string]$r.exe).ToLowerInvariant() }
    else { 'p:' + ([string]$r.progId).ToLowerInvariant() }
  if (-not $seenApp.Add($identity)) { continue }
  [void]$final.Add([pscustomobject]@{
      label   = $label
      exe     = [string]$r.exe
      progId  = [string]$r.progId
      appId   = [string]$r.appId
      command = [string]$r.command
    })
  if ($final.Count -ge 14) { break }
}

if ($final.Count -eq 0) {
  '[]'
} else {
  ConvertTo-Json -InputObject @($final) -Compress -Depth 4
}
