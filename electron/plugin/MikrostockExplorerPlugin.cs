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
        uint GetTitle(IShellItemArray psiItemArray, out IntPtr ppszName);
        uint GetIcon(IShellItemArray psiItemArray, out IntPtr ppszIcon);
        uint GetToolTip(IShellItemArray psiItemArray, out IntPtr ppszToolTip);
        uint GetCanonicalName(out Guid pguidCommandName);
        uint GetState(IShellItemArray psiItemArray, uint fMask, out uint pCmdState);
        uint Invoke(IShellItemArray psiItemArray, IntPtr hwndBindCtx);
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
        uint Next(uint celt, [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 0)] IExplorerCommand[] rgelt, out uint pceltFetched);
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
                else if (c == '[' || c == '{') depth++;
                else if (c == ']' || c == '}')
                {
                    depth--;
                    if (depth == 0) break;
                }
                else if (c == '{')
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
                    }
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

        public uint Next(uint celt, IExplorerCommand[] rgelt, out uint pceltFetched)
        {
            pceltFetched = 0;
            if (celt == 0) return 0;
            if (_index >= _items.Length) return 1; // S_FALSE
            rgelt[0] = _items[_index++];
            pceltFetched = 1;
            return 0;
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

        public uint GetTitle(IShellItemArray psiItemArray, out IntPtr ppszName)
        {
            ppszName = PluginUtil.AllocString(_title);
            return 0;
        }

        public uint GetIcon(IShellItemArray psiItemArray, out IntPtr ppszIcon)
        {
            ppszIcon = IntPtr.Zero;
            return 0;
        }

        public uint GetToolTip(IShellItemArray psiItemArray, out IntPtr ppszToolTip)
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

        public uint GetState(IShellItemArray psiItemArray, uint fMask, out uint pCmdState)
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

        public uint Invoke(IShellItemArray psiItemArray, IntPtr hwndBindCtx)
        {
            try
            {
                var paths = (_paths != null && _paths.Length > 0) ? _paths : PluginUtil.ItemPaths(psiItemArray != null ? Marshal.GetIUnknownForObject(psiItemArray) : IntPtr.Zero);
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
    // Category root command — behaves as "Tag ▾" or "Label ▾" depending
    // on which CLSID Explorer instantiated (TagCommand / LabelCommand).
    // ------------------------------------------------------------------

    public abstract class CategoryCommand : IExplorerCommand, IInitializeCommand
    {
        protected abstract string CategoryTitle { get; }
        protected abstract Guid CategoryGuid { get; }

        private string[] _paths = new string[0];

        public void Initialize(string pszCommandName, IntPtr ppb)
        {
            // ppb is an IPropertyBag (or null); paths are read from the
            // array handed to GetTitle/Invoke.
        }

        public uint GetTitle(IShellItemArray psiItemArray, out IntPtr ppszName)
        {
            ppszName = PluginUtil.AllocString(CategoryTitle);
            return 0;
        }

        public uint GetIcon(IShellItemArray psiItemArray, out IntPtr ppszIcon)
        {
            ppszIcon = IntPtr.Zero;
            return 0;
        }

        public uint GetToolTip(IShellItemArray psiItemArray, out IntPtr ppszToolTip)
        {
            ppszToolTip = PluginUtil.AllocString("Mikrostock Explorer — " + CategoryTitle);
            return 0;
        }

        public uint GetCanonicalName(out Guid pguidCommandName)
        {
            pguidCommandName = CategoryGuid;
            return 0;
        }

        public uint GetState(IShellItemArray psiItemArray, uint fMask, out uint pCmdState)
        {
            pCmdState = 0;
            return 0;
        }

        public uint GetFlags(out uint pFlags)
        {
            pFlags = 0x001; // ECF_HASSUBCOMMANDS (0x004 is ECF_HIDELABEL)
            return 0;
        }

        public uint Invoke(IShellItemArray psiItemArray, IntPtr hwndBindCtx)
        {
            var paths = (_paths != null && _paths.Length > 0) ? _paths : PluginUtil.ItemPaths(psiItemArray != null ? Marshal.GetIUnknownForObject(psiItemArray) : IntPtr.Zero);
            if (paths.Length > 0)
                PluginUtil.RunApp(new[] { "--mse-open", paths[0] });
            else
                PluginUtil.RunApp(new string[0]);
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
                Action<IExplorerCommand> addLeaf = delegate(IExplorerCommand cmd)
                {
                    var leaf = cmd as LeafCommand;
                    if (leaf != null) leaf.SetPaths(paths);
                    items.Add(cmd);
                };

                if (CategoryTitle == "Tag")
                {
                    foreach (var kv in tags)
                        addLeaf(new LeafCommand(kv.Value, "tag", kv.Key));
                    addLeaf(new LeafCommand("Hapus tag", "clear", ""));
                    addLeaf(new LeafCommand("Sesuaikan Tag…", "customize", ""));
                }
                else
                {
                    foreach (var kv in labels)
                        addLeaf(new LeafCommand(kv.Value, "label", kv.Key));
                    addLeaf(new LeafCommand("Sesuaikan Tag…", "customize", ""));
                }
                addLeaf(new LeafCommand("Buka di Mikrostock Explorer", "open", ""));

                var en = new EnumCommands(items.ToArray());
                ppUnkEnum = Marshal.GetIUnknownForObject(en);
                return 0;
            }
            catch
            {
                return 0x80004002;
            }
        }
    }

    [ComVisible(true)]
    [Guid("7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B")]
    [ClassInterface(ClassInterfaceType.None)]
    public class TagCommand : CategoryCommand
    {
        protected override string CategoryTitle { get { return "Tag"; } }
        protected override Guid CategoryGuid { get { return new Guid("B2C3D4E5-2222-4000-8000-000000000006"); } }
    }

    [ComVisible(true)]
    [Guid("3F7C1A9E-8B2D-4C6A-9E5F-2D8B4A6C0E1F")]
    [ClassInterface(ClassInterfaceType.None)]
    public class LabelCommand : CategoryCommand
    {
        protected override string CategoryTitle { get { return "Label"; } }
        protected override Guid CategoryGuid { get { return new Guid("C3D4E5F6-3333-4000-8000-000000000007"); } }
    }
}
