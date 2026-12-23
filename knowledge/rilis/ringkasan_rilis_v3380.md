# Ringkasan rilis v3.38.0 — WKP dari halaman web Rekap Window Time (23 Des 2026)

Keputusan pemilik 23 Des 2026: sumber WKP mulai Desember 2026 = halaman web intranet `http://10.6.54.81:8000/window-time/rekap`,
ditarik otomatis tiap tanggal 1 (data bulan sebelumnya), tanpa login. Server Google dan sandbox Claude tidak menjangkau
alamat 10.x, maka penarikan dijalankan skrip kecil di PC kantor yang mengirim ke web app.

## Data Desember 2026 (sudah masuk)
- Sumber: berkas ekspor `WKP_Window_Time_Desember_2026.xlsx` (1.645 baris, 1–23 Des 2026).
- 8 kegiatan sudah ada di tab (dari REKAP lama, 1 Des) → dilewati; 1.637 baris ditambahkan ke tab WKP baris 38238–39874,
  Baris sumber 1.000.001–1.001.637. Cadangan spreadsheet dibuat dulu di 02_DB_Database/99_Cadangan.
- 18 baris berisi persis sama (SHA sama) → server menghitung sekali; 45 baris berkunci sama tetapi keterangan berbeda tetap dihitung.

## Kode baru
- `src/40_WkpWeb.gs`: `doPost` (token Script Property `WKP_WEB_TOKEN`, pembandingan waktu-tetap, maks 5.000 catatan,
  LockService, cadangan `wkpCadangan_`), `wkpWebGabung_` murni (kunci isi tanggal + wilayah + kegiatan + program mulai;
  Baris sumber lanjut ≥ 1.000.001; SHA dari B:P; durasi G/J/P dihitung), editor `wkpWebBuatToken`, `wkpWebLog`.
- `tools/wkp/tarik_wkp_web.py` (PC kantor, Python bawaan): kenali tabel lewat judul kolom, berhenti tanpa mengirim bila
  kolom wajib tidak dikenali; `--periksa`, `--kering`, `--bulan`, `--paksa`; sekali kirim per bulan (`wkp_web_status.json`).
- `tools/wkp/pasang_jadwal_wkp.cmd`: Task Scheduler harian 07.15 (terkirim sekali per bulan, aman bila PC mati tanggal 1).
- Uji: `tests/server/test_wkp_web.js` (masuk `test:mutu`), `test_akses` (doPost tanpa token ditolak).

## Langkah pemilik
1. Tempel paket, Deploy → New version (doPost baru aktif di URL /exec yang sama).
2. Editor: jalankan `wkpWebBuatToken`, salin token dari log ke `wkp_web.ini` di PC kantor.
3. PC kantor: `python tarik_wkp_web.py --periksa` → kirim keluaran bila "BERHENTI"; lalu `--kering`; lalu `pasang_jadwal_wkp.cmd`.
4. Disarankan `wkpOtomatisHenti` (pembaruan dari REKAP xlsx tidak lagi menambah baris karena Baris sumber web ≥ 1.000.001).

Tampilan tidak berubah (tanpa perubahan UI).
