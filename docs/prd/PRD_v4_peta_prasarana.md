# PRD Dashboard Gangguan Operasional v4.0: peta OpenRailwayMap interaktif terintegrasi Peta Prasarana GAPEKA 2026

| **Butir** | **Isi** |
|---|---|
| Produk | KAI | Dashboard Gangguan Operasional (web app Google Apps Script) |
| Versi berjalan | v3.37.1 (16 Des 2026) |
| Versi sasaran | v4.0.0 |
| Pemilik produk | Tim Pusdal/Operasi (pemilik repo ydppramono-cpu/gangguan_operasional) |
| Status dokumen | Draf 1, 19 Des 2026, menunggu persetujuan pemilik |
| Pembaca | Pengembang/vendor penerus, peninjau data, manajemen Pusdal |
| Bahasa | Bahasa Indonesia; istilah KAI dipakai apa adanya |

## 1. Ringkasan

Dashboard Gangguan Operasional adalah satu tempat untuk melihat gangguan perjalanan KA, kelambatan, kondisi prasarana (THI, WKP), kondisi sarana (RHI), pendapatan terdampak, okupansi, dan siklus KA batubara, langsung dari basis data Google Sheets yang diisi tim. Semua angka dapat ditelusuri ke tabel sumber, dan laporan PPT/PDF/Excel yang diunduh memakai model yang sama dengan layar.

v4.0 mengganti fondasi peta: dari peta koridor yang hanya mengenal koordinat stasiun dan geometri petak OSM menjadi **peta interaktif berbasis OpenRailwayMap yang terhubung ke Peta Prasarana GAPEKA 2026** (stasiun, titik km, petak, profil lintas, batas kecepatan, emplasemen dan skema jalur). Dengan itu, kejadian gangguan, nilai THI, kegiatan WKP, JPL dan okupansi dapat diletakkan di **km yang tepat** pada lintas, dibandingkan dengan kondisi prasarana di titik yang sama, dan dibuka sampai ke skema emplasemen.

## 2. Masalah

### 2.1 Masalah yang sudah diselesaikan v3.x (latar)
1. Data gangguan, kondisi prasarana dan sarana, pendapatan, dan batubara tersebar di puluhan spreadsheet dan PDF dengan format berbeda. Laporan bulanan disusun tangan dan angkanya tidak selalu sama antar-laporan.
2. Pengguna tidak dapat menelusuri angka ke baris sumbernya, sehingga diskusi bergeser ke "angka siapa yang benar".
3. Kejadian ganda lintas sumber (JASUM dan REKAP V2) terhitung dua kali.

### 2.2 Masalah yang menjadi alasan v4.0
1. **Lokasi kejadian hanya sampai tingkat petak atau stasiun.** Peta v3.30 memakai koordinat stasiun dan geometri petak OSM. Km letak, lengkung, tanjakan, batas kecepatan dan emplasemen dari Lembar GAPEKA tidak ada di peta, sehingga pertanyaan "apa yang ada di Km 34+000" tidak dapat dijawab dari dashboard.
2. **Kondisi prasarana dan kejadian tidak bertemu di satu tempat.** Analisis lintas KA Pangrango (16 Des 2026) memperlihatkan risikonya: petak Cicurug–Parungkuda tercatat dengan dua baris THI (UPT 1.18 sepanjang 7.685 m dan UPT 1.19 sepanjang 100 m). Drainase baris 7.685 m bernilai 10, 0, 0 pada September sampai November, sebulan sebelum longsor Km 34+000. Analisis awal hanya membaca baris 100 m dan melewatkan tanda itu. Tanpa rujukan km dan panjang per baris, kesalahan seperti ini mudah terulang.
3. **Peta Prasarana GAPEKA 2026 berdiri sebagai aplikasi terpisah** (proyek GAS kedua, 18 Des 2026) dengan basis data, palet, dan cara akses sendiri. Pengguna harus berpindah aplikasi dan menyamakan kode stasiun sendiri.
4. **Peta belum bisa dipakai di lapangan untuk operasi harian.** Belum ada lapisan batas kecepatan, profil lintas, atau skema emplasemen yang dapat dikaitkan dengan kejadian, WKP dan JPL.

## 3. Manfaat dan ukuran keberhasilan

| **Manfaat** | **Ukuran** | **Sasaran v4.0** | **Cara mengukur** |
|---|---|---|---|
| Lokasi kejadian lebih tepat | Porsi kejadian 2026 yang dapat diletakkan pada km lintas | Diukur saat rilis; sasaran ditetapkan setelah angka dasar ada | Diagnostik tab `Lokasi_km` |
| Kondisi prasarana terbaca bersama kejadian | Kejadian prasarana/alam yang menampilkan THI, WKP, batas kecepatan dan profil di titik yang sama | 100% kejadian ber-km | Uji interaksi peta |
| Satu aplikasi | Fitur Peta Prasarana yang tersedia di dashboard | Semua lapisan v2 tersedia | Daftar periksa FR-P |
| Kebenaran angka | Angka UI tanpa sumber tercatat | 0 | `peninjau-data`, `sumber_tabel.json` |
| Paritas laporan | Selisih angka layar vs PPT | 0 | `KAIReport.build` sama dengan layar |
| Biaya | Biaya lisensi dan layanan | Rp0 | Tagihan nol |
| Kinerja | Waktu buka halaman peta pada perangkat kantor | Diukur di produksi (`KAI.perf`) sebelum sasaran ditetapkan | Kartu "Waktu muat di perangkat ini" |

## 4. Pengguna

| **Pengguna** | **Kebutuhan utama** | **Menu yang paling dipakai** |
|---|---|---|
| Pusdal pusat | Gambaran nasional, peringkat Daop/Divre, laporan bulanan | Ringkasan, Kelambatan, Unduh |
| Pusdalopka Daop/Divre | Kejadian di wilayahnya, petak berulang, tindak lanjut | Wilayah & koridor, Telusuri, Peta |
| Jalan Rel dan Jembatan, UPT Resor JR | THI per petak, WKP program vs realisasi, titik rawan | Wilayah & koridor, Peta (lapisan THI/WKP/profil) |
| Sarana | RHI lokomotif, kereta, gerbong; sarana berulang | Armada |
| Angkutan batubara | Siklus rangkaian, WTT, OTP, penyebab | Batubara |
| Komersial | Pendapatan terdampak, okupansi, pola operasi | Pendapatan |
| Manajemen | Masalah utama, tren, rekomendasi | Ringkasan, unduhan PPT |

Akses web app terbuka (ANYONE_ANONYMOUS, keputusan pemilik). Tidak ada login atau peran di dalam aplikasi; fungsi yang mengubah data hanya dijalankan pemilik dari editor GAS.

## 5. Ruang lingkup

### 5.1 Termasuk v4.0
1. Peta interaktif MapLibre dengan basemap OpenFreeMap dan ubin raster OpenRailwayMap (gaya standard, maxspeed, electrification), sebagai satu komponen peta yang dipakai semua menu.
2. Pembacaan basis data Peta Prasarana GAPEKA 2026 (hanya baca) ke dalam sinkron web app.
3. Rujukan linear km: setiap kejadian, baris THI, WKP, JPL dan perhentian dipetakan ke lintas dan km bila datanya cukup; bila tidak, ditandai "lokasi tingkat petak".
4. Lapisan peta: lintas dan petak, stasiun, titik km, batas kecepatan, profil (tanjakan/lengkung), emplasemen, kejadian, THI, WKP, JPL, okupansi per petak.
5. Panel samping (detail titik/petak/stasiun) dan skema emplasemen (SVG dari Lembar GAPEKA).
6. Profil lintas memanjang: grafik km di sumbu datar dengan pita THI, WKP, batas kecepatan, profil, dan kejadian.
7. Pemindahan Peta Prasarana ke sistem desain dashboard (navy + oranye sinyal, IBM Plex Sans).
8. Ekspor: tangkapan peta ke PPT, tabel titik ke Excel/CSV.
9. Pengujian baru: uji data prasarana, uji rujukan km, uji interaksi peta, acuan visual menu peta.

### 5.2 Tidak termasuk (non-goals)
- Pelacakan posisi KA waktu nyata.
- Penyuntingan data prasarana dari web app (koreksi tetap di spreadsheet dan alat ekstraksi).
- Selisih atau efek GAPEKA 2025 → 2026 (keduanya dianalisis masing-masing).
- Tafsiran singkatan di Lembar GAPEKA yang belum dibakukan (hu/hi, B-xxxx, tanda *).
- Login per pengguna atau pembatasan per Daop.
- Server ubin sendiri.

### 5.3 Anti-goals (gagal walau "berjalan")
- Peta yang tampil meyakinkan tetapi meletakkan kejadian di km tebakan tanpa label.
- Angka di peta yang berbeda dari angka di tabel atau PPT untuk saringan yang sama.
- Satu baris sumber dipilih diam-diam ketika ada beberapa baris untuk satu petak (pelajaran CCR–PRK).
- Biaya berlangganan atau kunci API berbayar.
- Tampilan menu yang sudah disetujui berubah tanpa permintaan pemilik.

## 6. Keputusan yang sudah diambil

| **Tanggal** | **Keputusan** | **Akibat untuk v4.0** |
|---|---|---|
| 17 Nov 2026 | Akses web app ANYONE_ANONYMOUS | Data pribadi tidak dikirim ke browser; fungsi tulis hanya dari editor |
| 19 Nov 2026 | Arsitektur alternatif B: Sheets + GAS + BigQuery sandbox, Rp0 | v4.0 tetap di GAS; tanpa server tambahan |
| 19 Nov 2026 | Nama petugas di uraian kejadian boleh tampil; tanggal uji berkala sarana tidak dipakai | Tetap |
| 24–25 Nov 2026 | Kelas kejadian kosong diturunkan dengan tanda * + keyakinan; RHI resmi saja | Lapisan kejadian memakai kelas yang sama |
| 1 Des 2026 | Basis data per domain + registri; peta MapLibre + OpenFreeMap + ubin OpenRailwayMap (atribusi wajib) | Dasar peta v4.0; Peta Prasarana didaftarkan di registri |
| 1 Des 2026 | GAPEKA 2025 dan 2026 dianalisis masing-masing dengan satu switch global | Data prasarana 2026 hanya dipakai saat switch = 2026; 2025 memakai lintas_lembar_2025 |
| 9 Des 2026 | Satu sumber kode (GitHub) dan kunci tampilan | Semua perubahan lewat repo, acuan visual baru disetujui pemilik |
| 10 Des 2026 | Audit data ganda; KPI siklus satu sumber; okupansi & COPA | Lapisan okupansi peta memakai `OKUP_PETAK` |
| 16 Des 2026 | Pembaruan WKP otomatis dari REKAP WINDOW TIME | Lapisan WKP selalu segar ≤ 6 jam |
| 18 Des 2026 | Basis Data Prasarana GAPEKA 2026 v2 (audit integritas lulus; temuan ditandai, tidak disembunyikan) | Sumber lapisan prasarana; status_qa ikut ditampilkan |
| 19 Des 2026 | v4.0 = peta OpenRailwayMap interaktif terintegrasi Peta Prasarana GAPEKA | Dokumen ini |

Catatan konsistensi: `docs/KONTRAK_DATA.md` bagian 8 masih menulis ubin OpenRailwayMap tidak dipakai. Keputusan 1 Des 2026 (v3.30) menggantikannya; bagian itu diperbarui pada rilis v4.0.

## 7. Stack teknologi

| **Lapisan** | **Teknologi** | **Versi/ketentuan** | **Catatan** |
|---|---|---|---|
| Penyimpanan input | Google Sheets | Basis data per domain + registri | Tab milik tim tidak diubah alat |
| Arsip | Google Drive | csv.gz, snapshot gzip | Folder `02_DB_Database/*`, `99_Cadangan` |
| Server | Google Apps Script V8 | `src/NN_*.gs`, gaya ES5 `var/function` | Satu pintu API di `06_Api.gs` |
| Cache | CacheService + snapshot Drive | Sinkron `runSync_` tiap 15 menit | `CONFIG.SCHEMA` naik bila bentuk snapshot berubah |
| Gudang analitik | BigQuery sandbox (`platform/`) | `kai_raw`, `kai`, `kai_snap`, `kai_agg`, rumus `40_rumus.sql` | Opsional untuk web app; dipakai DBeaver |
| Tampilan | HtmlService + Alpine.js | `Index.html` + parsial `Css./Ui./Js./View./Part.*` | Pustaka CDN versi pasti |
| Grafik | Apache ECharts 5.6 | `Js.Charts` `frame()`, `clickMenu` | `aria` + pola arsir opsional |
| Tabel | Tabulator | `responsiveLayout: 'collapse'` < 640 px | |
| Peta | MapLibre GL 5 | Dimuat saat perlu (`Js.Peta`, `x-railmap`) | Gagal WebGL → peta vektor ECharts |
| Basemap | OpenFreeMap positron | Gratis, tanpa kunci | Gagal → latar polos |
| Ubin rel | OpenRailwayMap raster | `https://tiles.openrailwaymap.org/{style}/{z}/{x}/{y}.png`, gaya standard, maxspeed, electrification | Lisensi CC-BY-SA 2.0; atribusi wajib; aplikasi publik gratis tanpa registrasi |
| Data prasarana | Spreadsheet "GAPEKA 2026 – Basis Data Prasarana" v2 + `emplasemen_svg.json` | Script Property baru `PRASARANA_DB_ID`, `EMP_SVG_ID` | Hanya baca |
| Laporan | pptxgenjs, jsPDF/SheetJS di browser (`Js.Report`, `Js.Export`) | Model sama dengan layar | |
| Alat data | Python 3 (`tools/`), Node (`tests/`) | Seed dan CSV dibangkitkan, tidak disunting tangan | |
| Uji | Node + Chromium (Playwright) emulator, ESLint, Python | `npm run check`, `test:*` | Data sintetis dari seed repo |
| Kode | GitHub publik + `npm run pack` → editor GAS | Tanpa rahasia; ID di Script Properties | |

## 8. Arsitektur sasaran

```
Lembar GAPEKA 2026 (PDF) ──tools prasarana──► Spreadsheet Basis Data Prasarana v2 ──┐
                                               + emplasemen_svg.json (Drive)         │ hanya baca
Sheets tim (Gangguan_Induk, THI, WKP, RHI, ...) ──────────────────────────────────────┤
DB Batubara, Okupansi & COPA, GAPEKA 2025/2026 ───────────────────────────────────────┤
                                                                                       ▼
                         GAS web app: runSync_ (15 menit)
                         ├─ 15_Kondisi, 28_Batubara, 38_Okupansi, 39_WkpOtomatis (yang ada)
                         ├─ 40_Prasarana.gs  (BARU: Prs.sync → snapshot bagian 'prs')
                         └─ 41_Lokasi.gs     (BARU: rujukan km murni, Lok.posisi)
                                   │ snapshot gzip Drive + CacheService
                                   ▼
                         06_Api.gs: apiPrasaranaPart(nama), apiEmplasemen(id)  (daftar tertutup)
                                   ▼
                         Browser: Js.Peta (MapLibre) + Js.Lokasi + Part.PetaPanel + Part.ProfilLintas
                         Lapisan: ORM raster · lintas/petak · km · batas kecepatan · profil
                                  · emplasemen · kejadian · THI · WKP · JPL · okupansi
```

Pilihan integrasi (perlu persetujuan, lihat 18.1):

| **Pendekatan** | **Cara** | **Untung** | **Rugi** |
|---|---|---|---|
| A. Baca basis data (disarankan) | Web app membaca spreadsheet prasarana lewat Script Property; kode peta prasarana dipindahkan ke modul dashboard | Satu aplikasi, satu sistem desain, satu sinkron, angka bisa diuji bersama | Kerja pemindahan kode; ukuran snapshot bertambah |
| B. Sematkan aplikasi prasarana | Iframe ke web app Peta Prasarana dengan parameter lokasi | Cepat | Dua aplikasi tetap dipelihara, dua palet, tidak bisa menautkan kejadian ke km |
| C. Satukan lewat BigQuery | Tabel prasarana masuk `kai_raw`/`kai_snap`, web app membaca via BigQuery | Kueri spasial berat bisa di SQL | Bergantung BigQuery aktif; tabel kedaluwarsa 60 hari |

## 9. Alur kerja

### 9.1 Data masuk dan sinkron (berjalan)
1. Tim mengisi tab Sheets; alat bulanan memuat THI, RHI, Passenger, Freight, KELKA, JASUM (atas permintaan pemilik) ke tab/berkas tujuan menurut registri, dengan cadangan lebih dulu.
2. `runSync_` tiap 15 menit membaca semua sumber yang berubah, menjalankan `02_Transform` (normalisasi, kelas, data ganda), membangun snapshot per bagian, menulis Diagnostik.
3. Penjaga: baris sumber turun > 20% dari sinkron sebelumnya → snapshot lama dipakai, alasan dicatat.
4. WKP: `wkpTerjadwal_` tiap 6 jam menyalin baris baru/berubah dari REKAP WINDOW TIME ke tab WKP (A:T), U:AB tidak disentuh.

### 9.2 Data prasarana (baru)
1. Pemilik memperbarui Basis Data Prasarana dengan alat ekstraksi Lembar GAPEKA (di luar web app), lalu `audit_integritas` diperiksa.
2. Pemilik mengisi Script Property `PRASARANA_DB_ID` dan `EMP_SVG_ID`, lalu menjalankan `syncPrasaranaNow` dari editor.
3. `Prs.sync` membaca tab stasiun, titik_km, petak, profil_segmen, batas_kecepatan, tinggi_profil, catatan_titik, emplasemen, emplasemen_jalur, log_validasi; memeriksa kunci dan relasi; menolak bila audit_integritas berisi gagal; menyimpan snapshot `prs`.
4. Koordinat dan geometri rel: `sinkronOsm()` dan `rutePetak()` (dari proyek prasarana, dipindahkan ke `42_PrasaranaOsm.gs`) dijalankan pemilik dari editor; hasil disimpan di tab `osm_stasiun` dan `petak_geom`. Stasiun tanpa koordinat OSM memakai `koordinat_manual`, bila kosong ditempatkan dengan interpolasi km dan diberi label "perkiraan".
5. `Lok.posisi` menghitung untuk setiap kejadian/THI/WKP/JPL: lintas, km, sumber penempatan (`km tertulis`, `petak`, `stasiun`, `tidak dapat ditempatkan`).

### 9.3 Alur pengguna: umum ke rinci
```
Ringkasan ── klik Daop di grafik ──► "Saring semua menu" ──► Wilayah & koridor
   └─► Peta: lintas disorot, kejadian sebagai titik pada km
         └─► klik petak ─► panel: THI per baris (panjang, UPT), WKP program vs realisasi,
                             batas kecepatan, profil, kejadian 12 bulan, JPL
               └─► "Profil lintas" ─► grafik memanjang km dengan semua pita
               └─► klik stasiun ─► skema emplasemen (SVG) + jalur + kejadian di emplasemen
               └─► "Buka rincian" ─► Telusuri (tabel kejadian tersaring) ─► unduh
```

### 9.4 Alur rilis (berjalan)
`git pull --rebase` → naikkan `CONFIG.APP_VERSION` dan `package.json` → catatan rilis `knowledge/rilis/` → `npm run check` + semua uji + `test:visual` → commit + push → `npm run pack` → `tools/versi_terpasang.txt` → commit + push → unggah `dist/` ke Drive `04_CODE/GAS_tempel_vX.Y.Z` → pemilik menempel ke editor GAS → Deploy versi baru.

## 10. Tampilan

### 10.1 Navigasi (berjalan)

| **Ruang kerja** | **Halaman** | **Pertanyaan yang dijawab** |
|---|---|---|
| Ringkasan | Eksekutif; Tren & pola | Apa yang paling berubah bulan ini dan mengapa |
| Kelambatan | Kelambatan Daop/Divre (+ Profil daerah prioritas) | Daop/Divre mana paling banyak dan paling lama |
| Jaringan & prasarana | Wilayah & koridor; Perlintasan & JPL; **Peta prasarana (baru)** | Di mana kejadian terkumpul dan bagaimana kondisi jalannya |
| Armada | Sarana & armada | Sarana mana berulang, bagaimana RHI-nya |
| Pendapatan | Pendapatan terekspos; Manfaat per KA; Okupansi; Pola operasi | Berapa pendapatan terdampak, KA mana layak dipertahankan |
| Telusuri | Telusuri kejadian; KA jalan/batal | Baris apa saja di balik angka |
| Batubara | Ringkasan; Hari ini; Capaian; Penyebab; Trainset | Siklus rangkaian vs SOP dan GAPEKA |
| Lainnya | Unduh; Metodologi; Bantuan | Laporan, aturan, panduan |

Bilah konteks global: periode, wilayah, pembanding, saringan lanjut, switch GAPEKA 2025/2026 di pojok kanan atas.

### 10.2 Halaman Peta prasarana (baru)
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Bilah konteks: Periode · Wilayah · GAPEKA 2026 ▾ · Cari stasiun/petak/km      │
├───────────────┬──────────────────────────────────────────┬───────────────────┤
│ Lapisan       │                                          │ Panel detail      │
│ ☑ Rel (ORM)   │        PETA (MapLibre)                   │ Petak CCR–PRK     │
│ ☐ Batas kec.  │   basemap OpenFreeMap + ubin ORM         │ 7,7 km · UPT 1.18 │
│ ☐ Listrik     │   titik kejadian pada km                 │ THI per baris     │
│ ☑ Kejadian    │   petak berwarna THI                     │ WKP prog/realisasi│
│ ☑ THI         │   ikon JPL, emplasemen                   │ Batas kecepatan   │
│ ☐ WKP         │                                          │ Kejadian 12 bulan │
│ ☐ JPL         │   [layar penuh] [seluruh koridor] [+/-]  │ [Profil lintas]   │
│ ☐ Okupansi    │                                          │ [Buka rincian]    │
├───────────────┴──────────────────────────────────────────┴───────────────────┤
│ Profil lintas (lipat): km →  pita THI · WKP · batas kecepatan · tanjakan ·    │
│ kejadian · JPL · emplasemen                                                   │
└──────────────────────────────────────────────────────────────────────────────┘
Atribusi: © kontributor OpenStreetMap · Style CC-BY-SA 2.0 OpenRailwayMap · OpenFreeMap
```
Pada 400 px: panel lapisan menjadi lembar bawah, panel detail menjadi lembar geser, profil lintas di bawah peta.

### 10.3 Sistem desain
- Token di `Css.Tokens`: spasi 4-pt `--sp-0..7`, huruf `--fs-xs..2xl` + `--fs-kpi`, radius `--r-sm/md/lg`. px lepas untuk padding, margin, gap, font-size dan radius dilarang (`normalisasi_css.py --cek`).
- Identitas Pusdal: IBM Plex Sans dengan angka tabular, navy + oranye sinyal, kartu datar bergaris rambut tanpa bayangan, ubin KPI bergaris status kiri.
- Palet Peta Prasarana (abu + bata `#C8553D`) diganti token dashboard. Warna status THI dan RHI memakai skala yang sama dengan menu lain.
- Teks UI: satuan ditulis lengkap (jam, menit, ton, kejadian, kegiatan, juta, miliar), tahun 4 digit, tanpa singkatan baru, tanpa tanda pisah panjang sebagai penyambung kalimat.

## 11. Persyaratan fungsional

### 11.1 Peta (FR-P)

| **Kode** | **Persyaratan** | **Kriteria terima** |
|---|---|---|
| FR-P1 | Satu komponen peta dipakai semua menu peta | Wilayah, Perlintasan, Rute okupansi, Batubara, Peta prasarana memakai `x-railmap` yang sama |
| FR-P2 | Ubin OpenRailwayMap gaya standard, maxspeed, electrification dapat dinyalakan per lapisan | Saklar lapisan bekerja; atribusi ORM dan OSM selalu tampil saat ubin aktif |
| FR-P3 | Lintas dan petak dari Basis Data Prasarana menurut versi GAPEKA aktif | Switch 2026 → lintas 2026; 2025 → `lintas_lembar_2025`; tidak ada campuran |
| FR-P4 | Titik km dapat dicari ("Km 34+000 Cicurug") | Hasil membawa peta ke titik dan membuka panel |
| FR-P5 | Kejadian diletakkan di km bila tertulis, di tengah petak bila hanya petak, di stasiun bila hanya stasiun | Setiap titik menampilkan sumber penempatan; tidak ada titik tanpa label sumber |
| FR-P6 | Petak berwarna menurut THI bulan terpilih, dengan semua baris sumber | Petak dengan beberapa baris (beda UPT/jalur) menampilkan tiap baris dan panjangnya; nilai gabungan rata-rata tertimbang panjang berlabel |
| FR-P7 | Lapisan WKP: program vs realisasi (frekuensi dan durasi) per petak | Angka sama dengan halaman Wilayah untuk saringan sama |
| FR-P8 | Lapisan batas kecepatan dan profil dari tab batas_kecepatan, profil_segmen, tinggi_profil | Baris berstatus perlu_cek ditampilkan dengan tanda |
| FR-P9 | Skema emplasemen SVG per stasiun | Skema `status_qa` ≠ ok diberi tanda "perlu cek" dan alasan |
| FR-P10 | Profil lintas memanjang | Pita THI, WKP, batas kecepatan, tanjakan, kejadian, JPL pada km yang sama; klik pita membuka panel |
| FR-P11 | Klik seragam | Klik grafik/peta: "Saring semua menu" dan "Buka rincian" seperti `clickMenu` |
| FR-P12 | Cadangan | WebGL/CDN gagal → peta vektor ECharts; basemap gagal → latar polos, lapisan data tetap |
| FR-P13 | Ekspor | Tangkapan peta + legenda + atribusi ke PPT; daftar titik ke Excel/CSV |

### 11.2 Server (FR-S)

| **Kode** | **Persyaratan** | **Kriteria terima** |
|---|---|---|
| FR-S1 | `Prs.sync` membaca Basis Data Prasarana hanya baca | Tidak ada pemanggilan tulis ke spreadsheet prasarana (uji akses) |
| FR-S2 | Validasi kunci dan relasi saat sinkron | PK unik, FK tanpa yatim; gagal → snapshot lama dipakai, alasan di Diagnostik |
| FR-S3 | `apiPrasaranaPart(nama)` daftar tertutup | Nama di luar daftar → `{ok:false}`; `PRASARANA_DB_ID` kosong → `{ok:true, empty:true}` |
| FR-S4 | `41_Lokasi.gs` murni | Dapat diuji di Node tanpa layanan Google |
| FR-S5 | Diagnostik tab `Lokasi_km` | Daftar kejadian yang tidak dapat ditempatkan beserta alasan |
| FR-S6 | Fungsi editor `syncPrasaranaNow`, `sinkronOsm`, `rutePetak` memanggil `pemilik_()` | Tercantum di daftar ADMIN `test_akses.js` |

### 11.3 Fitur berjalan yang harus tetap (regresi)
Ringkasan 3 sorotan dan pita temuan; Kelambatan sama dengan slide PPT; Telusuri; KA jalan/batal; Armada dan RHI 5 status; Pendapatan, Okupansi, Pola operasi; Batubara 5 halaman dan unduhan; Unduh PPT/PDF/Excel; Metodologi; Bantuan (tur, glosarium, FAQ); switch GAPEKA global; WKP otomatis.

## 12. Output

| **Output** | **Isi** | **Sumber model** | **Pembaca** |
|---|---|---|---|
| Halaman web | Semua menu dan peta | Snapshot + `Js.*` | Semua |
| Laporan gangguan PPT/PDF | Format A (satu Daop/Divre) dan B (nasional) | `KAIReport.build` | Pusdal, manajemen |
| Laporan Batubara | Ringkas eksekutif dan Analisis lengkap; PPT, PDF, Excel, CSV siklus | `KAIBbReport` | Angkutan batubara |
| Ekspor tabel | Excel/CSV dari Telusuri, peta, dan tabel lain | `Js.Export` | Analis |
| Diagnostik | Spreadsheet mutu data, kejadian ganda, lokasi km, KA belum cocok GAPEKA | `30_Diagnostik.gs` | Pemilik, peninjau data |
| BigQuery | `kai_*` dan rumus R4, R6, R14 kasar, R27, R38 | `platform/` | DBeaver, analis |
| Cermin CSV | `05_DBEAVER_Mirror_CSV` | `mirrorCsv` | Analis luring |

## 13. Aturan data

### 13.1 Aturan umum
1. Tidak mengarang data. Angka berasal dari tabel di `db/schema/sumber_tabel.json` atau `db/csv/_manifest.csv`. Data tidak ada → "tidak tercatat" atau "–". Perkiraan wajib berlabel "perkiraan".
2. Seed dan CSV dibangkitkan alat (`src/1x_Seed*.gs`, `src/2x_Seed*.gs`, `db/csv/*`); ubah skrip di `tools/`.
3. Tab milik tim tidak diubah (Gangguan_Induk, THI, RHI, WKP, Passenger, Freight, Hambatan_Jasum). Pengecualian yang disetujui: WKP otomatis menulis A:T dengan cadangan. JASUM hanya diperbarui atas permintaan pemilik.
4. Baris 1 = judul kolom, tanpa sel gabungan; judul = nama di `sumber_tabel.json`.
5. Tanpa rahasia di repo; ID di Script Properties.
6. Masukan browser divalidasi server dengan daftar tertutup.

### 13.2 Lima kunci penghubung (+ satu baru)

| **Kunci** | **Bentuk baku** | **Normalisasi** |
|---|---|---|
| Kode stasiun | `KAC` | huruf besar, tanpa spasi; kode kembar `KODE@wilayah` |
| Petak | `A-B` | urutan sesuai sumber |
| Nomor KA | `7`, `7A` | tanpa spasi |
| Nomor sarana | `K100213` | huruf besar, tanpa spasi |
| Kode UPT Resor JR | `4.22`, `II.3` | angka Arab/Romawi + titik |
| **Km lintas (baru)** | `lintas_id` + km desimal | dari `titik_km` Lembar GAPEKA; km berganti basis ditandai, tidak dihitung selisihnya |

Stasiun prasarana tanpa kode pasti memakai kunci `X-<lembar>-<NAMA>` dan tidak digabung ke master stasiun sebelum ada kode resmi.

### 13.3 Aturan kejadian
- Kelas: kategori dulu, lalu awalan subgangguan (operasional, sarana, alam, prasarana). Kategori dan subgangguan kosong → kelas diturunkan dengan tanda * dan keyakinan.
- Kejadian ganda: JASUM vs REKAP V2 dengan tanggal dan wilayah sama, jam ±60 menit, KA sama atau km ±2 km dihitung sekali; baris V2 dipertahankan.
- Menit kosong ditandai "Menit kosong" (data lama "Menit 0 atau kosong").

### 13.4 Aturan kondisi
- THI: indeks > 100 dianggap rusak. Tingkat resor tidak dihitung dari petak. **Satu petak dapat memiliki beberapa baris (beda UPT, jalur hulu/hilir, emplasemen); semua baris ditampilkan dengan panjang mSp, gabungan = rata-rata tertimbang panjang berlabel.**
- WKP: baris sumber berisi persis sama (SHA-256) dihitung sekali; program vs realisasi menurut kolom sumber.
- RHI: HEALTHY ≥ 85, MONITOR 70–85, DECLINING 55–70, POOR < 55, CRITICAL; kereta/gerbong hanya RHI resmi, unit tanpa RHI = "RHI tidak tercatat".

### 13.5 Aturan lokasi (baru)
1. Urutan penempatan: km tertulis di kejadian → km dari JPL bernomor → tengah petak → stasiun → tidak ditempatkan.
2. Km di luar rentang petak ± 0,5 km → tidak dipakai, dicatat di Diagnostik.
3. Koordinat: OSM (`osm_stasiun`) → `koordinat_manual` → interpolasi km di geometri petak ("perkiraan").
4. Petak yang `jarak tertulis ≠ selisih km` (29 petak di audit v2) diberi tanda di panel; km tetap dari `titik_km`.
5. Data prasarana berstatus `perlu_cek` tampil dengan tanda, tidak disembunyikan.

### 13.6 Aturan GAPEKA
GAPEKA 2025 (1 Feb 2025) dan 2026 (1 Des 2026) dianalisis masing-masing. Bawaan switch = versi yang berlaku hari ini (WIB). `apiGapeka(tahun)` hanya menerima 2025 atau 2026.

### 13.7 Aturan pendapatan dan batubara
- Pendapatan tiket (Passenger) dibedakan dari pendapatan COPA; pendapatan terekspos berlabel "perkiraan".
- Okupansi dinamis = Σ pnp-km ÷ (Σ kelas maks TD × km rute terpanjang). Biaya terhindarkan bawaan = BLTT ÷ frekuensi.
- Batubara: siklus rangkaian (WPKA) = isi + bongkar + kosong + muat dari rantai `KAITS`; DB Batubara hanya baca; REAL_GANGGUAN tidak dibaca.

## 14. Persyaratan nonfungsional

| **Aspek** | **Ketentuan** |
|---|---|
| Biaya | Rp0: GAS akun pribadi, Sheets, BigQuery sandbox, OpenFreeMap, OpenRailwayMap |
| Kuota GAS | Total pemicu harian ±90 menit; `Prs.sync` hanya saat sumber berubah |
| Ukuran snapshot | Bagian `prs` dipisah dan dimuat saat halaman peta dibuka |
| Kinerja | Peta dimuat saat perlu; lapisan titik di atas 5.000 objek memakai cluster; diukur `KAI.perf` |
| Aksesibilitas | Kontras teks ≥ 4,5:1; peta dapat dipakai dengan papan ketik (fokus lapisan dan panel); ECharts `aria` |
| Layar | Desktop 1440 px dan seluler 400 px; tidak ada tab bergulir terpotong |
| Keamanan | Tanpa data pribadi ke browser selain nama petugas yang diizinkan; fungsi tulis berakhiran `_` atau editor saja |
| Kebijakan ubin | Atribusi OSM, ORM, OpenFreeMap selalu tampil; aplikasi tetap publik gratis tanpa registrasi; tanpa unduh massal ubin |
| Keterlacakan | Setiap titik dan angka memiliki rujukan sumber (berkas, tab, baris) |

## 15. Pengujian

### 15.1 Perintah yang ada (wajib lulus sebelum commit/rilis)

| **Perintah** | **Memeriksa** |
|---|---|
| `npm run check` | ESLint, `tools/check_build.py` (include, sintaks, urutan push), koordinat stasiun (`koreksi_koordinat.py --cek`), token CSS (`normalisasi_css.py --cek`) |
| `STRICT=1 npm run test:emu` | Pipeline .gs asli di Node + semua menu dan tab di Chromium 1440 dan 400 px; pemeriksa kerapian; gagal bila ada temuan |
| `npm run test:visual` | Bandingkan tangkapan tiap menu/tab dengan acuan `tests/visual/acuan/` |
| `npm run visual:setujui [nama…]` | Perbarui acuan hanya untuk perubahan yang diminta pemilik |
| `npm run test:gapeka` | Data GAPEKA 2025 dan 2026 terbaca, jam tidak mundur, km lintas urut |
| `npm run test:switch` | Switch GAPEKA global |
| `npm run test:akses` | Fungsi publik terkunci; fungsi editor menolak pemanggil anonim |
| `npm run test:alur` | Alur klik umum → rinci |
| `npm run test:interaksi` | Klik nyata peta dan grafik |
| `npm run test:pulau` | Aturan pulau |
| `npm run test:sim` | Emplasemen batubara, trainset |
| `npm run test:mutu` | Mutu, manfaat, temuan, okupansi, ganda, WKP otomatis |
| `npm run test:rhi` | RHI sarana |
| `npm run test:registri` | Registri dan partisi |
| `npm run test:bq` | Adaptor BigQuery |
| `npm run test:rumus` | Rumus BigQuery R4/R6 vs web app |

### 15.2 Uji baru v4.0

| **Perintah** | **Memeriksa** | **Kriteria lulus** |
|---|---|---|
| `npm run test:prasarana` | Fixture sintetis prasarana (`tools/prasarana/fixture_sintetis.py`): PK unik, FK, tipe angka, `status_qa` dibawa | 0 gagal |
| `npm run test:lokasi` | `Lok.posisi`: urutan penempatan, km di luar rentang ditolak, km berganti basis, petak multi-baris | Semua kasus, termasuk kasus CCR–PRK dua baris |
| `npm run test:interaksi` (diperluas) | Saklar lapisan, cari km, klik petak → panel, profil lintas, skema emplasemen, cadangan WebGL | 100% skenario |
| `npm run test:visual` (acuan baru) | Halaman Peta prasarana 1440 dan 400 px | Acuan disetujui pemilik sekali |
| `npm run test:akses` (diperluas) | `apiPrasaranaPart`, `apiEmplasemen`, fungsi editor prasarana | Daftar tertutup, pemilik saja |

### 15.3 Uji terima pemilik
1. Cari "Km 34+000" pada GAPEKA 2026: peta menuju petak CCR–PRK, panel menampilkan dua baris THI dengan panjang masing-masing, drainase baris 7.685 m tercatat 0 pada Oktober dan November.
2. Kejadian 16 Des 2026 tampil di km, bukan di stasiun.
3. Angka WKP di panel sama dengan halaman Wilayah dan PPT untuk saringan sama.
4. Matikan WebGL di peramban: peta cadangan tampil dengan lapisan data.

## 16. Rencana rilis

| **Tahap** | **Isi** | **Selesai bila** |
|---|---|---|
| v3.38 | `40_Prasarana.gs` + `Prs.sync` + registri + Diagnostik; belum ada tampilan baru | `test:prasarana` lulus; snapshot `prs` terbentuk di produksi |
| v3.39 | `41_Lokasi.gs` + tab `Lokasi_km`; angka dasar porsi kejadian ber-km | `test:lokasi` lulus; sasaran FR ditetapkan pemilik |
| v4.0 | Halaman Peta prasarana, lapisan, panel, profil lintas, emplasemen; menu lain pindah ke komponen peta baru | Semua FR-P lulus; acuan visual disetujui |
| v4.1 | Ekspor peta ke PPT; laporan Format A memuat profil lintas petak sorotan | Paritas laporan |

Setiap tahap mengikuti alur rilis 9.4. Aplikasi Peta Prasarana lama tetap berjalan sampai v4.0 diterima, lalu dibekukan.

## 17. Risiko dan mitigasi

| **Risiko** | **Dampak** | **Mitigasi** |
|---|---|---|
| Server ubin OpenRailwayMap lambat atau membatasi | Lapisan rel kosong | Rel tetap digambar dari geometri petak sendiri; ubin ORM hanya pelengkap |
| Data prasarana hasil OCR (Daop 5) salah | Km atau nama keliru | `status_qa` dan log_validasi ditampilkan; tidak ada penyembunyian |
| Overpass diblokir dari sesi Claude | Koordinat OSM tidak dapat diperbarui otomatis | `sinkronOsm` dijalankan pemilik dari editor GAS |
| Snapshot terlalu besar untuk CacheService | Muat lambat | Bagian `prs` terpisah, gzip, dimuat saat perlu |
| Kuota pemicu GAS | Sinkron terlewat | `Prs.sync` hanya bila sumber berubah |
| Kejadian tanpa km | Porsi penempatan rendah | Diagnostik `Lokasi_km`; usulan perbaikan isian ke tim Daop |
| Kode stasiun prasarana belum pasti (48 perhentian) | Tautan putus | Kunci `X-<lembar>-<NAMA>`, tidak digabung paksa |
| Acuan visual berubah karena data emulator | Uji visual gagal bukan karena kode | Emulator memakai `G26_DIR` bila ada; selisih karena data dicatat di catatan rilis |

## 18. Pertanyaan terbuka

1. **Pendekatan integrasi**: A (baca basis data dan pindahkan kode, disarankan), B (sematkan), atau C (lewat BigQuery)?
2. **Peta untuk GAPEKA 2025**: cukup lintas dan km dari `lintas_lembar_2025`, atau perlu basis data prasarana 2025 juga?
3. **Sasaran porsi kejadian ber-km**: ditetapkan setelah angka dasar v3.39, setuju?
4. **Aplikasi Peta Prasarana lama**: dibekukan setelah v4.0 diterima, atau tetap dipelihara?
5. **Lapisan ORM**: gaya standard, maxspeed dan electrification semuanya, atau hanya standard?
6. **Laporan PPT**: apakah profil lintas petak sorotan masuk laporan bulanan Format A/B?

## 19. Lampiran

### 19.1 Glosarium singkat
- **THI**: Track Health Index, indeks kesehatan jalan rel per petak per bulan.
- **WKP**: waktu kerja perawatan (window time), program dan realisasi.
- **RHI**: Rolling stock Health Index, indeks kesehatan sarana harian.
- **GAPEKA**: grafik perjalanan kereta api; 2025 dan 2026.
- **Petak jalan**: rel antara dua stasiun bersebelahan, kunci `A-B`.
- **Emplasemen**: area jalur di stasiun.
- **JPL**: jalan perlintasan langsung (perlintasan sebidang).
- **WPKA/WPG/WTT**: waktu perjalanan rangkaian, waktu putar gerbong, waktu terminal (batubara).

### 19.2 Basis Data Prasarana GAPEKA 2026 v2 (18 Des 2026)
Tab: stasiun (712), titik_km (898), petak (668), profil_segmen (1.307), batas_kecepatan (385), tinggi_profil (808), catatan_titik (266), emplasemen (706), emplasemen_jalur (2.284), log_validasi, kamus_data, audit_integritas, osm_stasiun, koordinat_manual. Audit v2: PK unik di 10 tabel, 17 relasi FK tanpa yatim; ditandai 29 petak jarak ≠ selisih km, 3 beda vs Buku Penomoran, 91 sel profil, 76 batas kecepatan, 4 tinggi, 67 skema emplasemen perlu_cek; 474 petak cocok dengan Buku Penomoran.

### 19.3 Rujukan
- Repo: github.com/ydppramono-cpu/gangguan_operasional (CLAUDE.md, docs/ARSITEKTUR.md, docs/KONTRAK_DATA.md, docs/KAIDAH_KODING.md, knowledge/rilis/)
- OpenRailwayMap API dan lisensi ubin: wiki.openstreetmap.org/wiki/OpenRailwayMap/API
- Catatan proyek: peta_prasarana_gapeka2026_v1, audit_basis_data_prasarana_v2_18des2026, ringkasan_rilis_v3300 s.d. v3371

## 20. Pembaruan keputusan 19 Des 2026 (menggantikan bagian yang bertentangan di atas)

| **No** | **Keputusan pemilik** | **Akibat** |
|---|---|---|
| 1 | Pendekatan A menjadi dasar penampilan GAPEKA 2025, 2026, dan versi berikutnya | Basis data prasarana per versi GAPEKA dibaca dengan model yang sama (`01_Model.gs`); versi baru = spreadsheet baru + Script Property |
| 2 | Sasaran porsi kejadian ber-km ditetapkan setelah angka dasar | Angka dasar dari data saat ini: 18 kejadian ditempatkan pada km, 6 di tengah petak, 28 di stasiun, 5 tanpa lokasi (Gangguan_Induk lintas Bogor–Sukabumi) |
| 3 | Aplikasi Peta Prasarana lama dihapus | Diganti proyek baru (no. 9) |
| 4 | Lapisan ORM digabung dengan kartografi, wilayah, bencana, tambang/mineral yang gratis dan terbuka | Gelombang 1: batas kab/kota (BPS via geoBoundaries, CC BY 3.0 IGO; WMS BIG dapat ditambah lewat konfigurasi), InaRISK banjir dan longsor, zona kerentanan gerakan tanah PVMBG; ESDM WIUP menunggu alamat layanan publik (MOMI memerlukan akun) |
| 5 | Profil lintas petak sorotan masuk laporan bulanan Format A/B | Komponen profil lintas dibuat dapat dirender ulang untuk PPT (tahap berikut) |
| 6 | Navigasi menu dibahas kemudian; fokus pada peta, lapisan, jaringan rel, stasiun, dan mini modal | Ruang lingkup v1.0 proyek peta |
| 7 | Tidak ada keterangan struktur data yang harus diverifikasi di tampilan | Status mutu data tidak ditampilkan sebagai teks; garis perkiraan cukup dibedakan visual (putus-putus) |
| 8 | Tipografi dan palet rapi mengikuti praktik terbaik | IBM Plex Sans (angka tabular) + IBM Plex Mono untuk km; navy Pusdal, oranye sinyal satu aksen, 4 tingkat status, 5 warna tema |
| 9 | Kode dibuat sebagai proyek Apps Script baru dari nol, disimpan di folder `peta/` repo dashboard | `peta/src` (server + klien), `peta/tools` (lokal, pratinjau, paket tempel), `peta/tests`; `npm run peta:lokal`, `peta:pack`, `peta:uji` |
