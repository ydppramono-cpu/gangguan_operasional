# Ringkasan rilis v3.37.0: pembaruan WKP otomatis dari REKAP WINDOW TIME (16 Des 2026)

Permintaan pemilik 16 Des 2026: "update secara otomatis WKP ke database WKP" dari berkas "REKAP WINDOW TIME .xlsx" (milik akun Pusat Operasi, dibagikan ke akun pemilik).

## Yang baru
- `src/39_WkpOtomatis.gs`: membaca tab TEMPAT INPUT berkas sumber (disalin sementara sebagai Google Sheets lewat Drive API v3, salinan dibuang), lalu menerapkan aturan yang sama dengan `tools/wkp/build_wkp_update.py`:
  - baris sumber baru (Baris sumber > baris terakhir tab WKP, tidak kosong) ditambahkan, kolom A:T;
  - baris yang teksnya berubah (Wilayah, Jenis kegiatan, Keterangan, KA terimbas L/M) ditimpa A:T; beda format angka/jam bukan perubahan;
  - kolom penelusuran U:AB tidak disentuh;
  - sebelum menulis, spreadsheet WKP disalin ke folder cadangan (7 salinan terakhir dipertahankan);
  - susunan kolom tab WKP diperiksa (Baris sumber = kolom S) dan urutan Baris sumber harus naik; bila tidak, pembaruan berhenti tanpa menulis.
- Fungsi editor (pemilik saja): `wkpOtomatisPasang` (pemicu tiap 6 jam), `wkpPerbaruiSekarang`, `wkpOtomatisHenti`. Pemicu `wkpTerjadwal_` hanya bekerja bila tanggal ubah berkas sumber berubah; hasil terakhir di Script Property `WKP_OTOMATIS_LOG`.
- Script Property baru: `WKP_SUMBER_ID` (wajib, id berkas xlsx sumber), `WKP_CADANGAN_FOLDER_ID` (opsional; bawaan folder induk WKP).
- SHA-256 baris baru dihitung dari nilai tampilan A:P (penanda isi; berbeda rumus dari baris lama hasil Python).

## Uji
check (lint 0 masalah), gapeka, pulau, akses (40 fungsi publik, 3 fungsi editor baru menolak anonim), sim, mutu (+ `test_wkp_otomatis.js`), rhi, bq, registri, emu STRICT (galat konsol 0, temuan kerapian 0), switch, alur.

## Kunci tampilan
Rilis ini tidak mengubah berkas tampilan (tanpa perubahan View/Part/Js/Css). `test:visual` di ruang kerja baru melaporkan 17 gambar berbeda (kelambatan, prioritas, wilayah, cari, eksposur, perlintasan, telusuri, tren, bb-siklus t4): data sintetis emulator diambil dari seed repo karena hasil ekstraksi GAPEKA 2026 (`G26_DIR`) tidak ada di ruang kerja ini, sehingga nomor KA sintetis berbeda. Acuan TIDAK diperbarui.

## Analisis terkait
Ringkasan eksekutif longsor Km 34+000 Cicurug–Parungkuda dan lintas KA Pangrango (THI, WKP program vs realisasi, gangguan, cuaca) dibuat sebagai dokumen Claude terpisah.
