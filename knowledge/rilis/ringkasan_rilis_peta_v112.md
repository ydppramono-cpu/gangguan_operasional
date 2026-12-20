# Ringkasan rilis Peta Prasarana v1.1.2 (20 Des 2026)

Tindak lanjut log 20 Des 2026 10.02 (`sinkronFasilitasOsm`).

1. **Izin Sheets** (`Specified permissions are not sufficient to call SpreadsheetApp.openById`): pembacaan spreadsheet lewat `buka_()` — SpreadsheetApp dulu; bila token ditolak, baca lewat Sheets API v4 (layanan lanjutan `Sheets`, kini diaktifkan di appsscript.json, atau REST + token skrip). Cakupan tetap hanya-baca (`spreadsheets.readonly`); tanggal dibaca sebagai nomor seri seperti sebelumnya.
2. **Overpass**: kueri diringankan (hanya objek bertag rel/lahan rel; filter nama atas semua objek Indonesia ditolak cermin). Halaman galat XHTML Overpass kini dilaporkan dengan kalimat galatnya ("Overpass menolak: …").
3. **Cadangan bila semua Overpass gagal**: geocoder berbasis OSM tanpa kunci, Photon (komoot) lalu Nominatim (≤ 1 permintaan/detik), kata cari: Balai Yasa, Depo/Dipo Lokomotif, Depo/Dipo Kereta, Depo Lok; hanya hasil Indonesia dan nama memuat depo/dipo/balai yasa.
4. Uji: test_model (halaman galat XHTML, Photon, Nominatim), tiruan server (SpreadsheetApp ditolak → Sheets API REST dan layanan lanjutan; Overpass ditolak → Photon): 597 stasiun, 413 petak, 712 JPL sama dengan baca SpreadsheetApp. QC peta lulus.
