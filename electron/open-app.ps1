param(
  [Parameter(Mandatory = $true)][string]$Path,
  [string]$AppId,
  [string]$ProgId
)

$ErrorActionPreference = 'Stop'

if ($AppId) {
  Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IApplicationActivationManager {
    int ActivateApplication([MarshalAs(UnmanagedType.LPWStr)] string appUserModelId, [MarshalAs(UnmanagedType.LPWStr)] string arguments, int options, out uint processId);
    int ActivateForFile([MarshalAs(UnmanagedType.LPWStr)] string appUserModelId, IntPtr itemArray, [MarshalAs(UnmanagedType.LPWStr)] string verb, out uint processId);
    int ActivateForProtocol([MarshalAs(UnmanagedType.LPWStr)] string appUserModelId, IntPtr itemArray, out uint processId);
}

[ComImport, Guid("45BA127D-10A8-46EA-8AB7-56EA9078943C")]
class ApplicationActivationManager { }

public static class Launcher {
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    static extern int SHCreateItemFromParsingName(string pszPath, IntPtr pbc, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out object ppv);

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    static extern int SHCreateShellItemArrayFromShellItem([MarshalAs(UnmanagedType.Interface)] object psi, ref Guid riid, out IntPtr ppv);

    public static uint ActivateFile(string aumid, string file) {
        Guid iidShellItem = new Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE");
        object item;
        int hr = SHCreateItemFromParsingName(file, IntPtr.Zero, ref iidShellItem, out item);
        if (hr != 0) Marshal.ThrowExceptionForHR(hr);
        Guid iidArray = new Guid("B63EA76D-1F85-456F-A19C-48159EFA858B");
        IntPtr array;
        hr = SHCreateShellItemArrayFromShellItem(item, ref iidArray, out array);
        if (hr != 0) Marshal.ThrowExceptionForHR(hr);
        var mgr = (IApplicationActivationManager)new ApplicationActivationManager();
        uint pid;
        hr = mgr.ActivateForFile(aumid, array, "open", out pid);
        if (hr != 0) Marshal.ThrowExceptionForHR(hr);
        return pid;
    }
}
"@
  [Launcher]::ActivateFile($AppId, $Path) | Out-Null
  exit 0
}

if ($ProgId) {
  $shell = New-Object -ComObject Shell.Application
  $shell.ShellExecute($Path, '', (Split-Path -LiteralPath $Path), $ProgId, 1) | Out-Null
  exit 0
}

exit 1
