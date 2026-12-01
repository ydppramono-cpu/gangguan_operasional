# Ringkasan rilis v3.31.0 — 1 Des 2026 (basis data per domain + registri + perapian Drive)

Keputusan pemilik:
- **Basis data:** per domain + partisi.
- **Drive:** "lakukan semua untuk saya".
- **Warisan v2:** matikan & arsipkan.

## Temuan penelusuran (explore-data)
- **Kapasitas `rhi_sarana`:**
  - Saat ini ±7,8 juta sel, bertambah ±1,5 juta sel per bulan dari kereta harian.
  - Akan menembus batas 10 juta sel Sheets sekitar Januari–Februari 2027.
  - Gerbong harian (±6 juta sel per bulan) sejak awal tidak muat dan hanya disimpan sebagai csv.gz.
- **Isi RHI Agu–Nov 2026:**

  | Jenis | Baris | Unit |
  |---|---|---|
  | Lokomotif | 67.106 | 552 |
  | Kereta | 274.408 | 2.257 |
  | Gerbong | 1.093.104 | 9.128 |

  - real_condition_index kosong 55–75%.
  - total_request/terpenuhi kosong ±25%.
- **Proyek Apps Script lama** "KAI — Dashboard Gangguan Operasional" (v1) kemungkinan besar masih berpemicu.
  - Menulis `snapshot-*.json.gz` ke folder "KAI Dashboard · Data & audit", ±100 berkas per minggu.
  - Proyek web app aktif adalah "KAI — Dashboard Gangguan Operasional v2". Snapshot-nya ada di "KAI Dashboard v2 — Snapshot".
- **Kepemilikan berkas:**
  - Hampir semua berkas lama tidak dapat dipindahkan konektor Claude, karena konektor hanya bisa mengubah berkas buatannya sendiri.
  - Sebagian berkas dimiliki akun kedua (yohanespramono1901).

## Yang sudah dikerjakan di Drive (oleh Claude)
- **Struktur `02_DB_Database`:**
  - Folder baru: `01_Gangguan`, `02_Kondisi_Prasarana`, `04_Referensi_GAPEKA_Master`, `05_Batubara`, `06_Diagnostik_Log`.
  - Folder yang diganti nama: `RHI` → `03_Kondisi_Sarana_RHI`, `Cadangan_sebelum_RHI_25Nov2026` → `99_Cadangan`.
- **Berkas baru per domain** (salinan utuh tab, diverifikasi baris terakhir; rumus kolom penelusuran WKP ikut):
  - `KAI | THI Jalan Rel` — 34.765 baris;
  - `KAI | WKP Window Time` — 38.236 baris;
  - `KAI | RHI Lokomotif Harian 2026` — 67.106 baris;
  - `KAI | RHI Kereta & Gerbong Ringkas 2026` — kereta bulanan 8.997 baris, gerbong bulanan 35.840 baris, depo 26.442 baris, Keterangan.
- **Dipindah:** GAPEKA 2025/2026 Basis Data, GAPEKA 2026 Sarana Unit dan Referensi Turunan → `04_Referensi_GAPEKA_Master`; arsip THI → `02_Kondisi_Prasarana`; katalog lama → `99_ARSIP`.
- **`rhi_sarana`** diganti nama menjadi "KAI | RHI Kereta Harian Agu–Nov 2026 (arsip, dulu rhi_sarana)".
- **Registri** `KAI | Registri Data & Katalog Aset Web App` di `00_ADMIN`:
  - Dataset: 9 baris (4 dibaca web app).
  - Folder: 17 kode.
  - Katalog: 46 aset, masing-masing dengan folder tujuan, aksi dan alasan.
  - Panduan: 10 langkah.

## Kode
- **`34_Registri.gs`:**
  - `Registri`: parse daftar tertutup, partisi per tahun, cadangan ke lokasi lama;
  - `gabungPartisi_`, `readTabTrim_`;
  - `cekRegistri` (editor).
- **Pembaca data:**
  - `readKondisi_` dan `RhiS.sync` membaca registri.
  - `sourceUpdatedAt_` ikut memantau berkas per domain.
  - `bqCekJudul_` membaca jalur yang sama.
- **`35_RapikanDrive.gs`** (editor, pemilik saja):
  - `rapikanDriveUjiKering` / `rapikanDriveJalankan`: Katalog → pindah/Sampah, hasil ditulis per baris, aman diulang;
  - `bersihkanSnapshotV2`: snapshot proyek lama > 7 hari ke Sampah;
  - `hapusTabLamaKondisi`: memeriksa jumlah baris dulu, lalu menghapus tab THI/RHI/WKP lama dan tab bulanan duplikat di arsip RHI, kemudian `RHI_DB_ID` diarahkan ke berkas ringkas.
- **Skema BigQuery:** tabel eksternal thi/wkp/rhi menunjuk berkas per domain (`gen_schema.py` dibangkitkan ulang). Proyek Platform perlu ditempel ulang bila BigQuery dipakai.
- **Uji baru** `npm run test:registri`. Semua uji lain lulus; STRICT emulator 0 galat dan 0 temuan.

## Langkah pemilik (juga di tab Panduan registri)
1. Tempel Code.gs → Deploy (New version).
2. Script Property `REGISTRY_DB_ID`.
3. `cekRegistri`.
4. `syncNow` + `syncRhiSaranaNow`, lalu cek web app.
5. `hapusTabLamaKondisi`.
6. Hapus pemicu proyek v1.
7. `bersihkanSnapshotV2`.
8. `rapikanDriveUjiKering`.
9. `rapikanDriveJalankan`.
