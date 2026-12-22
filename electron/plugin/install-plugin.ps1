param(
  [string]$AppExe = "",
  [string]$DllPath = ""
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

$CLSID = "{7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B}"
$LEAF = "{8F4B2C6D-1A2E-4B5C-9D3E-7F1A2B3C4D5E}"

function Set-RegValue([string]$Path, [string]$Name, [string]$Value) {
  $key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($Path)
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
  @{ Clsid = $CLSID; Prog = "MikrostockExplorerPlugin.RootCommand"; Class = "MikrostockExplorerPlugin.RootCommand" },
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

Write-Host "[2/5] CommandStore (modern submenu, HKCU) ..."
$cs = "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockExplorer"
Set-RegValue $cs "MUIVerb" "Mikrostock Explorer"
Set-RegValue $cs "Icon" "$AppExe,0"
Set-RegValue $cs "ExplorerCommandHandler" $CLSID
Set-RegValue $cs "SubCommands" ""

Write-Host "[3/5] Context menus (Directory, Background, *, Drive) ..."
foreach ($root in @(
  "Software\Classes\Directory\shell\MikrostockExplorer",
  "Software\Classes\Directory\Background\shell\MikrostockExplorer",
  "Software\Classes\*\shell\MikrostockExplorer",
  "Software\Classes\Drive\shell\MikrostockExplorer"
)) {
  Set-RegValue $root "MUIVerb" "Mikrostock Explorer"
  Set-RegValue $root "Icon" "$AppExe,0"
  Set-RegValue $root "ExplorerCommandHandler" $CLSID
  Set-RegValue $root "SubCommands" ""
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
