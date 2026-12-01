/**
 * 34_Registri.gs — registri sumber data web app (keputusan pemilik 1 Des 2026: basis data per domain + partisi).
 * Spreadsheet "KAI | Registri Data & Katalog Aset Web App" (00_ADMIN) → Script Property REGISTRY_DB_ID (ID tidak di kode).
 * Tab Dataset (baris 1 = judul):
 *   kunci | tahun | spreadsheet_id | tab | status | peran | dibaca_oleh | catatan
 *   kunci  : daftar tertutup KUNCI di bawah; tab: satu nama atau beberapa dipisah ";" (rhi_kg)
 *   status : hanya "aktif" yang dibaca; "arsip" dicatat untuk manusia (tidak dibaca web app)
 *   tahun  : partisi (mis. 2026, 2027); beberapa baris aktif berkunci sama digabung urut tahun naik.
 * Bila REGISTRY_DB_ID kosong / tab rusak / kunci tak punya baris aktif → pembaca kembali ke lokasi lama
 * (tab THI/RHI/WKP basis data utama; RHI_DB_ID untuk kereta & gerbong). Jadi web app tidak pernah kosong karena registri.
 */
var Registri = (function () {
  var KUNCI = { thi: 1, wkp: 1, rhi_lok: 1, rhi_kg: 1 };
  var memo = null;

  /** Fungsi murni (diuji di Node): nilai tab Dataset → { kunci: [{ id, tabs, tahun }] } (hanya status aktif & kunci dikenal). */
  function parse(values) {
    var out = {};
    if (!values || values.length < 2) return out;
    var h = values[0].map(function (x) { return String(x).trim().toLowerCase(); }), I = {};
    ['kunci', 'tahun', 'spreadsheet_id', 'tab', 'status'].forEach(function (k) { I[k] = h.indexOf(k); });
    if (I.kunci < 0 || I.spreadsheet_id < 0 || I.tab < 0 || I.status < 0) throw new Error('Tab Dataset registri tidak lengkap (kunci, spreadsheet_id, tab, status).');
    for (var i = 1; i < values.length; i++) {
      var r = values[i], k = String(r[I.kunci] || '').trim().toLowerCase(), st = String(r[I.status] || '').trim().toLowerCase();
      if (!KUNCI[k] || st !== 'aktif') continue;
      var id = String(r[I.spreadsheet_id] || '').trim();
      if (!/^[A-Za-z0-9_-]{25,80}$/.test(id)) throw new Error('ID spreadsheet registri tidak sah pada baris ' + (i + 1) + '.');
      var tabs = String(r[I.tab] || '').split(';').map(function (t) { return t.trim(); }).filter(Boolean);
      if (!tabs.length) throw new Error('Tab kosong pada baris registri ' + (i + 1) + '.');
      var th = I.tahun >= 0 ? String(r[I.tahun] || '').trim() : '';
      (out[k] = out[k] || []).push({ id: id, tabs: tabs, tahun: th });
    }
    Object.keys(out).forEach(function (k) { out[k].sort(function (a, b) { return a.tahun < b.tahun ? -1 : a.tahun > b.tahun ? 1 : 0; }); });
    return out;
  }

  function load() {
    if (memo) return memo;
    memo = { map: {}, id: cfg_('REGISTRY_DB_ID') || '', galat: '' };
    if (!memo.id) return memo;
    try {
      var sh = SpreadsheetApp.openById(memo.id).getSheetByName('Dataset');
      memo.map = parse(sh ? sh.getDataRange().getValues() : []);
    } catch (e) { memo.galat = String(e && e.message || e); console.warn('Registri tidak terbaca, kembali ke lokasi lama: ' + memo.galat); memo.map = {}; }
    return memo;
  }
  /** Sumber aktif untuk kunci, atau null (pakai lokasi lama). */
  function sources(k) { if (!KUNCI[k]) throw new Error('Kunci registri tidak dikenal: ' + k); var s = load().map[k]; return s && s.length ? s : null; }
  /** Waktu ubah terbaru (ms) seluruh berkas aktif untuk kunci-kunci ini + berkas registri itu sendiri. */
  function updatedMs(keys) {
    var t = 0, m = load(), seen = {};
    function upd(id) { if (!id || seen[id]) return; seen[id] = 1; try { t = Math.max(t, DriveApp.getFileById(id).getLastUpdated().getTime()); } catch (e) { /* berkas tak terjangkau: abaikan */ } }
    upd(m.id);
    (keys || Object.keys(KUNCI)).forEach(function (k) { (m.map[k] || []).forEach(function (s) { upd(s.id); }); });
    return t;
  }
  function reset() { memo = null; }
  function info() { var m = load(); var o = { aktif: !!m.id, galat: m.galat, dataset: {} }; Object.keys(KUNCI).forEach(function (k) { o.dataset[k] = (m.map[k] || []).map(function (s) { return { tahun: s.tahun, tabs: s.tabs }; }); }); return o; }
  return { parse: parse, sources: sources, updatedMs: updatedMs, reset: reset, info: info, KUNCI: KUNCI };
})();

/**
 * Baca nilai satu tab, tanpa kolom teks panjang di ujung kanan (KONDISI_SKIP). null bila tab tidak ada.
 */
function readTabTrim_(ss, name) {
  var sh = ss.getSheetByName(name); if (!sh) return null;
  var w = sh.getLastColumn(), h = w ? sh.getRange(1, 1, 1, w).getValues()[0].map(function (x) { return String(x).trim(); }) : [], cut = w;
  while (cut > 0 && KONDISI_SKIP[h[cut - 1]]) cut--;
  return cut < w && cut > 0 ? sh.getRange(1, 1, sh.getLastRow(), cut).getValues() : sh.getDataRange().getValues();
}

/**
 * Gabungkan beberapa partisi (masing-masing [judul, ...baris]) menjadi satu tabel. Kolom dipetakan menurut judul partisi pertama;
 * kolom yang tidak ada di partisi lain diisi ''. Fungsi murni (diuji di Node).
 */
function gabungPartisi_(parts) {
  parts = (parts || []).filter(function (p) { return p && p.length; });
  if (!parts.length) return [];
  var head = parts[0][0].map(function (x) { return String(x).trim(); }), out = [parts[0][0]];
  parts.forEach(function (p, n) {
    var h = p[0].map(function (x) { return String(x).trim(); }), map = head.map(function (c) { return h.indexOf(c); });
    for (var i = 1; i < p.length; i++) {
      if (n === 0) { out.push(p[i]); continue; }
      out.push(map.map(function (j) { return j < 0 ? '' : p[i][j]; }));
    }
  });
  return out;
}

/** Editor: tampilkan isi registri yang terbaca (tanpa mengubah apa pun). */
function cekRegistri() { pemilik_(); Registri.reset(); console.log(JSON.stringify(Registri.info(), null, 1)); }
