/**
 * 06_Api.gs — satu-satunya fungsi yang dipanggil browser lewat google.script.run.
 * Akses terbuka (keputusan 15 Okt 2026: tanpa kode akses/RBAC). Semua mengembalikan { ok:true, ... } atau { ok:false, error }.
 */
function guard_(fn) {
  var t0 = Date.now();
  try { var r = fn(); if (r && typeof r === 'object') r._ms = Date.now() - t0; return r; }   // _ms = lama kerja server (untuk ukur waktu muat)
  catch (e) { return { ok: false, error: String(e && e.message || e), _ms: Date.now() - t0 }; }
}

function snapshotOrError_() {
  var p = Store.pointer();
  if (!p) throw new Error('Data belum tersedia. Pemilik app perlu menjalankan setupOtomatis() sekali dari editor.');
  if (!p.meta || p.meta.schema !== CONFIG.SCHEMA) {
    throw new Error('Data sedang disiapkan untuk versi aplikasi baru (otomatis ±15 menit). Pemilik app bisa mempercepat dengan menjalankan syncNow() dari editor.');
  }
  return p;
}

/** Data inti (tanpa uraian) untuk semua halaman. */
function apiBootstrap() {
  return guard_(function () {
    var p = snapshotOrError_();
    return { ok: true, meta: p.meta, status: getStatus_(), core: Store.payload('core'), config: clientConfig_() };
  });
}

/** Uraian kejadian lengkap + tindak lanjut (dimuat terpisah setelah layar pertama tampil). */
function apiNarratives(version) {
  return guard_(function () {
    var p = snapshotOrError_();
    if (version && p.version !== version) return { ok: false, stale: true, error: 'Data baru tersedia. Muat ulang halaman.' };
    return { ok: true, version: p.version, narr: Store.payload('narr') };
  });
}

/** Data referensi: stasiun, petak, KA, JPL, armada, jadwal (dimuat paralel di latar belakang). */
function apiRef(version) {
  return guard_(function () {
    var p = snapshotOrError_();
    if (version && p.version !== version) return { ok: false, stale: true, error: 'Data baru tersedia. Muat ulang halaman.' };
    return { ok: true, version: p.version, ref: Store.payload('ref') };
  });
}

/**
 * Data grafik perjalanan (Marey) GAPEKA 2026 — statis dari 19_SeedGapeka26.gs, tidak bergantung snapshot gangguan.
 * @return {{ok: boolean, gz: string}} gz = base64(gzip(JSON)) dibuka di browser (KAI.gunzipJson).
 */
function apiGapeka26() {
  return apiGapeka('2026');
}

/**
 * Data grafik perjalanan per versi GAPEKA (statis dari 19_SeedGapeka26.gs, 20_SeedGapeka25.gs).
 * @param {string} tahun '2025' | '2026' (daftar tertutup — nilai lain ditolak).
 * @return {{ok: boolean, tahun: string, gz: string}}
 */
function apiGapeka(tahun) {
  return guard_(function () {
    var SEEDS = { '2025': typeof SEED_GAPEKA25_GZ !== 'undefined' ? SEED_GAPEKA25_GZ : '', '2026': SEED_GAPEKA26_GZ };
    var t = String(tahun || '2026');
    if (!Object.prototype.hasOwnProperty.call(SEEDS, t) || !SEEDS[t]) throw new Error('Data GAPEKA ' + t + ' tidak tersedia.');
    return { ok: true, tahun: t, gz: SEEDS[t] };
  });
}

/**
 * Program operasi satu KA: pola Jalan/Batal harian per bulan 2026, km & frekuensi, rute stasiun (GAPEKA 2025).
 * @param {string} no nomor KA; divalidasi pola nomor dan harus tercatat di SEED_OPS (daftar tertutup).
 * @return {{ok: boolean, ka: Object}}
 */
function apiKaOps(no) {
  return guard_(function () {
    var s = String(no || '').toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z]{0,2}\d{1,5}[A-Z]{0,3}$/.test(s) || !Ops.known(s)) throw new Error('Nomor KA tidak dikenal di laporan program operasi.');
    return { ok: true, ka: Ops.kaDetail(s) };
  });
}

/**
 * Tabel KA jalan/batal satu bulan (menu Skenario). Laporan KA Berjalan & Batal 2026 (SEED_OPS).
 * @param {string} ym 'YYYY-MM' atau kosong (= bulan terakhir); harus salah satu bulan laporan (daftar tertutup).
 * @return {{ok: boolean, gz: string}}
 */
function apiJalanBatal(ym) {
  return guard_(function () {
    var v = String(ym || '');
    if (v && !/^\d{4}-\d{2}$/.test(v)) throw new Error('Format bulan tidak sah.');
    var d = Ops.jalanBatal(v);
    return { ok: true, gz: Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(d), 'application/json')).getBytes()) };
  });
}

function apiStatus() {
  return guard_(function () {
    var p = Store.pointer(), log = [];
    try { log = JSON.parse(PropertiesService.getScriptProperties().getProperty('CHANGELOG') || '[]'); } catch (e) { log = []; }
    return { ok: true, version: p && p.version, builtAt: p && p.meta && p.meta.builtAt, schemaOk: !!(p && p.meta && p.meta.schema === CONFIG.SCHEMA),
      status: getStatus_(), changelog: log };
  });
}

/** Konfigurasi yang aman dibagikan ke browser (tanpa ID sumber). */
/** Alamat /exec web app untuk tombol "Salin tautan" (kosong bila tidak tersedia, mis. di emulator). */
function appUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

function clientConfig_() {
  return {
    appName: CONFIG.APP_NAME, appVersion: CONFIG.APP_VERSION, rule: CONFIG.RULE_VERSION, url: appUrl_(),
    componentRule: CONFIG.COMPONENT_RULE_VERSION, heavy: CONFIG.THRESHOLD_HEAVY_MIN, top: CONFIG.THRESHOLD_TOP_MIN,
    smallBase: CONFIG.SMALL_BASE, ageWarn: CONFIG.AGE_WARN_YEARS, jplKm: CONFIG.JPL_MATCH_KM, rate: CONFIG.RATE_PER_HOUR, classMeta: CLASS_META,
    crossing: CROSSING_RULES.map(function (c) { return { id: c.id, label: c.label }; }),
    components: COMPONENT_RULES.map(function (c) { return { id: c.id, label: c.label, re: String(c.re) }; })
      .concat([{ id: 'lain', label: 'Lainnya', re: '' }]),
    classRules: CLASS_RULES.map(function (r) { return { kelas: r.kelas, kategori: r.kategori || [], sub: r.sub ? String(r.sub) : '', catatan: r.catatan || '' }; })
  };
}
