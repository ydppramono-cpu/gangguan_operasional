# Ringkasan rilis v3.36.0: KPI siklus di Ringkasan, peta interaktif, tampilan BigQuery rumus (10 Des 2026)

Permintaan pemilik 10 Des 2026 (komentar di dokumen "Inventaris web app" dan pesan 14:09): satukan KPI siklus di Ringkasan, buat tampilan BigQuery, pastikan peta dan grafik interaktif dan sertakan kodenya.

## KPI siklus rangkaian satu tempat
- Kartu penuh "Siklus rangkaian (WPKA): aktual vs SOP" kini hanya di Batubara › Ringkasan (`Part.BbNorth`, `vBbNorth`).
- Hari ini: satu baris berisi angka aktual, SOP, selisih persen, dan tombol "Lihat rincian di Ringkasan".
- Capaian: ubin KPI siklus membuka Ringkasan. Tur bantuan Hari ini menunjuk baris baru.
- Angka tidak berubah: sumber tetap rantai trainset `KAITS` (sama dengan v3.35).

## Peta koridor
- Baru: tombol layar penuh, tombol "Tampilkan seluruh koridor", sorotan petak saat kursor lewat (lapisan `kai-hover`).
- Fitur lama tetap: 5 mode warna + legenda, tooltip, klik petak → rincian, klik stasiun → profil, zoom & skala, Ctrl + gulir, saklar OpenRailwayMap, pindah koridor dari daftar peringkat, cadangan ECharts.

## Uji klik nyata peta & grafik
`npm run test:interaksi` (`tests/emulator/uji_interaksi.js`, Chromium): 35 pemeriksaan peta dan grafik, 35 lulus. Butuh `npm i maplibre-gl@5.24.1` di `tests/emulator`.

## Tampilan BigQuery rumus (db/bigquery/40_rumus.sql)
| Tabel kai_agg | Banding dengan web app |
|---|---|
| r04_gangguan_bulanan (R4 + kejadian ganda R3) | Pipeline server di emulator: 279 dari 279 bulan × wilayah sama; 7 baris uji ganda → 4 dihitung, sama |
| r06_peringkat_kelambatan | 279 dari 279 peringkat sama |
| r27_okupansi_dinamis | Data asli: 114.277 satuan × tanggal, 0 berbeda |
| r38_siklus, r38_kpi_bulanan | Data asli Jan–Nov 2026: 13.026 siklus sama, KPI 11 bulan sama |
| r14_rate_penumpang_kasar | Tidak sama menurut rancangan (web app memulihkan sel Passenger, durasi Daftar Waktu, pencocokan nama, hari jalan program); berlabel kasar |

Tabel sumber baru di `sumber_tabel.json` → kai_raw/kai/kai_snap: bb_real_perjalanan, bb_real_pranopka, bb_program_ka, okup_ka_hari, copa_bulan, copa_nomor. Alat: `tools/bigquery/uji_rumus.py` (DuckDB + sqlglot), `banding_rumus.js` (data asli, di luar repo), `banding_r04.js` (`npm run test:rumus`).
Langkah pemilik: jalankan `setupBigQuery()` sekali, lalu `snapshotBigQuery()` dan `agregatBigQuery()`.

## Tampilan yang berubah (disetujui pemilik lewat keputusan "Satukan di Ringkasan")
bb-hariini (1440 & 400 px) dan bb-ringkas (1440 & 400 px). Gambar sebelum/sesudah dikirim bersama rilis.

## Uji
check (lint 0 masalah), gapeka, pulau, akses, sim, mutu, rhi, bq, registri, emu STRICT (galat konsol 0, temuan kerapian 0), switch, alur, interaksi 35/35, rumus, visual (4 acuan disetujui).
