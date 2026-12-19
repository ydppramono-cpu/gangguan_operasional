/**
 * 00_Konfig.gs — konfigurasi proyek Apps Script "Peta Prasarana KAI" (berdiri sendiri, terpisah dari dashboard).
 * ID spreadsheet/berkas TIDAK ditulis di sini: isi Script Properties (lihat peta/README.md).
 */
var KONFIG = {
  VERSI: '1.0.0',
  NAMA: 'Peta Prasarana KAI',
  CACHE_DETIK: 6 * 3600,
  KEJADIAN_BULAN: 12,
  PROP: {
    PRASARANA: 'PRASARANA_DB_ID',   // spreadsheet "GAPEKA 2026 – Basis Data Prasarana"
    EMP_SVG: 'EMP_SVG_ID',          // berkas emplasemen_svg.json di Drive
    THI: 'THI_DB_ID',               // spreadsheet berisi tab THI (opsional)
    GANGGUAN: 'GANGGUAN_DB_ID',     // spreadsheet berisi tab Gangguan_Induk (opsional)
    LAPISAN: 'LAPISAN_LUAR_JSON'    // tambahan/ubahan katalog lapisan luar (opsional, JSON array)
  },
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
    { id: 'bnpb-banjir', grup: 'risiko', nama: 'Bahaya banjir (InaRISK BNPB)', jenis: 'arcgis', aktif: false, opasitas: 0.55,
      url: 'https://inarisk.bnpb.go.id:6443/arcgis/rest/services/inaRISK/layer_bahaya_banjir/ImageServer/exportImage',
      warna: '#2F7FC1', atribusi: 'InaRISK © BNPB' },
    { id: 'bnpb-longsor', grup: 'risiko', nama: 'Bahaya tanah longsor (InaRISK BNPB)', jenis: 'arcgis', aktif: false, opasitas: 0.55,
      url: 'https://inarisk.bnpb.go.id:6443/arcgis/rest/services/inaRISK/layer_bahaya_tanah_longsor/ImageServer/exportImage',
      warna: '#7B4FA0', atribusi: 'InaRISK © BNPB' },
    { id: 'pvmbg-zkgt', grup: 'risiko', nama: 'Zona kerentanan gerakan tanah (Badan Geologi)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: 'https://sigi.pu.go.id/portalpupr/rest/services/Zonasi_Overlay/MapServer/export',
      warna: '#B8B3FC', atribusi: 'Zona kerentanan gerakan tanah © PVMBG Badan Geologi, layanan SIGI PUPR' },
    { id: 'esdm-wiup', grup: 'sumberdaya', nama: 'Wilayah izin usaha pertambangan (ESDM)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: '', warna: '#8A5A2B', atribusi: 'Minerba One Map Indonesia © Kementerian ESDM' },
    { id: 'esdm-potensi', grup: 'sumberdaya', nama: 'Potensi mineral dan batubara (Badan Geologi)', jenis: 'arcgis', aktif: false, opasitas: 0.6,
      url: '', warna: '#A0522D', atribusi: 'Peta sumber daya mineral © Badan Geologi ESDM' }
  ],
  PETA_DASAR: 'https://tiles.openfreemap.org/styles/positron'
};
