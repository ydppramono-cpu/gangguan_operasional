# v5 — peta sebagai halaman utama

Rancangan disetujui pemilik 25 Desember 2026. Aplikasi produksi v3.38 (`src/`) tidak berubah sampai v5 diterima.

| Folder | Isi |
|---|---|
| `murni/` | Hitungan tanpa layanan Google dan tanpa tampilan: `kunci` (penghubung), `lokasi`, `wpka`, `laporan`, `gerbang` |
| `uji/` | Uji dengan data buatan: `npm run test:v5` |
| `alat/` | `periksa_mapping.js`: menjalankan modul pada snapshot asli di luar repo dan menulis daftar periksa |
| `tampilan/` | Kode purwarupa. Berkas data (`data.json`, `bulanan.json`, `ka.json`, `emp.json`) tidak disimpan di repo |

Aturan: yang tidak cocok masuk daftar periksa, tidak ditebak. Data asli tidak masuk repo.
