# Ringkasan rilis v3.35.0: audit data ganda, KPI siklus satu sumber, unduhan Batubara (10 Des 2026)

Permintaan pemilik 10 Des 2026: periksa seluruh data agar tidak ada tumpang tindih, siklus rangkaian di Hari ini/Capaian dipengaruhi perputaran trainset, fitur unduh Batubara desain C, "nyata" menjadi "aktual", bahasa yang terasa buatan mesin dihapus, kaidah web app yang baik.

## Hasil audit data (data asli, dibaca 10 Des 2026)
| Data | Pemeriksaan | Hasil | Tindakan |
|---|---|---|---|
| Gangguan_Induk (7.560 baris) | Kunci asal ganda, SHA-256 sumber ganda | 0 | – |
| Gangguan_Induk | Kejadian JASUM yang juga ada di REKAP GANGGUAN INPUTAN V2 | 36 pasang (Divre III & IV, Jan–Mar 2026) | Dihitung sekali (baris V2 yang memuat Total Andil Kelka dipakai) |
| Gangguan_Induk | Baris V2 kembar (tanggal, jam, wilayah, menit, judul sama, KA beririsan) | 1 | Dihitung sekali |
| WKP (38.236 baris) | Baris berisi persis sama (SHA-256 nilai sumber sama) | 104 baris lebih | Dihitung sekali |
| WKP | Tanggal, wilayah, kegiatan, jam realisasi sama tetapi keterangan berbeda | 330 baris | Tidak diubah (belum pasti ganda); perlu dicek tim |
| Passenger (4.339 baris) | Baris ganda | 0; 21 pasang nomor KA berganti nama di tengah bulan (mis. 1B ANGGREK → ARGO BROMO ANGGREK, Mei 2026) | Dijumlah per nomor, nama = bulan terakhir |
| Freight (46.975 baris) | Baris ganda | 0 | – |
| THI petak per bulan | Ganda | 0 | – |
| REAL_PERJALANAN (62.622 baris) | Tanggal + nomor KA ganda | 0 | – |
| Pendapatan | Passenger vs okupansi harian vs COPA | Passenger ≈ okupansi (selisih per bulan < 2%, per KA median 1,000); COPA berbeda karena angka akuntansi (termasuk kompensasi PSO) | Label "pendapatan tiket" vs "pendapatan COPA" + penjelasan |
| Istilah | "Jalan/batal" di Pendapatan dan di Telusuri | Dua halaman berbeda bernama sama | Tab Pendapatan menjadi "Pola operasi" |
| Istilah | "WPKA isi/kosong" (waktu perjalanan) vs "WPKA" (satu putaran) | Dua arti | Kartu menjadi "Waktu perjalanan isi (DPI)/kosong (DPK)" |
Daftar kejadian ganda ditulis ke spreadsheet Diagnostik, tab Kejadian_ganda. Sheets milik tim tidak diubah.

## KPI siklus satu sumber
Hari ini, Capaian, kartu WPG (unit train: WPG = WPKA), Ringkasan, Trainset, dan laporan unduhan memakai angka yang sama: siklus rangkaian per trainset (rantai EKS KA Pranopka × jam KELKA), aktual dibanding SOP, pola GAPEKA sebagai pembanding kedua. Waktu putar trainset kini langsung menentukan KPI.

## Unduhan Batubara (desain C)
Tombol "Unduh laporan" di bilah saringan Batubara dan kartu di pusat Unduh. Dua isi: Ringkas eksekutif (13 halaman) dan Analisis lengkap (19 halaman pada data uji, bertambah dengan jumlah relasi), empat format: PowerPoint (grafik dapat disunting), PDF, Excel pendamping (Siklus, Relasi, Bulanan, Trainset, KPI_wajib, Tahap, Hambatan, Gangguan, Keterangan), CSV siklus. Mengikuti saringan bulan, wilayah, pemilik, dan muatan. Bagian tanpa data ditulis "tidak tercatat"; ton per rangkaian dan potensi ton berlabel perkiraan.

## Bahasa dan istilah
"Nyata" → "aktual" di semua teks; 45 kalimat dengan tanda pisah panjang diganti tanda baca biasa; subjudul halaman Okupansi, Pola operasi, dan laporan Batubara ditulis sebagai kalimat, tanpa rangkaian "·"; label huruf kapital pada sampul laporan dihapus.

## Uji
`npm run check`, `STRICT=1 npm run test:emu` (0 galat, 0 temuan kerapian), `test:visual` (11 tampilan disetujui karena memang diubah: bb-capaian, bb-hariini, bb-ringkas 400, keputusan, okupansi, unduh, wilayah tab 1), switch, akses, alur, pulau, sim, mutu (+ test_ganda.js), rhi, gapeka, bq, registri. Unduhan diuji di Chromium: 2 isi × 4 format terunduh tanpa galat, PDF diperiksa per halaman.
