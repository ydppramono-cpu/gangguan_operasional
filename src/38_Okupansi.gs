/**
 * 38_Okupansi.gs — sinkron baca spreadsheet "KAI | Okupansi & COPA 2026" (keputusan pemilik 10 Des 2026; ringkas di Sheets,
 * mentah asal–tujuan diarsip csv.gz di Drive). ID di Script Property OKUP_DB_ID (bukan di kode). Spreadsheet hanya dibaca.
 *
 * Bagian snapshot (gzip+base64; dimuat halaman seperlunya, pola sama dengan 28_BatubaraSync):
 *   copa    COPA_BULAN, COPA_NOMOR, KETERANGAN            hari    OKUP_KA_HARI (tanggal × nomor KA × kelas)
 *   relasi  OKUP_KA_RELASI (15 relasi terbesar per bulan × KA)  petak  OKUP_PETAK (penumpang per petak per bulan × KA)
 * Tab dibangkitkan alat tools/okupansi/*.py dari berkas sumber; jangan disunting tangan.
 * Pemicu: syncScheduled_ (04_Etl.gs) memanggil Okp.sync(false); bangun ulang hanya bila spreadsheet berubah.
 */
var Okp = (function () {
  var SCHEMA = 1, TZ = 'Asia/Jakarta';
  var PARTS = {
    copa: ['COPA_BULAN', 'COPA_NOMOR', 'KETERANGAN'],
    hari: ['OKUP_KA_HARI'],
    relasi: ['OKUP_KA_RELASI'],
    petak: ['OKUP_PETAK']
  };
  function props() { return PropertiesService.getScriptProperties(); }
  function pointer() {
    var s = props().getProperty('OKP_POINTER'); if (!s) return null;
    try { var p = JSON.parse(s); return p.schema === SCHEMA ? p : null; } catch (e) { return null; }
  }
  /** Bangun snapshot bila spreadsheet berubah (atau force). Gagal = snapshot lama tetap dipakai. */
  function sync(force) {
    var id = cfg_('OKUP_DB_ID');
    if (!id) return { ok: true, changed: false, message: 'OKUP_DB_ID belum diisi; halaman Okupansi & biaya menunggu sinkron.' };
    var upd = DriveApp.getFileById(id).getLastUpdated().getTime(), old = pointer();
    if (!force && old && old.sourceUpdatedMs >= upd) return { ok: true, changed: false };
    var ss = SpreadsheetApp.openById(id), version = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss'), files = {}, counts = {};
    Object.keys(PARTS).forEach(function (part) {
      var t = {};
      PARTS[part].forEach(function (name) { t[name] = Bb.readTab(ss, name); counts[name] = t[name].r.length; });
      var b64 = Store.gzB64({ v: version, t: t });
      files[part] = Store.writeBlob('okp-' + part + '-' + version + '.b64', b64);
      Store.cachePut('okp:' + part + ':' + version, b64);
    });
    if (old && old.counts && old.counts.OKUP_KA_HARI && counts.OKUP_KA_HARI < old.counts.OKUP_KA_HARI * 0.8) {
      throw new Error('OKUP_KA_HARI turun dari ' + old.counts.OKUP_KA_HARI + ' ke ' + counts.OKUP_KA_HARI + '; snapshot lama dipertahankan.');
    }
    var p = { schema: SCHEMA, version: version, built: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), sourceUpdatedMs: upd,
      sourceUpdated: Utilities.formatDate(new Date(upd), TZ, 'yyyy-MM-dd HH:mm'), files: files, counts: counts, db: ss.getName() };
    props().setProperty('OKP_POINTER', JSON.stringify(p));
    if (old && old.files) Object.keys(old.files).forEach(function (k) { try { DriveApp.getFileById(old.files[k]).setTrashed(true); } catch (e) { /* abaikan */ } });
    return { ok: true, changed: true, version: version, counts: counts };
  }
  function part(name) {
    var p = pointer(); if (!p) return null;
    var b64 = Store.cacheGet('okp:' + name + ':' + p.version);
    if (!b64) { b64 = DriveApp.getFileById(p.files[name]).getBlob().getDataAsString(); Store.cachePut('okp:' + name + ':' + p.version, b64); }
    return { version: p.version, built: p.built, sourceUpdated: p.sourceUpdated, db: p.db, counts: p.counts, gz: b64 };
  }
  return { PARTS: PARTS, sync: sync, part: part, pointer: pointer };
})();

/**
 * Bagian data Okupansi & biaya. Masukan divalidasi dengan daftar tertutup.
 * @param {string} name copa|hari|relasi|petak
 */
function apiOkupansiPart(name) {
  return guard_(function () {
    if (!Object.prototype.hasOwnProperty.call(Okp.PARTS, name)) throw new Error('Bagian data tidak dikenal.');
    var r = Okp.part(name);
    if (!r) return { ok: true, empty: true, message: 'Data okupansi belum disinkron (Script Property OKUP_DB_ID).' };
    r.ok = true; return r;
  });
}

/** Editor: sinkron paksa spreadsheet Okupansi & COPA. */
function syncOkupansiNow() { pemilik_(); console.log(JSON.stringify(Okp.sync(true))); }
