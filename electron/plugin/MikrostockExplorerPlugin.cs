using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace MikrostockExplorerPlugin
{
    // ------------------------------------------------------------------
    // Minimal COM interop (no external SDK):
    //   IExplorerCommand       {EA36091F-E9D3-40AD-8EA9-3C34677F86B1}
    //   IInitializeCommand     {362D1F4B-BCFE-4AD3-B53B-0B7B0E1E7C90}
    //   IShellItemArray        {B63FDB9D-4B9B-4C7B-9C4E-9F8C3E4D93F5} (via IShellItemArray2 fallback)
    // ------------------------------------------------------------------

    [ComImport]
    [Guid("EA36091F-E9D3-40AD-8EA9-3C34677F86B1")]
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
    [Guid("362D1F4B-BCFE-4AD3-B53B-0B7B0E1E7C90")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IInitializeCommand
    {
        void Initialize(string pszFilePath, IShellItemArray psiItemArray);
    }

    [ComImport]
    [Guid("B63FDB9D-4B9B-4C7B-9C4E-9F8C3E4D93F5")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IShellItemArray
    {
        void BindToHandler(IntPtr pbc, ref Guid rbhid, ref Guid riid, out IntPtr ppvOut);
        uint GetCount(out uint pdwNumItems);
        uint GetAt(uint dwIndex, ref Guid riid, out IntPtr ppvOut);
        uint GetEnumFlags(uint grfFlags, out IntPtr ppenumShellItems);
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct PROPERTYKEY
    {
        public Guid fmtid;
        public uint pid;
        public PROPERTYKEY(Guid fmtid, uint pid) { this.fmtid = fmtid; this.pid = pid; }
    }

    [ComImport]
    [Guid("B63FDB9D-4B9B-4C7B-9C4E-9F8C3E4D93F5")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IShellItemArray2
    {
        void BindToHandler(IntPtr pbc, ref Guid rbhid, ref Guid riid, out IntPtr ppvOut);
        uint GetCount(out uint pdwNumItems);
        uint GetAt(uint dwIndex, ref Guid riid, out IntPtr ppvOut);
        uint GetEnumFlags(uint grfFlags, out IntPtr ppenumShellItems);
        uint GetPropertyStore(uint flags, ref Guid riid, out IntPtr ppvOut);
        uint GetPropertyIndex(uint index, out PROPERTYKEY pkey);
        uint GetPropertyCount(out uint plength);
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

        public static string[] ItemPaths(IShellItemArray array)
        {
            var list = new List<string>();
            if (array == null) return list.ToArray();
            uint count = 0;
            try { array.GetCount(out count); } catch { return list.ToArray(); }
            Guid iidItem = new Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE");
            for (uint i = 0; i < count; i++)
            {
                IntPtr pItem = IntPtr.Zero;
                try
                {
                    array.GetAt(i, ref iidItem, out pItem);
                    if (pItem == IntPtr.Zero) continue;
                    var item = (IShellItem)Marshal.GetObjectForIUnknown(pItem);
                    IntPtr pName;
                    item.GetDisplayName(0x80058000 /* SIGDN_FILESYSPATH */, out pName); // SIGDN_FILESYSPATH
                    if (pName != IntPtr.Zero)
                    {
                        list.Add(Marshal.PtrToStringUni(pName));
                        Marshal.FreeCoTaskMem(pName);
                    }
                }
                catch { }
                finally { if (pItem != IntPtr.Zero) Marshal.Release(pItem); }
            }
            return list.ToArray();
        }

        public static void RunApp(string[] args)
        {
            try
            {
                var psi = new ProcessStartInfo(AppExe());
                psi.Arguments = string.Join(" ", QuoteEach(args));
                psi.UseShellExecute = true;
                Process.Start(psi);
            }
            catch { }
        }

        static string Quote(string s)
        {
            return "\"" + (s ?? "").Replace("\"", "\\\"") + "\"";
        }

        static IEnumerable<string> QuoteEach(string[] args)
        {
            foreach (var a in args) yield return Quote(a);
        }

        public static IntPtr AllocString(string s)
        {
            return Marshal.StringToCoTaskMemUni(s);
        }
    }

    // ------------------------------------------------------------------
    // EnumSubCommands implementation (simple array enumerator)
    // ------------------------------------------------------------------

    [ComImport]
    [Guid("CBF377BE-6F37-45C0-9CD9-3D199FC885B9")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IEnumExplorerCommand
    {
        [PreserveSig]
        uint Next(uint celt, out IExplorerCommand rgelt, out uint pceltFetched);
        [PreserveSig]
        uint Skip(uint celt);
        [PreserveSig]
        uint Reset();
        [PreserveSig]
        uint Clone(out IEnumExplorerCommand ppenum);
    }

    public class EnumCommands : IEnumExplorerCommand
    {
        private readonly IExplorerCommand[] _items;
        private uint _index;

        public EnumCommands(IExplorerCommand[] items) { _items = items; }

        public uint Next(uint celt, out IExplorerCommand rgelt, out uint pceltFetched)
        {
            rgelt = null;
            pceltFetched = 0;
            if (_index >= _items.Length) return 1; // S_FALSE
            rgelt = _items[_index++];
            pceltFetched = 1;
            return 0;
        }

        public uint Skip(uint celt) { _index = Math.Min((uint)_items.Length, _index + celt); return 0; }
        public uint Reset() { _index = 0; return 0; }
        public uint Clone(out IEnumExplorerCommand ppenum) { ppenum = new EnumCommands(_items); return 0; }
    }

    // ------------------------------------------------------------------
    // Leaf command: applies one tag/label, or opens the app.
    // kind: "tag" | "label" | "clear" | "open" | "customize"
    // ------------------------------------------------------------------

    [ComVisible(true)]
    [Guid("8F4B2C6D-1A2E-4B5C-9D3E-7F1A2B3C4D5E")]
    [ClassInterface(ClassInterfaceType.None)]
    public class LeafCommand : IExplorerCommand, IInitializeCommand
    {
        private string _title;
        private string _kind;
        private string _value; // tag id or label id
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

        public void Initialize(string pszFilePath, IShellItemArray psiItemArray)
        {
            _paths = PluginUtil.ItemPaths(psiItemArray);
            if (_paths.Length == 0 && !string.IsNullOrEmpty(pszFilePath))
                _paths = new[] { pszFilePath };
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
            pFlags = 0; // ECF_DEFAULT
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
                var paths = _paths.Length > 0 ? _paths : PluginUtil.ItemPaths(psiItemArray);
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
    // Root command: "Mikrostock Explorer" with subcommands read from
    // the store at enumeration time (tags + labels + actions).
    // ------------------------------------------------------------------

    [ComVisible(true)]
    [Guid("7E3A9B2C-5D84-4E1F-9A6B-1C2D3E4F5A6B")]
    [ClassInterface(ClassInterfaceType.None)]
    public class RootCommand : IExplorerCommand, IInitializeCommand
    {
        private string[] _paths = new string[0];

        public void Initialize(string pszFilePath, IShellItemArray psiItemArray)
        {
            _paths = PluginUtil.ItemPaths(psiItemArray);
            if (_paths.Length == 0 && !string.IsNullOrEmpty(pszFilePath))
                _paths = new[] { pszFilePath };
        }

        public uint GetTitle(IShellItemArray psiItemArray, out IntPtr ppszName)
        {
            ppszName = PluginUtil.AllocString("Mikrostock Explorer");
            return 0;
        }

        public uint GetIcon(IShellItemArray psiItemArray, out IntPtr ppszIcon)
        {
            ppszIcon = PluginUtil.AllocString(PluginUtil.AppExe() + ",0");
            return 0;
        }

        public uint GetToolTip(IShellItemArray psiItemArray, out IntPtr ppszToolTip)
        {
            ppszToolTip = PluginUtil.AllocString("Mikrostock Explorer — Tag & Label");
            return 0;
        }

        public uint GetCanonicalName(out Guid pguidCommandName)
        {
            pguidCommandName = new Guid("B2C3D4E5-2222-4000-8000-000000000006");
            return 0;
        }

        public uint GetState(IShellItemArray psiItemArray, uint fMask, out uint pCmdState)
        {
            pCmdState = 0;
            return 0;
        }

        public uint GetFlags(out uint pFlags)
        {
            pFlags = 0x04; // ECF_HASSUBCOMMANDS
            return 0;
        }

        public uint Invoke(IShellItemArray psiItemArray, IntPtr hwndBindCtx)
        {
            var paths = _paths.Length > 0 ? _paths : PluginUtil.ItemPaths(psiItemArray);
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
                var items = new List<IExplorerCommand>();
                List<KeyValuePair<string, string>> tagNames;
                List<KeyValuePair<string, string>> labelNames;
                ReadStore(out tagNames, out labelNames);
                var paths = _paths;

                Action<IExplorerCommand> addLeaf = (cmd) =>
                {
                    var leaf = cmd as LeafCommand;
                    if (leaf != null) leaf.SetPaths(paths);
                    items.Add(cmd);
                };

                foreach (var kv in tagNames)
                    addLeaf(new LeafCommand("Tag: " + kv.Value, "tag", kv.Key));
                addLeaf(new LeafCommand("Hapus tag", "clear", ""));
                foreach (var kv in labelNames)
                    addLeaf(new LeafCommand("Label: " + kv.Value, "label", kv.Key));
                addLeaf(new LeafCommand("Sesuaikan Tag…", "customize", ""));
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

        static void ReadStore(out List<KeyValuePair<string, string>> tags, out List<KeyValuePair<string, string>> labels)
        {
            tags = new List<KeyValuePair<string, string>>();
            labels = new List<KeyValuePair<string, string>>();
            try
            {
                string path = PluginUtil.StorePath();
                if (!File.Exists(path)) return;
                string json = File.ReadAllText(path, Encoding.UTF8);
                ExtractArray(json, "\"tags\"", tags);
                // Labels are built into the app; read names from the same store if present,
                // otherwise fall back to the known marketplace list.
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
}
