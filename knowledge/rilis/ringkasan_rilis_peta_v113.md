# Ringkasan rilis Peta Prasarana v1.1.3 (20 Des 2026)

Tindak lanjut log 20 Des 2026 10.36–10.42.
- **Baca spreadsheet**: `bacaTab_()` memakai layanan lanjutan Sheets (`Spreadsheets.get` + `Values.batchGet`, satu permintaan per spreadsheet, cukup dengan cakupan `spreadsheets.readonly`) sebagai jalur utama; SpreadsheetApp dan REST sebagai cadangan. Dokumentasi `SpreadsheetApp.openById` hanya menerima cakupan `spreadsheets` penuh, sehingga peringatan "SpreadsheetApp ditolak" tidak muncul lagi dan pembacaan lebih cepat.
- **InaRISK**: server Google tidak dapat menjangkau `inarisk.bnpb.go.id:6443` ("Address unavailable", ±50 detik tertahan di `apiKonfig`). Pencarian nama layanan banjir dipindah ke peramban (`cariLayananKlien`, batas 6 detik); server tidak lagi memanggil InaRISK. `ujiLapisanLuar` menandai "tak terjangkau dari server Google" (bukan berarti layanan mati).
- **ZKGT (SIGI PUPR)**: proksi server menjawab 500; kini dimuat langsung oleh peramban, proksi hanya cadangan otomatis.
- Data asli (tiruan server): 597 stasiun, 413 petak, 712 JPL; QC peta (contoh & asli) dan `npm run check` lulus.
