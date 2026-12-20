/**
 * 02_Sumber.gs — membaca Script Properties, Sheets dan Drive, lalu menyimpan paket JSON ter-gzip di CacheService.
 * Hanya membaca sumber; tidak menulis ke spreadsheet mana pun.
 */
var Sumber = (function () {
  'use strict';
  var KUNCI = 'peta_paket_v2';
  var POTONG = 90000;

  function prop_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim().replace(/^['"]|['"]$/g, ''); }

  function idDari_(v) { var m = String(v).match(/\/d\/([A-Za-z0-9_-]{20,})/); return m ? m[1] : v; }

  /**
   * Buka spreadsheet hanya-baca. SpreadsheetApp dulu; bila izin token kurang (galat "Specified permissions are not sufficient"),
   * baca lewat Sheets API v4 (layanan lanjutan Sheets bila aktif, selain itu REST + token skrip). Hasil: { getSheetByName }.
   */
  function buka_(id) {
    try { return SpreadsheetApp.openById(id); } catch (e) {
      if (!/permission|izin|not sufficient/i.test(e.message)) throw e;
      console.warn('SpreadsheetApp ditolak (' + e.message.slice(0, 80) + '); membaca lewat Sheets API.');
      return sheetsApi_(id);
    }
  }
  function sheetsApi_(id) {
    var ambil = function (nama) {
      var a1 = "'" + nama.replace(/'/g, "''") + "'", opsi = { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' };
      if (typeof Sheets !== 'undefined' && Sheets.Spreadsheets) {
        try { return Sheets.Spreadsheets.Values.get(id, a1, opsi).values || []; } catch (e) { if (/Unable to parse range|not found/i.test(e.message)) return null; throw e; }
      }
      var url = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id) + '/values/' + encodeURIComponent(a1) +
        '?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER';
      var r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (r.getResponseCode() === 400 && /Unable to parse range/.test(r.getContentText())) return null;
      if (r.getResponseCode() !== 200) {
        throw new Error('Sheets API ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200) +
          ' — tambahkan layanan "Google Sheets API" di editor (Services +) lalu jalankan ulang.');
      }
      return JSON.parse(r.getContentText()).values || [];
    };
    return {
      getSheetByName: function (nama) {
        var v = ambil(nama); if (v === null) return null;
        var lebar = v.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
        v = v.map(function (r) { while (r.length < lebar) r.push(''); return r; });
        return { getLastRow: function () { return v.length; }, getLastColumn: function () { return lebar; },
          getRange: function () { return { getValues: function () { return v; } }; } };
      }
    };
  }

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
    var ss = buka_(id), tab = {};
    KONFIG.TAB_PRASARANA.forEach(function (n) { tab[n] = tab_(ss, n); });
    var prs = Model.prasarana(tab, SEED_GEOMETRI), op = {};
    var thiId = idDari_(prop_(KONFIG.PROP.THI));
    if (thiId) op.thi = Model.thiPetak(tab_(buka_(thiId), KONFIG.TAB_THI), prs);
    var gId = idDari_(prop_(KONFIG.PROP.GANGGUAN));
    if (gId) {
      var d = new Date(); d.setMonth(d.getMonth() - KONFIG.KEJADIAN_BULAN);
      var batas = Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd');
      op.kejadian = Model.kejadian(gangguanTerbaru_(buka_(gId), batas), prs, batas);
    }
    var refId = idDari_(prop_(KONFIG.PROP.REFERENSI));
    if (refId) {
      var rs = buka_(refId), rt = {};
      KONFIG.TAB_REFERENSI.forEach(function (n) { rt[n] = tab_(rs, n); });
      op.fasilitas = Model.fasilitas(rt.depo_ka_2025, rt.duksar_lok_depo, osm_(), prs, SEED_GEOMETRI, KURASI_FASILITAS);
      op.jpl = Model.jpl(rt.jpl, prs, SEED_GEOMETRI);
      op.resor = Model.resor(rt.resor_meta, rt.resor_stasiun, rt.resor_petak, prs);
      op.audit = Model.auditReferensi(rt.stasiun_koordinat, prs, SEED_GEOMETRI);
    } else {
      op.fasilitas = Model.fasilitas([], [], osm_(), prs, SEED_GEOMETRI, []);
    }
    var pk = Model.paket(prs, SEED_GEOMETRI, op);
    pk.audit = op.audit || null;
    pk.dibangun = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm');
    return pk;
  }

  /** Titik depo/balai yasa OSM (diisi sinkronFasilitasOsm, dipecah per 8.500 karakter di Script Properties). */
  function osm_() {
    var P = PropertiesService.getScriptProperties(), n = +(P.getProperty(KONFIG.PROP.OSM + '_N') || 0), s = '';
    for (var i = 0; i < n; i++) s += P.getProperty(KONFIG.PROP.OSM + '_' + i) || '';
    if (!s) return [];
    try { return JSON.parse(s); } catch (e) { console.warn('FASILITAS_OSM_JSON rusak: ' + e.message); return []; }
  }

  /**
   * Ambil depo & balai yasa Indonesia dari Overpass API (OSM, ODbL) lalu simpan ringkas. Hanya editor.
   * Cermin dicoba berurutan (POST lalu GET); jawaban XML juga diterima. Semua gagal → data lama dipertahankan,
   * hasil { ok:false, catatan } (tidak melempar galat, agar segarkanPeta tetap jalan).
   */
  function sinkronOsm() {
    // Ringan: hanya objek bertag rel/lahan rel (filter nama pada semua objek Indonesia terlalu berat dan ditolak cermin).
    var q = '[out:json][timeout:120];area["ISO3166-1"="ID"][admin_level=2]->.a;(' +
      'nwr["railway"~"^(depot|workshop|engine_shed)$"](area.a);nwr["landuse"="railway"]["name"](area.a);' +
      'nwr["railway"]["name"~"Depo|Dipo|Balai Yasa",i](area.a););out center tags;';
    var catatan = [], out = null, sumber = '', mulai = Date.now();
    KONFIG.OVERPASS.some(function (url) {
      var putus = false;   // host tak terjangkau → GET ke host yang sama dilewati
      return [['post', { method: 'post', payload: { data: q }, muteHttpExceptions: true }],
        ['get', { method: 'get', muteHttpExceptions: true }]].some(function (cara) {
        if (putus || Date.now() - mulai > 270000) return false;   // batas eksekusi Apps Script 6 menit
        try {
          var res = UrlFetchApp.fetch(cara[0] === 'get' ? url + '?data=' + encodeURIComponent(q) : url, cara[1]);
          var kode = res.getResponseCode(), teks = res.getContentText();
          if (kode !== 200) throw new Error('HTTP ' + kode + ' ' + teks.slice(0, 120).replace(/\s+/g, ' '));
          var r = Model.ringkasOsm(Model.elemenOverpass(teks));
          if (!r.length) throw new Error('0 titik depo/balai yasa');
          out = r; sumber = url + ' (' + cara[0].toUpperCase() + ')';
          return true;
        } catch (e) {
          if (/Address unavailable|DNS|timed? ?out|Timeout/i.test(e.message) && !/HTTP/.test(e.message)) putus = true;
          catatan.push(url.replace(/^https:\/\//, '').split('/')[0] + ' ' + cara[0].toUpperCase() + ': ' + e.message);
          console.warn('Overpass gagal ' + url + ' ' + cara[0] + ': ' + e.message);
          return false;
        }
      });
    });
    if (!out) { var g = geocoder_(catatan); if (g.length) { out = g; sumber = 'geocoder OSM (Photon/Nominatim)'; } }
    if (!out) return { ok: false, n: osm_().length, catatan: catatan };
    var js = JSON.stringify(out), P = PropertiesService.getScriptProperties(), lama = +(P.getProperty(KONFIG.PROP.OSM + '_N') || 0), isi = {};
    var n = Math.ceil(js.length / 8500);
    for (var i = 0; i < n; i++) isi[KONFIG.PROP.OSM + '_' + i] = js.slice(i * 8500, (i + 1) * 8500);
    isi[KONFIG.PROP.OSM + '_N'] = String(n);
    P.setProperties(isi);
    for (var j = n; j < lama; j++) P.deleteProperty(KONFIG.PROP.OSM + '_' + j);
    return { ok: true, n: out.length, balaiYasa: out.filter(function (f) { return /balai\s*yasa/i.test(f.nama); }).length, sumber: sumber, catatan: catatan };
  }

  /** Cadangan: cari nama fasilitas di Photon lalu Nominatim (keduanya data OSM), batas Indonesia. */
  function geocoder_(catatan) {
    var el = [];
    KONFIG.CARI_FASILITAS.forEach(function (kata) {
      var dapat = false;
      try {
        var r = UrlFetchApp.fetch(KONFIG.PHOTON + '?q=' + encodeURIComponent(kata) + '&bbox=94,-11.5,141.5,6.5&limit=50', { muteHttpExceptions: true });
        if (r.getResponseCode() === 200) { var a = Model.elemenGeocoder(r.getContentText()); el = el.concat(a); dapat = a.length > 0; }
        else catatan.push('photon "' + kata + '": HTTP ' + r.getResponseCode());
      } catch (e) { catatan.push('photon "' + kata + '": ' + e.message); }
      if (dapat) return;
      try {
        Utilities.sleep(1100);   // kebijakan Nominatim: ≤ 1 permintaan per detik
        var n = UrlFetchApp.fetch(KONFIG.NOMINATIM + '?format=jsonv2&countrycodes=id&limit=50&q=' + encodeURIComponent(kata),
          { muteHttpExceptions: true, headers: { Referer: ScriptApp.getService().getUrl() || 'https://script.google.com' } });
        if (n.getResponseCode() === 200) el = el.concat(Model.elemenGeocoder(n.getContentText()));
        else catatan.push('nominatim "' + kata + '": HTTP ' + n.getResponseCode());
      } catch (e) { catatan.push('nominatim "' + kata + '": ' + e.message); }
    });
    return Model.ringkasOsm(el);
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
    var fid = idDari_(prop_(KONFIG.PROP.EMP_SVG)) || c.get('emp_berkas_id') || '';
    if (!fid) {
      // EMP_SVG_ID kosong: cari berkas bernama emplasemen_svg.json yang dapat dibaca akun skrip.
      var it = DriveApp.getFilesByName('emplasemen_svg.json');
      if (!it.hasNext()) throw new Error('Berkas emplasemen_svg.json tidak ditemukan; isi Script Property ' + KONFIG.PROP.EMP_SVG + '.');
      fid = it.next().getId();
      c.put('emp_berkas_id', fid, 21600);
    }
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
    daftar.forEach(function (l) { if (l.cari) l.url = cariLayanan_(l) || l.url; delete l.cari; });
    return daftar.filter(function (l) { return /^https:\/\//.test(l.url || ''); });
  }

  /** Cari nama layanan ArcGIS yang benar di folder (pola berurutan), disimpan 24 jam. Gagal → url bawaan. */
  function cariLayanan_(l) {
    var c = CacheService.getScriptCache(), k = 'cari_' + l.id, ada = c.get(k);
    if (ada !== null) return ada;
    var hasil = '';
    try {
      var r = UrlFetchApp.fetch(l.cari.folder + '?f=json', { muteHttpExceptions: true });
      if (r.getResponseCode() === 200) {
        var sv = JSON.parse(r.getContentText()).services || [], folder = l.cari.folder.replace(/.*\/services\//, '');
        l.cari.pola.some(function (p) {
          var re = new RegExp(p, 'i');
          return sv.some(function (x) {
            var nm = String(x.name).replace(folder + '/', '');
            if (!re.test(nm)) return false;
            hasil = l.cari.folder + '/' + nm + '/' + x.type + '/' + (x.type === 'ImageServer' ? 'exportImage' : 'export');
            return true;
          });
        });
      }
    } catch (e) { console.warn('cari layanan ' + l.id + ': ' + e.message); }
    c.put(k, hasil, 86400);
    return hasil;
  }

  /**
   * Proksi ubin untuk layanan yang menolak CORS peramban. id harus ada di katalog; q = {z,x,y} atau {bbox:[4 angka]}.
   * Mengembalikan PNG base64 (disimpan 6 jam per ubin bila < 90 KB).
   */
  function ubin(id, q) {
    var l = lapisan().filter(function (x) { return x.id === id; })[0];
    if (!l) throw new Error('Lapisan tidak dikenal.');
    var url;
    if (l.jenis === 'xyz') {
      var z = +q.z, x = +q.x, y = +q.y;
      if (!(z >= 0 && z <= 20 && x >= 0 && y >= 0 && x < Math.pow(2, z) && y < Math.pow(2, z) && x % 1 === 0 && y % 1 === 0 && z % 1 === 0)) throw new Error('Ubin tidak sah.');
      url = l.url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    } else {
      var b = (q.bbox || []).map(Number);
      if (b.length !== 4 || b.some(function (v) { return !isFinite(v) || Math.abs(v) > 20037509; }) || b[2] <= b[0] || b[3] <= b[1]) throw new Error('bbox tidak sah.');
      url = l.url + '?bbox=' + b.join(',') + '&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image';
    }
    var c = CacheService.getScriptCache(), k = 'u_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, url));
    var ada = c.get(k); if (ada !== null) return ada;
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200 || !/image/.test(String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || ''))) {
      throw new Error('Layanan ' + id + ' menjawab ' + r.getResponseCode());
    }
    var b64 = Utilities.base64Encode(r.getContent());
    if (b64.length < 90000) c.put(k, b64, KONFIG.CACHE_DETIK);
    return b64;
  }

  return { paket: paket, emplasemen: emplasemen, lapisan: lapisan, ubin: ubin, sinkronOsm: sinkronOsm, prop: prop_ };
})();
