# v5 — peta sebagai halaman utama

Rancangan disetujui pemilik 25 Desember 2026. Aplikasi produksi v3.38 (`src/`) tidak berubah sampai v5 diterima.

| Folder | Isi |
|---|---|
| `murni/` | Hitungan tanpa layanan Google dan tanpa tampilan: `kunci` (penghubung), `lokasi`, `wpka`, `laporan`, `gerbang`, `olah`, `armada` (Sarana dan Ekonomi KA) |
| `uji/` | Uji dengan data buatan: `npm run test:v5` |
| `alat/` | `periksa_mapping.js`: menjalankan modul pada snapshot asli di luar repo dan menulis daftar periksa |
| `gas/` | Server aplikasi web v5 (`00_Server.js`, `appsscript.json`); dirakit `alat/rakit_gas.js` menjadi 3 berkas editor GAS |
| `tampilan/` | Kode tampilan, sama untuk purwarupa dan aplikasi web. Berkas data (`data.json`, `bulanan.json`, `ka.json`, `emp.json`, `sarana.json`, `ekonomi.json`) tidak disimpan di repo |

Aturan: yang tidak cocok masuk daftar periksa, tidak ditebak. Data asli tidak masuk repo.

## Data penghubung (25 Des 2026)
- `data/jpl_petak.csv`: letak 1.404 JPL; semua sudah punya petak. 15 JPL Bandar Lampung dipastikan dari deret nomor JPL dan jarak antarperlintasan di OpenStreetMap (8 pasti, 7 perkiraan). Awalnya dibangkitkan `alat/urai_jpl.py`.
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

Lintas Garuntang – Sukamenanti – Tarahan ditera dengan 14 pasang JPL dan perlintasan OpenStreetMap (`TETAP` di `km_tambahan.py`): tanpa peneraan, km bergeser 150–210 m karena titik percabangan. Km 3+000 lintas utama dan km 0 cabang jatuh di titik yang sama (selisih ±15 m), dihitung dari pasangan yang terpisah.

## Aplikasi web v5 (GAS)
`snapshot v3 (core, narr, ref, rhikg, okp-copa, okp-hari; hanya dibaca) + data dasar v5 → murni/olah.js → hasil gzip di folder data dasar + cache → apiData(data | bulanan | sarana | ekonomi | emp | ka) → tampilan`

- Data dasar (`v5-dasar`, `v5-letak`, `v5-emp`, `v5-ka` `.b64`) berisi data asli: hanya di Drive, folder "KAI | v5 Data Dasar" di dalam folder Snapshot (terbatas dua akun).
- Rakit: `node v5/alat/rakit_gas.js <folder>`. Uji: `node v5/uji/uji_gas.js <paket> <core/narr/ref> <data dasar> [gambar]`.
- Pemasangan: tempel 3 berkas, jalankan `pasangV5` sekali (izin Google oleh pemilik). Pemicu 30 menit; hitung ulang hanya bila snapshot, data dasar, atau bulan berganti.
- Bulan laporan = bulan penuh terakhir. Akses `ANYONE_ANONYMOUS` (keputusan pemilik 25 Des 2026). Proyek ada di akun kedua pemilik.
- `koreksi_km.csv` (77 kejadian, di data dasar): km yang tidak cocok, diperkirakan dari uraian satu per satu beserta dasarnya.

## Tampilan v5.1 (25 Des 2026)
Mengikuti tampilan "Peta Prasarana KAI" (keputusan pemilik): menu gelap di kiri, saringan wilayah dan periode di atas, halaman pembuka Ringkasan. Menu: Ringkasan, Peta jaringan, Koridor, Prioritas, Sarana, Ekonomi KA, Batubara, Jadwal KA, Laporan, Data.

- Gaya ditulis di `tampilan/gaya.tw.css` (Tailwind CSS 4), dirakit `npm run v5:css` menjadi `gaya.css`. **Jangan menyunting `gaya.css`.** Aturan yang harus menang atas CSS MapLibre dan driver.js diletakkan di luar `@layer`.
- `tabel.js`: satu tabel untuk semua menu (cari, saring, urut, halaman, CSV). `dasar.js`: peta dasar. `ringkas.js`, `sarana.js`, `ekonomi.js`, `data.js`: satu berkas satu halaman, masing-masing punya `buka()`.
- Saringan `App.wil` dan `App.periode` diolah `hitung()`; `Panel.saring()` menggambar ulang menu yang sedang terbuka.
- Satu kejadian sarana dapat menyebut beberapa unit; dihitung pada tiap unit, tetapi jumlah kejadian dan menit tidak digandakan.

Peta dasar tanpa kunci dan tanpa biaya; atribusi wajib tetap tampil:

| Lapisan | Sumber | Lisensi |
|---|---|---|
| Standar, Jalan, nama tempat, jalur emplasemen | OpenFreeMap (ubin vektor) | data OpenStreetMap, ODbL |
| Relief dan medan 3D | Mapterhorn | data terbuka, lihat halaman atribusinya |
| Satelit | EOX Sentinel-2 cloudless **2016** | CC BY 4.0 (tahun lain nonkomersial, jangan dipakai) |

Tidak dipakai: ubin Esri (syarat lisensi) dan ubin OpenRailwayMap (dibatasi untuk aplikasi publik nonkomersial). Bila server peta dasar tidak terjangkau, daratan bawaan aplikasi dipakai; lapisan rel dan data tetap lengkap.
