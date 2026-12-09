# CLAUDE.md — KAI Dashboard Gangguan Operasional

Web app Google Apps Script (GAS) untuk analisis gangguan operasional PT KAI. Pemilik: tim Pusdal/Operasi.
Bahasa UI, komentar, commit, dan dokumentasi: **Bahasa Indonesia**. Istilah KAI dipakai apa adanya (petak, emplasemen, WKP, Daop/Divre, UPT Resor JR, GAPEKA, Duksar).

## Aturan yang tidak boleh dilanggar
1. **Jangan mengarang data.** Setiap angka di UI berasal dari tabel yang tercatat di `db/schema/sumber_tabel.json` atau `db/csv/_manifest.csv`. Bila data tidak ada: tampilkan "tidak tercatat"/"–", bukan perkiraan. Perkiraan wajib berlabel "perkiraan".
2. **Seed dan CSV dibangkitkan alat**, tidak disunting tangan: `src/1x_Seed*.gs`, `src/2x_Seed*.gs` (termasuk `24_SeedOperasi.gs`), `db/csv/*`. Ubah skrip di `tools/`, jalankan ulang, bandingkan hasil.
3. **Tanpa rahasia di repo** (repo PUBLIK). ID spreadsheet/folder masuk Script Properties; `.clasp.json` diabaikan git.
4. **Fungsi publik server = yang boleh dipanggil browser** (tanpa akhiran `_`). Semua masukan dari browser divalidasi di server dengan daftar tertutup (contoh `apiGapeka(tahun)`).
5. Akses web app ANYONE_ANONYMOUS (keputusan pemilik). Nama petugas di uraian kejadian boleh tampil (keputusan 19 Nov 2026). Tanggal uji berkala sarana TIDAK dipakai.
6. Jangan mengubah tab Sheets milik tim (Gangguan_Induk, THI, RHI, WKP, Passenger, Freight, Hambatan_Jasum). Data JASUM diperbarui pemilik lewat ChatGPT — jangan disentuh. Tulis ke tab/berkas baru; cadangkan sebelum menulis.
7. Ikuti `docs/KAIDAH_KODING.md` (struktur berkas, penamaan, kepala berkas, Alpine/ECharts).
8. **Satu sumber kode** (keputusan 9 Des 2026): setiap sesi (chat maupun Claude Code) WAJIB `git pull --rebase` sebelum mengubah kode dan `git commit` + `git push origin main` sesudahnya. Paket tempel hanya dibangun dari isi GitHub: `tools/pack.py` menolak bila kode lokal tertinggal/belum di-commit/belum di-push atau versi tidak naik dari `tools/versi_terpasang.txt` (`tools/cek_sumber.py`).
9. **Kunci tampilan** (keputusan 9 Des 2026): tampilan yang disetujui pemilik tidak boleh berubah diam-diam. Sesudah `npm run test:emu`, `npm run test:visual` membandingkan tiap menu/tab (1440 & 400 px) dengan acuan `tests/visual/acuan/`; berubah = gagal. Acuan hanya diperbarui (`npm run visual:setujui [nama…]`) untuk perubahan yang DIMINTA pemilik, dan gambar sebelum/sesudah dikirim bersama rilis.

## Arsitektur (alternatif B, dipilih 19 Nov 2026)
Google Sheets (input tim) → GAS server (`src/*.gs`: ETL `runSync_` tiap 15 menit, snapshot gzip di Drive + CacheService, API `api*`) → tampilan HtmlService (`src/Index.html` + parsial `Css./Ui./Js./View./Part.*`, Alpine.js + ECharts + Tabulator).
BigQuery sandbox (`platform/`): tabel eksternal atas Sheets + salinan berkala + agregat berat (RHI/THI/WKP); dipakai web app (bila diaktifkan) dan DBeaver. Batas sandbox: 10 GB, 1 TB kueri/bulan, tabel kedaluwarsa 60 hari (pemicu memuat ulang), tanpa DML/kueri terjadwal.
Rincian: `docs/ARSITEKTUR.md`, kontrak data: `docs/KONTRAK_DATA.md`.

## Batubara (v3.20–3.21)
Ruang kerja Batubara menggantikan aplikasi WTT lama: Capaian · Siklus & terminal · Papan skenario + profil terminal/relasi/rangkaian (`bb-profil`).
Data: Script Property `BB_DB_ID` (DB Batubara, hanya baca; REAL_GANGGUAN tidak dibaca) → `28_BatubaraSync.gs` (`Bb.sync`, `apiBatubaraPart`, `syncBatubaraNow`). Rumus WTT di `Js.BbData` (`BBK`), UI di `Js.BbUi`. Papan skenario: `Js.Simulasi` (`KAISim`: antrean terminal, KLB + `findSlots`, `backtest`) + `Js.Skenario`. Data realisasi asli tidak masuk repo; uji pakai `tools/batubara/fixture_sintetis.py`. Uji: `npm run test:sim`.

## RHI sarana (v3.23)
Lokomotif: tab RHI basis data utama (ekspor 22 kolom). Kereta & gerbong: spreadsheet "KAI | RHI Sarana" (Script Property `RHI_DB_ID`) → `29_RhiSarana.gs` (`RhiS.sync`, `apiRhiSarana`, `syncRhiSaranaNow`) → `Js.RhiKG` (dimuat saat perlu) + `Part.RhiKG` (tab Kesehatan kereta/gerbong) + kartu unit. Status kini 5: H/M/D/P(oor)/C(ritical). Berkas dari ekspor RHI dibangun `tools/rhi/build_rhi.py` (gerbong harian tidak muat di Sheets → ringkas bulanan + arsip Drive). Uji `npm run test:rhi`.

## Batubara alur 4 langkah (v3.23)
Hari ini (`bb-hariini`, KPI utama siklus rangkaian vs program + pengecualian hari terakhir data) → Capaian → Penyebab (`bb-siklus`, + tab Gangguan KA batubara: Gangguan_Induk bernomor KA di M_KA) → Skenario.

## Batubara v3.24
Hari ini: pilih tanggal (bawaan = tanggal terakhir tercakup semua sumber), lencana "data s.d.", rantai per KA (REAL_HAMBATAN tanpa nomor KA → dikaitkan terminal+jenis+tanggal; baris "Tidak (rekap bulanan)" tidak dipakai harian). Profil terminal: `Js.Emplasemen` (`KAIEmp`, murni; `vBbEmp`) + `Part.BbEmplasemen` — letak langkah & lintasan = "perkiraan". Awak: beban + perkiraan jam dinas (program + lambat datang KA sama, hanya bila ujung lintas dinas = tujuan KA). Skenario: `opt.sop` (SOP kontrak PROGRAM_KA per KA, ganda terpendek/terpanjang) + `opt.tukar` (FIFO kelompok & relasi sama) → `sc.turn` (garis perputaran ok/prog/putus). Sistem visual terpadu di `Js.Charts` (tema, `interact`, `x-spark`, `KAI.spark12`). Uji: `npm run test:sim` (termasuk `test_emplasemen.js`).

## Mutu data & waktu muat (v3.22)
Halaman `mutu` (ruang kerja Telusuri): skor kelengkapan per Daop/Divre dari kolom Gangguan_Induk + catatan kualitas (`q`) dan isian turunan (`drv`) — `Js.Mutu` (`KAIMutu`, fungsi murni, `npm run test:mutu`). Isian wajib = tanggal, kategori & subgangguan, menit, lokasi, jam; lainnya pelengkap. `02_Transform` menandai "Menit kosong" (data lama: label jujur "Menit 0 atau kosong").
Waktu muat: `guard_` menambah `_ms` (lama kerja server) ke tiap respons API; `doGet` mengganti `__KAI_RENDER_MS__`; `KAI.perf` menyimpan 10 kali buka terakhir di localStorage (tidak dikirim) → kartu "Waktu muat di perangkat ini" di Metodologi. Lazy-load diputuskan setelah ada angka produksi.
Teks UI & laporan PPT: satuan dan istilah ditulis lengkap (jam, menit, ton, kejadian, kegiatan, juta, miliar) — jangan menambah singkatan baru.

## Kelas & temuan (v3.19)
Kategori & Subgangguan kosong → kelas diturunkan (pola teks, lalu kelas terdekat), bertanda * + keyakinan; tidak ada kelas "belum". Temuan tampil sebagai pita di bawah grafik sumbernya (`Js.Pita` MAP: src.label → `rute:kartu`); Ringkasan = 3 sorotan. Bantuan: `Js.Help` (tur, panduan, glosarium, FAQ).

## v3.25 — RHI resmi, Diagnostik, Profil rute, JPL
RHI kereta/gerbong hanya RHI resmi (`Js.Sarana` `rhiKG`); unit tanpa RHI = "RHI tidak tercatat", tidak ikut rata-rata; skor turunan dihapus. Penyusun angka (mutu data, rate pendapatan, KA belum cocok GAPEKA, sarana tanpa depo) tidak tampil di web/PPT → spreadsheet Diagnostik (`30_Diagnostik.gs`, `DIAG_DB_ID`, ditulis tiap sinkron; `diagnostikNow`); halaman Mutu dihapus (Js.Mutu tetap untuk server, `test:mutu`). Profil rute: ubin + diagram lintas berlapis (`Part.RuteData` `LAY`). JPL: pengelola PM 94/2018 dari Kategori jalan; riset web bersumber `db/sumber/jpl_riset_web.csv` → `tools/jpl/build_jpl_riset.py` → `31_SeedJplRiset.gs`; nama jalan OSM via `jplOsmNow` (`32_JplOsm.gs`, Overpass, `JPL_OSM_DB_ID`) → `KAIRef.jplLookup` (nomor sama = pasti, satu-satunya = perkiraan, selain itu kandidat). v3.26: riset 54 JPL (sasaran = JPL terbanyak di laporan per Daop + prioritas 190 bernomor); petak riset satu stasiun = JPL emplasemen (`ST:KODE#no`).

## v3.27 — menu Skenario, temuan berkonteks
Menu **Skenario** (rute `skenario`, ruang kerja sendiri; `?page=batubara` lama → area Sumatera): saklar area Jawa/Sumatera, tab grafik perjalanan & efek domino + tab KA jalan/batal (`vJalanBatal`, `apiJalanBatal(ym)` → `Ops.jalanBatal`; GAPEKA 2026 = "Belum ada laporan"). Koridor batubara memakai SEED_BB; koridor lain `netOf()` di `Js.Skenario` dari `KAIRoute` (km, jalur dari data petak atau diturunkan dari KA berlawanan arah yang bersilang di jadwal; headway = jarak terkecil GAPEKA dibatasi persentil-10 koridor, "perkiraan"). `View.Skenario.html` (dulu View.Batubara). Temuan: `Js.Insight` `topic` + `ctx.focus` (kejadian hanya temuan relevan); `Js.Pita` fokus dari klik/legenda/zoom grafik (`chart-click/legend/zoom` dari `Js.Charts`). Peta koridor: stasiun tanpa koordinat (pos blok) digabung lalu dibagi per km (`corridorGeo`).

## v3.28 — sistem desain, Pantau 24 jam, Manfaat per KA
Token ketat di `Css.Tokens` (spasi 4-pt `--sp-0..7`, huruf `--fs-xs..2xl` + `--fs-kpi`, radius `--r-sm/md/lg`); px lepas untuk padding/margin/gap/font-size/radius di Css.App & style="" views DILARANG — `tools/desain/normalisasi_css.py` (tanpa argumen = petakan, `--cek` = bagian `npm run check`). Identitas Pusdal: IBM Plex Sans (angka tabular), navy + oranye sinyal, kartu datar bergaris rambut (tanpa bayangan), ubin KPI bergaris status kiri, motif rel bantalan hanya di kepala navy. Grafik: `frame()` di `Js.Charts` menyeragamkan grid (containLabel, tepi tetap, nama sumbu tegak di atas sumbu, ruang legenda/visualMap); `__freeGrid` untuk pengecualian, `__padTop` untuk label penanda. Pantau: `Js.Pantau` (`KAIPantau`, murni) + `View.Pantau` (jendela 24 jam s.d. kejadian terakhir tercatat, pembanding 28 hari, aturan peringatan tetap, `?page=pantau&kiosk=1` layar Pusdal). Manfaat: `Js.Manfaat` (`KAIManfaat`, murni) + `View.Manfaat` + tab Manfaat di profil KA (`vKaManfaat`); frekuensi batal Laporan Frekuensi TIDAK dipakai (nomor utama tercatat batal saat pengganti 1→1B berjalan); penyebut tak tercatat = null. Uji: `npm run test:mutu` (memuat test_manfaat & test_pantau).

## v3.29 — tangga umum → spesifik, temuan tersembunyi, baris rata, judul lembar GAPEKA
Tangga 4 lantai (`Js.Jawaban` `KAIJawab`: Jawaban → Topik → Objek → Kejadian): kalimat jawaban (`Part.Jawaban`) di Tren/Wilayah/Perlintasan/Armada, penunjuk posisi + satu langkah turun (`Part.Tangga`) di semua menu, jejak lokasi (`app.crumbs/backTo`). Konteks global satu bilah (`KAI.FILTERS` p/w/cmp/adv + `note` untuk yang tidak berlaku; `KAI.fOn`); periodnote lama dihapus (`.fb-ctx`). Pantau ikut wilayah, Manfaat ikut periode (pilihan 'f'), Skenario ikut wilayah (lembar per Daop/Divre). Klik grafik seragam (`clickMenu` di `Js.Charts`: "Saring semua menu" untuk wilayah/kelas/bulan/jam + "Buka rincian"; pita mendengar `chart-focus`). Temuan tersembunyi `Js.Temuan` (`KAITemuan.hidden`: bagan kendali c, titik lintas kelas, wilayah senyap, RHI turun, titik balik; `evaluate` uji binomial bersyarat) → kartu "Yang tidak terlihat di grafik" (Ringkasan) + "Evaluasi kegiatan" (profil, `vEvalKeg`); uji `tests/server/test_temuan.js`. Baris rata: grafik dalam grid mengikuti tinggi baris (min 280), kartu ber-`.empty` dilipat jadi strip, `.stack`, `.grid.flow` untuk halaman teks; pemeriksa "ruang kosong"/"kartu kosong" di `shoot.js` (STRICT). Tabulator `responsiveLayout: 'collapse'` < 640 px; ECharts `aria` + pola arsir opsional (`KAI.setDecal`). Istilah: tanpa "Kej.", "kali", "k"; tahun 4 digit; "Pendapatan terekspos (perkiraan)". Skenario: pilihan = lintas Lembar GAPEKA versi terpilih (`netOfLintas`, id `L:<lembar>|<judul>`), batubara berjudul lintas yang dilaluinya (`bbTitle`).

## v3.30 — Kelambatan, Profil daerah prioritas, peta MapLibre (MENGGANTIKAN sebagian v3.27–3.29)
Dihapus: menu Pantau 24 jam (Js.Pantau/View.Pantau), menu Skenario (Js.Skenario, Js.Simulasi, View.Skenario), tangga & kalimat jawaban (Js.Jawaban, Part.Tangga, Part.Jawaban), jejak lokasi (`crumbs/backTo`), kartu "Yang tidak terlihat di grafik" (Js.Temuan tetap untuk "Evaluasi kegiatan"). Tautan lama `?page=pantau` → kelambatan, `skenario`/`batubara` → bb-hariini.
Menu **Kelambatan** (`View.Kelambatan`, ruang kerja `ws-kelambatan`): saklar frekuensi ↔ menit, tabel peringkat Daop/Divre per bulan + kumulatif + Δ peringkat, insight & rekomendasi — model = `KAIReport.build({opts:{only:'kelambatan'}})` (sama persis dengan slide PPT; `KAI.kelambatanModel` memo). Tombol #1–#3 → halaman tersembunyi `prioritas` (aturan `sorotanOf` PPT: 3 menit ∪ 3 frekuensi ∪ berulang; tab + tombol Kembali). Penyaji HTML slide: `window.KAIRW`.
KA jalan/batal pindah ke Telusuri (`View.JalanBatal`, saklar area sendiri). Batubara Capaian: 4 KPI inti (siklus rangkaian, WTT muat, WTT bongkar, OTP berangkat) + "Lihat semua KPI" (tanpa karosel). Tabel "Tahap mana…" lebar kolom seragam (`.bb-heat`).

## v3.33 — Batubara: siklus rangkaian per trainset (keputusan pemilik 9 Des 2026: tampilan A+B)
Halaman baru **Ringkasan** (`bb-ringkas`, depan ruang kerja Batubara, gaya cerita: siklus vs SOP/GAPEKA, 3 penyebab ton, 3 rekomendasi + PIC) dan **Trainset** (`bb-trainset`, ruang kendali: air terjun program→nyata, tren bulanan, sebaran, tabel trainset & relasi). Model murni `Js.BbTrainset` (`KAITS`): siklus = KA isi X ← kosong K ← isi Y lewat rantai EKS KA (REAL_PRANOPKA) × jam nyata KELKA (tanggal + brk_prog + lambat_brk; tiba = + lama_real); WPKA = isi + bongkar + kosong + muat (jumlah tepat). Program SOP = DPI + SOP bongkar + DPK + SOP muat; pola GAPEKA = DPI + pola WTT bongkar + DPK + pola WTT muat (PROGRAM_KA versi menurut tanggal). Ton per rangkaian & potensi ton = "perkiraan"; tidak tertaut/tidak wajar dihitung dan ditampilkan. Bagian data `pranopka` (REAL_PRANOPKA) + core `DINASAN_AWAK_2026`. Impor berkas besar dari Drive: `37_ImporBatubara.gs` (`imporPranopkaJalankan`, `rolinkImporJalankan` → REAL_JEJAK; pemilik saja). Uji `npm run test:sim` (test_trainset.js).

## Pembaruan data bulanan (mulai data November 2026, 1 Des 2026)
Alat (keluaran di luar repo, unggah ke Drive → salin tab ke spreadsheet tujuan per domain (lihat registri tab Dataset) → copyPaste → hapus tab staging; cadangkan dulu ke `02_DB_Database/99_Cadangan`):
- THI `THI_all_resor_<ym>.csv` (hanya tingkat Petak) → `tools/thi/build_thi_bulan.py` (peta Wilayah/UPT/ID petak disalin dari bulan sebelumnya, cocok wajib 100%; Pembagi indeks = 1). Tingkat Resor/Scope TIDAK dihitung dari petak (nilai resor resmi ≠ rata-rata petak) → tampilan THI per resor tetap bulan terakhir yang tersedia.
- RHI format ekspor baru (tanpa jenis/dipo/daop/versi_formula) → `tools/rhi/build_rhi_bulan.py` (dipo/daop dari tanggal terakhir unit di berkas sebelumnya, tercatat di tab Keterangan; lokomotif ke tab RHI + 7 kolom baru W:AC; kereta harian + bulanan + depo ke `rhi_sarana`). Server tidak membaca kolom `list_maintenance_*` (`KONDISI_SKIP`).
- Passenger/Freight bulan penuh (tab ekspor `Passenger_<mm-yyyy>`/`Freight_<mm-yyyy>`) & BAM/BAB batubara (`freight_bam_bab_*.csv` → REAL_TERMINAL, no_bam baru saja, sejak bulan berjalan) & sumber Rolink/SIPOKA → `tools/impor/staging_bulanan.py` (pendapatan: baris bulan sama DIGANTI, tab ekspor mentah dihapus setelah masuk; cadangan dulu).
- KELKA bulanan (`KELKA-<BULAN>-<tahun>*.xlsx`) → `tools/batubara/build_kelka_perjalanan.py` → REAL_PERJALANAN DB Batubara (grup A–G, lambat_tiba dihitung dari jam, bukan kolom LAMBAT KELKA yang dikurangi 180) + OTP_RESMI dari lembar SIPOKA. JASUM bulanan (`REKAP_HAMBATAN_JASUM_TH_<tahun>-<mm>.xlsx`, atas permintaan pemilik): cocokkan per isi (tab + tanggal + jam mulai + keterangan), BUKAN nomor baris (nomor baris sumber bergeser); hanya kejadian baru yang ditambah ke Hambatan_Jasum + Gangguan_Induk (kunci `JASUM:<tab>:<baris>:<yyyymmdd>`), baris lama hasil kurasi tidak ditimpa.
- WKP dari `REKAP WINDOW TIME .xlsx` (TEMPAT INPUT) → `tools/wkp/build_wkp_update.py` (baris sumber baru ditambahkan, baris yang isinya berubah ditimpa A:T; U:AB tidak disentuh).

## v3.31 — basis data per domain + registri (keputusan pemilik 1 Des 2026)
Satu dataset = satu rumah. `02_DB_Database/`: 01_Gangguan (DB utama: Gangguan_Induk, Hambatan_Jasum, Passenger, Freight) · 02_Kondisi_Prasarana (`KAI | THI Jalan Rel`, `KAI | WKP Window Time`) · 03_Kondisi_Sarana_RHI (`KAI | RHI Lokomotif Harian <tahun>`, `KAI | RHI Kereta & Gerbong Ringkas <tahun>`, arsip csv.gz; kereta/gerbong harian per unit hanya csv.gz) · 04_Referensi_GAPEKA_Master · 05_Batubara · 06_Diagnostik_Log · 99_Cadangan.
Registri `KAI | Registri Data & Katalog Aset Web App` (00_ADMIN, Script Property `REGISTRY_DB_ID`): tab Dataset (kunci tertutup thi/wkp/rhi_lok/rhi_kg, partisi per tahun digabung `gabungPartisi_`), Katalog (semua aset + folder tujuan), Folder, Panduan. `34_Registri.gs` (`Registri`, `readTabTrim_`) → `readKondisi_`, `RhiS.sync`, `sourceUpdatedAt_`; registri kosong/rusak → lokasi lama. `35_RapikanDrive.gs` (editor): `rapikanDriveUjiKering/Jalankan`, `bersihkanSnapshotV2`, `hapusTabLamaKondisi`, `cekRegistri`. Uji `npm run test:registri`. Konektor Claude hanya bisa memindah berkas buatannya → perapian lewat fungsi pemilik.

## Lima kunci penghubung data
kode stasiun · petak `A-B` · nomor KA · nomor sarana (dinormalkan tanpa spasi) · kode UPT Resor JR (`4.22`). Master stasiun gabungan: `db/csv/master_stasiun.csv`.

## GAPEKA
GAPEKA 2025 (berlaku 1 Feb 2025) dan 2026 (berlaku 1 Des 2026) dianalisis **masing-masing**, tidak dihitung selisihnya. Satu switch global di pojok kanan atas (`KAI.gapeka`) menentukan sumber jadwal untuk semua menu; bawaan = versi yang berlaku hari ini (WIB).

## Peta
Peta koridor (v3.30, keputusan pemilik 1 Des 2026): `Js.Peta` (`x-railmap`, MapLibre GL 5 dimuat saat perlu) = basemap OpenFreeMap positron (gratis, tanpa kunci) + ubin raster OpenRailwayMap standard (jalur, emplasemen; aplikasi publik gratis tanpa registrasi diizinkan, atribusi wajib) + lapisan data petak/stasiun. Gagal (WebGL/CDN) → peta vektor ECharts lama (`mapOpt`, `SEED_PETA`, © kontributor OpenStreetMap, ODbL). Basemap gagal → latar polos, lapisan rel & data tetap.

## Perintah
- `npm run check` — ESLint + `tools/check_build.py` (include, sintaks, urutan push) + uji koordinat stasiun (`tools/peta/koreksi_koordinat.py --cek`: pulau, koordinat kembar seperti KTG/KTP Ketapang, jarak tetangga rute). Wajib lulus sebelum commit.
- `npm run test:emu` — pipeline .gs asli di Node + semua menu (dan semua tab) di Chromium desktop/400 px, termasuk pemeriksa kerapian (teks sisa, tab bergulir, label kelas, bento, baris kosong); `STRICT=1` = gagal bila ada temuan (data sintetis dari seed repo; pustaka di `tests/emulator/node_modules`).
- `npm run test:gapeka` — data GAPEKA 2025 & 2026 untuk switch global (seed terbaca, jam tidak mundur, km lintas urut, baris jadwal lengkap). Grafik Marey dihapus v3.18.0.
- `npm run test:switch` — switch GAPEKA global: bawaan, ganti ke 2026, kembali ke 2025 (setelah `test:emu` membangun app.html).
- `npm run test:pulau` — aturan pulau Paket A (mutasi, nomor diragukan, awalan KA Sumatera, KA lintas pulau, kelas diturunkan, daftar depo).
- `npm run test:akses` / `npm run test:alur` — fungsi publik terkunci; alur klik umum → rinci.
- `npm run test:bq` — adaptor BigQuery web app (`src/22_Bq.gs`) dengan tiruan BigQuery: hasil Kondisi setara Sheets, cadangan ke Sheets, masukan tertutup.
- `python3 -I tools/peta/koreksi_koordinat.py` — koreksi koordinat (CSV beralasan; `interpolasi` = km lembar GAPEKA di graf rel OSM; kode kembar `KODE@wilayah`) + geometri petak dari graf rel OSM. `python3 tools/peta/bangun_daratan.py` — daratan peta (Natural Earth 10m + koridor rel).
- `python3 tools/bigquery/gen_agregat.py` — bangkitkan `platform/Agregat.gs` dari `db/bigquery/30_agregat.sql`.
- `npm run pack` — paket tempel editor GAS di `dist/` (Code.gs, Index.html utuh, seed terpisah).
- `npm run csv` — ekspor ulang CSV non-Sheets ke `db/csv` (lihat docstring `tools/csv/export_csv.py`).
- `python3 -I tools/operasi/impor_operasi.py <xlsx…>` lalu `python3 -I tools/operasi/build_operasi_seed.py` — program operasi KA (Jalan/Batal, frekuensi/km, stasiun perhentian, pola operasi) → `db/csv` → `src/24_SeedOperasi.gs`.
- `python3 -I tools/batubara/build_dinasan_2026.py <pdf> <dir>` — Buku Dinasan O.20 GAPEKA 2026 Divre III/IV → DINASAN_AWAK_2026.
Perintah proyek Claude Code: `/uji`, `/rilis`, `/data-baru`, `/fitur` (`.claude/commands`). Agen: `peninjau-data`, `peninjau-ui` (`.claude/agents`).

## Rilis
`git pull --rebase`; naikkan `CONFIG.APP_VERSION` (00_Config.gs) + `package.json`; tulis `knowledge/rilis/ringkasan_rilis_vX.Y.Z.md`; `npm run check` + uji + `npm run test:visual` (setujui hanya menu yang memang diubah); commit (pesan Indonesia, ringkas) + push; `npm run pack` (cek sumber); isi `tools/versi_terpasang.txt` = versi baru, commit + push; unggah `dist/` ke Drive `04_CODE/GAS_tempel_vX.Y.Z`; pemilik menempel ke editor GAS lalu Deploy → New version. Naikkan `CONFIG.SCHEMA` hanya bila bentuk snapshot berubah.

## Lokasi penting (ID tidak rahasia, tetapi jangan dipakai di kode — pakai Script Properties)
Drive induk "Web App Gangguan Operasional" · `KAI_Data_Platform/02_DB` (basis data utama, GAPEKA 2025/2026) · `04_CODE` (paket tempel) · `05_DBEAVER_Mirror_CSV` (CSV).
