/**
 * 00_Konfig.gs — konfigurasi proyek Apps Script "Peta Prasarana KAI" (berdiri sendiri, terpisah dari dashboard).
 * ID spreadsheet/berkas TIDAK ditulis di sini: isi Script Properties (lihat peta/README.md).
 */
var KONFIG = {
  VERSI: '1.2.0',
  NAMA: 'Peta Prasarana KAI',
  CACHE_DETIK: 6 * 3600,
  KEJADIAN_BULAN: 12,
  PROP: {
    PRASARANA: 'PRASARANA_DB_ID',   // spreadsheet "GAPEKA 2026 – Basis Data Prasarana"
    EMP_SVG: 'EMP_SVG_ID',          // berkas emplasemen_svg.json di Drive
    THI: 'THI_DB_ID',               // spreadsheet berisi tab THI (opsional)
    GANGGUAN: 'GANGGUAN_DB_ID',     // spreadsheet berisi tab Gangguan_Induk (opsional)
    LAPISAN: 'LAPISAN_LUAR_JSON',   // tambahan/ubahan katalog lapisan luar (opsional, JSON array)
    REFERENSI: 'REFERENSI_DB_ID',   // spreadsheet KAI_Referensi_Turunan (depo, JPL, resor) — opsional
    OSM: 'FASILITAS_OSM_JSON'       // diisi sinkronFasilitasOsm() (depo & balai yasa dari OpenStreetMap)
  },
  TAB_REFERENSI: ['depo_ka_2025', 'duksar_lok_depo', 'jpl', 'resor_meta', 'resor_stasiun', 'resor_petak', 'stasiun_koordinat'],
  // Cermin Overpass dicoba berurutan; instans utama sering menolak alamat server Google ("Address unavailable").
  OVERPASS: ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://lz4.overpass-api.de/api/interpreter'],
  // Cadangan bila semua Overpass gagal: geocoder berbasis OSM (tanpa kunci). Photon (komoot) lalu Nominatim (OSMF, ≤ 1 permintaan/detik).
  PHOTON: 'https://photon.komoot.io/api/',
  // Gempa historis (USGS ComCat, domain publik): M ≥ 5 di kotak Indonesia sejak 1976.
  GEMPA: 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventtype=earthquake&minmagnitude=5' +
    '&minlatitude=-11.5&maxlatitude=6.5&minlongitude=94&maxlongitude=141.5&starttime=1976-01-01&orderby=time&limit=20000',
  NOMINATIM: 'https://nominatim.openstreetmap.org/search',
  CARI_FASILITAS: ['Balai Yasa', 'Depo Lokomotif', 'Dipo Lokomotif', 'Depo Kereta', 'Dipo Kereta', 'Depo Lok'],
  TAB_PRASARANA: ['lembar_blok', 'stasiun', 'titik_km', 'petak', 'profil_segmen', 'batas_kecepatan', 'tinggi_profil',
    'catatan_titik', 'emplasemen', 'emplasemen_jalur'],
  TAB_THI: 'THI',
  TAB_GANGGUAN: 'Gangguan_Induk',
  /**
   * Katalog lapisan luar. jenis: 'xyz' (ubin {z}/{x}/{y}), 'arcgis' (MapServer/export atau ImageServer/exportImage
   * dengan {bbox-epsg-3857}). Lapisan dengan url kosong tidak ditampilkan. Lapisan yang ubinnya gagal dimuat
   * dimatikan otomatis di peramban.
   */
  LAPISAN_LUAR: [
    { id: 'orm-standar', grup: 'jaringan', nama: 'Jaringan rel OpenRailwayMap', jenis: 'xyz', aktif: true, opasitas: 0.9,
      url: 'https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', maks: 19,
      atribusi: 'Gaya © OpenRailwayMap (CC-BY-SA 2.0), data © kontributor OpenStreetMap' },
    { id: 'orm-kecepatan', grup: 'jaringan', nama: 'Kecepatan maksimum (OSM)', jenis: 'xyz', aktif: false, opasitas: 0.9,
      url: 'https://tiles.openrailwaymap.org/maxspeed/{z}/{x}/{y}.png', maks: 19,
      atribusi: 'Gaya © OpenRailwayMap (CC-BY-SA 2.0), data © kontributor OpenStreetMap' },
    { id: 'orm-listrik', grup: 'jaringan', nama: 'Elektrifikasi (OSM)', jenis: 'xyz', aktif: false, opasitas: 0.9,
      url: 'https://tiles.openrailwaymap.org/electrification/{z}/{x}/{y}.png', maks: 19,
      atribusi: 'Gaya © OpenRailwayMap (CC-BY-SA 2.0), data © kontributor OpenStreetMap' },
    // Bencana, sumber global terbuka (dimuat langsung oleh peramban; proksi server hanya cadangan).
    { id: 'glofas-banjir', grup: 'risiko', nama: 'Genangan banjir sungai, periode ulang 100 tahun (GloFAS)', jenis: 'wms', aktif: false, opasitas: 0.7,
      url: 'https://ows.globalfloods.eu/glofas-ows/ows.py?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=FloodHazard100y&STYLES=' +
        '&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE',
      warna: '#2F7FC1', legenda: [['#9ECAE1', 'Genangan dangkal'], ['#2171B5', 'Genangan dalam'], ['#08306B', 'Badan air permanen']],
      atribusi: 'Flood hazard 100 year © Copernicus Emergency Management Service, GloFAS (JRC/ECMWF); model sungai > 500 km², bukan peta resmi nasional' },
    { id: 'nasa-longsor', grup: 'risiko', nama: 'Kerentanan tanah longsor (NASA)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: 'https://maps.nccs.nasa.gov/mapping/rest/services/landslide_viewer/Landslide_Susceptibility_Update_2023/MapServer/export',
      warna: '#D7301F', legenda: [['#2C7BB6', 'Sangat rendah'], ['#ABD9E9', 'Rendah'], ['#FFFFBF', 'Sedang'], ['#FDAE61', 'Tinggi'], ['#D7191C', 'Sangat tinggi']],
      atribusi: 'Global Landslide Susceptibility © NASA (Stanley & Kirschbaum 2017, pembaruan 2023), resolusi ±1 km' },
    { id: 'bnpb-banjir', grup: 'risiko', nama: 'Bahaya banjir (InaRISK BNPB)', jenis: 'arcgis', aktif: false, opasitas: 0.55,
      url: 'https://inarisk.bnpb.go.id:6443/arcgis/rest/services/inaRISK/INDEKS_BAHAYA_BANJIR/ImageServer/exportImage',
      cari: { folder: 'https://inarisk.bnpb.go.id:6443/arcgis/rest/services/inaRISK', pola: ['^layer_bahaya_banjir$', '^layer_.*banjir(?!.*bandang)', '^INDEKS_BAHAYA_BANJIR$'] },
      warna: '#2F7FC1', legenda: [['#2F7FC1', 'Bahaya banjir (rendah → tinggi)']], atribusi: 'InaRISK © BNPB' },
    { id: 'bnpb-longsor', grup: 'risiko', nama: 'Bahaya tanah longsor (InaRISK BNPB)', jenis: 'arcgis', aktif: false, opasitas: 0.55,
      url: 'https://inarisk.bnpb.go.id:6443/arcgis/rest/services/inaRISK/layer_bahaya_tanah_longsor/ImageServer/exportImage',
      warna: '#7B4FA0', legenda: [['#7B4FA0', 'Bahaya tanah longsor (rendah → tinggi)']], atribusi: 'InaRISK © BNPB' },
    { id: 'pvmbg-zkgt', grup: 'risiko', nama: 'Zona kerentanan gerakan tanah (Badan Geologi)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: 'https://sigi.pu.go.id/portalpupr/rest/services/Zonasi_Overlay/MapServer/export',
      warna: '#B8B3FC', legenda: [['#FCF3BB', 'Tinggi'], ['#B8B3FC', 'Menengah'], ['#B6F2FC', 'Rendah'], ['#FCC5C9', 'Berpotensi banjir bandang']], atribusi: 'Zona kerentanan gerakan tanah © PVMBG Badan Geologi, layanan SIGI PUPR' },
    { id: 'esdm-wiup', grup: 'sumberdaya', nama: 'Wilayah izin usaha pertambangan (ESDM)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: '', warna: '#8A5A2B', atribusi: 'Minerba One Map Indonesia © Kementerian ESDM' },
    { id: 'esdm-potensi', grup: 'sumberdaya', nama: 'Potensi mineral dan batubara (Badan Geologi)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: '', warna: '#A0522D', atribusi: 'Peta sumber daya mineral © Badan Geologi ESDM' }
  ],
  PETA_DASAR: 'https://tiles.openfreemap.org/styles/positron'
};
