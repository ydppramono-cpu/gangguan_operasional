# Ringkasan rilis v3.28.0 — 30 Nov 2026

Permintaan pemilik 30 Nov 2026:
1. Standarkan ukuran, tampilan, dan margin bento agar sesuai praktik UI terbaik dan aman di editor GAS.
2. Rapikan peta dan grafik; tidak ada margin yang terlanggar.
3. Optimalkan fitur, lengkapi kekurangan, dan pastikan tampilan tidak terkesan buatan AI.
4. Pastikan praktik terbaik pustaka (pemeriksaan Context7).

Pilihan pemilik:
- Token ketat buatan sendiri (tanpa pustaka baru).
- ECharts 5.6 dengan tema terpusat.
- Identitas "ruang kendali Pusdal".
- Fitur: Pusat pantau 24 jam, serta manfaat finansial dan non-finansial per KA (nomor dan nama).

## Sistem desain (token ketat)
- `Css.Tokens` memakai tiga skala:
  - **spasi 4-pt:** 2/4/8/12/16/24/32/48;
  - **huruf:** 6 ukuran (12/13/14/16/20/28) ditambah angka KPI;
  - **radius:** 3 tingkat (4 kontrol/lencana · 8 kartu · 12 panel).
- Audit sebelum rilis menemukan 88 padding, 57 margin, 20 ukuran huruf, dan 12 radius yang berbeda-beda. Semuanya kini dipetakan ke token oleh `tools/desain/normalisasi_css.py`. Pemeriksa `--cek` menjadi bagian dari `npm run check`, sehingga px lepas tidak bisa masuk lagi.
- Aturan bento:
  - satu jarak antarkartu 16 (12 di layar 400 px);
  - satu padding kartu 16;
  - kepala kartu minimal 48;
  - judul 14/600;
  - subjudul 12, maksimal 2 baris.

## Identitas ruang kendali Pusdal
- IBM Plex Sans dengan angka tabular, sehingga kolom angka sejajar.
- Warna navy KAI ditambah oranye sinyal sebagai satu-satunya aksen.
- Kartu datar bergaris rambut, tanpa bayangan dan tanpa gradien.
- Ubin KPI berupa panel sinyal: garis status 3 px di kiri.
- Kepala navy diberi motif rel bantalan, satu-satunya ornamen.
- Dua ikon buatan sendiri: tiang sinyal dan rel.

## Grafik & peta
- `frame()` di `Js.Charts` menyeragamkan grid semua grafik kartesius:
  - containLabel dengan tepi tetap;
  - nama sumbu tegak dipindah ke atas sumbu, agar tidak terpotong di tepi;
  - ruang legenda dan skala warna (visualMap) dihitung otomatis;
  - label angka terakhir sumbu nilai tidak terpotong.
- Gaya grafik: garis 2 px, titik hanya saat disorot, kisi putus-putus tipis, legenda berbentuk garis, tooltip radius 8.
- Grafik Skenario melepas ResizeObserver saat halaman ditutup (`destroy()`, praktik Alpine dari Context7) dan menggambar ulang per bingkai animasi. Peringatan "ResizeObserver loop" hilang.
- Perbaikan tata letak:
  - tumpang tindih label median dan nama sumbu di matriks prioritas;
  - nama sumbu "Jam mulai" yang menimpa skala warna di grafik hari × jam;
  - nama sumbu "Wilayah" yang menimpa legenda;
  - sel "Total wilayah" yang melebar.

## Pusat pantau 24 jam (baru, menu "Pantau 24 jam")
- Jendela 24 jam berakhir pada **kejadian terakhir yang tercatat**, bukan jam dinding. Jeda input terhadap jam sekarang ditampilkan terpisah.
- **Lampu status** dibandingkan dengan 28 hari sebelumnya:
  - hijau = tidak lebih dari median;
  - kuning = di atas median;
  - merah = di atas persentil-90.
- Isi halaman:
  - angka kejadian, menit, KA terdampak, dan wilayah terdampak;
  - grafik kejadian per jam per kelas.
- **Peringatan** memakai aturan tetap yang tertulis di layar:
  - titik berulang dan KA berulang (minimal 2 dalam 7 hari, minimal 1 dalam 24 jam);
  - wilayah di atas persentil-90 hariannya (minimal 2 kejadian);
  - kelambatan ≥ 120 menit.
- **Papan wilayah** 13 Daop/Divre, masing-masing dengan garis tren 28 hari dan daftar kejadian 24 jam.
- **Layar Pusdal** (tombol, atau `?page=pantau&kiosk=1`):
  - tanpa menu;
  - layar tetap menyala;
  - data baru dimuat otomatis saat snapshot baru terbit.

## Manfaat per KA (baru, Pendapatan → Manfaat per KA, dan tab Manfaat di profil KA)
- **Finansial:**
  - pendapatan dan porsinya;
  - Rp per perjalanan;
  - Rp per KA-km;
  - Rp per ton (KA barang);
  - Rp terekspos gangguan (perkiraan).
- **Non-finansial:**
  - penumpang dan per perjalanan;
  - komposisi kelas (porsi ekonomi);
  - stasiun dilayani;
  - ton dan komoditas;
  - KA-km;
  - perjalanan dijalankan;
  - menit gangguan per 100 perjalanan.
- Grafik:
  - "Nilai layanan vs gangguan": kuadran kanan atas berwarna oranye menandai prioritas perbaikan;
  - 15 KA dengan pendapatan terbesar.
- **Sumber:**
  - KA penumpang dari tab Passenger, per nomor;
  - KA barang dari tab Freight, per nama. Baris Freight tanpa nama KA tidak diatribusikan.
  - Hari jalan dari Laporan KA Jalan/Batal 2026, termasuk nomor pengganti bernama sama.
  - Km dari Laporan Frekuensi; cadangan dari LIST KA.
- **Tidak dipakai: angka batal Laporan Frekuensi.** Nomor utama tercatat batal sepanjang tahun ketika nomor penggantinya yang berjalan (contoh 1 Anggrek: 0 jalan, 334 batal, sementara 1B jalan 332 kali). Akibatnya "keandalan" dari angka itu menyesatkan (gabungan seluruh data 70%).
- Bulan tanpa hari jalan tidak dijadikan penyebut dan tidak diganti hari kalender. Bulan tanpa baris pendapatan tampil kosong, bukan 0.

## Pengujian
- `npm run check` (termasuk cek token).
- `STRICT=1 npm run test:emu`: 0 galat konsol, 0 temuan kerapian, termasuk rute pantau dan manfaat.
- Uji switch, akses, alur, pulau, sim, mutu (dengan `test_manfaat` dan `test_pantau` baru), rhi, gapeka, dan bq: semua lulus.
