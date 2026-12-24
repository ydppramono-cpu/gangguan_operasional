# v5 — peta sebagai halaman utama

Rancangan disetujui pemilik 25 Desember 2026. Aplikasi produksi v3.38 (`src/`) tidak berubah sampai v5 diterima.

| Folder | Isi |
|---|---|
| `murni/` | Hitungan tanpa layanan Google dan tanpa tampilan: `kunci` (penghubung), `lokasi`, `wpka`, `laporan`, `gerbang` |
| `uji/` | Uji dengan data buatan: `npm run test:v5` |
| `alat/` | `periksa_mapping.js`: menjalankan modul pada snapshot asli di luar repo dan menulis daftar periksa |
| `tampilan/` | Kode purwarupa. Berkas data (`data.json`, `bulanan.json`, `ka.json`, `emp.json`) tidak disimpan di repo |

Aturan: yang tidak cocok masuk daftar periksa, tidak ditebak. Data asli tidak masuk repo.

## Data penghubung (25 Des 2026)
- `data/jpl_petak.csv`: letak 1.404 JPL; 1.389 terletak, 15 belum pasti (Bandar Lampung, dua lintas memakai km yang sama). Dibangkitkan `alat/urai_jpl.py`.
  Kolom petak di daftar JPL Divre IV tidak sebaris dengan km dan kabupaten, maka letaknya dibaca dari km.
- `data/petak_km.csv`: km di kedua ujung petak dari lembar GAPEKA 2026, berarah. Dipakai `lokasi.letak`: 3.034 kejadian terletak menurut km, 1.069 di tengah petak.
- `lokasi.bacaKm` membaca `28+700/800` sebagai 28,75. `parseKm` di v3.38 membacanya 98,05 (96 kejadian); produksi belum diubah.
- `data/stasiun_resor.csv`: 73 stasiun yang tidak ada di daftar resor; 6 punya resor, 67 di luar wilayah UPT Resor JR (dengan sumber).
- `koreksi_ka.csv` (di folder data, bukan di repo): 12 kejadian yang nomor KA-nya salah terbaca dari uraian.
- Nomor KA tanpa akhiran F dicocokkan ke KA fakultatif (3124 → 3124F). Nomor 1xxxx = KLB, 7xxx = PLB; keduanya tidak ada di GAPEKA.
