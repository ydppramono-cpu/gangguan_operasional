# Ringkasan rilis v3.34.0 — Okupansi, pendapatan & biaya per KA + meja jalan/batal (10 Des 2026)

Keputusan pemilik 10 Des 2026: tampilan **A + B + C** (papan portofolio + profil KA, peta beban di Jaringan & prasarana, meja keputusan jalan/batal), penyimpanan **ringkas di Sheets + mentah csv.gz di Drive**, metode **skor aturan transparan**, peta **lapisan bertombol + panel samping**.

## Data (di luar repo)
- Spreadsheet baru "KAI | Okupansi & COPA 2026" di `02_DB_Database/07_Okupansi_COPA`: COPA_BULAN 4.921 baris (Jan–Sep), COPA_NOMOR 11.958, OKUP_KA_HARI 180.313 (Jan–Nov), OKUP_KA_RELASI 69.683, OKUP_PETAK 350.786, KETERANGAN. Baris tepi dicocokkan dengan CSV lokal: sama persis.
- Mentah asal–tujuan per hari: 41 bagian csv.gz + BACA_SAYA (sha256) di subfolder `arsip_mentah_okupansi_2026`. Registri Katalog: 2 baris baru.
- Pemeriksaan sumber: Laba/Rugi = Pendapatan − BLT − BTLT − BLTT berlaku di semua 4.921 baris; pendapatan okupansi vs COPA median 98,5%.
- Rute petak dari stasiun dilewati GAPEKA 2025: 89,83% penumpang dirutekan lewat nomor KA, 9,56% lewat nama KA, 0,61% tidak dapat dirutekan (KA Sulawesi), dicatat di KETERANGAN.

## Yang baru di layar
- **Pendapatan → Okupansi**: kalimat ringkas, 4 KPI, portofolio okupansi × kontribusi marjin (ukuran = pendapatan, klik = profil), tabel semua KA. Profil KA: kalender okupansi harian, pola hari dalam minggu, beban per petak vs tempat duduk, air terjun COPA (pendapatan → BLTT → BLT → BTLT → laba/rugi), relasi terbesar, argumen.
- **Pendapatan → Jalan/batal**: batas okupansi rendah (penggeser), label setiap hari / hari kerja saja / akhir pekan & libur saja / tinjau batal / perbaiki / PSO perlu regulator, perkiraan perbaikan kontribusi marjin per minggu, tabel rekomendasi + argumen, **kesempatan jendela WKP per Daop/Divre** (petak yang berkurang perjalanannya per minggu, perkiraan).
- **Jaringan & prasarana → Rute jalur → peta**: mode "Okupansi" (warna = okupansi petak, tebal = penumpang/hari) dan tag okupansi petak di panel samping.

## Cara hitung (Js.Okupansi, fungsi murni)
- Okupansi dinamis = Σ penumpang-km ÷ (Σ kelas tempat duduk terbesar antarnomor × km rute terpanjang; perkiraan).
- Biaya terhindarkan per perjalanan = BLTT ÷ frekuensi (jangka pendek, bawaan) atau (BLTT + BLT) ÷ frekuensi (jangka menengah). BTLT tidak pernah terhindarkan.
- Kontribusi marjin per perjalanan = pendapatan hari itu − biaya terhindarkan. Hari kerja vs akhir pekan & libur (libur nasional + cuti bersama 2026).
- Tinjau batal hanya bila marjin hari kerja dan akhir pekan sama-sama negatif, okupansi di bawah batas, dan KA lain di relasi terbesar mampu menampung ≥ 80% penumpangnya. KA pengganti belum disaring jam berangkat (dinyatakan di argumen). KA PSO tidak dibatalkan sepihak.
- Data asli Jul–Sep (uji di luar repo): dasar BLTT → 291 setiap hari, 1 akhir pekan saja, 1 perbaiki, 44 PSO, 34 tanpa COPA; dasar BLTT + BLT → 233 setiap hari, 21 akhir pekan saja, 7 tinjau batal, 75 PSO, 34 tanpa COPA.

## Pemasangan
1. Script Property `OKUP_DB_ID` = ID spreadsheet "KAI | Okupansi & COPA 2026".
2. Jalankan `syncOkupansiNow` sekali dari editor (selanjutnya ikut sinkron 15 menit).

## Uji
`npm run check`, `STRICT=1 npm run test:emu` (0 galat, 0 temuan kerapian), `test:visual` (disetujui: okupansi & keputusan baru), switch, akses (+ apiOkupansiPart, syncOkupansiNow), alur, pulau, sim, mutu (+ test_okupansi.js), rhi, gapeka, bq, registri — lulus.
