# Ringkasan rilis v3.32.2 — perbaikan impor Pranopka (9 Des 2026)

Gejala: `imporPranopkaJalankan` berhenti setelah ±5 menit dengan "Cannot retrieve the next object: iterator has reached the end" di `impbFolder_`.
Penyebab: fungsi mencari berkas Pranopka di folder induk DB Batubara, padahal DB Batubara tidak berada di folder 05_Batubara (induknya juga tidak terbaca oleh akun yang menjalankan skrip).
Perbaikan: berkas Input Pranopka dicari menurut nama di seluruh Drive yang dapat dibaca; folder kerja = folder berkas Pranopka (atau My Drive bila tidak terbaca); ID cadangan dicatat sebelum disalin sehingga jalan ulang tidak membuat cadangan ganda. Tidak ada baris yang tertulis pada percobaan gagal (penulisan terjadi sesudah langkah yang gagal). Tampilan tidak berubah.
