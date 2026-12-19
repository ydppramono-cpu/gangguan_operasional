/**
 * 02_Sumber.gs — membaca Script Properties, Sheets dan Drive, lalu menyimpan paket JSON ter-gzip di CacheService.
 * Hanya membaca sumber; tidak menulis ke spreadsheet mana pun.
 */
var Sumber = (function () {
  'use strict';
  var KUNCI = 'peta_paket_v1';
  var POTONG = 90000;

  function prop_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim().replace(/^['"]|['"]$/g, ''); }

  function idDari_(v) { var m = String(v).match(/\/d\/([A-Za-z0-9_-]{20,})/); return m ? m[1] : v; }

  function tab_(ss, nama) {
    var sh = ss.getSheetByName(nama);
    if (!sh || sh.getLastRow() < 1) return [];
    return sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  }

  /** Baris dengan tanggal ≥ batas saja, agar Gangguan_Induk besar tetap ringan. */
  function gangguanTerbaru_(ss, batas) {
    var all = tab_(ss, KONFIG.TAB_GANGGUAN);
    if (!all.length) return all;
    var iT = all[0].indexOf('Tanggal kejadian');
    return [all[0]].concat(all.slice(1).filter(function (r) { var t = Model.parseTanggal(r[iT]); return t && t >= batas; }));
  }

  function bangun_() {
    var id = idDari_(prop_(KONFIG.PROP.PRASARANA));
    if (!id) throw new Error('Script Property ' + KONFIG.PROP.PRASARANA + ' belum diisi.');
    var ss = SpreadsheetApp.openById(id), tab = {};
    KONFIG.TAB_PRASARANA.forEach(function (n) { tab[n] = tab_(ss, n); });
    var prs = Model.prasarana(tab, SEED_GEOMETRI), op = {};
    var thiId = idDari_(prop_(KONFIG.PROP.THI));
    if (thiId) op.thi = Model.thiPetak(tab_(SpreadsheetApp.openById(thiId), KONFIG.TAB_THI), prs);
    var gId = idDari_(prop_(KONFIG.PROP.GANGGUAN));
    if (gId) {
      var d = new Date(); d.setMonth(d.getMonth() - KONFIG.KEJADIAN_BULAN);
      var batas = Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd');
      op.kejadian = Model.kejadian(gangguanTerbaru_(SpreadsheetApp.openById(gId), batas), prs, batas);
    }
    var pk = Model.paket(prs, SEED_GEOMETRI, op);
    pk.dibangun = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm');
    return pk;
  }

  function simpan_(obj) {
    var gz = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(obj), 'application/json')).getBytes());
    var n = Math.ceil(gz.length / POTONG), isi = {};
    for (var i = 0; i < n; i++) isi[KUNCI + '_' + i] = gz.slice(i * POTONG, (i + 1) * POTONG);
    isi[KUNCI + '_n'] = String(n);
    CacheService.getScriptCache().putAll(isi, KONFIG.CACHE_DETIK);
  }

  function ambil_() {
    var c = CacheService.getScriptCache(), n = +(c.get(KUNCI + '_n') || 0);
    if (!n) return null;
    var keys = []; for (var i = 0; i < n; i++) keys.push(KUNCI + '_' + i);
    var got = c.getAll(keys), s = '';
    for (var j = 0; j < n; j++) { if (!got[keys[j]]) return null; s += got[keys[j]]; }
    var blob = Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(s), 'application/x-gzip'));
    return JSON.parse(blob.getDataAsString());
  }

  /** Paket peta: dari cache bila ada, selain itu dibangun dari Sheets (dengan kunci agar tidak ganda). */
  function paket(paksa) {
    if (!paksa) { var c = ambil_(); if (c) return c; }
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      if (!paksa) { var c2 = ambil_(); if (c2) return c2; }
      var pk = bangun_();
      simpan_(pk);
      return pk;
    } finally { lock.releaseLock(); }
  }

  /** SVG skema emplasemen untuk satu id (dibaca dari berkas JSON di Drive, disimpan per id di cache). */
  function emplasemen(id) {
    var c = CacheService.getScriptCache(), k = 'emp_' + Utilities.base64EncodeWebSafe(id).slice(0, 200);
    var ada = c.get(k); if (ada !== null) return ada;
    var fid = idDari_(prop_(KONFIG.PROP.EMP_SVG));
    if (!fid) return '';
    var semua = JSON.parse(DriveApp.getFileById(fid).getBlob().getDataAsString());
    var svg = semua[id] || '';
    if (svg.length < 90000) c.put(k, svg, KONFIG.CACHE_DETIK);
    return svg;
  }

  /** Katalog lapisan luar: bawaan + ubahan Script Property (JSON array dengan id sama menimpa). */
  function lapisan() {
    var daftar = KONFIG.LAPISAN_LUAR.map(function (l) { return JSON.parse(JSON.stringify(l)); });
    var ubah = prop_(KONFIG.PROP.LAPISAN);
    if (ubah) {
      try {
        JSON.parse(ubah).forEach(function (u) {
          var i = daftar.map(function (l) { return l.id; }).indexOf(u.id);
          if (i >= 0) Object.keys(u).forEach(function (k) { daftar[i][k] = u[k]; }); else daftar.push(u);
        });
      } catch (e) { console.warn('LAPISAN_LUAR_JSON tidak terbaca: ' + e.message); }
    }
    return daftar.filter(function (l) { return /^https:\/\//.test(l.url || ''); });
  }

  return { paket: paket, emplasemen: emplasemen, lapisan: lapisan, prop: prop_ };
})();
