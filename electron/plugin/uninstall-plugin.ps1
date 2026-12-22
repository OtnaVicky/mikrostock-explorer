$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName Microsoft.Win32.Registry
$paths = @(
  "Software\Microsoft\Windows\CurrentVersion\Explorer\CommandStore\shell\MikrostockExplorer",
  "Software\Classes\Directory\shell\MikrostockExplorer",
  "Software\Classes\Directory\Background\shell\MikrostockExplorer",
  "Software\Classes\*\shell\MikrostockExplorer",
  "Software\Classes\Drive\shell\MikrostockExplorer",
  "Software\Classes\Directory\shell\MikrostockTag",
  "Software\Classes\*\shell\MikrostockTag",
  "Software\Classes\CLSID\{7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B}",
  "Software\Classes\CLSID\{8F4B2C6D-1A2E-4B5C-9D3E-7F1A2B3C4D5E}"
)
foreach ($p in $paths) {
  [Microsoft.Win32.Registry]::CurrentUser.DeleteSubKeyTree($p, $false)
}
Write-Host "Plugin uninstalled. Restart Explorer to remove leftover menu entries."
