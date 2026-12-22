using System;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

[assembly: AssemblyTitle("MikrostockExplorerPlugin")]
[assembly: AssemblyVersion("1.3.0.0")]
[assembly: AssemblyFileVersion("1.3.0.0")]
[assembly: ComVisible(true)]
[assembly: Guid("B8E2F4A6-1C3D-4E5F-9A0B-7C8D9E0F1A2B")]

namespace MikrostockExplorerPlugin
{
    // ------------------------------------------------------------------
    // COM interop — GUIDs verified against the Windows SDK header
    // ShObjIdl_core.idl (Include/10.0.16299.0/um):
    //   IExplorerCommand       A08CE4D0-FA25-44AB-B57C-C7B1C323E0B9
    //   IEnumExplorerCommand   A88826F8-186F-4987-AADE-EA0CEF8FBFE8
    //   IInitializeCommand     85075ACF-231F-40EA-9610-D26B7B58F638
    //   IShellItemArray        B63EA76D-1F85-456F-A19C-48159EFA858B
    //   IShellItem             43826D1E-E718-42EE-BC55-A1E261C37BFE
    // ------------------------------------------------------------------

    [ComImport]
    [Guid("A08CE4D0-FA25-44AB-B57C-C7B1C323E0B9")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IExplorerCommand
    {
        uint GetTitle(IntPtr psiItemArray, out IntPtr ppszName);
        uint GetIcon(IntPtr psiItemArray, out IntPtr ppszIcon);
        uint GetToolTip(IntPtr psiItemArray, out IntPtr ppszToolTip);
        uint GetCanonicalName(out Guid pguidCommandName);
        uint GetState(IntPtr psiItemArray, uint fMask, out uint pCmdState);
        uint Invoke(IntPtr psiItemArray, IntPtr hwndBindCtx);
        uint GetFlags(out uint pFlags);
        uint EnumSubCommands(out IntPtr ppUnkEnum);
    }

    [ComImport]
    [Guid("85075ACF-231F-40EA-9610-D26B7B58F638")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IInitializeCommand
    {
        // SDK: Initialize(LPCWSTR pszCommandName, IPropertyBag* ppb) — the
        // second parameter is a property bag, NOT an item array. Declaring
        // it as IShellItemArray broke the v-table and made Explorer hide us.
        void Initialize(string pszCommandName, IntPtr ppb);
    }

    [ComImport]
    [Guid("A88826F8-186F-4987-AADE-EA0CEF8FBFE8")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IEnumExplorerCommand
    {
        [PreserveSig]
        uint Next(uint celt, IntPtr rgelt, out uint pceltFetched);
        [PreserveSig]
        uint Skip(uint celt);
        [PreserveSig]
        uint Reset();
        [PreserveSig]
        uint Clone(out IEnumExplorerCommand ppenum);
    }

    [ComImport]
    [Guid("B63EA76D-1F85-456F-A19C-48159EFA858B")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IShellItemArray
    {
        // SDK order: BindToHandler, GetPropertyStore,
        // GetPropertyDescriptionList, GetAttributes, GetCount, GetItemAt, EnumItems.
        void BindToHandler(IntPtr pbc, ref Guid rbhid, ref Guid riid, out IntPtr ppvOut);
        uint GetPropertyStore(uint flags, ref Guid riid, out IntPtr ppvOut);
        uint GetPropertyDescriptionList(ref Guid keyType, ref Guid riid, out IntPtr ppv);
        uint GetAttributes(uint dwAttribFlags, uint sfgaoMask, out uint pdwAttribs);
        uint GetCount(out uint pdwNumItems);
        uint GetItemAt(uint dwIndex, out IShellItem ppsi);
        uint EnumItems(out IntPtr ppenumShellItems);
    }

    [Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IShellItem
    {
        void BindToHandler(IntPtr pbc, ref Guid rbhid, ref Guid riid, out IntPtr ppv);
        void GetParent(out IShellItem ppsi);
        void GetDisplayName(uint sigdnName, out IntPtr ppszName);
        void GetAttributes(uint sfgaoMask, out uint psfgaoAttribs);
        void Compare(IShellItem psi, uint hint, out int piOrder);
    }

    // ------------------------------------------------------------------
    // Shared helpers
    // ------------------------------------------------------------------

    internal static class PluginUtil
    {
        public static string AppExe()
        {
            string p = Environment.GetEnvironmentVariable("MSE_APP_EXE");
            if (!string.IsNullOrEmpty(p) && File.Exists(p)) return p;
            string local = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs", "mikrostock-explorer", "Mikrostock Explorer.exe");
            if (File.Exists(local)) return local;
            string prog = Path.Combine(
                Environment.GetEnvironmentVariable("ProgramFiles") ?? "C:\\Program Files",
                "Mikrostock Explorer", "Mikrostock Explorer.exe");
            return prog;
        }

        public static string StorePath()
        {
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "mikrostock-explorer", "mse-store.json");
        }

        // Raw v-table calls (no RCW casting): IShellItemArray slots are
        // BindToHandler=3, GetPropertyStore=4, GetPropertyDescriptionList=5,
        // GetAttributes=6, GetCount=7, GetItemAt=8, EnumItems=9;
        // IShellItem.GetDisplayName=5.
        // Casting via GetObjectForIUnknown threw NullReferenceException
        // inside Explorer's process, which made it hide our commands.
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        delegate int GetCountDelegate(IntPtr self, out uint count);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        delegate int GetAtDelegate(IntPtr self, uint index, ref Guid riid, out IntPtr ppv);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        delegate int GetDisplayNameDelegate(IntPtr self, uint sigdn, out IntPtr ppsz);

        static IntPtr VSlot(IntPtr obj, int slot)
        {
            IntPtr vtbl = Marshal.ReadIntPtr(obj, 0);
            return Marshal.ReadIntPtr(vtbl, IntPtr.Size * slot);
        }

        public static string[] ItemPaths(IntPtr pArray)
        {
            var list = new List<string>();
            if (pArray == IntPtr.Zero) return list.ToArray();
            try
            {
                var getCount = (GetCountDelegate)Marshal.GetDelegateForFunctionPointer(VSlot(pArray, 7), typeof(GetCountDelegate));
                var getAt = (GetAtDelegate)Marshal.GetDelegateForFunctionPointer(VSlot(pArray, 8), typeof(GetAtDelegate));
                uint count = 0;
                if (getCount(pArray, out count) != 0) return list.ToArray();
                Guid iidItem = new Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE");
                for (uint i = 0; i < count; i++)
                {
                    IntPtr pItem = IntPtr.Zero;
                    try
                    {
                        if (getAt(pArray, i, ref iidItem, out pItem) != 0 || pItem == IntPtr.Zero) continue;
                        var getName = (GetDisplayNameDelegate)Marshal.GetDelegateForFunctionPointer(VSlot(pItem, 5), typeof(GetDisplayNameDelegate));
                        IntPtr pName;
                        // SIGDN_FILESYSPATH = 0x80058000
                        if (getName(pItem, 0x80058000, out pName) == 0 && pName != IntPtr.Zero)
                        {
                            list.Add(Marshal.PtrToStringUni(pName));
                            Marshal.FreeCoTaskMem(pName);
                        }
                    }
                    catch { }
                    finally { if (pItem != IntPtr.Zero) Marshal.Release(pItem); }
                }
            }
            catch { }
            return list.ToArray();
        }

        public static void RunApp(string[] args)
        {
            try
            {
                var psi = new ProcessStartInfo(AppExe());
                var sb = new StringBuilder();
                foreach (var a in args)
                {
                    if (sb.Length > 0) sb.Append(' ');
                    sb.Append('"').Append((a ?? "").Replace("\"", "\\\"")).Append('"');
                }
                psi.Arguments = sb.ToString();
                psi.UseShellExecute = true;
                Process.Start(psi);
            }
            catch { }
        }

        public static IntPtr AllocString(string s)
        {
            return Marshal.StringToCoTaskMemUni(s);
        }

        public static void ReadStoreNames(out List<KeyValuePair<string, string>> tags, out List<KeyValuePair<string, string>> labels)
        {
            tags = new List<KeyValuePair<string, string>>();
            labels = new List<KeyValuePair<string, string>>();
            try
            {
                string path = StorePath();
                if (!File.Exists(path)) return;
                string json = File.ReadAllText(path, Encoding.UTF8);
                ExtractArray(json, "\"tags\"", tags);
                if (labels.Count == 0)
                {
                    foreach (var kv in KnownLabels()) labels.Add(kv);
                }
            }
            catch { }
        }

        static IEnumerable<KeyValuePair<string, string>> KnownLabels()
        {
            yield return new KeyValuePair<string, string>("adobe-stock", "Adobe Stock");
            yield return new KeyValuePair<string, string>("shutterstock", "Shutterstock");
            yield return new KeyValuePair<string, string>("magnific", "Magnific");
            yield return new KeyValuePair<string, string>("getty", "Getty Images / iStock");
            yield return new KeyValuePair<string, string>("vecteezy", "Vecteezy");
            yield return new KeyValuePair<string, string>("alamy", "Alamy");
            yield return new KeyValuePair<string, string>("depositphotos", "Depositphotos");
            yield return new KeyValuePair<string, string>("pixtastock", "PIXTA");
            yield return new KeyValuePair<string, string>("123rf", "123RF");
            yield return new KeyValuePair<string, string>("pond5", "Pond5");
        }

        static void ExtractArray(string json, string marker, List<KeyValuePair<string, string>> output)
        {
            int start = json.IndexOf(marker, StringComparison.Ordinal);
            if (start < 0) return;
            int i = json.IndexOf('[', start);
            if (i < 0) return;
            int depth = 0;
            bool inStr = false;
            for (int p = i; p < json.Length; p++)
            {
                char c = json[p];
                if (inStr)
                {
                    if (c == '\\') p++;
                    else if (c == '"') inStr = false;
                    continue;
                }
                if (c == '"') inStr = true;
                else if (c == '{' && depth == 1)
                {
                    int end = FindObjectEnd(json, p);
                    if (end > p)
                    {
                        string obj = json.Substring(p, end - p + 1);
                        string id = GetJsonString(obj, "id");
                        string name = GetJsonString(obj, "name");
                        if (!string.IsNullOrEmpty(id) && !string.IsNullOrEmpty(name))
                            output.Add(new KeyValuePair<string, string>(id, name));
                        p = end;
                        continue;
                    }
                    depth++;
                }
                else if (c == '[' || c == '{') depth++;
                else if (c == ']' || c == '}')
                {
                    depth--;
                    if (depth == 0) break;
                }
            }
        }

        static int FindObjectEnd(string s, int start)
        {
            int depth = 0;
            bool inStr = false;
            for (int i = start; i < s.Length; i++)
            {
                char c = s[i];
                if (inStr)
                {
                    if (c == '\\') i++;
                    else if (c == '"') inStr = false;
                    continue;
                }
                if (c == '"') inStr = true;
                else if (c == '{') depth++;
                else if (c == '}')
                {
                    depth--;
                    if (depth == 0) return i;
                }
            }
            return -1;
        }

        static string GetJsonString(string obj, string key)
        {
            string pat = "\"" + key + "\"";
            int i = obj.IndexOf(pat, StringComparison.Ordinal);
            if (i < 0) return null;
            int colon = obj.IndexOf(':', i + pat.Length);
            if (colon < 0) return null;
            int q1 = obj.IndexOf('"', colon);
            if (q1 < 0) return null;
            var sb = new StringBuilder();
            for (int p = q1 + 1; p < obj.Length; p++)
            {
                char c = obj[p];
                if (c == '\\' && p + 1 < obj.Length)
                {
                    char n = obj[++p];
                    switch (n)
                    {
                        case 'n': sb.Append('\n'); break;
                        case 't': sb.Append('\t'); break;
                        case 'r': sb.Append('\r'); break;
                        case 'u':
                            if (p + 4 < obj.Length)
                            {
                                sb.Append((char)Convert.ToInt32(obj.Substring(p + 1, 4), 16));
                                p += 4;
                            }
                            break;
                        default: sb.Append(n); break;
                    }
                }
                else if (c == '"') break;
                else sb.Append(c);
            }
            return sb.ToString();
        }
    }

    // ------------------------------------------------------------------
    // Enumerator for subcommands
    // ------------------------------------------------------------------

    public class EnumCommands : IEnumExplorerCommand
    {
        private readonly IExplorerCommand[] _items;
        private uint _index;

        public EnumCommands(IExplorerCommand[] items) { _items = items; }

        public uint Next(uint celt, IntPtr rgelt, out uint pceltFetched)
        {
            pceltFetched = 0;
            if (rgelt == IntPtr.Zero || celt == 0) return 0x80070057; // E_INVALIDARG
            uint count = 0;
            while (count < celt && _index < _items.Length)
            {
                var cmd = _items[_index++];
                IntPtr pUnk = Marshal.GetIUnknownForObject(cmd);
                Marshal.WriteIntPtr(rgelt, (int)(count * IntPtr.Size), pUnk);
                // GetIUnknownForObject already AddRef'ed; ownership passes to caller.
                count++;
            }
            pceltFetched = count;
            return count == 0 ? 1u : 0u; // S_FALSE when nothing fetched
        }

        public uint Skip(uint celt) { _index = Math.Min((uint)_items.Length, _index + celt); return 0; }
        public uint Reset() { _index = 0; return 0; }
        public uint Clone(out IEnumExplorerCommand ppenum) { ppenum = new EnumCommands(_items); return 0; }
    }

    // ------------------------------------------------------------------
    // Leaf command — one concrete action (set tag / toggle label / open…)
    // ------------------------------------------------------------------

    [ComVisible(true)]
    [Guid("8F4B2C6D-1A2E-4B5C-9D3E-7F1A2B3C4D5E")]
    [ClassInterface(ClassInterfaceType.None)]
    public class LeafCommand : IExplorerCommand, IInitializeCommand
    {
        private string _title;
        private string _kind;
        private string _value;
        private string[] _paths = new string[0];

        public LeafCommand(string title, string kind, string value)
        {
            _title = title; _kind = kind; _value = value;
        }

        public LeafCommand() { _title = "Mikrostock"; _kind = "open"; _value = ""; }

        public void SetPaths(string[] paths) { _paths = paths ?? new string[0]; }

        static string[] WithPaths(string flag, string value, string[] paths)
        {
            var all = new List<string>();
            all.Add(flag);
            all.Add(value);
            if (paths != null) all.AddRange(paths);
            return all.ToArray();
        }

        public void Initialize(string pszCommandName, IntPtr ppb)
        {
            // ppb is an IPropertyBag (or null); item paths arrive via the
            // array passed to GetTitle/Invoke, so nothing to do here.
        }

        public uint GetTitle(IntPtr psiItemArray, out IntPtr ppszName)
        {
            ppszName = PluginUtil.AllocString(_title);
            return 0;
        }

        public uint GetIcon(IntPtr psiItemArray, out IntPtr ppszIcon)
        {
            ppszIcon = IntPtr.Zero;
            return 0;
        }

        public uint GetToolTip(IntPtr psiItemArray, out IntPtr ppszToolTip)
        {
            ppszToolTip = PluginUtil.AllocString(_title);
            return 0;
        }

        public uint GetCanonicalName(out Guid pguidCommandName)
        {
            switch (_kind)
            {
                case "tag": pguidCommandName = new Guid("A1B2C3D4-1111-4000-8000-000000000001"); break;
                case "label": pguidCommandName = new Guid("A1B2C3D4-1111-4000-8000-000000000002"); break;
                case "clear": pguidCommandName = new Guid("A1B2C3D4-1111-4000-8000-000000000003"); break;
                case "customize": pguidCommandName = new Guid("A1B2C3D4-1111-4000-8000-000000000004"); break;
                default: pguidCommandName = new Guid("A1B2C3D4-1111-4000-8000-000000000005"); break;
            }
            return 0;
        }

        public uint GetState(IntPtr psiItemArray, uint fMask, out uint pCmdState)
        {
            pCmdState = 0; // ECS_ENABLED
            return 0;
        }

        public uint GetFlags(out uint pFlags)
        {
            pFlags = 0;
            return 0;
        }

        public uint EnumSubCommands(out IntPtr ppUnkEnum)
        {
            ppUnkEnum = IntPtr.Zero;
            return 0x80004002; // E_NOINTERFACE
        }

        public uint Invoke(IntPtr psiItemArray, IntPtr hwndBindCtx)
        {
            try
            {
                var paths = (_paths != null && _paths.Length > 0) ? _paths : PluginUtil.ItemPaths(psiItemArray);
                switch (_kind)
                {
                    case "tag":
                        PluginUtil.RunApp(WithPaths("--mse-tag", _value, paths));
                        break;
                    case "clear":
                        PluginUtil.RunApp(WithPaths("--mse-tag", "-", paths));
                        break;
                    case "label":
                        PluginUtil.RunApp(WithPaths("--mse-label", _value, paths));
                        break;
                    case "customize":
                        PluginUtil.RunApp(new[] { "--mse-customize" });
                        break;
                    default:
                        if (paths.Length > 0)
                            PluginUtil.RunApp(new[] { "--mse-open", paths[0] });
                        else
                            PluginUtil.RunApp(new string[0]);
                        break;
                }
            }
            catch { }
            return 0;
        }
    }

    // ------------------------------------------------------------------
    // Category root commands — "Tag ▾" and "Label ▾" as two SEPARATE
    // standalone classes. (An abstract shared base produced a broken
    // .NET COM v-table: every method threw NullReferenceException when
    // Explorer called it natively, so the menus stayed hidden.)
    // ------------------------------------------------------------------

    [ComVisible(true)]
    [Guid("7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B")]
    [ClassInterface(ClassInterfaceType.None)]
    public class TagCommand : IExplorerCommand, IInitializeCommand
    {
        private string[] _paths = new string[0];

        public void Initialize(string pszCommandName, IntPtr ppb) { }

        public uint GetTitle(IntPtr psiItemArray, out IntPtr ppszName)
        {
            ppszName = PluginUtil.AllocString("Tag");
            return 0;
        }

        public uint GetIcon(IntPtr psiItemArray, out IntPtr ppszIcon) { ppszIcon = IntPtr.Zero; return 0; }

        public uint GetToolTip(IntPtr psiItemArray, out IntPtr ppszToolTip)
        {
            ppszToolTip = PluginUtil.AllocString("Mikrostock Explorer — Tag");
            return 0;
        }

        public uint GetCanonicalName(out Guid pguidCommandName)
        {
            pguidCommandName = new Guid("B2C3D4E5-2222-4000-8000-000000000006");
            return 0;
        }

        public uint GetState(IntPtr psiItemArray, uint fMask, out uint pCmdState) { pCmdState = 0; return 0; }

        public uint GetFlags(out uint pFlags)
        {
            pFlags = 0x001; // ECF_HASSUBCOMMANDS
            return 0;
        }

        public uint Invoke(IntPtr psiItemArray, IntPtr hwndBindCtx)
        {
            var paths = (_paths != null && _paths.Length > 0) ? _paths : PluginUtil.ItemPaths(psiItemArray);
            if (paths.Length > 0) PluginUtil.RunApp(new[] { "--mse-open", paths[0] });
            else PluginUtil.RunApp(new string[0]);
            return 0;
        }

        public uint EnumSubCommands(out IntPtr ppUnkEnum)
        {
            ppUnkEnum = IntPtr.Zero;
            try
            {
                var paths = _paths ?? new string[0];
                List<KeyValuePair<string, string>> tags;
                List<KeyValuePair<string, string>> labels;
                PluginUtil.ReadStoreNames(out tags, out labels);
                var items = new List<IExplorerCommand>();
                foreach (var kv in tags)
                {
                    var leaf = new LeafCommand(kv.Value, "tag", kv.Key);
                    leaf.SetPaths(paths);
                    items.Add(leaf);
                }
                var clr = new LeafCommand("Hapus tag", "clear", ""); clr.SetPaths(paths); items.Add(clr);
                var cust = new LeafCommand("Sesuaikan Tag…", "customize", ""); cust.SetPaths(paths); items.Add(cust);
                var open = new LeafCommand("Buka di Mikrostock Explorer", "open", ""); open.SetPaths(paths); items.Add(open);
                var en = new EnumCommands(items.ToArray());
                ppUnkEnum = Marshal.GetIUnknownForObject(en);
                return 0;
            }
            catch { return 0x80004002; }
        }
    }

    [ComVisible(true)]
    [Guid("3F7C1A9E-8B2D-4C6A-9E5F-2D8B4A6C0E1F")]
    [ClassInterface(ClassInterfaceType.None)]
    public class LabelCommand : IExplorerCommand, IInitializeCommand
    {
        private string[] _paths = new string[0];

        public void Initialize(string pszCommandName, IntPtr ppb) { }

        public uint GetTitle(IntPtr psiItemArray, out IntPtr ppszName)
        {
            ppszName = PluginUtil.AllocString("Label");
            return 0;
        }

        public uint GetIcon(IntPtr psiItemArray, out IntPtr ppszIcon) { ppszIcon = IntPtr.Zero; return 0; }

        public uint GetToolTip(IntPtr psiItemArray, out IntPtr ppszToolTip)
        {
            ppszToolTip = PluginUtil.AllocString("Mikrostock Explorer — Label");
            return 0;
        }

        public uint GetCanonicalName(out Guid pguidCommandName)
        {
            pguidCommandName = new Guid("C3D4E5F6-3333-4000-8000-000000000007");
            return 0;
        }

        public uint GetState(IntPtr psiItemArray, uint fMask, out uint pCmdState) { pCmdState = 0; return 0; }

        public uint GetFlags(out uint pFlags)
        {
            pFlags = 0x001; // ECF_HASSUBCOMMANDS
            return 0;
        }

        public uint Invoke(IntPtr psiItemArray, IntPtr hwndBindCtx)
        {
            var paths = (_paths != null && _paths.Length > 0) ? _paths : PluginUtil.ItemPaths(psiItemArray);
            if (paths.Length > 0) PluginUtil.RunApp(new[] { "--mse-open", paths[0] });
            else PluginUtil.RunApp(new string[0]);
            return 0;
        }

        public uint EnumSubCommands(out IntPtr ppUnkEnum)
        {
            ppUnkEnum = IntPtr.Zero;
            try
            {
                var paths = _paths ?? new string[0];
                List<KeyValuePair<string, string>> tags;
                List<KeyValuePair<string, string>> labels;
                PluginUtil.ReadStoreNames(out tags, out labels);
                var items = new List<IExplorerCommand>();
                foreach (var kv in labels)
                {
                    var leaf = new LeafCommand(kv.Value, "label", kv.Key);
                    leaf.SetPaths(paths);
                    items.Add(leaf);
                }
                var cust = new LeafCommand("Sesuaikan Tag…", "customize", ""); cust.SetPaths(paths); items.Add(cust);
                var open = new LeafCommand("Buka di Mikrostock Explorer", "open", ""); open.SetPaths(paths); items.Add(open);
                var en = new EnumCommands(items.ToArray());
                ppUnkEnum = Marshal.GetIUnknownForObject(en);
                return 0;
            }
            catch { return 0x80004002; }
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct PROPERTYKEY
    {
        public Guid fmtid;
        public uint pid;
        public PROPERTYKEY(Guid fmtid, uint pid) { this.fmtid = fmtid; this.pid = pid; }
    }

    // ------------------------------------------------------------------
    // Command bar provider (Windows 11 Explorer command bar, red area).
    // Registered under HKLM\...\Explorer\CommandBar by the installer;
    // Explorer instantiates one provider CLSID and asks by command GUID.
    // ------------------------------------------------------------------

    [ComImport]
    [Guid("64961751-0835-43C0-8FFE-D57686530E64")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IExplorerCommandProvider
    {
        [PreserveSig]
        uint GetCommands(out IntPtr ppEnum);
        [PreserveSig]
        uint GetCommand(ref Guid guidCommand, out IExplorerCommand ppCmd);
    }

    [ComVisible(true)]
    [Guid("5A9E1C47-2B6D-4F80-9C31-6E8A0D4B72F0")]
    [ClassInterface(ClassInterfaceType.None)]
    public class CommandBarProvider : IExplorerCommandProvider
    {
        public static readonly Guid TagGuid = new Guid("B2C3D4E5-2222-4000-8000-000000000006");
        public static readonly Guid LabelGuid = new Guid("C3D4E5F6-3333-4000-8000-000000000007");

        public uint GetCommands(out IntPtr ppEnum)
        {
            ppEnum = IntPtr.Zero;
            try
            {
                var items = new IExplorerCommand[] { new TagCommand(), new LabelCommand() };
                var en = new EnumCommands(items);
                ppEnum = Marshal.GetIUnknownForObject(en);
                return 0;
            }
            catch
            {
                return 0x80004005;
            }
        }

        public uint GetCommand(ref Guid guidCommand, out IExplorerCommand ppCmd)
        {
            ppCmd = null;
            if (guidCommand == TagGuid) { ppCmd = new TagCommand(); return 0; }
            if (guidCommand == LabelGuid) { ppCmd = new LabelCommand(); return 0; }
            return 0x80004002; // E_NOINTERFACE
        }
    }

    // ------------------------------------------------------------------
    // Details columns via the property system:
    //   Mikrostock.Tag   (PKEY_Mikrostock_Tag)
    //   Mikrostock.Label (PKEY_Mikrostock_Label)
    // Registered in PropertySchema by the installer; values are read
    // live from mse-store.json by this property handler.
    // ------------------------------------------------------------------

    public static class MikrostockPropertyKeys
    {
        // FMTID chosen for this app; PIDs 100 (Tag) and 101 (Label).
        public static readonly Guid Fmtid = new Guid("E64A2F91-4C7B-4D10-9E3A-5B8C1D2F6A70");
        public const uint PidTag = 100;
        public const uint PidLabel = 101;
    }

    [ComImport]
    [Guid("9546E85B-DB43-4D73-B7AC-700C5E8A2C3F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IInitializeWithFileName
    {
        [PreserveSig]
        uint Initialize(string pszFilePath, uint grfMode);
    }

    [ComImport]
    [Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBB7919")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPropertyStore
    {
        [PreserveSig]
        uint GetCount(out uint cProps);
        [PreserveSig]
        uint GetAt(uint iProp, out PROPERTYKEY pkey);
        [PreserveSig]
        uint GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
        [PreserveSig]
        uint SetValue(ref PROPERTYKEY key, ref PROPVARIANT pv);
        [PreserveSig]
        uint Commit();
    }

    [ComImport]
    [Guid("EB9E77F2-3272-4CB3-9B2A-18E7E0C9778C")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPropertyStoreCapabilities
    {
        [PreserveSig]
        uint IsPropertyStored(ref PROPERTYKEY key);
        [PreserveSig]
        uint AreValuesStored(uint cProps, PROPERTYKEY[] rgProps, out uint[] rgResults);
    }

    [ComVisible(true)]
    [Guid("0B7D4E63-9A12-4C5E-8F6A-3D5B9E7C2A41")]
    [ClassInterface(ClassInterfaceType.None)]
    public class TagLabelPropertyStore : IPropertyStore, IPropertyStoreCapabilities, IInitializeWithFileName
    {
        private string _filePath = "";

        public uint Initialize(string pszFilePath, uint grfMode)
        {
            _filePath = pszFilePath ?? "";
            return 0;
        }

        string ReadValue(uint pid)
        {
            try
            {
                string path = PluginUtil.StorePath();
                if (!File.Exists(path) || string.IsNullOrEmpty(_filePath)) return "";
                string json = File.ReadAllText(path, Encoding.UTF8);
                // Find this file's entry by its normalized key.
                string key = "p:" + _filePath.Replace('\\', '/').TrimEnd('/').ToLowerInvariant();
                int ki = json.IndexOf("\"" + key + "\"", StringComparison.Ordinal);
                if (ki < 0) return "";
                int brace = json.IndexOf('{', ki);
                if (brace < 0) return "";
                int end = FindEnd(json, brace);
                if (end < 0) return "";
                string obj = json.Substring(brace, end - brace + 1);
                if (pid == MikrostockPropertyKeys.PidTag)
                {
                    string tagId = FirstStringInArray(obj, "tags");
                    if (string.IsNullOrEmpty(tagId)) return "";
                    return TagNameById(json, tagId) ?? tagId;
                }
                else
                {
                    var labels = StringsInArray(obj, "labels");
                    return string.Join(", ", labels.ToArray());
                }
            }
            catch { return ""; }
        }

        static int FindEnd(string s, int start)
        {
            int depth = 0; bool inStr = false;
            for (int i = start; i < s.Length; i++)
            {
                char c = s[i];
                if (inStr) { if (c == '\\') i++; else if (c == '"') inStr = false; continue; }
                if (c == '"') inStr = true;
                else if (c == '{') depth++;
                else if (c == '}') { depth--; if (depth == 0) return i; }
            }
            return -1;
        }

        static string TagNameById(string json, string id)
        {
            int ti = json.IndexOf("\"tags\"", StringComparison.Ordinal);
            int scopeEnd = json.IndexOf("\"meta\"", ti < 0 ? 0 : ti, StringComparison.Ordinal);
            string scope = ti >= 0 ? json.Substring(ti, (scopeEnd > ti ? scopeEnd - ti : json.Length - ti)) : json;
            int search = 0;
            while (true)
            {
                int oi = scope.IndexOf('{', search);
                if (oi < 0) break;
                int oe = FindEnd(scope, oi);
                if (oe < 0) break;
                string obj = scope.Substring(oi, oe - oi + 1);
                string oid = GetS(obj, "id");
                if (oid == id) return GetS(obj, "name");
                search = oe + 1;
            }
            return null;
        }

        static string GetS(string obj, string key)
        {
            string pat = "\"" + key + "\"";
            int i = obj.IndexOf(pat, StringComparison.Ordinal);
            if (i < 0) return null;
            int colon = obj.IndexOf(':', i + pat.Length);
            if (colon < 0) return null;
            int q1 = obj.IndexOf('"', colon);
            if (q1 < 0) return null;
            int q2 = obj.IndexOf('"', q1 + 1);
            if (q2 < 0) return null;
            return obj.Substring(q1 + 1, q2 - q1 - 1);
        }

        static string FirstStringInArray(string obj, string key)
        {
            var list = StringsInArray(obj, key);
            return list.Count > 0 ? list[0] : "";
        }

        static List<string> StringsInArray(string obj, string key)
        {
            var result = new List<string>();
            string pat = "\"" + key + "\"";
            int i = obj.IndexOf(pat, StringComparison.Ordinal);
            if (i < 0) return result;
            int b = obj.IndexOf('[', i + pat.Length);
            if (b < 0) return result;
            int e = obj.IndexOf(']', b);
            if (e < 0) return result;
            string inside = obj.Substring(b + 1, e - b - 1);
            int pos = 0;
            while (true)
            {
                int q1 = inside.IndexOf('"', pos);
                if (q1 < 0) break;
                int q2 = inside.IndexOf('"', q1 + 1);
                if (q2 < 0) break;
                result.Add(inside.Substring(q1 + 1, q2 - q1 - 1));
                pos = q2 + 1;
            }
            return result;
        }

        public uint GetCount(out uint cProps) { cProps = 2; return 0; }

        public uint GetAt(uint iProp, out PROPERTYKEY pkey)
        {
            if (iProp == 0) pkey = new PROPERTYKEY(MikrostockPropertyKeys.Fmtid, MikrostockPropertyKeys.PidTag);
            else if (iProp == 1) pkey = new PROPERTYKEY(MikrostockPropertyKeys.Fmtid, MikrostockPropertyKeys.PidLabel);
            else { pkey = new PROPERTYKEY(); return 0x80070057; }
            return 0;
        }

        public uint GetValue(ref PROPERTYKEY key, out PROPVARIANT pv)
        {
            pv = new PROPVARIANT();
            if (key.fmtid != MikrostockPropertyKeys.Fmtid) return 0;
            string v = ReadValue(key.pid);
            if (string.IsNullOrEmpty(v)) return 0;
            pv.vt = 8; // VT_BSTR
            pv.p = Marshal.StringToBSTR(v);
            return 0;
        }

        public uint SetValue(ref PROPERTYKEY key, ref PROPVARIANT pv)
        {
            return 0x80070005; // E_ACCESSDENIED (read-only here)
        }

        public uint Commit() { return 0; }

        public uint IsPropertyStored(ref PROPERTYKEY key)
        {
            return CheckStored(ref key);
        }

        uint CheckStored(ref PROPERTYKEY key)
        {
            if (key.fmtid != MikrostockPropertyKeys.Fmtid) return 1; // S_FALSE
            return string.IsNullOrEmpty(ReadValue(key.pid)) ? 1u : 0u;
        }

        public uint AreValuesStored(uint cProps, PROPERTYKEY[] rgProps, out uint[] rgResults)
        {
            rgResults = new uint[cProps];
            for (uint i = 0; i < cProps; i++)
            {
                rgResults[i] = CheckStored(ref rgProps[i]);
            }
            return 0;
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct PROPVARIANT
    {
        public ushort vt;
        public ushort wReserved1;
        public ushort wReserved2;
        public ushort wReserved3;
        public IntPtr p;
        public IntPtr p2;
    }
}
