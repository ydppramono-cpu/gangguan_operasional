# Rilis v3.38.2 — km dan letak JPL dibaca benar (25 Des 2026)

Atas permintaan pemilik ("perbaiki agar dapat pin point di titik yang pas dan akurat").

## Yang berubah
1. **Pembacaan km.** Km dengan tiga angka di belakang garis miring salah dibaca: `28+700/800` menjadi 98,05, seharusnya 28,75. Sebanyak 96 kejadian terdampak, 29 di antaranya di perlintasan. `129+9/0` kini 129,95.
2. **Petak JPL Divre IV.** Kolom Antara di daftar 1.404 JPL tergeser dari km-nya. Petak 147 JPL ditentukan ulang menurut km; 15 JPL di Bandar Lampung dikosongkan karena km-nya ada di lintas utama dan cabang Tarahan.
3. **Titik stasiun.** 64 titik diperbaiki atau diisi (geser 150 m atau lebih). Bukti: panjang rel ke stasiun tetangga harus cocok dengan km GAPEKA. Daftar dan alasan di `db/sumber/koreksi_koordinat_stasiun.csv`.
4. **Data dibangun ulang otomatis** pada sinkron pertama setelah versi baru dipasang. Selama itu data lama tetap tampil.

## Uji
`npm run check`, `STRICT=1 npm run test:emu`, `test:mutu` (termasuk `test_km.js`), `test:v5`, dan uji lain lulus. Perbandingan gambar sebelum dan sesudah: tata letak semua menu sama, yang berbeda nomor versi. Delapan belas acuan visual sudah berbeda sebelum rilis ini karena emulator memakai data contoh.

## Memasang
Tempel berkas sesuai `PERBARUI_ke_v3.38.2.txt`, lalu Deploy → New version.
