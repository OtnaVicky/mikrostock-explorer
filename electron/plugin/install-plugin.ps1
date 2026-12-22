param(
  [string]$AppExe = "",
  [string]$DllPath = "",
  [switch]$Machine
)
$ErrorActionPreference = 'Stop'

if (-not $AppExe) {
  $cands = @(
    "$env:LOCALAPPDATA\Programs\mikrostock-explorer\Mikrostock Explorer.exe",
    "$env:ProgramFiles\Mikrostock Explorer\Mikrostock Explorer.exe",
    "${env:ProgramFiles(x86)}\Mikrostock Explorer\Mikrostock Explorer.exe",
    "C:\Mikrostock Expoler\release\win-unpacked\Mikrostock Explorer.exe"
  )
  foreach ($c in $cands) { if (Test-Path $c) { $AppExe = $c; break } }
}
if (-not $AppExe -or -not (Test-Path $AppExe)) { throw "Mikrostock Explorer.exe not found. Pass -AppExe." }
$appDir = Split-Path $AppExe -Parent
if (-not $DllPath) {
  $DllPath = Join-Path $PSScriptRoot "MikrostockExplorerPlugin.dll"
  if (-not (Test-Path $DllPath)) { $DllPath = Join-Path $appDir "resources\app.asar.unpacked\electron\plugin\MikrostockExplorerPlugin.dll" }
}
if (-not (Test-Path $DllPath)) { throw "Plugin DLL not found: $DllPath" }

$CLSID_TAG = "{7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B}"
$CLSID_LABEL = "{3F7C1A9E-8B2D-4C6A-9E5F-2D8B4A6C0E1F}"
$LEAF = "{8F4B2C6D-1A2E-4B5C-9D3E-7F1A2B3C4D5E}"

function Remove-RegValue([string]$Path, [string]$Name) {
  $key = $RegRoot.OpenSubKey($Path, $true)
  if ($key) {
    try { $key.DeleteValue($Name, $false) } finally { $key.Close() }
  }
}

$RegRoot = if ($Machine) { [Microsoft.Win32.Registry]::LocalMachine } else { [Microsoft.Win32.Registry]::CurrentUser }

function Set-RegValue([string]$Path, [string]$Name, [string]$Value) {
  $key = $RegRoot.CreateSubKey($Path)
  try {
    if ($Name -eq "(Default)") {
      $key.SetValue($null, $Value, [Microsoft.Win32.RegistryValueKind]::String)
    } else {
      $key.SetValue($Name, $Value, [Microsoft.Win32.RegistryValueKind]::String)
    }
  } finally {
    $key.Close()
  }
}

Write-Host "[1/5] Registering COM classes (HKCU CLSID) ..."
$codeBase = "file:///" + ($DllPath -replace '\\', '/')
foreach ($pair in @(
  @{ Clsid = $CLSID_TAG; Prog = "MikrostockExplorerPlugin.TagCommand"; Class = "MikrostockExplorerPlugin.TagCommand" },
  @{ Clsid = $CLSID_LABEL; Prog = "MikrostockExplorerPlugin.LabelCommand"; Class = "MikrostockExplorerPlugin.LabelCommand" },
  @{ Clsid = $LEAF;  Prog = "MikrostockExplorerPlugin.LeafCommand";  Class = "MikrostockExplorerPlugin.LeafCommand" }
)) {
  $base = "Software\Classes\CLSID\$($pair.Clsid)"
  Set-RegValue $base "(Default)" $pair.Prog
  $inproc = "$base\InprocServer32"
  Set-RegValue $inproc "(Default)" "mscoree.dll"
  Set-RegValue $inproc "Class" $pair.Class
  Set-RegValue $inproc "Assembly" "MikrostockExplorerPlugin, Version=0.0.0.0, Culture=neutral, PublicKeyToken=null"
  Set-RegValue $inproc "RuntimeVersion" "v4.0.30319"
  Set-RegValue $inproc "CodeBase" $codeBase
  Set-RegValue $inproc "ThreadingModel" "Both"
  Set-RegValue "$base\ProgID" "(Default)" $pair.Prog
}

Write-Host "[2/5] CommandStore (Tag + Label, HKCU) ..."
$csTag = "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockTagCmd"
Set-RegValue $csTag "MUIVerb" "Tag"
Set-RegValue $csTag "Icon" "$AppExe,0"
Set-RegValue $csTag "ExplorerCommandHandler" $CLSID_TAG
Remove-RegValue $csTag "SubCommands"
# NOTE: no SubCommands value here — an empty one hides the command entirely.
$csLabel = "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockLabelCmd"
Set-RegValue $csLabel "MUIVerb" "Label"
Set-RegValue $csLabel "Icon" "$AppExe,0"
Set-RegValue $csLabel "ExplorerCommandHandler" $CLSID_LABEL
Remove-RegValue $csLabel "SubCommands"

Write-Host "[3/5] Context menus (Tag + Label on Directory, Background, *, Drive) ..."
foreach ($root in @(
  "Software\Classes\Directory\shell",
  "Software\Classes\Directory\Background\shell",
  "Software\Classes\*\shell",
  "Software\Classes\Drive\shell"
)) {
  $tag = "$root\MikrostockTagCmd"
  Set-RegValue $tag "MUIVerb" "Tag"
  Set-RegValue $tag "Icon" "$AppExe,0"
  Set-RegValue $tag "ExplorerCommandHandler" $CLSID_TAG
  Remove-RegValue $tag "SubCommands"
  $lbl = "$root\MikrostockLabelCmd"
  Set-RegValue $lbl "MUIVerb" "Label"
  Set-RegValue $lbl "Icon" "$AppExe,0"
  Set-RegValue $lbl "ExplorerCommandHandler" $CLSID_LABEL
  Remove-RegValue $lbl "SubCommands"
}

Write-Host "[4/5] Classic fallback verbs (Directory + *) ..."
foreach ($root in @(
  "Software\Classes\Directory\shell\MikrostockTag",
  "Software\Classes\*\shell\MikrostockTag"
)) {
  Set-RegValue $root "(Default)" "Beri Tag Mikrostock..."
  Set-RegValue "$root\command" "(Default)" "`"$AppExe`" --mse-open-tag `"%1`""
}

Write-Host "Done. Restart Explorer (or sign out/in) to see: right-click > Mikrostock Explorer > Tag:/Label:/Sesuaikan Tag..."
Write-Host "AppExe : $AppExe"
Write-Host "Dll    : $DllPath"
