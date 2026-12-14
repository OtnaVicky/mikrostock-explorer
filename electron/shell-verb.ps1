param(
  [Parameter(Mandatory = $true)][string]$Path,
  [Parameter(Mandatory = $true)][string]$Verb
)

$ErrorActionPreference = 'Stop'
try {
  Start-Process -FilePath $Path -Verb $Verb -ErrorAction Stop | Out-Null
  Write-Output '{"ok":true}'
  exit 0
} catch {
  [pscustomobject]@{ ok = $false; message = $_.Exception.Message } | ConvertTo-Json -Compress
  exit 1
}
