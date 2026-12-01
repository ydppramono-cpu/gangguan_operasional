# Ringkasan rilis v3.30.0 — 1 Des 2026

Permintaan pemilik 1 Des 2026 (8 butir) dan pilihan yang diambil:
- Kelambatan & prioritas: **sama dengan PPT**.
- Profil daerah prioritas: **halaman penuh** dengan tab dan tombol Kembali.
- Peta: **MapLibre + OpenFreeMap + OpenRailwayMap**.
- KPI Batubara: **4 inti, sisanya dilipat**.

## Yang baru
- **Menu Kelambatan** menggantikan Pantau 24 jam.
  - Saklar Frekuensi ↔ Menit kelambatan.
  - Tabel peringkat Daop/Divre per bulan (Januari s.d. bulan terpilih), kumulatif, dan Δ peringkat.
  - Kotak Insight dan Rekomendasi.
  - Isinya dibangun dari model laporan yang sama dengan slide PPT (`KAIReport.build`, mode `only:'kelambatan'`), sehingga angka, warna peringkat, dan kalimat identik dengan PPT.
- **Profil daerah prioritas.** Tidak tampil di menu; dibuka lewat tombol #1–#3 di menu Kelambatan.
  - Aturan pemilihan sama dengan sorotan PPT: 3 menit terbesar ∪ 3 frekuensi terbesar ∪ wilayah berulang (menit ≥ 2× bulan lalu dan porsi ≥ 5%).
  - Isi: kartu KPI, komposisi kelambatan, tiga kejadian terbesar, Geografi/Prasarana/Kerawanan, Insight & Rekomendasi, dan sumber bernomor.
  - Berubah dinamis mengikuti periode dan kelas.
- **Peta koridor baru.**
  - Basemap: OpenFreeMap positron (gratis, tanpa kunci, tanpa cookie).
  - Lapisan rel: ubin OpenRailwayMap standard (jalur, emplasemen, sinyal); dapat dimatikan.
  - Lapisan data: petak berwarna sesuai mode, dapat diklik; stasiun, dapat diklik; tooltip.
  - MapLibre GL 5.24.1 dimuat hanya saat peta dibuka.
  - Bila WebGL atau CDN gagal, peta kembali ke peta vektor lama. Bila basemap gagal, latar polos dipakai dan lapisan rel serta data tetap tampil.
  - Atribusi ada di peta dan di Metodologi.
- **Batubara Capaian.**
  - 4 KPI inti: siklus rangkaian, WTT muat, WTT bongkar, OTP berangkat.
  - 7 KPI lain dilipat di "Lihat semua KPI"; karosel dihapus.
- **Tabel "Tahap mana yang melewati batas".** Lebar kolom seragam: 8 kolom tahap masing-masing 8,5%, Relasi 12%, Lewat/siklus dan Siklus masing-masing 10%.

## Dihapus
- Jejak halaman (breadcrumb) di seluruh web app. Navigasi kini melalui menu dan tombol Kembali.
- Tangga "Jawaban › Topik › Objek › Kejadian" beserta kalimat jawaban di semua menu.
- Kartu "Yang tidak terlihat di grafik". Mesin temuan tetap dipakai untuk "Evaluasi kegiatan" di profil.
- Menu Skenario (grafik perjalanan dan simulasi). Tab KA jalan/batal pindah ke Telusuri.
- Tautan lama dialihkan:
  - `?page=pantau` → Kelambatan;
  - `?page=skenario` / `batubara` → Batubara Hari ini.

## Uji
Semua lulus:
- `npm run check`;
- `STRICT=1 test:emu` (0 galat konsol, 0 temuan kerapian);
- test:switch, akses, alur, pulau, sim, mutu, rhi, gapeka, bq.

## Pemasangan
Hanya Code.gs dan Index.html yang berubah. Tidak ada Script Property, pemicu, atau izin baru.
