# Ringkasan rilis v3.33.0 — Batubara: siklus rangkaian per trainset (9 Des 2026)

Keputusan pemilik 9 Des 2026: tampilan **A + B** (halaman depan cerita logistik + ruang kendali trainset), pembanding **SOP dan GAPEKA berdampingan**, Dinasan hanya Divre III/IV, Pranopka & Rolink diimpor lewat fungsi GAS.

## Yang baru di layar (ruang kerja Batubara)
- **Ringkasan** (`bb-ringkas`, kini tab pertama): kalimat jawaban; 4 KPI — siklus rangkaian terhadap SOP (dan terhadap pola GAPEKA), % siklus dalam SOP, potensi angkutan tambahan (perkiraan, ton), cakupan data siklus (tertaut / tidak tertaut / tidak wajar); **tiga penyebab terbesar** (relasi × bagian siklus, ton); grafik siklus per relasi (nyata per bagian vs SOP vs GAPEKA); **tiga rekomendasi** dengan PIC.
- **Trainset** (`bb-trainset`, tab terakhir): pilih relasi & pembanding (SOP/GAPEKA); KPI relasi; air terjun program → nyata per bagian; tren bulanan; sebaran siklus; tabel trainset (perjalanan isi, siklus median, jumlah lokomotif berbeda, gerbong); tabel semua relasi.
- Hari ini, Capaian, Penyebab tidak berubah (hanya bertambah dua tab; chip tanggal data di kepala disembunyikan < 1600 px pada ruang kerja 5 halaman agar tombol Unduh tetap terlihat).

## Cara hitung (Js.BbTrainset, fungsi murni)
- Siklus = KA isi X berangkat dari stasiun muat. Rantai EKS KA Pranopka: X ← KA kosong K (tiba di stasiun muat sebelum X) ← KA isi Y (tiba di stasiun bongkar; rangkaiannya berangkat sebagai K).
- Jam nyata KELKA: berangkat = tanggal + brk_prog + lambat_brk; tiba = berangkat + lama_real.
- WPKA nyata = berangkat X − berangkat Y = perjalanan isi Y + terminal bongkar + perjalanan kosong K + terminal muat (dijumlah tepat).
- Program SOP = DPI + SOP bongkar + DPK + SOP muat (PROGRAM_KA); pola GAPEKA = DPI + pola WTT bongkar + DPK + pola WTT muat. Versi GAPEKA menurut tanggal perjalanan (Jan–Nov 2026 = GAPEKA 2025).
- Potensi angkutan tambahan (perkiraan) = Σ max(0, WPKA − SOP) ÷ SOP × ton per rangkaian (jumlah gerbong × kapasitas pada jenis gerbong; Tarahan dari tonase rekon bila ada).
- Tidak ditebak: rantai putus = "tidak tertaut", komponen negatif atau WPKA di luar 6 jam–10 hari = "tidak wajar"; keduanya ditampilkan.
- Uji data asli November (di luar repo): 1.855 KA isi, 1.280 tertaut (69%), 573 tidak tertaut, 2 tidak wajar; WPKA TMB–THN median 46,2 jam (rantai EKS) vs ±48 jam (urutan nomor trainset) — dua cara saling menguatkan.

## Data
- Tab baru `DINASAN_AWAK_2026` (604 baris Divre III/IV) dan REAL_PRANOPKA Jan–Nov (impor `imporPranopkaJalankan`), REAL_JEJAK November (`rolinkImporJalankan`).
- Sinkron: bagian data baru `pranopka`; core + `DINASAN_AWAK_2026`.

## Uji
`npm run check`, `STRICT=1 npm run test:emu` (0 galat, 0 temuan kerapian), `test:visual` (disetujui: bb-ringkas & bb-trainset baru; bb-capaian & bb-siklus berubah karena tab baru dan data sintetis Oktober), switch, akses, alur, pulau, sim (+ test_trainset.js), mutu, rhi, gapeka, bq, registri — lulus.
