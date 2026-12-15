# Mikrostock Explorer

Tiruan antarmuka **File Explorer Windows 11** yang dibangun dengan **Electron + React + TypeScript + Vite**,
terhubung ke file system asli (mode Electron) dengan lapisan metadata khusus Mikrostocker: tag status,
label marketplace, dan komentar per file.

## Menjalankan

```powershell
npm install
npm run dev        # Vite + Electron (hot reload)
```

Build produksi lalu jalankan:

```powershell
npm run build
npx electron .     # atau: npm start
```

Buat installer Windows (folder `release/`):

```powershell
npm run dist       # Mikrostock Explorer Setup <versi>.exe (NSIS) + versi Portable
npm run pack       # versi unpacked saja, untuk tes cepat
```

### Pembaruan otomatis & code signing (opsional)

Mesin auto-update sudah terpasang (`electron-updater`): aplikasi terpasang memeriksa GitHub Releases
5 detik setelah dibuka, menawarkan unduhan dengan progres, lalu memasang saat restart.

1. `build.publish.owner` di `package.json` sudah diisi username GitHub pemilik repo (OtnaVicky); CI juga mengisinya otomatis dari pemilik repo bila masih placeholder.
   (workflow CI juga mengisinya otomatis dari pemilik repo bila masih placeholder).
2. Buat repo GitHub `mikrostock-explorer` dan push kode ke sana — repo harus berisi `package.json`,
   `package-lock.json`, dan folder `.github/workflows/`.
3. **Rilis via CI**: naikkan `"version"` di `package.json`, commit, lalu push tag yang sama persis,
   misalnya `git tag v0.2.0` lalu `git push origin v0.2.0`. GitHub Actions (Windows) memvalidasi
   tag = versi, memasang dependensi (`npm ci`), membangun renderer + installer, lalu membuat **Release**
   berisi Setup, Portable, `.blockmap`, dan `latest.yml`. Workflow juga bisa dipicu manual dari tab
   Actions (hanya mengunggah artefak run, tidak membuat Release).
4. Rilis manual (tanpa CI) tetap bisa: `npm run dist`, buat Release ber-tag `vX.Y.Z` di GitHub secara
   manual, lalu unggah aset dari `release/`.
5. Code signing: **aktif (self-signed CN=OtnaVicky)** dari Repository Secrets CSC_LINK/CSC_KEY_PASSWORD - file bertanda tangan dan terverifikasi integritasnya, tetapi rantainya belum tepercaya publik. Panduan peningkatan ke sertifikat komersial (OV/Azure): lihat SIGNING.md.

Ikon aplikasi adalah `build/icon.ico` (logo folder yang disediakan pengguna).

## Fitur

### Khas Mikrostocker

- **Tag** untuk file & folder, dengan ikon Material Symbols dan warna:
  - bawaan: **Selesai** (hijau), **Sedang Berjalan** (biru), **Belum Selesai** (oranye);
  - **tag kustom**: nama, ikon (85 pilihan dari Material Symbols/Google), dan warna sendiri;
  - satu item maksimal 1 tag — memilih tag lain menggantikan yang lama, klik lagi untuk melepas.
- **Ikon folder kustom per tag**: folder biasa dan folder bertag Selesai/Sedang Berjalan/Belum Selesai
  memakai artwork SVG sendiri dari `src/assets/folder-icons/` (tag pertama yang menentukan); label
  marketplace tampil bulat berwarna agensi di panel depan folder (2 label berkelompok di tengah).
- **Ikon file kustom**: PDF dan arsip (ZIP/RAR/7Z) memakai artwork dari `src/assets/file-icons/`;
  pada ikon PDF, halaman pertama file dirender di dalam area halaman kanannya di balik bingkai ikon.
- **Label marketplace** multi-pilih: Adobe Stock, Shutterstock, Magnific, Getty Images/iStock, Vecteezy,
  Alamy, Depositphotos, PIXTA, 123RF, dan Pond5. Masing-masing punya badge monogram + warna sendiri
  (dibuat sendiri, bukan logo resmi).
- **Komentar** per file/folder, tersimpan otomatis.
- **Panel detail** di kanan untuk mengatur ketiganya; bisa dibuka lewat tombol **Tag** / **Label** di
  command bar, menu klik kanan → **Tag & label**, atau menu **Tampilkan → Panel detail**.
- **Kelola tag** untuk mengubah/menghapus tag buatan sendiri.
- Pencarian ikut mencocokkan komentar, `#tag`, dan `@label` (contoh: `#selesai`, `@adobe`), kini **rekursif
  menelusuri subfolder** (dibatasi 30.000 entri) dengan chip filter jenis: Semua/Folder/Dokumen/Gambar/Video/Musik/Lainnya.
- **EXIF di panel detail & dialog Properti**: kamera, lensa, ISO, apertur, shutter, fokal, resolusi, dan GPS
  (tautan Google Maps) dibaca langsung dari file foto (JPEG/PNG/WebP); video kini punya poster frame dari
  isinya sendiri.
- **Ekspor/impor metadata**: menu **… → Ekspor metadata…** menghasilkan CSV (Excel-ready, BOM) atau JSON berisi
  nama, path, jenis, ukuran, tanggal, tag, label marketplace, dan komentar — untuk folder saat ini (rekursif)
  atau item terpilih. **Impor** membaca file hasil ekspor (atau suntingan manual): tag yang belum ada dibuat
  otomatis, label tak dikenal dilaporkan, pencocokan lewat path absolut atau nama unik.
- **Ganti nama banyak item (batch rename)**: pilih beberapa item lalu **F2** membuka dialog dengan mode
  cari-ganti teks (biasa atau regex dengan $1/$2, opsional beda huruf besar/kecil; ekstensi file dipertahankan)
  atau penomoran berurutan dari templat (`{n}`, `{original}`), lengkap dengan pratinjau langsung dan penanda
  bentrok. Penerapan memakai rename dua fase yang aman untuk tukar-nama (a↔b).
- **Deteksi file duplikat**: menu **… → Cari file duplikat…** memindai folder aktif (rekursif): file dikelompokkan
  menurut ukuran lalu hash SHA-256 isinya. Hasilnya menampilkan grup duplikat, perkiraan ruang terbuang, dan
  pilihan per file (default: semua salinan kecuali yang pertama tercentang) untuk dipindahkan ke Recycle Bin.
- **Tampilan Ubin (Tiles)**: menu **Tampilkan → Ubin** — baris lebar berisi ikon besar, nama, jenis, ukuran, dan
  tanggal diubah (didukung navigasi keyboard penuh, sama seperti Daftar).
- **Pemilih kolom tampilan Daftar**: klik kanan header kolom untuk menampilkan/menyembunyikan kolom — Nama,
  Tag & label, Tanggal diubah/dibuat, Terakhir diakses, Jenis, Ukuran, Komentar. Pilihan kolom dan lebar kolom
  (seret pemisah header) tersimpan otomatis.
- **Tema sistem**: menu **… → Tema terang / Tema gelap / Tema sistem** — mode sistem mengikuti mode gelap/terang
  Windows dan berubah langsung saat pengaturan Windows diganti.
- **Ingat jendela**: posisi, ukuran, dan keadaan maksud jendela dipulihkan saat aplikasi dibuka berikutnya;
  aplikasi berjalan **satu-instance** (membuka aplikasi lagi hanya memfokuskan jendela yang sudah ada).
- **Filter kolom tampilan Daftar**: ikon corong di header kolom membuka daftar nilai unik kolom itu (dengan
  pencarian dan jumlah item) — centang nilai yang diinginkan, sisanya disaring keluar. Berlaku untuk semua
  kolom dan pilihan filter tersimpan.
- **Overflow breadcrumb**: path yang terlalu panjang diringkas — segmen tengah disembunyikan di balik tombol
  » dan bisa dibuka dari daftar segmen induk.
- **Pin tab + strip tab bergulir**: klik kanan tab → **Sematkan tab** — tab terpin selalu di paling kiri,
  berikon pin, dan tidak dapat ditutup sebelum pin dilepas. Saat tab menumpuk, strip tab bergulir horizontal
  dengan tombol + yang tetap terlihat.
  urutan tab itu); klik kanan tab atau folder → **Buka di jendela baru** membuka lokasi tersebut di jendela
  tersendiri yang berjenjang dari jendela asal. Menjalankan aplikasi lagi tetap satu-instance (memfokuskan
  jendela terakhir yang aktif).
- **Folder virtual ZIP**: klik dua kali file .zip untuk menelusuri isinya langsung di aplikasi — buka
  subfolder di dalam arsip, cari file di dalam arsip, dan buka file dari arsip (diekstrak sementara ke
  zip-temp lalu dibuka dengan aplikasi bawaan). Menu konteks entri punya **Ekstrak ke…**, dan menu latar
  arsip punya **Ekstrak Semua…**; ekstraksi diimplementasikan murni di proses main (parser central
  directory + inflate zlib, mendukung ZIP64).
- **Buka dengan**: klik kanan berkas kini punya submenu **Buka dengan** yang disusun dari registry Windows —
  aplikasi default untuk ekstensi itu ditandai centang, diikuti aplikasi lain yang terdaftar di
  `OpenWithList`/`OpenWithProgids` (Media Player, Movies & TV, MPC-HC, Photo Viewer, QuickTime, Windows
  Media Player Legacy, dll.) lengkap dengan ikon aslinya, plus **Cari di Microsoft Store** dan
  **Pilih aplikasi lain…**. Aplikasi klasik diluncurkan lewat perintah asosiasi (`%1`/`%L`), sedangkan
  aplikasi paket (AppX) dijalankan dengan `IApplicationActivationManager.ActivateForFile` sehingga berkas
  benar-benar terbuka di aplikasi Store. Mengklik pratinjau di panel Detail juga membuka aplikasi default
  Windows.
- **Tambahkan ke Favorit**: berkas maupun folder bisa ditandai favorit dari menu konteks; item favorit
  muncul di kartu **Favorit** pada halaman Beranda (terpisah dari **Akses cepat** dan **Terbaru**) dan
  dapat dilepas lewat **Hapus dari Favorit**.
- **Integrasi WinRAR**: saat WinRAR terpasang, berkas arsip (ZIP/RAR/7Z/…) mendapat submenu **WinRAR**
  berisi **Buka dengan WinRAR**, **Ekstrak file…**, **Ekstrak ke "<nama folder>\"**, dan
  **Ekstrak di Sini** — semua menjalankan `WinRAR.exe` dengan opsi `x -y` yang sesuai. Path WinRAR dideteksi
  dari Program Files dan kunci registry `WinRAR`.
- **Tampilkan opsi lainnya**: menu konteks punya mode klasik (menu lama Windows 10) dengan entri tambahan
  seperti submenu **Kirim ke** (Desktop, Dokumen, Unduhan, ZIP) dan tanpa footer modern — persis seperti
  tombol Shift+F10 di Explorer Windows 11.
- **Susun ulang tab dengan seret**: seret tab secara horizontal di dalam strip tab untuk mengubah
  urutannya (tab terpin selalu tetap di kiri).
- **Filter pencarian lanjutan**: selain chip jenis, saring hasil pencarian berdasarkan tanggal diubah
  (Hari ini / 7 / 30 hari terakhir / Tahun ini) dan ukuran file (Kosong s.d. Besar) dari dropdown di
  baris filter; filter bertahan selama kueri diedit dan diatur ulang saat berpindah folder.
- **Ikon aplikasi per jenis file**: setiap tipe tampil dengan markah aplikasinya sendiri — Acrobat (PDF),
  Word/Excel/PowerPoint (DOCX/XLSX/PPTX), WinRAR (RAR/ZIP), 7z, Photoshop (PSD/PSB), Illustrator (AI/EPS),
  Premiere (PRPROJ), After Effects (AEP), XD, Figma, Sketch, Blender/3D (BLEND/OBJ/STL/FBX), **Camera Raw**
  (CR2/CR3/NEF/ARW/DNG/ORF/RAF/RW2/PEF/SRW), font (TTF/OTF/WOFF), ebook (EPUB/MOBI/AZW3), APK,
  ISO/IMG/DMG, torrent, VLC (video), audio, notepad, dan kode `</>`. Gambar dan video tetap memakai
  pratinjau aslinya. Ikon merek selalu diprioritaskan di atas thumbnail generik Windows yang abu-abu.
- **Pratinjau halaman pertama PDF**: berkas PDF menampilkan halaman aslinya (dirender lokal via pdf.js,
  tanpa unggah ke internet) dan kembali ke ikon Acrobat bila gagal. Bisa dimatikan lewat
  **••• → Opsi → Tampilan** untuk selalu memakai ikon Acrobat; modul pdf.js baru dimuat saat pratinjau
  benar-benar dibutuhkan sehingga aplikasi tetap ringan.
- **Ikon folder khusus**: Desktop, Unduhan, Dokumen, Gambar, Musik, Video, Recycle Bin, dan Jaringan
  memakai ikon khasnya sendiri — folder kuning dengan emblem isi untuk folder media, monitor/panah
  unduh/keranjang sampah/globe untuk item sistem — konsisten di panel navigasi, Akses cepat, panel
  Detail, dan hasil pencarian.
- **Pratinjau jendela saat tear-off**: saat tab diseret keluar strip tab, kerangka jendela baru
  ditampilkan pada posisi targetnya.
- **Memori jendela per monitor**: posisi dan ukuran jendela disimpan beserta identitas monitornya dan
  dipulihkan pada monitor yang sama saat aplikasi dibuka lagi.
- **Kata kunci otomatis dari nama file**: menu konteks **Salin kata kunci dari nama file** / **Simpan kata
  kunci sebagai komentar** — nama seperti `Sunset_Beach-CamelCase01.jpg` menjadi `sunset, beach, camel, case01`.
- **Template ekspor marketplace**: format **Siap unggah** menghasilkan CSV berisi filename, judul (dari
  nama file yang dibersihkan), deskripsi (komentar), kata kunci (maks. 49 dari nama+tag+komentar),
  kategori (label pertama), dan tag internal.
- **Hover preview tab**: arahkan penunjuk ke tab untuk melihat tooltip berisi path lengkap folder
  tab tersebut beserta jumlah itemnya.
- **Buka di Terminal**: entri menu konteks folder dan latar folder membuka Windows Terminal
  (atau PowerShell) tepat di folder itu.
- **Ekspor per marketplace**: format **Siap unggah** kini punya profil per situs (Adobe Stock, Shutterstock,
  Getty/iStock, Vecteezy, Alamy, Depositphotos, 123RF, Pond5, PIXTA, Magnific) — masing-masing dengan set
  kolom dan batas kata kunci sendiri, dan hanya item yang berlabel situs tersebut yang disertakan.
  Nama berkas default mengikuti profil (mis. `adobe-stock.csv`).
- **Tulis metadata ke file (IPTC)**: menu konteks **Tulis metadata ke file…** menanam tag sebagai IPTC
  Keywords dan komentar sebagai Caption langsung ke JPEG (APP13 Photoshop) dan PNG (tEXt) asli — kata
  kunci ikut terbawa saat berkas diunggah ke situs stok. Penulisan ulang mengganti blok lama dengan bersih.
- **Impor IPTC dari file**: JPEG/PNG yang sudah memuat IPTC Keywords/Caption (dari kamera, Lightroom,
  editor lain, atau tulisan Mikrostock Explorer sendiri) dapat diimpor menjadi tag & komentar lewat menu
  konteks — kata kunci yang belum ada tagnya dibuatkan otomatis, komentar terisi bila masih kosong.
- **Buka berkas dengan aplikasi bawaan Windows**: klik dua kali foto/video kini membukanya di aplikasi
  default Windows (Photos/Media Player) seperti Explorer asli; pratinjau internal tetap tersedia lewat
  menu konteks **Pratinjau**.
- **Jaringan (SMB) sungguhan**: folder **Jaringan** mendaftar komputer di jaringan lokal via `net view`;
  membuka komputer menampilkan share-nya (share IPC disembunyikan), dan share ditelusuri sebagai folder
  UNC biasa (`\\HOST\share\…`) — termasuk mengetik alamat UNC langsung di address bar. Bila tidak ada
  komputer terdeteksi atau host tidak terjangkau, tampil pesan keadaan kosong/error yang jelas.
- **Memori tampilan per folder**: mode tampilan (ikon/daftar/ubin), urutan, dan pengelompokan setiap folder
  (termasuk folder di dalam ZIP) diingat dan dipulihkan otomatis saat folder dibuka lagi — sama seperti
  perilaku Explorer asli. Tersimpan di `localStorage` (`mse-folderviews`).
- **Ikon shell asli**: file `.exe`/`.dll`/`.lnk` dan sejenisnya menampilkan ikon aslinya sendiri
  (diekstrak melalui `ExtractAssociatedIcon` dan di-cache di `userData/icons`) di semua tampilan.
- **Urungkan / Ulangi**: `Ctrl+Z` dan `Ctrl+Y` (juga di menu **…**) membatalkan/mengulangi operasi berkas
  terakhir: ganti nama (termasuk batch), hapus (dipulihkan dari Recycle Bin), item baru, salin/tempel,
  potong/tempel, kompres & ekstrak ZIP, dan pintasan. Hingga 50 langkah undo.
- **Pratinjau panel Detail**: gambar dan video tampil besar di atas panel Detail (klik untuk membuka
  pratinjau ukuran penuh); file teks/kode menampilkan cuplikan isi (hingga 2500 karakter pertama).
- **Pemulihan sesi tab**: tab yang terbuka beserta riwayat dan pengaturannya disimpan otomatis
  dan dipulihkan saat aplikasi dibuka lagi — bisa dimatikan lewat **… → Opsi → Umum**.
- **Seret tab ke jendela baru (tear-off)**: seret tab ke bawah/keluar strip tab untuk membukanya di
  jendela Explorer baru (tab asal tertutup; tab terpin tidak bisa diseret). Lepas di dalam strip membatalkan.
et view;
  membuka komputer menampilkan share-nya (share IPC disembunyikan), dan share ditelusuri sebagai folder
  UNC biasa (\\HOST\share\…) — termasuk mengetik alamat UNC langsung di address bar. Bila tidak ada
  komputer terdeteksi atau host tidak terjangkau, tampil pesan keadaan kosong/error yang jelas.
- Semua metadata disimpan di file JSON `mse-store.json` di folder data aplikasi (`userData`) — atau `localStorage`
  saat berjalan di browser — terikat pada **path absolut** setiap file/folder (jadi tag tetap melekat walau file
  dibuka dari folder/lokasi mana pun, dan bisa dibackup dengan menyalin satu file itu).

### Seperti Explorer Windows 11

- **File system asli** (saat dijalankan di Electron): isi folder, drive beserta kapasitasnya, ukuran/tanggal file,
  dan **thumbnail foto asli** dibaca langsung dari disk lewat IPC. Thumbnail di-downscale (maks. 480px) dan di-cache
  di `userData/thumbs` supaya Galeri ratusan gambar tetap ringan; preview selalu memakai file asli penuh.
  Folder cepat (Desktop, Dokumen, Gambar, dst.)
  mengikuti lokasi shell Windows — termasuk yang diredirect ke OneDrive. Di browser murni, aplikasi memakai data dummy.
- **Ikon gaya Windows 11**: folder kuning modern dengan sudut membulat, panel depan glossy, dan bayangan
  lembut; folder sistem (Desktop, Unduhan, Dokumen, Gambar, Musik, Video, Recycle Bin, Jaringan) punya
  emblem dan versi ringkas 16px untuk panel navigasi; ikon berkas memakai markah aplikasinya (buku WinRAR,
  Ps/Ai Adobe, A Acrobat, W/X/P Office, Pr/Ae/Xd, Figma, Blender, Camera Raw, font, ebook, VLC, notepad,
  kode `</>`), dan drive perak — digambar ulang mengikuti bahasa visual Fluent Explorer (bukan aset Microsoft).
- **Tab** seperti Explorer 22H2: buka (`+` / `Ctrl+T`), tutup (`Ctrl+W`), tiap tab punya riwayat sendiri.
- **Title bar frameless** dengan tombol minimize / maximize / close kustom (IPC ke proses main Electron).
- **Command bar**: Baru (dropdown), Potong, Salin, Tempel, Ganti nama, Bagikan, Hapus, Tag, Label, Urutkan, Tampilkan, menu `…`.
- **Address bar**: tombol mundur/maju/naik/segarkan, breadcrumb yang bisa diklik, mode edit (klik area kosong atau `Ctrl+L`), kotak pencarian.
- **Navigation pane**: Beranda, Galeri, OneDrive, folder cepat, PC Ini (dengan drive), Jaringan.
- **Tampilan isi ala Windows 11**: ikon kecil/sedang/besar/ekstra besar (grid), **Daftar** (baris ringkas
  ikon + nama yang mengalir ke bawah lalu berlanjut ke kolom berikutnya), **Detail** (tabel dengan kolom yang
  bisa dipilih lewat klik kanan header — **Nama / Tag & label / Tanggal diubah / Tanggal dibuat / Terakhir
  diakses / Jenis / Ukuran / Komentar** — dan digeser lebarnya, tersimpan), **Ubin** (Tiles), dan **Konten**
  (thumbnail dengan nama, jenis/ukuran, serta tanggal); semua bisa diurutkan, dikelompokkan menurut
  (Nama/Tanggal/Jenis/Ukuran, menu **Urutkan**), dan dipilih dari menu **Tampilkan**, menu klik kanan latar,
  atau `Ctrl+Shift+1…8` (urutan sama dengan Windows: sangat besar → Konten).
- **Seleksi**: klik, `Ctrl+klik` (multi), `Shift+klik` (rentang), `Ctrl+A`, `Esc` untuk melepas — plus
  **navigasi keyboard penuh**: panah di grid/daftar/Galeri, `Home/End/PageUp/PageDown`,
  `Ctrl+panah` memindah fokus tanpa mengubah seleksi, `Shift+panah` memperluas rentang, `Space` toggle item
  terfokus, type-ahead (ketik huruf untuk melompat), `Enter` membuka item terfokus.
- **Operasi file nyata**: ganti nama inline (`F2`), hapus ke **Recycle Bin** (`Del`), potong/salin/tempel
  (`Ctrl+X/C/V`, dengan **dialog konflik** Gantikan/Lewati/Biarkan keduanya dan **kartu progres** untuk copy
  besar), buka file dengan aplikasi default, dan **preview foto/video**
  dalam aplikasi (klik dua kali gambar → lightbox dengan navigasi ←/→), **Bagikan** ala dialog share Win11
  (salin jalur, salin ringkasan berisi tag/label/komentar, buka dengan Notepad/Paint/aplikasi lain), dan
  **Buat pintasan** `.lnk` asli (menu konteks; `Ctrl+Shift+V` = tempel sebagai pintasan), plus wizard
  **Buat pintasan** dari menu Baru (ketik lokasi atau Telusuri → nama → Selesai).
- **Clipboard Windows asli & seret keluar**: Potong/Salin menulis daftar berkas `CF_HDROP` beserta
  `Preferred DropEffect` ke clipboard OS, jadi `Ctrl+V` di File Explorer (atau aplikasi lain) benar-benar
  menyalin/memindahkan berkas — dan sebaliknya, Tempel membaca clipboard OS lebih dulu sehingga berkas yang
  disalin dari Explorer bisa ditempel di sini. Tahan **Alt lalu seret** item untuk menyeret berkas keluar
  jendela (drop ke Explorer/desktop/aplikasi lain) lewat `webContents.startDrag`; seret biasa tetap dipakai
  untuk memindahkan item di dalam aplikasi.
- **Entri menu konteks tambahan**: **Salin sebagai jalur** (`Ctrl+Shift+C`, membungkus tiap jalur dengan
  tanda kutip), **Cetak** (verb Print Windows untuk PDF/dokumen/gambar), **Edit** (verb Edit untuk gambar),
  **Putar ke kanan/kiri** untuk JPEG — rotasi lossless dengan memperbarui tag EXIF Orientation tanpa
  mengompres ulang piksel, **Jadikan latar belakang desktop** (verb `setdesktopwallpaper`, di Tampilkan opsi
  lainnya), dan **Buka dengan** tetap tersedia. Menu konteks juga bisa dikendalikan penuh dengan keyboard:
  ↑/↓ berpindah, Home/End, → membuka submenu, ← kembali ke induk, Enter/Space memilih, Esc menutup.
- **Baru, Properti, ZIP**: buat Folder/Dokumen teks baru sungguhan (`Ctrl+Shift+N`), dialog **Properti** asli
  (`Alt+Enter` — tab Umum dengan ukuran folder terhitung & atribut Tersembunyi/Hanya-baca, tab Detail berisi
  metadata Mikrostocker), serta **Kompres ke ZIP** dan **Ekstrak Semua** dari menu konteks.
- **Opsi folder** (menu `…` → **Opsi**): sembunyikan ekstensi file yang dikenal (default Explorer), tampilkan
  file tersembunyi, pencarian rekursif on/off, dan folder awal saat aplikasi dibuka.
- **Tab lengkap**: menu konteks tab (Segarkan, Duplikat, Tutup lainnya/kanan), buka lagi tab tertutup
- **Menu Google Drive**: berkas yang berada di Google Drive (folder DriveFS atau drive berlabel
  Google Drive) kini punya grup menu konteks Open with Google Drive, Copy link to clipboard,
  Share with Google Drive, Add shortcut to Google Drive, dan Offline access (pin/unpin berkas).
- **Rename batch berbasis tanggal EXIF**: mode ketiga pada dialog Ganti nama banyak item — nama baru
  dibentuk dari DateTimeOriginal EXIF (token {YYYY} {MM} {DD} {hh} {mm} {ss} {original} {n} + preset);
  foto tanpa EXIF memakai tanggal modifikasi file.
- **Aturan tag otomatis**: dari menu Opsi lainnya → Aturan tag otomatis… — pola nama mengandung,
  ekstensi, atau regex dipetakan ke tag tertentu; diterapkan otomatis saat folder dibuka atau manual
  ke folder aktif.
- **Scroll layar & menu yang berfungsi**: area berkas, panel navigasi, panel detail, dan tampilan ubin
  kini benar-benar dapat di-scroll dengan wheel/touchpad dua jari beserta indikator scrollbar yang
  terlihat; menu konteks dan flyout yang panjang dibatasi tingginya dan dapat di-scroll.
- **Properti bawaan Windows**: perintah Properti (menu konteks / Alt+Enter) untuk berkas, folder, dan
  drive asli kini membuka lembar properti bawaan Windows; dialog Properti internal tetap dipakai untuk
  banyak item sekaligus, entri di dalam ZIP, dan mode demo browser.
- **Deteksi duplikat gambar mirip**: dialog Cari file duplikat kini punya mode perceptual hash (dHash) —
  foto yang mirip meski beda kompresi/ukuran/eksposur dikelompokkan dengan ambang jarak yang dapat
  dipilih (≤5/≤10/≤16); mode persis SHA-256 tetap tersedia. Kelompok terpilih dapat dibuang ke
  Recycle Bin seperti biasa.
- **Badge status cloud**: berkas di folder Google Drive/OneDrive menampilkan lencana pada thumbnail —
  panah ke bawah pada lingkaran biru berarti selalu tersedia di perangkat (pinned/offline), awan berarti
  hanya di cloud (online-only). Status dibaca massal per folder lewat atribut berkas.
- **Petakan drive jaringan**: menu Opsi lainnya → Petakan drive jaringan… membuka dialog ala Explorer
  (huruf drive, alamat \\server\\share, kredensial opsional, sambungkan ulang saat masuk). Drive hasil
  mapping langsung muncul di panel navigasi dan dapat diputuskan dari dialog yang sama atau menu
  konteksnya.
- **Pencarian isi file**: dengan toggle Isi file pada bar pencarian, pencarian juga menyisir isi berkas
  teks (≤2 MB) secara rekursif dan menampilkan cuplikan dengan kata kunci yang disorot; klik hasil
  membukanya di aplikasi bawaan.
- **Urutan Jenis ala Windows**: saat menaik, folder selalu pertama; sortir/pengelompokan Jenis mengikuti
  Folder → Aplikasi (EXE) → Arsip (ZIP/RAR) → Dokumen (PDF dkk.) → File desain (PSD dkk.) → Video →
  Foto → Audio → Lainnya, sama seperti susunan di Explorer.
- **Dua tema ikon berkas**: gaya Garis (Stroke) seperti selama ini, atau Isi gradasi (Fill) dengan halaman
  bergradasi warna elegan per kategori — dapat diganti dari menu Opsi lainnya → Tema ikon gradasi atau
  Opsi Folder → Tampilan; pilihan tersimpan.
- **Ikon resmi OneDrive & Google Drive**: navigasi dan ubin drive kini memakai markah resmi masing-masing
  (awan biru OneDrive dan segitiga tiga warna Google Drive) yang digambar ulang sebagai SVG.
- **Ikon folder baru ala Flaticon/Google**: folder gradasi kuning dengan tab membulat, kilau di panel
  depan, sudut lembut, dan bayangan tipis; versi tema Fill lebih pekat. Berlaku di semua tampilan.
- **Ikon aplikasi untuk tiap jenis berkas**: `.rar`/`.zip` memakai buku WinRAR, `.psd` Ps Photoshop,
  `.ai` Ai Illustrator, `.pdf` Acrobat, Office huruf W/X/P, video kerucut VLC, audio nada musik, teks
  notepad, executable ikon aplikasinya sendiri, dan kode `</>`; ikon ini konsisten di kedua tema.
  (`Ctrl+Shift+T`), siklus tab (`Ctrl+Tab`), klik tengah untuk menutup; tombol Back punya **riwayat** (klik kanan).
- **Drag & drop**: seret item ke tile folder, kartu drive, baris navigasi, atau breadcrumb untuk memindahkan
  (drive sama) / menyalin (beda drive); tahan `Ctrl` untuk menyalin, `Shift` untuk memindahkan. File dari
  Explorer/desktop juga bisa di-drop langsung ke jendela aplikasi.
- **Recycle Bin asli**: folder khusus Recycle Bin di panel navigasi — daftar isi tong sampah Windows (nama asli,
  lokasi asal, tanggal dihapus), **Pulihkan**, **Hapus permanen**, dan **Kosongkan Recycle Bin** (dengan konfirmasi).
- **Marquee selection**: seret kotak di area kosong untuk menyeleksi banyak item sekaligus (`Ctrl` = tambah).
- **Pin folder**: klik kanan folder → *Sematkan ke Akses cepat* agar muncul di Beranda.
- **Galeri per bulan**: foto di Galeri dikelompokkan dengan heading bulan (mis. *Desember 2026*) dan
  **timeline rail** di sisi kanan untuk melompat antar-bulan.
- **Menu klik kanan** untuk item dan area kosong (Buka, Potong, Salin, Ganti nama, Tag & label, Komentar, Properti, dll).
- **Home** dengan Akses cepat dan Terbaru, **Galeri** dengan thumbnail + penanda tag/label.
- **Light/dark theme** lewat menu `…` (disimpan di `localStorage`).
- **Ikon Fluent asli Windows** memakai font `Segoe Fluent Icons` yang tersedia di Windows 11, plus ikon folder/file/drive SVG buatan sendiri.
- Shortcut: `F5` segarkan, `Alt+←/→` mundur/maju, `Alt+↑` naik, `Backspace` mundur, `F2` ganti nama,
  `Del` hapus, `Ctrl+X/C/V` potong/salin/tempel.

Isi folder, drive, ukuran, tanggal, thumbnail, dan **operasi file** (ganti nama, hapus, salin/tempel, buka file)
adalah **data nyata** (mode Electron).  Tag, label, dan komentar juga sudah nyata, tersimpan di `mse-store.json` (folder
`userData` aplikasi) dengan kunci path absolut.

## Struktur

```
electron/
  main.cjs          # BrowserWindow frameless + IPC + protokol media:// + cache thumbnail
  fs.cjs            # filesystem Node murni: listDir, drives, info sistem, JSON store atomik
  preload.cjs       # contextBridge: window.winApi (+ winApi.fs)
src/
  App.tsx           # state tab, navigasi, seleksi, shortcut, toast
  data.ts           # data dummy + registry lokasi/breadcrumb
  fs.ts             # jembatan filesystem nyata: lokasi dir:, breadcrumb, thumbnail
  meta.ts           # definisi tag bawaan, label marketplace, palet ikon/warna
  store.ts          # penyimpanan tag/label/komentar (localStorage) + seed demo
  icons.tsx         # glyph Fluent + Material Symbols + ikon SVG folder/file/drive
  styles.css        # token & komponen Fluent Windows 11
  virtual.ts        # useScrollMetrics: metrik scroll untuk virtualisasi baris Detail
  assets/
    material-symbols-rounded.woff2
    folder-icons/     # ikon folder kustom: folder-default.svg + tag-selesai/berjalan/belum.svg
    file-icons/       # ikon file kustom: file-pdf.svg, file-zip.svg
  components/
    TitleBar.tsx    # tab strip + caption buttons
    CommandBar.tsx  # toolbar + dropdown (termasuk Tag & Label)
    AddressBar.tsx  # breadcrumb, edit path, search
    NavPane.tsx     # sidebar
    Content.tsx     # home, grid, details, galeri, drive card, penanda tag/label
    DetailsPane.tsx # panel detail: tag, label, komentar, info
    TagDialog.tsx   # buat/ubah tag (nama, ikon, warna)
    TagManager.tsx  # kelola semua tag
    Chip.tsx        # chip tag + badge label
    StatusBar.tsx
    Menu.tsx        # flyout/menu generik
    ContextMenu.tsx
    Preview.tsx     # lightbox pratinjau foto/video
```

## Catatan hukum & aset

- Kode dan aset SVG di repo ini dibuat sendiri; tidak ada binary, ikon, atau gambar milik Microsoft.
- Font **Segoe UI Variable** dan **Segoe Fluent Icons** tidak dibundel — dipakai dari instalasi Windows 11 pengguna
  (`C:\Windows\Fonts`), sama seperti aplikasi lain memakai font sistem.
- Nama "Windows" dan "Microsoft" adalah merek dagang Microsoft. Proyek ini adalah tiruan UI untuk pembelajaran,
  bukan produk Microsoft dan bukan pengganti fungsional File Explorer.
- Ikon tag kustom memakai **Material Symbols Rounded** dari Google (lisensi Apache-2.0), dibundel sebagai
  `src/assets/material-symbols-rounded.woff2` (disubset hanya untuk 85 ikon yang dipakai aplikasi: 101 KB, dari
  font penuh 5,3 MB).
- Badge label marketplace (Adobe Stock, Shutterstock, dll.) adalah **monogram buatan sendiri** — bukan logo
  resmi — dan nama-namanya adalah merek dagang pemilik masing-masing.

## Rencana berikutnya

Ide yang masih terbuka, diurutkan kira-kira dari dampaknya:

1. **Code signing** (aktif self-signed): semua installer CI kini ditandatangani dengan sertifikat
   self-signed CN=OtnaVicky (tersimpan sebagai Repository Secrets `CSC_LINK`/`CSC_KEY_PASSWORD`;
   berkasnya di folder `signing/` yang diabaikan git, kata sandi di `signing/cert-password.txt`).
   Panduan peningkatan ke sertifikat komersial (OV/Azure Trusted Signing): lihat SIGNING.md.
2. **Performa folder besar**: tampilan Detail sudah tervirtualisasi (hanya baris di dekat viewport
   yang dirender); virtualisasi grid/daftar/ubin/konten, antrean thumbnail berprioritas, dan cache
   metadata menyusul agar folder 10.000+ item tetap mulus.
3. **Aksesibilitas & pengujian**: label ARIA lengkap untuk menu/dialog, navigasi keyboard penuh di semua
   panel, serta tes otomatis (Vitest untuk logika + Playwright/CDP untuk alur utama) supaya rilis berikutnya
   lebih aman.
