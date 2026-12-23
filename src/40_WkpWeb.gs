/**
 * 40_WkpWeb.gs — penerima WKP dari halaman web Rekap Window Time (intranet KAI, http://10.6.54.81:8000/window-time/rekap).
 *
 * Server Google tidak dapat menjangkau alamat intranet (10.x), jadi data DIKIRIM oleh skrip di PC kantor
 * (tools/wkp/tarik_wkp_web.py, dijadwalkan Windows Task Scheduler tiap tanggal 1) ke doPost web app ini.
 * Keputusan pemilik 23 Des 2026: sumber WKP mulai Desember 2026 = halaman web tersebut, ditarik bulanan.
 *
 * Aturan (sama dengan tools/wkp/build_wkp_web.py):
 *  - kunci kembar = tanggal + wilayah + jenis kegiatan (spasi dirapikan, huruf kecil) + program mulai (jj:mm);
 *    nomor web = nomor tampilan (berubah-ubah), BUKAN kunci;
 *  - Baris sumber (S) lanjut dari nilai S terbesar di tab (minimal 1.000.001), SHA-256 (T) dari nilai B:P;
 *  - kolom U:V diisi tanggal/wilayah apa adanya (wilayah hanya bila berpola DAOP n / DIVRE n), W:AB kosong;
 *  - cadangan spreadsheet dulu (wkpCadangan_), tidak ada baris lama yang diubah atau dihapus.
 * Keamanan: token Script Property WKP_WEB_TOKEN (≥ 24 karakter), pembandingan waktu-tetap, masukan daftar tertutup,
 *           paling banyak 5.000 catatan per kiriman.
 */

var WKP_WEB = { mulai: 1000001, maks: 5000, berkas: 'Web Rekap Window Time', bulan: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] };

/** Murni: rapikan teks untuk kunci. */
function wkpWebRapi_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase(); }

/** Murni: kunci kembar dari tanggal teks tab ("01 Des 2026") atau ISO ("2026-12-01"), wilayah, kegiatan, jam mulai. */
function wkpWebKunci_(tgl, wil, keg, jam) {
  var t = String(tgl || '').trim(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) t = m[3] + ' ' + WKP_WEB.bulan[+m[2] - 1] + ' ' + m[1];
  var j = String(jam || '').trim(), mj = /^(\d{1,2}):(\d{2})/.exec(j);
  if (mj) j = ('0' + mj[1]).slice(-2) + ':' + mj[2];
  return [wkpWebRapi_(t), wkpWebRapi_(wil), wkpWebRapi_(keg), j].join('\u001f');
}

/**
 * Murni (diuji): gabungkan catatan web dengan tab.
 *  catatan: [{nomor, tanggal 'YYYY-MM-DD', wilayah, kegiatan, pm, pa, rm, ra ('HH:MM'), keterangan, ka, jenis, halaman}]
 *  tab: [{b: Baris sumber (angka), d: [A..E nilai tampilan]}]
 *  → { baru: [[28 nilai: tanggal = nomor seri, jam = pecahan hari]], kembar, tolak: [{i, alasan}], mulai }
 */
function wkpWebGabung_(catatan, tab, sha) {
  var ada = {}, maxB = WKP_WEB.mulai - 1;
  tab.forEach(function (t) {
    if (t.b > maxB) maxB = t.b;
    if (t.d && t.d[3]) ada[wkpWebKunci_(t.d[1], t.d[2], t.d[3], t.d[4])] = 1;
  });
  var jam = function (s) {
    var m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(s || '').trim());
    return m && +m[1] < 24 && +m[2] < 60 ? (+m[1] * 60 + +m[2]) / 1440 : null;
  };
  var durasi = function (a, b) { return a === null || b === null ? '' : ((b - a + 1) % 1 || (b === a ? 0 : 1)); };
  var seri = function (iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    var d = Date.UTC(+m[1], +m[2] - 1, +m[3]), cek = new Date(d);
    if (cek.getUTCMonth() !== +m[2] - 1 || +m[1] < 2020 || +m[1] > 2100) return null;
    return Math.round((d - Date.UTC(1899, 11, 30)) / 86400000);
  };
  var teks = function (v, maks) { var s = String(v == null ? '' : v); return s.length > maks ? s.slice(0, maks) : s; };
  var baru = [], tolak = [], kembar = 0, b = maxB;
  (catatan || []).forEach(function (c, i) {
    if (!c || typeof c !== 'object') { tolak.push({ i: i, alasan: 'bukan objek' }); return; }
    var tgl = seri(c.tanggal), keg = teks(c.kegiatan, 2000).trim(), wil = teks(c.wilayah, 40).trim();
    if (tgl === null) { tolak.push({ i: i, alasan: 'tanggal tidak sah: ' + teks(c.tanggal, 20) }); return; }
    if (!keg) { tolak.push({ i: i, alasan: 'jenis kegiatan kosong' }); return; }
    var pm = jam(c.pm), pa = jam(c.pa), rm = jam(c.rm), ra = jam(c.ra);
    var k = wkpWebKunci_(c.tanggal, wil, keg, c.pm);
    if (ada[k]) { kembar++; return; }
    var jenis = String(c.jenis || '').trim().toUpperCase();
    if (jenis && jenis !== 'TUTUP JALUR' && jenis !== 'SELA PERKA') jenis = teks(jenis, 40);
    var p = String(c.tanggal).split('-'), tglTeks = p[2] + ' ' + WKP_WEB.bulan[+p[1] - 1] + ' ' + p[0];
    var nilai = [
      /^\d{1,7}$/.test(String(c.nomor)) ? +c.nomor : '', tgl, wil, keg,
      pm === null ? '' : pm, pa === null ? '' : pa, durasi(pm, pa), rm === null ? '' : rm, ra === null ? '' : ra, durasi(rm, ra),
      teks(c.keterangan, 45000), '', teks(c.ka, 5000), '', jenis, durasi(rm, ra)
    ];
    b++;
    var isi = nilai.slice(1, 16).map(function (x) { return typeof x === 'number' ? String(Math.round(x * 1e9) / 1e9) : String(x); }).join('\u001f');
    nilai = nilai.concat([WKP_WEB.berkas, c.halaman ? teks('Halaman ' + c.halaman, 40) : 'Halaman web', b, sha ? sha(isi) : isi,
      tglTeks, /^(DAOP|DIVRE)\s+\d{1,2}$/i.test(wil) ? wil.toUpperCase() : '', '', '', '', '', '', '']);
    baru.push(nilai);
  });
  return { baru: baru, kembar: kembar, tolak: tolak, mulai: maxB + 1 };
}

function wkpWebSha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}

/** Pembandingan token waktu-tetap. */
function wkpWebTokenSah_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (b.length < 24 || a.length !== b.length) return false;
  var x = 0; for (var i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

function wkpWebJawab_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Endpoint kiriman skrip PC kantor. Body JSON: {token, aksi:'wkp', kering?:bool, sumber:{url, diambil}, catatan:[…]}. */
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var props = PropertiesService.getScriptProperties();
    if (!wkpWebTokenSah_(body.token, props.getProperty('WKP_WEB_TOKEN'))) return wkpWebJawab_({ ok: false, galat: 'token ditolak' });
    if (body.aksi !== 'wkp') return wkpWebJawab_({ ok: false, galat: 'aksi tidak dikenal' });
    if (!Array.isArray(body.catatan) || body.catatan.length > WKP_WEB.maks) return wkpWebJawab_({ ok: false, galat: 'catatan harus larik ≤ ' + WKP_WEB.maks });
    return wkpWebJawab_(wkpWebTerima_(body.catatan, !!body.kering, body.sumber || {}));
  } catch (err) {
    return wkpWebJawab_({ ok: false, galat: String(err && err.message || err).slice(0, 300) });
  }
}

function wkpWebTerima_(catatan, kering, sumber) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, galat: 'Pembaruan WKP lain sedang berjalan.' };
  try {
    var dst = wkpTujuan_(), sh = dst.sh, n = sh.getLastRow() - 1;
    var H = sh.getRange(1, 1, 1, Math.min(28, sh.getLastColumn())).getValues()[0].map(function (x) { return String(x).trim(); });
    if (H[18] !== 'Baris sumber' || H[3] !== 'Jenis kegiatan') throw new Error('Susunan kolom tab WKP berubah; kiriman tidak ditulis.');
    var tab = [];
    if (n > 0) {
      var bv = sh.getRange(2, 19, n, 1).getValues(), dv = sh.getRange(2, 1, n, 5).getDisplayValues();
      for (var i = 0; i < n; i++) tab.push({ b: Number(bv[i][0]) || 0, d: dv[i] });
    }
    var G = wkpWebGabung_(catatan, tab, wkpWebSha_);
    var hasil = { ok: true, diterima: catatan.length, baru: G.baru.length, sudahAda: G.kembar, ditolak: G.tolak.slice(0, 20), jumlahDitolak: G.tolak.length,
      barisSumber: G.baru.length ? [G.mulai, G.mulai + G.baru.length - 1] : null, kering: kering };
    if (!kering && G.baru.length) {
      hasil.cadangan = wkpCadangan_(dst);
      var r0 = sh.getLastRow() + 1;
      if (sh.getMaxRows() < r0 + G.baru.length - 1) sh.insertRowsAfter(sh.getMaxRows(), r0 + G.baru.length - 1 - sh.getMaxRows());
      var f = ['0', 'dd mmm yyyy', '@', '@', 'hh:mm', 'hh:mm', '[h]:mm:ss', 'hh:mm', 'hh:mm', '[h]:mm:ss', '@', '@', '@', '@', '@', '[h]:mm:ss',
        '@', '@', '0', '@', '@', '@', '@', '0', '@', '@', '@', '@'];
      var rg = sh.getRange(r0, 1, G.baru.length, 28);
      rg.setNumberFormats(G.baru.map(function () { return f; }));
      rg.setValues(G.baru);
      SpreadsheetApp.flush();
      hasil.barisTab = [r0, r0 + G.baru.length - 1];
    }
    wkpWebProps_().setProperty('WKP_WEB_LOG', JSON.stringify(Object.assign({ waktu: new Date().toISOString(), url: String(sumber.url || '').slice(0, 200), diambil: String(sumber.diambil || '').slice(0, 40) }, hasil)));
    return hasil;
  } finally { lock.releaseLock(); }
}

function wkpWebProps_() { return PropertiesService.getScriptProperties(); }

/** Editor: buat/ganti token kiriman (disalin ke berkas konfigurasi skrip PC kantor). Ditampilkan sekali di log. */
function wkpWebBuatToken() {
  pemilik_();
  var t = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  wkpWebProps_().setProperty('WKP_WEB_TOKEN', t);
  console.log('Token WKP_WEB_TOKEN baru (salin ke konfigurasi skrip PC kantor, jangan dibagikan): ' + t);
  return 'Token dibuat; lihat log eksekusi.';
}

/** Editor: lihat hasil kiriman terakhir. */
function wkpWebLog() { pemilik_(); var s = wkpWebProps_().getProperty('WKP_WEB_LOG') || '(belum ada kiriman)'; console.log(s); return s; }
