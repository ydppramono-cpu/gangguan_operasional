/**
 * 00_Server.gs — Dashboard Gangguan v5: halaman web, API data, pengolahan dari snapshot dashboard v3 (hanya dibaca).
 * Alur: snapshot (core, narr, ref) + data dasar v5 → V5Olah → hasil gzip di folder data dasar + CacheService.
 */
var KONFIG = {
  VERSI: '5.1.1',
  FOLDER_SNAPSHOT: 'KAI Dashboard v2 — Snapshot (jangan dibagikan)',
  FOLDER_DASAR: 'KAI | v5 Data Dasar',
  BAGIAN: { data: 'hasil', bulanan: 'hasil', sarana: 'hasil', ekonomi: 'hasil', emp: 'dasar', ka: 'dasar' }   // daftar tertutup untuk apiData
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('Dashboard Gangguan v5')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Dipanggil peramban. bagian: data | bulanan | sarana | ekonomi | emp | ka. */
function apiData(bagian) {
  try {
    var jenis = Object.prototype.hasOwnProperty.call(KONFIG.BAGIAN, bagian) ? KONFIG.BAGIAN[bagian] : null;
    if (!jenis) return { galat: 'Bagian data tidak dikenal' };
    var p = penunjuk_(); if (jenis === 'hasil' && !p) { segarkan_(); p = penunjuk_(); }
    if (jenis === 'hasil' && !p[bagian]) return { galat: 'Data ' + bagian + ' belum tersedia di snapshot.' };
    var id = jenis === 'hasil' ? p[bagian] : prop_('BERKAS_' + bagian.toUpperCase()), k = bagian + ':' + (jenis === 'hasil' ? p.versi : prop_('DASAR_VERSI'));
    var t = cacheAmbil_(k); if (!t) { t = isi_(id); cacheSimpan_(k, t); }
    return { gz: t, versi: p ? p.versi : '' };
  } catch (e) { console.error(e && e.stack || e); return { galat: 'Data belum siap. Jalankan pasangV5 dari editor Apps Script.' }; }
}

/* ---------- pemilik, dari editor ---------- */

/** Jalankan sekali: cari folder, bangun data, pasang pemicu tiap 30 menit. */
function pasangV5() {
  pemilik_(); var P = PropertiesService.getScriptProperties();
  P.setProperty('FOLDER_SNAPSHOT_ID', cariFolder_(KONFIG.FOLDER_SNAPSHOT, /^core-/)); P.setProperty('FOLDER_DASAR_ID', cariFolder_(KONFIG.FOLDER_DASAR, /^v5-dasar/, prop_('FOLDER_SNAPSHOT_ID')));
  bacaDasar_(); segarkan_(true);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'terjadwal_') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('terjadwal_').timeBased().everyMinutes(30).create();
  var h = periksaV5(); console.log(h); return h;
}
/** Bangun ulang sekarang, misalnya setelah data dasar diganti. */
function segarkanV5() { pemilik_(); bacaDasar_(); segarkan_(true); var h = periksaV5(); console.log(h); return h; }
/** Ringkasan isi data yang sedang dipakai. */
function periksaV5() { pemilik_(); var p = penunjuk_(); return p ? 'Snapshot ' + p.versi + ', kejadian ' + p.kejadian + ', bulan terakhir ' + p.bulan + ', dibangun ' + p.dibuat + ', lama ' + p.lama + ' detik' : 'Belum ada data. Jalankan pasangV5.'; }
function terjadwal_() { segarkan_(false); }

/* ---------- pengolahan ---------- */

function segarkan_(paksa) {
  var kunci = LockService.getScriptLock(); if (!kunci.tryLock(paksa ? 120000 : 5000)) return;
  try {
    var t0 = Date.now(), s = snapshot_(), lama = penunjuk_(), kini = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'), tanda = s.versi + '|' + prop_('DASAR_VERSI') + '|' + kini.slice(0, 7) + '|' + KONFIG.VERSI + '|' + s.rhikg + '|' + s.okp;
    if (!paksa && lama && lama.tanda === tanda) return;
    var core = buka_(isi_(s.core)), narr = buka_(isi_(s.narr)), ref = buka_(isi_(s.ref)), O = V5Olah, ym = O.akhir(core, kini);
    var letak = O.letakKejadian(core, narr, O.siapkan(buka_(isi_(prop_('BERKAS_LETAK'))), ref)), D = O.peta(buka_(isi_(prop_('BERKAS_DASAR'))), core, ref, letak.ev, ym);
    var B = O.bulanan(core, O.uang(modulV3_(), core, ref, kini), ym), n = D.ev.length; D.versi = s.versi;
    var A = V5Armada.sarana(core, ref, s.rhikg ? buka_(isi_(s.rhikg)) : null, D.ym);
    var p = { okp: s.okp, versi: s.versi + '-' + t0, tanda: tanda, kejadian: n, bulan: ym, dibuat: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm'), data: tulis_('v5-hasil-data.b64', D), bulanan: tulis_('v5-hasil-bulanan.b64', B), sarana: tulis_('v5-hasil-sarana.b64', A) };
    core = narr = ref = letak = D = B = A = null;
    if (lama && lama.ekonomi && lama.okp === s.okp && lama.vEkonomi === KONFIG.VERSI) { p.ekonomi = lama.ekonomi; p.vEkonomi = lama.vEkonomi; }   // okupansi harian besar: dihitung ulang hanya bila sumbernya berganti
    else if (s.okp) { p.ekonomi = tulis_('v5-hasil-ekonomi.b64', V5Armada.ekonomi(modulV3_().KAIOkp, buka_(isi_(s.okpCopa)), buka_(isi_(s.okpHari)))); p.vEkonomi = KONFIG.VERSI; }
    p.lama = Math.round((Date.now() - t0) / 1000); PropertiesService.getScriptProperties().setProperty('PENUNJUK', JSON.stringify(p));
    ['data', 'bulanan', 'sarana', 'ekonomi'].forEach(function (k) { if (p[k]) cacheSimpan_(k + ':' + p.versi, isi_(p[k])); });
  } finally { kunci.releaseLock(); }
}
/** Snapshot terbaru yang ketiga berkasnya lengkap. */
function snapshot_() {
  var it = DriveApp.getFolderById(prop_('FOLDER_SNAPSHOT_ID')).getFiles(), V = {}, X = {}, f, m, x;
  while (it.hasNext()) { f = it.next(); m = /^(core|narr|ref)-(.+)\.b64$/.exec(f.getName()); if (m) (V[m[2]] || (V[m[2]] = {}))[m[1]] = f.getId(); else if ((x = /^(rhikg|okp-copa|okp-hari)-(.+)\.b64$/.exec(f.getName()))) { if (!X[x[1]] || x[2] > X[x[1]].v) X[x[1]] = { v: x[2], id: f.getId() }; } }
  var v = Object.keys(V).filter(function (k) { return V[k].core && V[k].narr && V[k].ref; }).sort().pop(); if (!v) throw new Error('Snapshot dashboard v3 tidak ditemukan');
  V[v].versi = v; V[v].rhikg = X.rhikg ? X.rhikg.id : '';
  var ok = X['okp-copa'] && X['okp-hari'] && X['okp-copa'].v === X['okp-hari'].v; V[v].okp = ok ? X['okp-copa'].v : ''; V[v].okpCopa = ok ? X['okp-copa'].id : ''; V[v].okpHari = ok ? X['okp-hari'].id : ''; return V[v];
}
function bacaDasar_() {
  var F = DriveApp.getFolderById(prop_('FOLDER_DASAR_ID')), P = PropertiesService.getScriptProperties(), v = [];
  ['dasar', 'letak', 'emp', 'ka'].forEach(function (k) { var it = F.getFilesByName('v5-' + k + '.b64'), f = null, x; while (it.hasNext()) { x = it.next(); if (!f || x.getLastUpdated() > f.getLastUpdated()) f = x; } if (!f) throw new Error('Berkas v5-' + k + '.b64 tidak ada di folder data dasar'); P.setProperty('BERKAS_' + k.toUpperCase(), f.getId()); v.push(f.getLastUpdated().getTime()); });
  P.setProperty('DASAR_VERSI', String(Math.max.apply(null, v)));
}
function cariFolder_(nama, isi, induk) { var it = induk && DriveApp.getFolderById(induk).getFoldersByName(nama), f, b; if (!it || !it.hasNext()) it = DriveApp.getFoldersByName(nama); while (it.hasNext()) { f = it.next(); b = f.getFiles(); while (b.hasNext()) if (isi.test(b.next().getName())) return f.getId(); } throw new Error('Folder tidak ditemukan: ' + nama); }

/* ---------- pembantu ---------- */

function pemilik_() { var a = '', e = ''; try { a = Session.getActiveUser().getEmail(); e = Session.getEffectiveUser().getEmail(); } catch (x) { /* anonim */ } if (!a || a !== e) throw new Error('Fungsi ini hanya untuk pemilik skrip, dijalankan dari editor Apps Script.'); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function penunjuk_() { var p = prop_('PENUNJUK'); return p ? JSON.parse(p) : null; }
function isi_(id) { return DriveApp.getFileById(id).getBlob().getDataAsString(); }
function buka_(b64) { return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x-gzip')).getDataAsString()); }
function tulis_(nama, o) {
  var t = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(o), 'application/json')).getBytes()), F = DriveApp.getFolderById(prop_('FOLDER_DASAR_ID')), it = F.getFilesByName(nama), f;
  if (it.hasNext()) { f = it.next(); f.setContent(t); return f.getId(); } return F.createFile(Utilities.newBlob(t, 'text/plain', nama)).getId();
}
function cacheSimpan_(k, t) { var N = 90000, n = Math.ceil(t.length / N), m = {}, i; for (i = 0; i < n; i++) m['v5:' + k + ':' + i] = t.slice(i * N, (i + 1) * N); m['v5:' + k + ':n'] = String(n); try { CacheService.getScriptCache().putAll(m, 21600); } catch (e) { console.warn('cache: ' + e); } }
function cacheAmbil_(k) { var c = CacheService.getScriptCache(), n = +(c.get('v5:' + k + ':n') || 0), K = [], i, g; if (!n) return null; for (i = 0; i < n; i++) K.push('v5:' + k + ':' + i); g = c.getAll(K); for (i = 0; i < n; i++) { if (g[K[i]] == null) return null; K[i] = g[K[i]]; } return K.join(''); }
