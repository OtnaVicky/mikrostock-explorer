# File Icons (custom assets)

Taruh file ikon jenis file di folder ini, lalu hubungi asisten untuk
menghubungkannya ke `FileIcon` (`src/icons.tsx`) dan build ulang EXE.

| File (nama wajib)   | Dipakai untuk                                      |
| ------------------- | -------------------------------------------------- |
| `file-pdf.svg`      | File `.pdf`                                        |
| `file-zip.svg`      | Arsip `.zip` / `.rar` / `.7z` (gaya WinRAR)        |

## Format

- **Disarankan: SVG** vektor transparan (satu file untuk semua skala
  tampilan 17px–160px, tetap tajam). PNG 512×512 transparan boleh
  sebagai alternatif — ganti ekstensi `.svg` menjadi `.png`, semua
  ikon harus format yang sama.
- Kanvas **persegi** (artboard 512×512), mode warna **RGB**,
  background transparan, ikon mengisi sekitar 85–90% kanvas dan
  berada di tengah (padding transparan tipis di sekelilingnya).
- Export Illustrator: Styling **Presentation Attributes**, Font **SVG**,
  Images **Embed**, Decimal **2**, **Minify** dicentang,
  Responsive boleh tetap tercentang.
- Teks pada logo diubah menjadi outline (Type → Create Outlines) dan
  efek diratakan (Object → Expand Appearance) sebelum export.

## Catatan perilaku

- Ikon PDF kustom dipakai di semua tempat ikon jenis file ditampilkan
  (daftar, ubin, konten, detail). Pratinjau halaman pertama PDF di
  tampilan ikon/grid tetap memakai renderer halaman pertama bawaan —
  beri tahu asisten bila ingin diganti ikon kustom sepenuhnya.
