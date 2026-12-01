# Ringkasan rilis v3.30.1 — 1 Des 2026 (data November 2026)

Permintaan pemilik: perbarui basis data sesuai kelompoknya dan pastikan web app ikut terbarui.

## Data yang dimasukkan
Cadangan dibuat lebih dulu di `02_DB_Database/Cadangan…` (1 Des 2026):
- basis data utama;
- `rhi_sarana`.

| Berkas | Tujuan | Isi |
|---|---|---|
| THI_all_resor_2026-11.csv | Tab THI basis data utama | 4.777 petak, November 2026. Seluruhnya cocok dengan peta petak Oktober (UPT JR + unit). |
| rhi_lokomotif_nov_2026.csv | Tab RHI basis data utama | 16.322 baris, 546 unit, 1–30 Nov. Ditambah 7 kolom baru W:AC. |
| rhi_kereta_nov_2026.csv | rhi_sarana | RHI_Kereta 67.500 baris harian, RHI_Kereta_Bulanan 2.250 baris, RHI_Harian_Depo. |
| rhi_gerbong_nov_2026.csv | rhi_sarana | RHI_Gerbong_Bulanan 8.984 baris, RHI_Harian_Depo (total 6.570 baris depo). |
| REKAP_WINDOW_TIME_.xlsx (TEMPAT INPUT) | Tab WKP basis data utama | 1.980 baris sumber baru (36.380–38.359) ditambahkan; 67 baris lama yang diperbaiki di sumber ditimpa (kolom A:T). |

Arsip csv.gz di Drive:
- lokomotif dan gerbong di folder RHI;
- THI di folder basis data.

Arsip kereta (3,8 MB) melebihi batas unggah konektor sehingga belum tersimpan di Drive.

## Catatan kejujuran data
- **Ekspor RHI format baru** tidak memuat jenis_sarana, dipo, daop, versi_formula, is_rhi_lengkap, kategori_gold, dan real_condition_index.
  - jenis_sarana diisi dari nama berkas.
  - dipo/daop diambil dari tanggal terakhir unit yang sama pada data Agu–Okt.
  - Unit yang belum pernah tercatat dibiarkan kosong (tidak tercatat): 8 kereta dan 176 gerbong.
  - Kolom lain dibiarkan kosong.
  - Semua aturan ini dicatat di tab Keterangan `rhi_sarana`.
- **THI November** hanya tingkat Petak. Nilai Resor/Scope tidak dihitung dari petak, karena rata-rata petak (biasa maupun tertimbang panjang) tidak sama dengan nilai resor resmi Sep/Okt. Akibatnya:
  - THI per resor di web tetap Oktober 2026;
  - THI per petak menampilkan November.
- **WKP**:
  - baris baru belum ditelusuri (kolom penelusuran kosong, sehingga server memakai tanggal/wilayah asli);
  - beda format angka/jam saja tidak dianggap perubahan;
  - perbandingan isi baris lama hanya dilakukan untuk baris sumber ≥ 18.684.

## Kode
- `15_Kondisi.gs`: tidak membaca kolom teks panjang `list_maintenance_*` di ujung tab RHI (`KONDISI_SKIP`). Tanpa rilis ini, data tetap terbaca; rilis ini hanya meringankan sinkron.
- Alat baru:
  - `tools/thi/build_thi_bulan.py`;
  - `tools/rhi/build_rhi_bulan.py`;
  - `tools/wkp/build_wkp_update.py`.

## Web app
- Sinkron terjadwal (tiap 15 menit) mendeteksi perubahan berkas dan membangun ulang snapshot: Kondisi (THI/RHI/WKP) dan RHI kereta/gerbong.
- Bila ingin segera, jalankan `syncNow` lalu `syncRhiSaranaNow` di editor.
- Bila BigQuery aktif (`KONDISI_SUMBER=bq`), salinan `kai_snap` perlu dimuat ulang.
