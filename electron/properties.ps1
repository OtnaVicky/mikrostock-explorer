param(
  [Parameter(Mandatory = $true)][string]$Path
)
function Trace($m) {
  if ($env:MSE_PROPS_TRACE) {
    try { Add-Content -Path $env:MSE_PROPS_TRACE -Value "$(Get-Date -Format HH:mm:ss.fff) $m" } catch {}
  }
}
Trace "script start path=$Path"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class ShellWinEnum {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
}
"@

$script:seen = $false
$script:started = Get-Date
$myPid = $PID

function Test-PropertiesWindow {
  $found = New-Object System.Collections.Generic.List[bool]
  $found.Add($false)
  $cb = [ShellWinEnum+EnumProc]{
    param($h, $l)
    $wpid = 0
    [void][ShellWinEnum]::GetWindowThreadProcessId($h, [ref]$wpid)
    if ($wpid -eq $myPid -and [ShellWinEnum]::IsWindowVisible($h)) {
      $sb = New-Object Text.StringBuilder 260
      [void][ShellWinEnum]::GetWindowText($h, $sb, 260)
      if ($sb.ToString() -match 'Propert') { $found[0] = $true }
    }
    return $true
  }
  [void][ShellWinEnum]::EnumWindows($cb, [IntPtr]::Zero)
  return $found[0]
}

$form = New-Object System.Windows.Forms.Form
$form.ShowInTaskbar = $false
$form.StartPosition = "Manual"
$form.Location = New-Object System.Drawing.Point(-10000, -10000)
$form.Size = New-Object System.Drawing.Size(1, 1)

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 400
$timer.Add_Tick({
  $open = Test-PropertiesWindow
  if ($open) {
    $script:seen = $true
  } elseif ($script:seen) {
    $form.Close()
  } elseif (((Get-Date) - $script:started).TotalSeconds -gt 6) {
    $form.Close()
  }
})

$form.Add_Shown({
  $script:started = Get-Date
  try {
    Trace "shown path=$Path"
    $sh = New-Object -ComObject Shell.Application
    $dir = Split-Path $Path
    $leaf = Split-Path $Path -Leaf
    $item = $null
    if ($leaf) { $item = $sh.NameSpace($dir).ParseName($leaf) }
    if (-not $item) { $item = $sh.NameSpace($Path).Self }
    Trace "item=$($null -ne $item) dir=$dir leaf=$leaf"
    if ($item) {
      $verb = $item.Verbs() | Where-Object { $_.Name -match 'ropert' } | Select-Object -First 1
      Trace "verb=$($verb.Name)"
      if ($verb) { $verb.DoIt() }
      Trace "doit done"
    }
  } catch {
    Trace "ERR $($_.Exception.Message)"
  }
  $timer.Start()
})

[System.Windows.Forms.Application]::Run($form)
