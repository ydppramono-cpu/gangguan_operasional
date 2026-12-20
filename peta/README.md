# Peta Prasarana KAI (proyek Apps Script berdiri sendiri)

Peta interaktif jaringan rel: petak GAPEKA 2026, stasiun dan skema emplasemen, batas kecepatan, profil lintas,
kesehatan jalan rel (THI), kejadian gangguan 12 bulan, batas kabupaten/kota, serta lapisan luar
OpenRailwayMap, InaRISK BNPB, Badan Geologi, dan ESDM. Proyek ini terpisah dari web app dashboard
(keputusan pemilik 19 Des 2026) dan berbiaya Rp0.

## Isi folder

| Berkas | Isi |
|---|---|
| `src/00_Konfig.gs` | Versi, nama Script Properties, katalog lapisan luar |
| `src/01_Model.gs` | Fungsi murni: tab → jaringan, rantai km, posisi km, THI per petak, penempatan kejadian, paket GeoJSON |
| `src/02_Sumber.gs` | Baca Sheets/Drive (hanya baca), cache gzip di CacheService |
| `src/03_Api.gs` | `doGet`, `apiKonfig`, `apiPeta(bagian)`, `apiEmplasemen(id)`, `apiUbin(id, q)` proksi ubin (masukan daftar tertutup) |
| `src/04_Editor.gs` | Fungsi pemilik: `segarkanPeta`, `sinkronFasilitasOsm`, `ujiLapisanLuar`, `cekPengaturan` |
| `src/11_SeedReferensi.gs` | Kurasi letak depo yang tidak berada di stasiun kodenya sendiri (bersumber) |
| `src/10_SeedGeometri.gs` | Dibangkitkan `tools/siapkan_geometri.py`: rel & petak OSM, koordinat stasiun, batas kab/kota |
| `src/Index.html`, `Css.html`, `Js.*.html` | Tampilan: MapLibre GL 5.24.1, IBM Plex Sans/Mono, tanpa kerangka kerja |
| `data/contoh_*.json` | Data contoh repo: prasarana blok I-3-S2 dan II-2-S1; THI dan kejadian **sintetis** |
| `tools/` | `xlsx_ke_tab.py`, `bangun_paket.js`, `rakit.js` (lokal, pratinjau, paket tempel), `contoh_sintetis.py` |
| `tests/` | `qc.js` (QC lengkap), `test_model.js` (fungsi murni), `qc_data.js` (mutu data paket), `tangkap.js` (Chromium: laci, kartu, lembar rincian, seluler) |

## Pasang di editor Apps Script

1. Buat proyek baru di script.google.com dengan akun pemilik data.
2. `npm run peta:pack` → folder `dist_peta/` berisi `Code.gs`, `SeedGeometri.gs`, `Index.html`, `appsscript.json`.
   Buat berkas dengan nama sama di editor dan tempel isinya (tampilkan `appsscript.json` lewat Project Settings).
3. Project Settings → Script Properties:

| Properti | Isi | Wajib |
|---|---|---|
| `PRASARANA_DB_ID` | id spreadsheet "GAPEKA 2026 – Basis Data Prasarana" | ya |
| `EMP_SVG_ID` | id berkas `emplasemen_svg.json` di Drive | untuk skema emplasemen |
| `THI_DB_ID` | id spreadsheet berisi tab `THI` (mis. "KAI \| THI Jalan Rel") | untuk lapisan THI |
| `GANGGUAN_DB_ID` | id spreadsheet berisi tab `Gangguan_Induk` | untuk lapisan kejadian |
| `REFERENSI_DB_ID` | id spreadsheet `KAI_Referensi_Turunan` (depo, JPL, resor) | untuk depo, JPL, resor |
| `LAPISAN_LUAR_JSON` | ubahan katalog lapisan luar, mis. `[{"id":"esdm-wiup","url":"https://…/MapServer/export"}]` | tidak |

   Nilai boleh id polos atau tautan lengkap. Bila `EMP_SVG_ID` kosong, server mencari berkas bernama
   `emplasemen_svg.json` yang dapat dibaca akun skrip.
4. Jalankan `cekPengaturan`, lalu `sinkronFasilitasOsm` (mengambil depo & balai yasa dari OpenStreetMap lewat Overpass,
   disimpan di Script Properties `FASILITAS_OSM_JSON_*`, lalu membangun ulang paket). Ulangi bila OSM diperbarui.
   Urutan sumber: lima cermin Overpass → Photon → Nominatim; semua gagal = data lama dipertahankan, peta tetap dibangun.
   Spreadsheet dibaca lewat SpreadsheetApp; bila izin token ditolak, otomatis lewat Sheets API (layanan lanjutan `Sheets`).
5. Jalankan `ujiLapisanLuar` untuk melihat layanan luar yang menjawab dari server (nama layanan InaRISK dicari otomatis
   di folder layanan; lapisan yang menolak CORS peramban dimuat lewat proksi server `apiUbin`).
6. Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).

Paket disimpan di cache 6 jam. Sesudah data prasarana, THI, atau kejadian diperbarui, jalankan `segarkanPeta`.

## Jalankan lokal

```bash
npm run peta:lokal                         # http://localhost:8787 dengan data contoh repo
node peta/tools/rakit.js lokal --paket /jalur/paket.json   # data asli (di luar repo)
```

Membangun paket data asli (simpan di luar repo, repo ini publik):

```bash
python3 -I peta/tools/xlsx_ke_tab.py prasarana.xlsx /luar/tab.json
node peta/tools/bangun_paket.js --tab /luar/tab.json --thi /luar/thi.json --gangguan /luar/gangguan.json \
     --emp /luar/emplasemen_svg.json --keluar /luar/paket.json
```

`thi.json` dan `gangguan.json` berbentuk `[[judul…], [nilai…]]` seperti `Range.getValues()` tab THI dan Gangguan_Induk.

## Uji

```bash
npm run peta:uji     # test_model.js + pratinjau data contoh + tangkapan Chromium (desktop 1440 dan seluler 400)
FONT_DIR=…/@fontsource node peta/tests/tangkap.js halaman.html keluar/   # dengan huruf IBM Plex asli
```

## Aturan data

1. Hanya membaca sumber. Tidak ada penulisan ke spreadsheet mana pun.
2. Rantai km: petak dalam satu blok Lembar GAPEKA dipisah menjadi rantai bersambung; km tidak pernah dibandingkan antar-rantai
   (Jakarta Kota–Bogor dan Bogor Paledang–Sukabumi sama-sama mulai dari km 0).
3. Petak laporan (THI, kejadian) yang melompati perhentian dipetakan ke semua petak GAPEKA di antaranya
   (CCR–PRK = CCR–CJE + CJE–PRK).
4. THI: semua baris petak bulan terakhir dipertahankan (beda UPT, jalur hulu/hilir); nilai gabungan rata-rata tertimbang panjang.
   Sel kosong = tidak tercatat, bukan 0.
5. Kejadian: km laporan dipakai bila di dalam rentang petak ±0,5 km; selain itu tengah petak; selain itu stasiun.
6. Garis lurus antarstasiun hanya bila geometri OSM petak tidak ada dan jarak udara ≤ 1,3 × jarak tertulis + 1,5 km.
7. Lapisan luar yang ubinnya gagal dimuat dimatikan otomatis di panel.

## Lisensi data

Rel dan petak: © kontributor OpenStreetMap, ODbL 1.0. Batas kabupaten/kota: geoBoundaries IDN ADM2 (sumber BPS, WFP,
OCHA ROAP), CC BY 3.0 IGO. Ubin OpenRailwayMap: CC-BY-SA 2.0. Peta dasar OpenFreeMap. Lapisan luar mengikuti
ketentuan pemiliknya (BNPB, Badan Geologi, ESDM) dan atribusinya tampil di panel.

## QC setiap ada kode atau data baru

```bash
npm run peta:qc                                         # data contoh repo
PETA_PAKET=/luar/paket.json FONT_DIR=… npm run peta:qc   # data asli
```

Langkah: ESLint → `test_model.js` → `qc_data.js` (titik di daratan Indonesia, JPL/kejadian ≤ 300 m dari garis petaknya,
depo ≤ 3 km dari stasiun induk kecuali kurasi bersumber, THI 0–100, tanpa teks catatan verifikasi di UI) → pratinjau →
`tangkap.js` (desktop 1440 px & seluler 400 px: galat konsol, teks meluap, kartu menutupi rel/laci, garis skema emplasemen).
Tangkapan layar di `/tmp/peta_qc`; periksa dengan mata sebelum rilis.

## Data referensi

| Lapisan | Sumber | Aturan penempatan |
|---|---|---|
| Depo kereta & lokomotif | tab `depo_ka_2025`, `duksar_lok_depo` (Buku Dukungan Sarana GAPEKA 2025) | bangunan depo OSM sejenis (kereta ≠ gerbong; lokomotif harus disebut) ≤ 3 km dari stasiun induk; selain itu kurasi `11_SeedReferensi.gs`; selain itu kompleks stasiun induk |
| Balai Yasa | OpenStreetMap (`sinkronFasilitasOsm`) | titik/area OSM bernama "Balai Yasa" |
| JPL | tab `jpl` | nama stasiun petak → kode; km harus di rentang petak ±0,5 km, atau (satu ujung dikenal) di petak yang berujung di stasiun itu; selain itu tidak digambar |
| Resor JR | tab `resor_meta`, `resor_petak` (dua arah), `resor_stasiun` | warna petak per resor; ujung beda resor = batas, tidak diwarnai satu resor |
| Koordinat stasiun | master (`10_SeedGeometri.gs`) | tab `stasiun_koordinat` hanya dibandingkan (selisih > 1 km dicatat di `segarkanPeta`) |

## Lapisan bencana (v1.2.0)
Banjir: GloFAS `FloodHazard100y` (WMS publik). Longsor: NASA Global Landslide Susceptibility (MapServer). Gempa: USGS ComCat M5+ sejak 1976
(GeoJSON, dimuat saat dinyalakan). Semua dimuat langsung oleh peramban; proksi server (`apiUbin`, `apiGempa`) hanya cadangan.
InaRISK (port 6443) tidak terjangkau dari server Google, jadi pencarian nama layanannya dilakukan di peramban.
