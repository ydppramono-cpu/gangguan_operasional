# Ringkasan rilis v3.37.1 (16 Des 2026)

Perbaikan pembaruan WKP otomatis (v3.37.0). Tidak ada perubahan tampilan.

## Masalah
`wkpPerbaruiSekarang` berhenti dengan "Exception: No item with the given ID could be found" di `DriveApp.getFileById`. Penyebab yang mungkin:
- skrip berjalan di akun Google yang tidak mendapat bagian berkas "REKAP WINDOW TIME .xlsx" (editor dibuka di `/u/1/`, akun kedua di peramban);
- isi Script Property `WKP_SUMBER_ID` berupa tautan lengkap, atau ada spasi/tanda kutip;
- DriveApp tidak melihat berkas yang hanya "dibagikan kepada saya".

## Perbaikan (`src/39_WkpOtomatis.gs`)
- `wkpIdSumber_`: `WKP_SUMBER_ID` boleh id polos atau tautan Drive/Sheets; spasi dan tanda kutip dibuang.
- `wkpMeta_`: nama + tanggal ubah dibaca lewat DriveApp; bila ditolak, lewat Drive API v3 (`files.get`, `supportsAllDrives`).
- Bila tetap tidak terjangkau, pesan galat menyebut akun yang menjalankan skrip dan langkah perbaikannya (bagikan berkas ke akun itu, minimal Viewer, atau betulkan id).
- `wkpKonversi_`: salinan sementara Google Sheets dibuat dengan `files.copy`; bila salin ditolak (mis. pemilik mematikan salin untuk Viewer), berkas diunduh lalu diunggah ulang dengan konversi. Salinan sementara tetap dibuang sesudah dibaca.
- Uji `test_wkp_otomatis.js` ditambah kasus id dari tautan.

## Pemeriksaan
`npm run check`, `test:akses`, `test:mutu` (termasuk wkp_otomatis), `test:bq`, `test:registri`, `STRICT=1 test:emu` (galat konsol 0, temuan kerapian 0) lulus. Perubahan hanya di server; acuan visual tidak disentuh.
