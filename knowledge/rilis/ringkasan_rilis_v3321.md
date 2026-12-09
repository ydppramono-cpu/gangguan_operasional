# Ringkasan rilis v3.32.1 — fungsi impor Batubara dari Drive (9 Des 2026)

Tidak ada perubahan tampilan (kunci tampilan: 0 berubah). Hanya fungsi editor baru `37_ImporBatubara.gs` (pemilik saja, `pemilik_()`):

- `imporPranopkaUjiKering()` — daftar berkas Input Pranopka di folder DB Batubara + bulan yang sudah ada di REAL_PRANOPKA.
- `imporPranopkaJalankan()` — satu berkas per jalan: xlsx diubah sementara jadi Google Sheet (Drive REST, cakupan yang sudah ada), dibaca dengan aturan yang sama persis dengan `tools/batubara/build_pranopka.py` (uji Node pada berkas November: 6.092 baris, 0 beda), hanya baris baru (tanggal+KA+stasiun) yang DITAMBAHKAN, salinan sementara dibuang ke Sampah. Cadangan tab REAL_PRANOPKA dibuat sekali sebelum tulisan pertama. Pemicu 1 menit melanjutkan sampai semua bulan masuk lalu menghapus dirinya.
- `rolinkIntip()` — kepala kolom + 30 baris pertama CSV Rolink November (155 MB, dibaca per bagian lewat Range) → tab `_INTIP_ROLINK`, untuk memetakan kolom sebelum impor penuh bertahap (opsi C).

Data: tab baru `DINASAN_AWAK_2026` di DB Batubara (604 baris Divre III/IV dari Buku Dinasan O.20 GAPEKA 2026, alat `tools/batubara/build_dinasan_2026.py`, 0 baris tidak terbaca, jam dinas = habis − mulai di semua baris).
