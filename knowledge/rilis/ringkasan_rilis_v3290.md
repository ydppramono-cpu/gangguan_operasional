# Ringkasan rilis v3.29.0 — 1 Des 2026

Permintaan pemilik 1 Des 2026:
1. Kritik desain menyeluruh dan mendalam.
2. Alur cerita dan interaksi dari umum ke spesifik, dinamis sesuai filter dan konteks.
3. Sistem untuk menggali informasi penting, yang tampak maupun tersembunyi, sebagai bahan action plan dan evaluasi kegiatan.
4. Beban kognitif rendah, tanpa ruang kosong, dan margin standar (Context7).
5. Judul skenario mengikuti lembar kerja GAPEKA.

Pilihan pemilik:
- Tangga 4 lantai.
- Mesin temuan saja, tanpa pelacakan rencana tindak.
- Aturan baris rata dengan bilah satu lapis.
- Daftar skenario per lintas lembar.

## Kritik (ringkas)
12 temuan, diukur dengan heuristik Nielsen:
- **(4)** KPI pendapatan terekspos sempat tampil Rp 1,9 miliar lalu berubah menjadi Rp 1,3 miliar. Angka pertama memakai rate sementara.
- **(3)** Masalah tingkat 3:
  - nama konsep dan satuan tidak seragam;
  - separuh menu tanpa kalimat jawaban;
  - konteks filter putus antarmenu;
  - kartu timpang atau kosong;
  - bilah atas tiga lapis;
  - temuan hanya yang kasat mata;
  - rekomendasi tanpa evaluasi.
- **(2)** Masalah tingkat 2:
  - hasil klik grafik tidak seragam;
  - label menu berbeda dengan judul halaman;
  - label grafik bertabrakan;
  - judul skenario buatan sendiri.

## Alur umum → spesifik (tangga 4 lantai)
- **Lantai:**
  1. Jawaban (Ringkasan);
  2. Topik (Tren, Wilayah, Perlintasan, Armada, Pendapatan, Pantau, Manfaat, Skenario);
  3. Objek (profil);
  4. Kejadian.
- **Penunjuk posisi:** ada di semua menu, ditambah tombol satu langkah turun ke objek paling relevan. Contoh: "Buka profil Daop 3", "Buka kartu unit berulang", "Telusuri kejadian bulan puncak".
- **Kalimat jawaban baru** di Tren, Wilayah, Perlintasan, dan Armada. Semuanya dihitung dari model laporan yang sama.
- **Jejak lokasi** di bilah atas (dua langkah terakhir). Klik salah satunya untuk kembali tepat ke langkah itu.
- **Satu bilah konteks** untuk semua menu. Catatan pembanding dan cakupan pindah ke ujung bilah, dan menu yang tidak memakai suatu filter menuliskannya. Penerapannya:
  - Pantau mengikuti wilayah;
  - Manfaat mengikuti periode (pilihan "Periode filter");
  - Skenario mengikuti wilayah (lembar per Daop/Divre).
- **Klik grafik seragam:**
  - "Saring semua menu" bila yang diklik wilayah, kelas, bulan, atau jam;
  - "Buka rincian" bila grafik punya rincian;
  - pita temuan selalu ikut fokus.

## Temuan tersembunyi & evaluasi kegiatan (Js.Temuan)
- Kartu "Yang tidak terlihat di grafik" di Ringkasan mengikuti wilayah terpilih dan memuat lima jenis temuan:
  1. **Di luar batas kendali** (bagan kendali c);
  2. **Beberapa kelas di satu titik** (90 hari, minimal 3 kejadian);
  3. **Wilayah tanpa laporan**;
  4. **Sinyal dini RHI lokomotif** (turun minimal 10 poin);
  5. **Berubah nyata 90 hari** (uji binomial bersyarat, p < 0,05).
- Paling banyak 3 temuan per jenis. Klik temuan untuk membuka buktinya: profil, kartu unit, atau daftar kejadian.
- **Evaluasi kegiatan** di setiap profil: isi tanggal kegiatan dan pilih jendela 30, 60, 90, atau 180 hari. Hasilnya kejadian dan menit sebelum vs sesudah, beserta kesimpulan bermakna atau belum. Jendela dipotong pada data terakhir.
- Aturan lengkap tertulis di Metodologi.

## Tata letak & beban kognitif
- **Grafik di baris grid mengikuti tinggi baris** (minimal 280 px).
- **Kartu kosong dilipat** menjadi satu strip, sehingga kartu lain membagi lebar.
- **Tata ulang per halaman:**
  - Armada: dua grafik berdampingan, tabel berulang selebar penuh;
  - Pendapatan: perbandingan dan per KA bertumpuk;
  - Perlintasan: dua daftar lokasi berulang digabung dengan saklar;
  - Batubara: hambatan dan gangguan hanya berdampingan bila keduanya berisi, dan saringan lintas menjadi chip;
  - Unduh dan Metodologi mengalir dua kolom.
- **Pemeriksa otomatis** "ruang kosong … px di kartu" dan "kartu kosong setinggi …" ditambahkan di uji emulator. Hasil STRICT: 0 temuan.
- **Tabel** (Context7, Tabulator 6): di layar < 640 px kolom kanan dilipat ke baris rincian (+). Tidak ada lagi gulir menyamping di skenario 400 px.
- **Grafik** (Context7, ECharts aria): label pembaca layar berbahasa Indonesia dari judul kartu. Pola arsir opsional dapat dinyalakan di Bantuan, dan disimpan per perangkat.
- **Istilah:**
  - "Kej." menjadi "Kejadian";
  - "kali" menjadi "kejadian";
  - angka sumbu ditulis lengkap (tanpa "k");
  - tahun ditulis 4 digit;
  - satu nama "Pendapatan terekspos (perkiraan)".
- **KPI pendapatan terekspos** menampilkan "memuat…" sampai mesin pendapatan siap, bukan angka sementara.
- **Matriks prioritas:** nama sumbu tidak lagi menimpa label median. Label miring tidak lagi terpotong di tepi kiri.

## Skenario: judul lembar GAPEKA
- Pilihan koridor kini sama dengan lintas di Lembar GAPEKA versi terpilih, dikelompokkan per lembar dan Daop/Divre. Judulnya ditulis persis, mis. "Lembar III · CIKAMPEK - CIREBON PRUJAKAN - TEGAL".
- Stasiun dan km diambil dari lembar. Jalur ganda/tunggal dari data petak aplikasi.
- Koridor batubara diberi judul lintas yang dilaluinya, mis. "Lembar Divre IV · TARAHAN - … + Lembar Divre III · …".
- Semua 44 lintas Jawa dan 20 lintas Sumatera (GAPEKA 2026) tersimulasi tanpa galat di emulator.

## Pengujian
- `npm run check` (termasuk cek token).
- `STRICT=1 test:emu`: 0 galat konsol, 0 temuan kerapian, termasuk pemeriksa ruang kosong baru.
- Uji switch, akses, alur, pulau, sim, mutu (+ `test_temuan` baru), rhi, gapeka, dan bq: semua lulus.
