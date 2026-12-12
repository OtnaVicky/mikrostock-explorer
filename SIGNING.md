# Code Signing — Panduan Peningkatan ke Sertifikat Komersial

## Status saat ini: aktif (self-signed)

Semua installer resmi yang terbit dari CI **sudah bertanda tangan** dengan sertifikat
self-signed **CN=OtnaVicky** (berlaku s.d. 2031):

- Sertifikat & kata sandi disimpan sebagai **Repository Secrets** `CSC_LINK` (base64 PFX) dan
  `CSC_KEY_PASSWORD` di repo ini.
- Salinan lokalnya ada di folder `signing/` (diabaikan git):
  `signing/mikrostock-selfsign.pfx` + kata sandi di `signing/cert-password.txt`.
  Sertifikat yang sama juga terpasang di *Current User → Personal* pada mesin ini.
- Verifikasi: `Get-AuthenticodeSignature` pada Setup hasil CI menunjukkan
  `Status=UnknownError` (artinya: **ada** tanda tangan, tetapi rantai penerbitnya tidak
  dikenal publik) dan `Signer=CN=OtnaVicky`.

Efeknya: integritas file terverifikasi dan identitas penerbit konsisten antar-rilis,
tetapi Windows masih menampilkan peringatan SmartScreen/UAC “Unknown publisher”
karena tidak ada CA publik yang menjamin identitas tersebut.

> **Tidak perlu perubahan kode apa pun** untuk beralih ke sertifikat komersial —
> cukup ganti nilai/dan konfigurasi CI seperti di bawah, lalu terbitkan rilis berikutnya.

---

## Jalur A (direkomendasikan): Azure Trusted Signing

Tanda tangan berbasis cloud dari Microsoft — kunci privat tidak pernah keluar dari
Microsoft, tidak perlu token fisik, dan terintegrasi langsung dengan electron-builder
(26+) melalui modul PowerShell `TrustedSigning`.

### Langkah Anda (sekali saja, ±15 menit + waktu verifikasi identitas)

1. Buat akun Azure di <https://portal.azure.com> (butuh kartu kredit; gratis untuk memulai).
2. Buat resource **Code Signing Account** (jenis *Trusted Signing*):
   - Subscription: langganan Anda.
   - Region: pilih yang terdekat (mis. **Southeast Asia**).
   - Nama akun: bebas, mis. `mse-signing`.
3. **Identity validation**: di halaman Code Signing Account → *Identity validation*,
   verifikasi sebagai *Individual* (dokumen identitas) atau *Organization* (dokumen bisnis).
   Microsoft memeriksa dalam beberapa jam–hari kerja.
4. Buat **Certificate profile** bertipe **Public Trust** (mis. nama `mse-public`),
   dengan nama penerbit persis seperti di dokumen legal Anda (mis. `Otna Vicky`).
5. Daftarkan aplikasi di **Microsoft Entra ID → App registrations → New registration**
   (nama bebas, mis. `mikrostock-explorer-ci`). Catat **Application (client) ID** dan
   **Directory (tenant) ID**. Buat *Client secret* baru (tab Certificates & secrets).
6. Pada Code Signing Account Anda → *Access control (IAM)* → *Add role assignment*:
   berikan peran **Trusted Signing Certificate Profile Signer** kepada app di atas
   (scope: resource Code Signing Account).
7. Di GitHub repo **Settings → Secrets and variables → Actions**:
   - *Secrets*: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_CLIENT_SECRET`.
   - *Variables*: 
     - `AZURE_CODE_SIGNING_ACCOUNT` = nama akun (langkah 2)
     - `AZURE_CERT_PROFILE` = nama profil (langkah 4)
     - `AZURE_SIGNING_ENDPOINT` = `https://<kode-region>.codesigning.azure.net/`
       (Southeast Asia = `sea`, East US = `eus`, West US 2 = `wus2`, North Europe = `neu`, West Europe = `weu`)
     - `AZURE_PUBLISHER_NAME` = nama persis pada sertifikat (langkah 4)
8. Beri tahu saya (“Azure sudah siap”) — saya verifikasi rilis berikutnya
   terbit dengan tanda tangan Azure (langkah *“Konfigurasi Azure Trusted Signing”*
   di workflow otomatis aktif bila ketiga secret di langkah 7 terisi).

Biaya indikatif: ±US$9,99 per profil sertifikat per bulan (di luar langganan Azure).

---

## Jalur B: sertifikat OV dari CA (PFX)

1. Beli sertifikat **OV Code Signing** dari CA mana pun (SSL.com, DigiCert, Sectigo,
   atau reseller lokal). Selesaikan verifikasi identitas bisnis/perorangan ke CA.
2. Terima berkas `.pfx` + kata sandinya dari CA.
3. Di GitHub *Settings → Secrets and variables → Actions*, ganti:
   - `CSC_LINK` = isi berkas `.pfx` dalam **base64**
     (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes('cert.pfx'))`)
   - `CSC_KEY_PASSWORD` = kata sandi PFX
4. Terbitkan rilis berikutnya — tidak ada perubahan kode maupun workflow.

Catatan: sertifikat **EV** modern wajib token hardware FIPS dan **tidak bisa**
diekspor sebagai PFX untuk dipakai CI; untuk EV di CI gunakan *cloud signing*
penyedia Anda (mis. SSL.com eSigner) atau Jalur A. Sertifikat OV (PFX) cukup untuk
menghilangkan status “tidak tepercaya”.

---

## Verifikasi setelah migrasi

```powershell
# Unduh aset rilis lalu periksa tanda tangannya
gh release download vX.Y.Z --pattern "*Setup*.exe" --dir "$env:TEMP\relcheck" --clobber
Get-AuthenticodeSignature "$env:TEMP\relcheck\<nama file Setup>.exe"
```

Hasil yang diharapkan setelah migrasi: `Status=Valid` dengan *Signer* sesuai
nama penerbit pada sertifikat komersial Anda. (Untuk self-signed saat ini hasilnya
`UnknownError` — tanda tangan ada, rantai belum tepercaya.)

## Hal yang tidak berubah

Auto-update, checksum `.blockmap`/`latest.yml`, isi aplikasi, dan alur rilis
(tag → CI) sama persis. Tanda tangan hanya menempel pada biner saat build,
dan electron-builder otomatis memberi *timestamp countersignature* (DigiCert)
agar tanda tangan tetap valid setelah sertifikat kedaluwarsa.
