# Ringkasan rilis v3.38.1 — jadwal GAPEKA 2026 Sumatera dibaca ulang (25 Des 2026)

Diminta pemilik 25 Des 2026: "ganti sekarang".

## Yang diganti
Jadwal Divre I, II, dan III–IV di GAPEKA 2026. Hasil baca lama (OCR) diganti dengan lapisan teks PDF Buku Daftar Waktu.
- 413 → 417 KA Sumatera. KA 3901, 3902, 3992, dan 3993 yang hilang sekarang ada.
- 7.519 → 7.709 baris perhentian Sumatera; tabel lengkap 56.520 baris (Jawa 48.811 baris, tidak berubah).
- Pada tabel lama: 73 perhentian hilang, 35 baris tidak ada di buku, 25 jam berbeda, 98 jam mundur.
- Setiap KA diperiksa: jam awal dan jam akhir sama dengan Buku Penomoran GAPEKA 2026. Tidak ada yang berbeda.

## Berkas
- `src/19_SeedGapeka26.gs`, `db/csv/gapeka26_jadwal_dw_bag1–3.csv`, `db/csv/_manifest.csv`.
- Alat: `tools/gapeka2026/parse_dw_sumatera.py` → `ganti_dw_sumatera.py` → `make_seed_gs.py`.
- Kode ATR di Buku Daftar Waktu Divre II disamakan dengan AT (Air Tawar) di master stasiun.

## Pemeriksaan
- `check`, `test:emu` STRICT (0 galat, 0 temuan), `test:gapeka` 2025 dan 2026, `test:switch`, `pulau`, `akses`, `alur`, `bq`, `mutu`, `sim`, `rhi`, `registri`: lulus.
- `test:visual`: 17 gambar berbeda dari acuan. Kode sebelum rilis ini (b2ea8fb) menghasilkan 17 gambar berbeda yang sama, jadi bukan akibat rilis ini
  (emulator tanpa `G26_DIR`, lihat catatan v3.37). Dibanding langsung dengan kode sebelumnya, tata letak sama; angka contoh berubah karena
  data buatan memilih KA dari daftar yang sekarang lebih panjang. Acuan tidak diubah.

Tampilan dan bentuk snapshot tidak berubah. Pemilik cukup menempel `19_SeedGapeka26` dan `Code`, lalu Deploy → New version.

Drive: tab `jadwal_dw_2026` di `GAPEKA_2026_Basis_Data` dan cermin CSV ikut diganti (56.520 baris, dibandingkan sel per sel, sama).
Versi lama ada di `02_DB_Database/99_Cadangan`.
