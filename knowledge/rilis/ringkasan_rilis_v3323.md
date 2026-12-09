# Ringkasan rilis v3.32.3 — impor Rolink bertahap (9 Des 2026)

Tanpa perubahan tampilan. Fungsi editor baru (pemilik saja):
- `rolinkImporJalankan()` — CSV Rolink November (±155 MB; kolom c_tanggal_ka, c_nomor_ka, c_nama_ka, urut_dari, stasiun_dari, stasiun_ke, keluar/masuk rencana & realisasi) dibaca per potong 8 MB dari batas baris (Range, tanpa memotong karakter UTF-8). Hanya KA batubara (nomor di M_KA) dan hanya stasiun asal, tujuan, serta stasiun berperan MUAT/BONGKAR (M_STASIUN) — sama dengan isi REAL_JEJAK September. Menit dari tengah malam tanggal perjalanan; `jarak_km` dikosongkan (CSV tidak memuat km). Baris yang sudah ada (tanggal+KA+stasiun) dilewati. Status di Script Property `ROLINK_STATE`; pemicu 1 menit melanjutkan lalu menghapus dirinya.
- `rolinkImporStatus()` — posisi dan hitungan.
Uji Node dengan potongan 200 bait: perjalanan yang terbelah antarpotongan tetap utuh, menit lintas tengah malam benar (−2, −15).
