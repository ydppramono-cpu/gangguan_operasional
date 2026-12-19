# Ringkasan rilis Peta Prasarana v1.1.0 (20 Des 2026)

## Perbaikan
- **Skema emplasemen tidak tersedia**: bila Script Property `EMP_SVG_ID` kosong, server mencari berkas `emplasemen_svg.json` yang dapat dibaca akun skrip (pesan galat jelas bila tidak ada).
- **Bahaya banjir (InaRISK)**: nama layanan dicari otomatis di folder `inaRISK` (urutan pola: `layer_bahaya_banjir`, `layer_…banjir` bukan bandang, `INDEKS_BAHAYA_BANJIR`); bawaan diganti ke `INDEKS_BAHAYA_BANJIR`.
- **Zona kerentanan gerakan tanah (SIGI PUPR)**: dimuat lewat proksi server `apiUbin` (layanan menolak CORS peramban). Lapisan luar lain yang gagal 3 ubin berturut otomatis pindah ke proksi; baru dinonaktifkan bila proksi juga gagal.
- Legenda kelas ZKGT (tinggi, menengah, rendah, berpotensi banjir bandang) dari renderer layanan.

## Data referensi baru (KAI_Referensi_Turunan, Script Property `REFERENSI_DB_ID`)
- **Depo kereta (19) dan lokomotif (14)** dari Buku Dukungan Sarana GAPEKA 2025: letak = bangunan depo OpenStreetMap sejenis ≤ 3 km dari stasiun induk (depo kereta tidak dicocokkan ke depo gerbong), kurasi bersumber (Malang → Stasiun Malang Kotalama), selain itu kompleks stasiun induk. Kartu: siap guna, siap operasi/perbaikan, km per hari, jam efektif, daftar KA dilayani.
- **Balai Yasa** dari OpenStreetMap (`sinkronFasilitasOsm`, Overpass, disimpan di Script Properties).
- **JPL**: nama stasiun → kode; digambar hanya bila km jatuh di rentang petaknya (±0,5 km) atau di petak yang berujung di stasiun ujung yang dikenal. Data asli: 712 dari 1.404 tergambar; 173 km di luar rentang petak dan 519 petak tidak ada di GAPEKA 2026 tidak digambar (ringkasan di laci Data).
- **Resor JR**: warna petak per resor (tab resor_petak dua arah, lalu resor_stasiun); petak batas antar-resor tidak diwarnai satu resor.
- Audit koordinat: tab `stasiun_koordinat` berbeda > 1 km dari master untuk KTG (1.126,9 km), CP (108,9), LR (29,5), LTD (14,7), KDG (12,4), KOS (7,2), DWN (6,9), BTG (1,7). Peta memakai master; daftar dicetak `segarkanPeta`.

## Tampilan baru (rel ikon + laci)
- Rel ikon kiri (Lapisan, Legenda, Data, Info) membuka laci 320 px; laci Lapisan punya kolom cari dan grup lipat, transparansi per lapisan luar, saklar warna petak THI / Resor JR / Polos.
- Kartu ringkas berpanah menempel di titik (ikut bergeser bersama peta); tombol **Rincian** membuka lembar samping bertab (Ringkasan, Emplasemen dengan skema, THI, Kecepatan, Kejadian, JPL, KA dilayani).
- Transisi: `@starting-style` + `transition-behavior: allow-discrete` untuk laci/lembar/dialog, View Transitions untuk ganti tab, `<dialog>` untuk skema besar; `prefers-reduced-motion` dihormati. Seluler: rel menjadi bilah bawah, kartu langsung menjadi lembar bawah.
- Pencarian: stasiun, petak, km, **JPL <nomor>**, nama depo/balai yasa.

## QC
- `npm run peta:qc` (aturan tetap di CLAUDE.md): ESLint, uji model (JPL, resor, depo baru), `qc_data.js` (mutu data), pratinjau, `tangkap.js` desktop & seluler (galat konsol, teks meluap, kartu menutupi rel/laci, garis skema emplasemen, teks catatan verifikasi). Data asli: lulus, 0 temuan.
