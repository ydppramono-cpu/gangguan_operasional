/**
 * 11_SeedReferensi.gs — letak depo yang tidak berada di stasiun kodenya sendiri (kurasi bersumber).
 * Hanya dipakai bila bangunan depo tidak ditemukan di OpenStreetMap (≤ 3 km dari stasiun induk).
 * stasiun = kode stasiun yang kompleksnya menampung depo; lat/lon hanya diisi bila koordinat bangunan terverifikasi.
 */
var KURASI_FASILITAS = [
  { jenis: 'ka', kode: 'ML', stasiun: 'MLK', catatan: 'Depo di Stasiun Malang dipindahkan bertahap ke Stasiun Malang Kotalama',
    sumber: 'Wikipedia: Malang railway station (diakses 19 Des 2026)' }
];
