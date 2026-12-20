# Ringkasan rilis Peta Prasarana v1.2.0 (20 Des 2026)

Keputusan pemilik 20 Des 2026: bahaya bencana tampil sebagai **ubin raster langsung**, sumber **global terbuka**, metode ringan, cepat, akurat.

## Lapisan bencana baru (grup "Risiko bencana")
| Lapisan | Sumber | Cara muat | Catatan jujur di UI |
|---|---|---|---|
| Genangan banjir sungai periode ulang 100 tahun | GloFAS `FloodHazard100y` (Copernicus EMS, JRC/ECMWF), WMS publik tanpa token, EPSG:3857 | ubin WMS langsung dari peramban; proksi server otomatis bila CORS menolak | model sungai > 500 km², bukan peta resmi nasional |
| Kerentanan tanah longsor | NASA Global Landslide Susceptibility (Stanley & Kirschbaum 2017, pembaruan 2023), ArcGIS MapServer | ubin `export` langsung | resolusi ±1 km, 5 kelas sangat rendah – sangat tinggi |
| Gempa historis M5+ sejak 1976 | USGS ComCat FDSN (domain publik) | GeoJSON diambil sekali saat lapisan dinyalakan (peramban; cadangan `apiGempa` server, cache 24 jam) | kejadian masa lalu, bukan peluang gempa mendatang |

Kartu gempa: magnitudo, kedalaman, waktu WIB, stasiun terdekat (jarak episenter garis lurus). Warna titik menurut kedalaman (dangkal < 70 km merah), besar menurut magnitudo.
InaRISK BNPB (banjir, longsor) dan ZKGT Badan Geologi tetap tersedia sebagai lapisan resmi tambahan (mati bawaan).

## Struktur kode
- Jenis lapisan luar baru `wms` (templat `{bbox-epsg-3857}`) di katalog `00_Konfig`, peramban, proksi `apiUbin`, `ujiLapisanLuar`, dan server lokal.
- Fungsi murni `Model.ringkasGempa` (uji: magnitudo kosong dibuang, urut terbaru).
- QC: skenario gempa (data uji di peramban) di `tangkap.js`; QC contoh & asli lulus, `npm run check` lulus.
