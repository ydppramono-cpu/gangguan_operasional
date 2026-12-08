# Ringkasan rilis v3.31.1 — perbaikan halaman Batubara kosong (8 Des 2026)

## Gejala
Ruang kerja Batubara (Hari ini, Capaian, Penyebab) tampil kosong di bawah bilah saringan setelah data BAM/BAB Oktober–November masuk ke REAL_TERMINAL (6 Des 2026).

## Penyebab
3.056 baris BAM baru belum punya BAB pasangan, sehingga kolom `relasi` kosong. `K.terminal` di `Js.BbData` memanggil `r.relasi.replace(...)` → galat JavaScript di setiap halaman Batubara (diulang 238 kali di emulator dengan data asli).

## Perbaikan
- **Data (langsung berlaku, tanpa tempel kode):** `relasi` 3.056 baris diisi = relasi terbanyak nomor KA yang sama di REAL_TERMINAL lama (3.034), nomor dasar untuk nomor berakhiran P (17), M_KA (4), relasi terbanyak stasiun muat bila nomor KA tidak cocok stasiun (1: KA 8602 di MLI → MLI-SIG). Semua 20.712 baris kini berelasi.
- **Kode:** `Js.BbData` `K.terminal` aman bila relasi kosong (`String(r.relasi || '')`).
- **Alat:** `tools/impor/staging_bulanan.py bambab` mengisi relasi BAM tanpa BAB dengan aturan yang sama (`relasi_peta`).

## Uji
Emulator dengan snapshot asli (di luar repo, `BB_FIXTURE`): galat konsol 238 → 0 di bb-hariini, bb-capaian, bb-siklus. `npm run check` + semua uji.
