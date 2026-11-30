# Ringkasan rilis v3.27.0 — 30 Nov 2026

Permintaan pemilik 30 Nov 2026:
1. Perbaiki semua kekurangan yang terlihat pada tangkapan layar.
2. Jadikan Skenario menu tersendiri (area Jawa/Sumatera), lengkap dengan tabel KA jalan/batal untuk GAPEKA 2025/2026.
3. Buat temuan dan tindakan dinamis, mengikuti data dan grafik yang sedang tampil.

Pilihan pemilik:
- Jawa memakai simulasi penuh.
- Tabel jalan/batal berbentuk baris KA × tanggal.
- Temuan mengikuti data yang tampil sekaligus konteks halaman.

## Menu Skenario (baru)
- Menu samping **Skenario** menggantikan tab Skenario di Batubara. Tautan lama `?page=batubara` tetap berfungsi dan terbuka di area Sumatera.
- **Saklar area:**
  - **Jawa** — 9 koridor: utara, selatan, Priangan, Semarang–Solo, Merak, Bogor–Sukabumi, Kediri–Malang, timur, Kroya–Cilacap.
  - **Sumatera** — 4 koridor batubara (data DB Batubara) ditambah Lintas Sumatera Utara dan Sumatera Barat.
- **Simulasi koridor non-batubara:**
  - Jarak (km) diambil dari data petak.
  - Jalur ganda/tunggal diambil dari data petak. Bila tidak tercatat, petak dianggap ganda jika jadwal GAPEKA memuat KA berlawanan arah di petak itu pada saat yang sama.
  - Headway = jarak waktu terkecil antar KA searah di GAPEKA, dibatasi persentil-10 koridor. Nilai ini **perkiraan**.
  - Siklus rangkaian, awak, antrean terminal, dan Realisasi tidak berlaku, sehingga kontrolnya disembunyikan.
  - Lintasan grafik dibersihkan dari cabang bolak-balik (misalnya GD–GBN–GD).
- **Tab KA jalan/batal:**
  - Kolom: nomor, nama KA, relasi, tanggal, status Jalan/Batal.
  - Saringan: bulan, rentang tanggal, status, dan pencarian.
  - Ringkasan: jumlah KA, perjalanan jalan, perjalanan batal, dan porsi batal.
  - Klik baris untuk membuka kalender J/B KA itu. Hasil dapat diekspor ke Excel.
  - Sumber: Laporan KA Berjalan & Batal 2026. Tanggal sesudah tanggal cetak berstatus "program".
  - GAPEKA 2026 (berlaku 1 Des 2026): daftar KA dengan status "Belum ada laporan".
- **Tampilan grafik:**
  - Label stasiun mengecil otomatis bila terlalu panjang.
  - Legenda menyesuaikan jenis koridor.
  - Teks pada kartu Efek domino tidak lagi terpotong.

## Perbaikan dari tangkapan layar
- **Pendapatan terekspos:**
  - Header tabel kelas & wilayah tidak lagi menutupi baris (kedua tabel kini terpisah).
  - Kolom "Rate (Rp/jam)" dan kunci asal dihapus dari tabel dan ekspor. Rumus gross RaR tidak lagi tampil.
  - Ditambah catatan YoY berdasarkan data: jumlah kejadian bernilai pada periode itu vs periode sekarang. Contoh data asli: Okt 2025 tercatat 494 kejadian dan 55.921 menit, Okt 2026 tercatat 257 kejadian dan 14.513 menit.
  - Tabel per KA dibuat ringkas.
- **Detail kejadian:**
  - Kunci asal, isian turunan, kode laporan, dan "N isian disembunyikan" dihapus.
  - Jumlah kartu terkait menyesuaikan isinya.
  - Hitungan lokasi menyebut juga jumlah kejadian dalam 12 bulan.
  - Temuan hanya yang relevan dengan kejadian itu:
    - perlintasan, hanya bila kejadian di perlintasan;
    - sarana, hanya bila unitnya ikut;
    - jam/hari, hanya bila kejadian jatuh di jendela itu;
    - kelas dan pemicu teks, hanya bila sama.
- **Peta koridor:** stasiun tanpa koordinat (POS IDR, PBR X6, NRU) tidak lagi memutus garis. Semua 13 koridor kini tergambar utuh.
- **Peringkat koridor:** tampil sebagai daftar ringkas berbatang, tanpa gulir mendatar.
- **UPT Resor JR:** kolom dipecah (gangguan, menit, WKP melebihi program "x dari n", menit lebih). Judul kolom bisa diurutkan dan punya keterangan. Catatan panjang di bawah tabel dipindah ke keterangan judul kolom.
- **Jenis gangguan berulang:** bila periode aktif tidak punya jenis berulang, tabel memakai 3 bulan terakhir. Pesan kosong kini menyebut penyebabnya.
- **Batubara:**
  - Baris periode global (MoM/YoY) tidak lagi tampil di halaman Batubara dan Skenario.
  - KPI hambatan memakai "–" bila datanya tidak tercatat.
  - Dua kartu kosong diganti satu kalimat.
  - Subjudul yang menyebut nama tab sumber diganti kalimat biasa.
  - Sumbu grafik siklus memakai jam bulat. Legenda memisahkan realisasi yang lebih lama dari realisasi yang sesuai/lebih cepat.
- **Umum:**
  - Judul tabel dan label tidak lagi berhuruf kapital semua.
  - "Tidak terhitung: N kejadian tanpa tanggal" (penyusun data) dihapus dari baris periode.

## Temuan dinamis
- Klik batang/titik grafik (bulan, jam, kelas, wilayah, jenis), ubah legenda, atau zoom sumbu waktu: pita temuan di kartu itu dihitung ulang untuk bagian data tersebut, lengkap dengan tombol "Kembali ke semua data".

## Uji
- `npm run check` lulus.
- `STRICT=1 npm run test:emu` lulus: galat konsol 0, temuan kerapian 0.
- Uji lain yang lulus: akses (API baru `apiJalanBatal` dengan masukan tertutup), alur, switch, rhi, mutu, sim, gapeka, pulau, bq.
- Uji fungsi Skenario di emulator:
  - Jawa utara: 734 KA dimuat. Menahan KA 1 di JRK selama 30 menit membuat 19 KA lain terdampak (+244 menit).
  - Sumatera dan Sumut termuat.
  - Tabel jalan/batal: Sumatera 475 KA, Jawa 4.086 KA pada 20 Nov 2026.
