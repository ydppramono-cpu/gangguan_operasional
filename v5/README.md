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

## Letak pin
Urutan alat bila data rel, stasiun, atau kejadian berubah (berkas rel OSM dan data asli di luar repo):

1. `titik_stasiun.py <rel.geojson> <ref.json> <calon_osm.json> v5/data/stasiun_titik.csv`
2. `rel_halus.py <rel.geojson> <ref.json> v5/data/petak_geometri.csv`
3. `km_tambahan.py <core.json>`, lalu ulangi langkah 2
4. `letak_titik.js <folder data> <folder keluaran>` → `titik.json`

Ketepatan terukur: 388 stasiun yang tidak pernah dikoreksi memakai km diletakkan ulang hanya dari km, meleset median 25 m dan 90% di bawah 93 m. Lima JPL Bekasi–Tambun berkoordinat lapangan (Badan Kebijakan Transportasi) meleset 43–101 m. JPL Divre III dan IV berjarak median 46 m dari perlintasan OSM terdekat; titik acak di petak yang sama 527 m.

`petak_geometri.csv` dan `stasiun_titik.csv` turunan data © kontributor OpenStreetMap, ODbL 1.0.
