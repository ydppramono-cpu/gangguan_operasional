# Ringkasan rilis v3.32.0 — tabel Kelambatan interaktif, satu sumber kode, kunci tampilan (9 Des 2026)

## Yang berubah di layar (diminta pemilik 9 Des 2026)
Menu **Kelambatan** — tabel peringkat frekuensi gangguan / menit kelambatan per Daop/Divre kini interaktif (pilihan pemilik: "Tabel + alur peringkat"):
- **Dua tampilan**: *Tabel* dan *Alur peringkat* (grafik garis peringkat 1–13 per bulan; 3 teratas kumulatif berwarna, lainnya abu-abu; arahkan kursor untuk menyorot, klik garis untuk kejadian bulan itu).
- **Tiga mode isi sel**: Peringkat dan nilai · Nilai saja · Perubahan dari bulan lalu (▲/▼ peringkat).
- **Urutkan**: klik judul kolom (bulan mana pun, kumulatif, atau Δ peringkat); `aria-sort` untuk pembaca layar.
- **Sorot baris & kolom** saat kursor di sel; tooltip sel: peringkat dari 13, jumlah kejadian, menit, pangsa %, perubahan dari bulan sebelumnya.
- **Kolom tren** (garis kecil peringkat Jan–bulan terpilih) di layar lebar.
- **Klik sel / nama wilayah** → panel rincian: 10 kejadian terbesar (menit) dari Gangguan_Induk untuk wilayah & bulan itu, angka sama persis dengan sel; tombol "Buka semua di Telusuri".
- Layar 400 px: tabel bergulir mendatar di dalam kartu, kolom Wilayah tetap.
- Warna tetap memakai tema produksi v4.2 (oranye) karena sel dibangun lewat `KAIRW.cell` yang sama.
- Sumber angka sama dengan slide PPT: `KAIReport.build({opts:{only:'kelambatan'}})` → `rankTableSlide` kini juga menyimpan `.data` terstruktur.

## Pengaman (keputusan pemilik 9 Des 2026)
- **Satu sumber kode**: `tools/cek_sumber.py` dipanggil `npm run pack` — menolak bila kode lokal tertinggal/mendahului GitHub, belum di-commit, atau versi tidak naik dari `tools/versi_terpasang.txt`.
- **Kunci tampilan**: `npm run test:visual` membandingkan 43 tangkapan (1440 & 400 px, semua menu/tab) dengan acuan; rilis ini hanya menyetujui `kelambatan-1440` dan `kelambatan-400`.
- **Tema produksi masuk repo**: `Tema.html` + `TemaPasang.gs` (v4.2) dari editor GAS kini bagian repo & paket tempel; emulator menyuntik tema seperti `doGet`.
- `cekTema` (fungsi editor) kini menolak pemanggil anonim (`pemilik_()`).

## Uji
`npm run check`, `STRICT=1 npm run test:emu` (0 galat konsol, 0 temuan kerapian), `test:visual` (2 acuan disetujui), switch, akses (30 fungsi publik), alur, pulau, sim, mutu, rhi, gapeka, bq, registri — lulus. Pemeriksa "kartu kosong" kini mengukur badan kartu (judul terlipat di 400 px bukan ruang kosong).

## Cara pasang
Tempel `Code.gs`, `Index.html`, **`Tema.html`, `TemaPasang.gs`** (ganti isi berkas bernama sama) ke editor GAS → Simpan → Deploy → Kelola deployment → Edit → Versi baru. Jangan hapus Tema.html/TemaPasang.gs.
