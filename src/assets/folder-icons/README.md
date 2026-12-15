# Folder Icons (custom assets)

Taruh 4 file ikon folder di folder ini, lalu hubungi asisten untuk
menghubungkannya ke kode (`FileIcon` di `src/icons.tsx` + pemakai di
`src/components/Content.tsx`) dan build ulang EXE.

| File (nama wajib)          | Dipakai untuk                                  |
| -------------------------- | ---------------------------------------------- |
| `folder-default.svg`       | Folder biasa (tanpa tag / tag lain)            |
| `tag-selesai.svg`          | Folder dengan tag **Selesai**                  |
| `tag-berjalan.svg`         | Folder dengan tag **Sedang Berjalan**          |
| `tag-belum.svg`            | Folder dengan tag **Belum Selesai**            |

Nama `selesai` / `berjalan` / `belum` adalah id tag di `src/meta.ts`.

## Format

- **Disarankan: SVG** (vektor, transparan). Satu file dipakai untuk semua
  skala tampilan (kecil 48px … ekstra besar 160px) dan tetap tajam.
- PNG boleh sebagai alternatif: **transparan, minimal 256×256**
  (disarankan 512×512), dan ganti ekstensi `.svg` menjadi `.png` pada
  nama file di atas. Semua ikon harus format yang sama.
- Kanvas **persegi** (square), background transparan, bentuk folder
  mengisi sekitar 85% lebar kanvas dan berada di tengah (ada padding
  transparan tipis di sekelilingnya) — mengikuti kanvas ikon folder
  bawaan (48×48).
- SVG hasil export: pastikan ada `viewBox`, tidak menanam gambar raster,
  dan teks logo diubah menjadi outline/path.

## Aturan pemilihan ikon (setelah dihubungkan ke kode)

- Folder dengan tag `selesai` / `berjalan` / `belum` memakai ikon
  tag-nya masing-masing (tag pertama yang dipakai bila ada beberapa).
- Folder tanpa tag tersebut memakai `folder-default`.
