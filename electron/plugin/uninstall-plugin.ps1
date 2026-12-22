$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName Microsoft.Win32.Registry
param([switch]$Machine)
$RegRoot = if ($Machine) { [Microsoft.Win32.Registry]::LocalMachine } else { [Microsoft.Win32.Registry]::CurrentUser }
$paths = @(
  "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockExplorer",
  "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockTagCmd",
  "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockLabelCmd",
  "Software\Classes\Directory\shell\MikrostockExplorer",
  "Software\Classes\Directory\Background\shell\MikrostockExplorer",
  "Software\Classes\*\shell\MikrostockExplorer",
  "Software\Classes\Drive\shell\MikrostockExplorer",
  "Software\Classes\Directory\shell\MikrostockTagCmd",
  "Software\Classes\Directory\Background\shell\MikrostockTagCmd",
  "Software\Classes\*\shell\MikrostockTagCmd",
  "Software\Classes\Drive\shell\MikrostockTagCmd",
  "Software\Classes\Directory\shell\MikrostockLabelCmd",
  "Software\Classes\Directory\Background\shell\MikrostockLabelCmd",
  "Software\Classes\*\shell\MikrostockLabelCmd",
  "Software\Classes\Drive\shell\MikrostockLabelCmd",
  "Software\Classes\Directory\shell\MikrostockTag",
  "Software\Classes\*\shell\MikrostockTag",
  "Software\Classes\Directory\shell\MikrostockTagMenu",
  "Software\Classes\Directory\Background\shell\MikrostockTagMenu",
  "Software\Classes\*\shell\MikrostockTagMenu",
  "Software\Classes\Drive\shell\MikrostockTagMenu",
  "Software\Classes\Directory\shell\MikrostockLabelMenu",
  "Software\Classes\Directory\Background\shell\MikrostockLabelMenu",
  "Software\Classes\*\shell\MikrostockLabelMenu",
  "Software\Classes\Drive\shell\MikrostockLabelMenu",
  "Software\Classes\CLSID\{7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B}",
  "Software\Classes\CLSID\{3F7C1A9E-8B2D-4C6A-9E5F-2D8B4A6C0E1F}",
  "Software\Classes\CLSID\{8F4B2C6D-1A2E-4B5C-9D3E-7F1A2B3C4D5E}",
  "Software\Classes\CLSID\{5A9E1C47-2B6D-4F80-9C31-6E8A0D4B72F0}",
  "Software\Classes\CLSID\{0B7D4E63-9A12-4C5E-8F6A-3D5B9E7C2A41}",
  "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandBar",
  "Software\Microsoft\Windows\CurrentVersion\Explorer\PropertySchema\Mikrostock.Tag",
  "Software\Microsoft\Windows\CurrentVersion\Explorer\PropertySchema\Mikrostock.Label"
)
foreach ($p in $paths) {
  if ($Machine) { [Microsoft.Win32.Registry]::LocalMachine.DeleteSubKeyTree($p, $false) }
  else { [Microsoft.Win32.Registry]::CurrentUser.DeleteSubKeyTree($p, $false) }
}
Write-Host "Plugin uninstalled. Restart Explorer to remove leftover menu entries."
