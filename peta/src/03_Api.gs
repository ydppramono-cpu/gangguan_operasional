/**
 * 03_Api.gs — satu pintu ke peramban. Fungsi tanpa akhiran "_" dapat dipanggil google.script.run;
 * semua masukan divalidasi dengan daftar tertutup. Galat dikembalikan sebagai { ok:false, error }.
 */
var BAGIAN_ = ['jaringan', 'indeks', 'operasi'];

function doGet() {
  var t = HtmlService.createTemplateFromFile('Index');
  return t.evaluate()
    .setTitle(KONFIG.NAMA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Dipakai Index.html: <?!= include('Css'); ?> */
function include(nama) { return HtmlService.createHtmlOutputFromFile(nama).getContent(); }

function aman_(fn) {
  try { return fn(); } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

/** Konfigurasi klien: versi, katalog lapisan luar, peta dasar. */
function apiKonfig() {
  return aman_(function () {
    return { ok: true, versi: KONFIG.VERSI, nama: KONFIG.NAMA, petaDasar: KONFIG.PETA_DASAR, lapisan: Sumber.lapisan(), gempaUrl: KONFIG.GEMPA };
  });
}

/**
 * Bagian paket peta. bagian ∈ BAGIAN_:
 * jaringan = GeoJSON rel, petak, batas kecepatan, stasiun, wilayah; indeks = detail stasiun/petak/blok;
 * operasi = THI per petak + kejadian 12 bulan.
 */
function apiPeta(bagian) {
  return aman_(function () {
    if (BAGIAN_.indexOf(bagian) < 0) return { ok: false, error: 'Bagian tidak dikenal.' };
    var pk = Sumber.paket(false);
    if (bagian === 'jaringan') return { ok: true, geo: pk.geo, lisensi: pk.lisensi, dibangun: pk.dibangun, statRef: pk.statRef };
    if (bagian === 'indeks') return { ok: true, stasiun: pk.stasiun, petak: pk.petak, blok: pk.blok, fasilitas: pk.fasilitas, jpl: pk.jpl, resor: pk.resor };
    return { ok: true, thi: pk.thi, kejadian: pk.kejadian, stat: pk.stat };
  });
}

/** SVG skema emplasemen. id berbentuk "<lembar>|<titik_id>" dan harus ada di indeks stasiun. */
function apiEmplasemen(id) {
  return aman_(function () {
    id = String(id || '');
    if (!/^[A-Z0-9-]{1,12}\|[A-Z0-9-]{3,30}$/.test(id)) return { ok: false, error: 'Id emplasemen tidak sah.' };
    var pk = Sumber.paket(false), dikenal = Object.keys(pk.stasiun).some(function (k) { return pk.stasiun[k].emp && pk.stasiun[k].emp.id === id; });
    if (!dikenal) return { ok: false, error: 'Emplasemen tidak dikenal.' };
    return { ok: true, svg: Sumber.emplasemen(id) };
  });
}

/** Ubin lapisan luar lewat server (untuk layanan tanpa CORS). id dari katalog; q = {z,x,y} atau {bbox}. */
function apiUbin(id, q) {
  return aman_(function () {
    if (!/^[a-z0-9-]{2,30}$/.test(String(id || '')) || !q || typeof q !== 'object') return { ok: false, error: 'Permintaan ubin tidak sah.' };
    return { ok: true, png: Sumber.ubin(String(id), q) };
  });
}

/** Gempa historis USGS ringkas (cadangan bila peramban tidak dapat mengambil langsung). Tanpa masukan. */
function apiGempa() {
  return aman_(function () { return { ok: true, gempa: Sumber.gempa() }; });
}
