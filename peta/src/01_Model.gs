/**
 * 01_Model.gs — fungsi murni peta prasarana: membaca nilai tab (bentuk getValues), menggabungkan geometri,
 * rujukan km, THI per petak, dan kejadian. Tidak memanggil layanan Google sehingga dapat diuji di Node
 * (peta/tests/test_model.js) dan dipakai alat lokal (peta/tools/bangun_paket.js).
 */
var Model = (function () {
  'use strict';

  /** Dekode deret selisih bilangan bulat → [[lon, lat], ...]. */
  function dekode(a, sk) {
    var out = [], x = 0, y = 0;
    for (var i = 0; i + 1 < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push([x / sk, y / sk]); }
    return out;
  }

  /** Tab [[judul...], [nilai...]] → array objek. Baris kosong dilewati. */
  function baris(tab) {
    if (!tab || tab.length < 2) return [];
    var h = tab[0].map(function (x) { return String(x).trim(); }), out = [];
    for (var i = 1; i < tab.length; i++) {
      var r = tab[i], o = {}, isi = false;
      for (var j = 0; j < h.length; j++) {
        var v = r[j];
        if (v !== '' && v !== null && v !== undefined) isi = true;
        o[h[j]] = v === undefined ? '' : v;
      }
      if (isi) out.push(o);
    }
    return out;
  }

  function num(v) {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).trim().replace(/\s/g, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function teks(v) { return v === null || v === undefined ? '' : String(v).trim(); }

  function jarakM(a, b) {
    var R = 6371000, r = Math.PI / 180;
    var dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }

  function panjangGaris(g) { var t = 0; for (var i = 1; i < g.length; i++) t += jarakM(g[i - 1], g[i]); return t; }

  /** Titik pada pecahan f (0..1) panjang garis. */
  function titikPada(g, f) {
    if (!g || !g.length) return null;
    if (g.length === 1 || f <= 0) return g[0].slice();
    var L = panjangGaris(g), tuju = Math.min(1, f) * L, jalan = 0;
    for (var i = 1; i < g.length; i++) {
      var d = jarakM(g[i - 1], g[i]);
      if (jalan + d >= tuju && d > 0) {
        var t = (tuju - jalan) / d;
        return [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * t, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * t];
      }
      jalan += d;
    }
    return g[g.length - 1].slice();
  }

  /** Potongan garis antara pecahan f0..f1. */
  function potongGaris(g, f0, f1) {
    if (!g || g.length < 2) return [];
    var L = panjangGaris(g), a = Math.max(0, Math.min(f0, f1)) * L, b = Math.min(1, Math.max(f0, f1)) * L;
    var out = [], jalan = 0;
    out.push(titikPada(g, a / L));
    for (var i = 1; i < g.length; i++) {
      jalan += jarakM(g[i - 1], g[i]);
      if (jalan > a && jalan < b) out.push(g[i].slice());
    }
    out.push(titikPada(g, b / L));
    return out;
  }

  /** Kilometer dari teks laporan: "34+000", "Km 22+2/3" (hektometer), "16 + 100/200" (meter), "37,500/600". */
  function parseKm(v) {
    var s = teks(v).toLowerCase().replace(/km\.?/g, '').replace(/\s+/g, '');
    if (!s) return null;
    var m = s.match(/^(\d{1,3})[+,](\d+)(?:\/(\d+))?/);
    if (!m) { var n = num(s); return n !== null && n < 1500 ? n : null; }
    var km = +m[1], a = m[2], b = m[3];
    if (b === undefined) return km + (a.length >= 3 ? +a / 1000 : +a / 10);
    var fa = +a, fb = +b;
    if (a.length <= 2 && b.length <= 2 && fa < 10 && fb <= 10) return km + (fa + fb) / 20;
    return km + (fa + fb) / 2000;
  }

  /** Tanggal laporan: serial Excel, Date, "Minggu, 02 Maret 2025", "2025-03-02". Mengembalikan "YYYY-MM-DD". */
  var BLN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9,
    oktober: 10, november: 11, desember: 12 };
  function parseTanggal(v) {
    if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
    var n = typeof v === 'number' ? v : (/^\d{5}(\.\d+)?$/.test(teks(v)) ? +teks(v) : null);
    if (n && n > 20000 && n < 80000) {
      var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
      return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
    }
    var s = teks(v).toLowerCase(), m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
    if (m && BLN[m[2]]) return m[3] + '-' + pad(BLN[m[2]]) + '-' + pad(+m[1]);
    return '';
  }
  function pad(x) { return (x < 10 ? '0' : '') + x; }

  /** Bangun jaringan prasarana dari tab Basis Data Prasarana + seed geometri. */
  function prasarana(tab, geo) {
    var sk = geo.skala;
    var gPetak = {};
    Object.keys(geo.petak).forEach(function (k) { gPetak[k] = dekode(geo.petak[k], sk.petak); });
    var koord = geo.stasiun;

    var blok = {};
    baris(tab.lembar_blok).forEach(function (b) {
      blok[b.blok_id] = { id: b.blok_id, lembar: teks(b.lembar), wilayah: teks(b.wilayah),
        awal: teks(b.stasiun_awal), akhir: teks(b.stasiun_akhir), titik: [], ruas: [] };
    });
    baris(tab.titik_km).forEach(function (t) {
      var b = blok[t.blok_id]; if (!b) return;
      b.titik.push({ id: t.titik_id, urut: num(t.urut), km: num(t.km), kode: teks(t.kode), nama: teks(t.nama),
        jenis: teks(t.jenis) });
    });
    Object.keys(blok).forEach(function (k) { blok[k].titik.sort(function (a, b) { return a.urut - b.urut; }); });

    var st = {};
    baris(tab.stasiun).forEach(function (s) {
      var kode = teks(s.kode); if (!kode) return;
      var c = koord[kode];
      st[kode] = { k: kode, n: teks(s.nama), w: teks(s.wilayah), lembar: teks(s.lembar),
        lat: c ? c[0] : null, lon: c ? c[1] : null, el: c ? c[2] : null,
        upt: c ? teks(c[5]) : '', resor: c ? teks(c[6]) : '', km: [], emp: null, petak: [] };
    });

    var petak = [];
    baris(tab.petak).forEach(function (p) {
      var a = teks(p.dari_stasiun), b = teks(p.ke_stasiun);
      if (!a || !b || a === b) return;
      var km0 = num(p.km_dari), km1 = num(p.km_ke);
      if (km1 !== null && km0 !== null && km1 < km0) return;   // pindah basis km (blok baru) bukan petak
      var g = gPetak[a + '-' + b], arah = 1;
      if (!g && gPetak[b + '-' + a]) { g = gPetak[b + '-' + a].slice().reverse(); arah = -1; }
      var lurus = false;
      if (!g && st[a] && st[b] && st[a].lat !== null && st[b].lat !== null) {
        var gl = [[st[a].lon, st[a].lat], [st[b].lon, st[b].lat]], jk = num(p.jarak_km);
        // garis lurus hanya bila jarak udara wajar terhadap jarak tertulis (mencegah garis antar-lembar)
        if (jk !== null && jarakM(gl[0], gl[1]) <= jk * 1000 * 1.3 + 1500) { g = gl; lurus = true; }
      }
      var o = { id: a + '-' + b, a: a, b: b, blok: teks(p.blok_id), wilayah: teks(p.wilayah), dari: teks(p.dari_titik),
        km0: km0, km1: km1, jarak: num(p.jarak_km), g: g || null, lurus: lurus, arah: arah, vmax: [], lereng: [] };
      petak.push(o);
      if (blok[o.blok]) blok[o.blok].ruas.push(o);
      if (st[a]) st[a].petak.push(o.id);
      if (st[b]) st[b].petak.push(o.id);
    });
    var urut = {};
    Object.keys(blok).forEach(function (k) { blok[k].titik.forEach(function (t) { urut[t.id] = t.urut; }); });
    Object.keys(blok).forEach(function (k) {
      var b = blok[k];
      b.ruas.sort(function (x, y) { return (urut[x.dari] || 0) - (urut[y.dari] || 0); });
      // rantai = urutan petak bersambung dengan satu basis km; berganti bila petak tidak menyambung
      b.rantai = [];
      b.ruas.forEach(function (r) {
        var akhir = b.rantai[b.rantai.length - 1];
        if (!akhir || akhir[akhir.length - 1].b !== r.a) { akhir = []; b.rantai.push(akhir); }
        r.rantai = b.rantai.length - 1;
        akhir.push(r);
      });
    });

    blokKmStasiun(blok, st);

    baris(tab.batas_kecepatan).forEach(function (v) {
      var b = blok[v.blok_id], k0 = num(v.km_antara), k1 = num(v.km_dengan), kmj = num(v.dibatasi_kmj);
      if (!b || k0 === null || k1 === null || !kmj) return;
      var lo = Math.min(k0, k1), hi = Math.max(k0, k1);
      b.ruas.forEach(function (r) {
        if (r.km0 === null || r.km1 === null) return;
        if (hi >= r.km0 && lo <= r.km1) r.vmax.push([lo, hi, kmj, teks(v.arah_antara)]);
      });
    });
    baris(tab.profil_segmen).forEach(function (s) {
      var b = blok[s.blok_id], k0 = num(s.km_dari), k1 = num(s.km_ke), n = num(s.nilai);
      if (!b || k0 === null || k1 === null || n === null || !/lereng/.test(teks(s.kolom))) return;
      b.ruas.forEach(function (r) {
        if (r.km0 !== null && k1 > r.km0 && k0 < r.km1) r.lereng.push(n);
      });
    });
    var tinggi = {};
    baris(tab.tinggi_profil).forEach(function (h) { var t = num(h.tinggi_m_dpl); if (t !== null) tinggi[teks(h.titik_id)] = t; });

    var emp = {};
    baris(tab.emplasemen).forEach(function (e) {
      emp[teks(e.emplasemen_id)] = { id: teks(e.emplasemen_id), kode: teks(e.kode), jalur: [], km: num(e.km),
        lain: teks(e.teks_lain), titik: teks(e.titik_id) };
    });
    baris(tab.emplasemen_jalur).forEach(function (j) {
      var e = emp[teks(j.emplasemen_id)]; if (!e) return;
      e.jalur.push([teks(j.jalur), num(j.panjang_m)]);
    });
    Object.keys(emp).forEach(function (id) {
      var e = emp[id], s = st[e.kode]; if (!s) return;
      if (!s.emp || e.jalur.length > s.emp.jalur.length) s.emp = { id: e.id, jalur: e.jalur, km: e.km };
      if (s.el === null && tinggi[e.titik] !== undefined) s.el = tinggi[e.titik];
    });

    return { blok: blok, stasiun: st, petak: petak };
  }

  function blokKmStasiun(blok, st) {
    Object.keys(blok).forEach(function (k) {
      blok[k].titik.forEach(function (t) {
        if (t.kode && st[t.kode] && t.km !== null) st[t.kode].km.push([k, t.km]);
      });
    });
  }

  /** Posisi km pada blok: [lon, lat, petakId] atau null bila di luar rentang petak blok. */
  function posisiKm(prs, blokId, km, rantai) {
    var b = prs.blok[blokId]; if (!b || km === null) return null;
    var daftar = rantai === undefined ? b.ruas : (b.rantai[rantai] || []);
    for (var i = 0; i < daftar.length; i++) {
      var r = daftar[i];
      if (r.g && r.km0 !== null && r.km1 > r.km0 && km >= r.km0 && km <= r.km1) {
        var p = titikPada(r.g, (km - r.km0) / (r.km1 - r.km0));
        return [p[0], p[1], r.id];
      }
    }
    return null;
  }

  /** Petak GAPEKA yang tercakup petak laporan A-B (A dan B boleh tidak bersebelahan, mis. CCR-PRK = CCR-CJE + CJE-PRK). */
  function rentangPetak(prs, a, b) {
    var hasil = [];
    Object.keys(prs.blok).some(function (k) {
      return prs.blok[k].rantai.some(function (r) {
        var ia = -1, ib = -1;
        for (var i = 0; i < r.length; i++) { if (r[i].a === a && ia < 0) ia = i; if (r[i].b === b) ib = i; }
        if (ia >= 0 && ib >= ia) { hasil = r.slice(ia, ib + 1); return true; }
        ia = -1; ib = -1;
        for (var j = 0; j < r.length; j++) { if (r[j].a === b && ia < 0) ia = j; if (r[j].b === a) ib = j; }
        if (ia >= 0 && ib >= ia) { hasil = r.slice(ia, ib + 1); return true; }
        return false;
      });
    });
    return hasil;
  }

  /** THI bulan terakhir per petak laporan. Semua baris (beda UPT/jalur) dipertahankan; gabungan tertimbang panjang. */
  function thiPetak(rows, prs) {
    var data = baris(rows).filter(function (r) { return /petak/i.test(teks(r.Tingkat)); });
    var akhir = data.reduce(function (m, r) { var p = teks(r.Periode); return p > m ? p : m; }, '');
    var per = {};
    data.forEach(function (r) {
      if (teks(r.Periode) !== akhir) return;
      var unit = teks(r.Unit), m = unit.match(/^([A-Z0-9]+)-([A-Z0-9]+)\s*(.*)$/);
      if (!m) return;
      var hi = num(r['Healthy Index']);
      if (hi === null || hi > 100) return;
      var id = m[1] + '-' + m[2];
      var o = per[id] || (per[id] = { id: id, a: m[1], b: m[2], periode: akhir, bulan: teks(r.Bulan), baris: [] });
      o.baris.push({ jalur: m[3], upt: teks(r['Kode UPT JR']), panjang: num(r['Panjang Petak Jalan (mSp)']),
        hi: hi, ci: num(r['Condition Index']), mi: num(r['Maintenance Index']),
        drainase: num(r['Konstruksi - Drainase (30%)']), lereng: num(r['Konstruksi - Badan Jalan dan Lereng (50%)']),
        lingkungan: num(r['Konstruksi - Lingkungan (20%)']), grade: teks(r['Grade Healthy Index']) });
    });
    return Object.keys(per).map(function (id) {
      var o = per[id], tot = 0, w = 0;
      o.baris.forEach(function (b) { if (b.panjang) { tot += b.panjang; w += b.panjang * b.hi; } });
      o.hi = tot ? Math.round(w / tot * 10) / 10 : o.baris[0].hi;
      o.panjang = tot;
      o.ruas = prs ? rentangPetak(prs, o.a, o.b).map(function (r) { return r.id; }) : [];
      return o;
    });
  }

  var KELAS = [
    [/alam|longsor|banjir|gempa|pohon/i, 'alam'],
    [/lokomotif|kereta -|gerbong|pembangkit|krd|krl/i, 'sarana'],
    [/jalan rel|jembatan|persinyalan|wesel|laa|sintelis|prasarana/i, 'prasarana']
  ];
  function kelas(r) {
    var s = teks(r['Kategori gangguan']) + ' ' + teks(r.Subgangguan);
    for (var i = 0; i < KELAS.length; i++) if (KELAS[i][0].test(s)) return KELAS[i][1];
    return 'operasional';
  }

  /**
   * Kejadian ditempatkan: km tertulis (±0,5 km dari rentang petak) → tengah petak → stasiun.
   * Kejadian tanpa petak/stasiun yang dikenal tidak digambar (dihitung di stat.tanpaLokasi).
   */
  function kejadian(rows, prs, dari) {
    var out = [], stat = { km: 0, petak: 0, stasiun: 0, tanpaLokasi: 0 };
    baris(rows).forEach(function (r) {
      var tgl = parseTanggal(r['Tanggal kejadian']);
      if (!tgl || (dari && tgl < dari)) return;
      var pj = teks(r['Petak jalan']).toUpperCase().replace(/\s/g, ''), stn = teks(r.Stasiun).toUpperCase();
      var km = parseKm(r.Kilometer), pos = null, cara = '';
      var pm = pj.match(/^([A-Z0-9]+)-([A-Z0-9]+)$/), ruas = pm ? rentangPetak(prs, pm[1], pm[2]) : [];
      if (ruas.length && km !== null) {
        var lo = Math.min(ruas[0].km0, ruas[ruas.length - 1].km1) - 0.5, hi = Math.max(ruas[0].km0, ruas[ruas.length - 1].km1) + 0.5;
        if (km >= lo && km <= hi) {
          var kk = Math.max(ruas[0].km0, Math.min(ruas[ruas.length - 1].km1, km));
          pos = posisiKm(prs, ruas[0].blok, kk, ruas[0].rantai); if (pos) cara = 'km';
        }
      }
      if (!pos && ruas.length) {
        var tengah = ruas[Math.floor(ruas.length / 2)];
        if (tengah.g) { var t = titikPada(tengah.g, ruas.length % 2 ? 0.5 : 0); pos = [t[0], t[1], tengah.id]; cara = 'petak'; }
      }
      if (!pos && prs.stasiun[stn] && prs.stasiun[stn].lat !== null) {
        pos = [prs.stasiun[stn].lon, prs.stasiun[stn].lat, null]; cara = 'stasiun';
      }
      if (!pos) { stat.tanpaLokasi++; return; }
      stat[cara]++;
      out.push({ tgl: tgl, kelas: kelas(r), sub: teks(r.Subgangguan), judul: teks(r['Judul gangguan']),
        ket: teks(r['Keterangan kejadian']).slice(0, 280), petak: pj, stasiun: stn, kmTeks: teks(r.Kilometer),
        km: km, menit: num(r['Total Andil Kelka (menit)']) || 0, ka: teks(r['Nomor kereta api terkait']),
        lon: pos[0], lat: pos[1], ruas: pos[2], cara: cara });
    });
    out.sort(function (a, b) { return a.tgl < b.tgl ? 1 : -1; });
    return { daftar: out, stat: stat };
  }


  /* ---------- Data referensi (KAI_Referensi_Turunan) ---------- */

  function normNama(s) { return teks(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  /** Indeks nama → kode dari stasiun GAPEKA dan master stasiun (seed). */
  function indeksNama(prs, geo) {
    var ix = {};
    function add(n, k) { var x = normNama(n); if (!x) return; (ix[x] = ix[x] || []); if (ix[x].indexOf(k) < 0) ix[x].push(k); }
    Object.keys(prs.stasiun).forEach(function (k) { add(prs.stasiun[k].n, k); });
    Object.keys(geo.stasiun).forEach(function (k) { add(geo.stasiun[k][3], k); });
    return ix;
  }
  function kodeDari(part, prs, geo, ix) {
    var t = teks(part).toUpperCase().replace(/\s+/g, ' ');
    if (prs.stasiun[t] || geo.stasiun[t]) return t;
    var c = ix[normNama(t)] || [];
    return c.length === 1 ? c[0] : null;
  }

  /**
   * JPL (perlintasan sebidang). Ditempatkan hanya bila km tertulis jatuh pada petak yang benar:
   * (1) petak laporan A-B dikenal → km harus di rentang petak ±0,5 km;
   * (2) hanya satu ujung dikenal sebagai stasiun GAPEKA → km harus jatuh di petak GAPEKA yang berujung di stasiun itu
   *     (≤ 8 km dari km stasiun tersebut).
   * Selain itu tidak digambar (dihitung di stat), agar tidak menyesatkan.
   */
  function jpl(rows, prs, geo) {
    var ix = indeksNama(prs, geo), out = [], stat = { petak: 0, dekat: 0, kmTidakTerbaca: 0, petakTidakDikenal: 0, kmDiLuar: 0 };
    baris(rows).forEach(function (r) {
      var pt = teks(r.petak), km = parseKm(r.km), ujung = pt.split('-');
      var base = { no: teks(r.no_jpl), petakTeks: pt, kmTeks: teks(r.km), prov: teks(r.provinsi), kab: teks(r.kabupaten_kota),
        jalan: teks(r.status_jalan), wilayah: teks(r.wilayah) };
      if (km === null) { stat.kmTidakTerbaca++; return; }
      if (ujung.length !== 2) { stat.petakTidakDikenal++; return; }
      var a = kodeDari(ujung[0], prs, geo, ix), b = kodeDari(ujung[1], prs, geo, ix), pos = null, cara = '';
      var ruas = a && b ? rentangPetak(prs, a, b) : [];
      if (ruas.length) {
        var lo = Math.min(ruas[0].km0, ruas[ruas.length - 1].km1), hi = Math.max(ruas[0].km0, ruas[ruas.length - 1].km1);
        if (km >= lo - 0.5 && km <= hi + 0.5) {
          pos = posisiKm(prs, ruas[0].blok, Math.max(lo, Math.min(hi, km)), ruas[0].rantai); cara = 'petak';
        } else { stat.kmDiLuar++; return; }
      } else {
        var kenal = [a, b].filter(function (k) { return k && prs.stasiun[k] && prs.stasiun[k].km.length; });
        kenal.some(function (k) {
          return prs.stasiun[k].km.some(function (bk) {
            var blk = prs.blok[bk[0]]; if (!blk || Math.abs(km - bk[1]) > 8) return false;
            return blk.rantai.some(function (rt, ri) {
              if (!rt.some(function (x) { return x.a === k || x.b === k; })) return false;
              // Hanya bila km jatuh di petak yang berujung di stasiun yang dikenal itu (stasiun lain di laporan
              // biasanya halte/nama lama di dalam petak tersebut); selain itu tidak digambar.
              var p = posisiKm(prs, bk[0], km, ri);
              if (p && String(p[2]).split('-').indexOf(k) >= 0) { pos = p; cara = 'dekat'; return true; }
              return false;
            });
          });
        });
        if (!pos) { stat.petakTidakDikenal++; return; }
      }
      if (!pos) { stat.kmDiLuar++; return; }
      stat[cara]++;
      base.km = km; base.lon = pos[0]; base.lat = pos[1]; base.ruas = pos[2]; base.cara = cara;
      out.push(base);
    });
    return { daftar: out, stat: stat };
  }

  /**
   * Resor JR per petak: tab resor_petak (kedua arah A-B / B-A) lebih dulu; bila tidak ada, dari resor_stasiun
   * (kedua ujung sama, atau hanya satu ujung tercatat). Ujung beda resor = batas antar-resor (tidak diwarnai satu resor).
   */
  function resor(meta, rStasiun, rPetak, prs) {
    var m = {}, perSt = {}, perPt = {}, perPetak = {}, stat = { tabPetak: 0, stasiun: 0, batas: 0, tanpa: 0 };
    baris(meta).forEach(function (r) {
      var k = teks(r.kode_resor); if (!k) return;
      m[k] = { kode: k, nama: teks(r.nama), wilayah: teks(r.wilayah), kmAwal: num(r.km_awal), kmAkhir: num(r.km_akhir), cakupan: teks(r.cakupan) };
    });
    baris(rStasiun).forEach(function (r) { var s = teks(r.kode_stasiun), k = teks(r.kode_resor); if (s && k) perSt[s] = k; });
    baris(rPetak).forEach(function (r) { var p = teks(r.petak), k = teks(r.kode_resor); if (p && k) perPt[p] = k; });
    prs.petak.forEach(function (p) {
      var t = perPt[p.a + '-' + p.b] || perPt[p.b + '-' + p.a];
      if (t) { perPetak[p.id] = t; stat.tabPetak++; return; }
      var ra = perSt[p.a], rb = perSt[p.b];
      if (ra && (ra === rb || !rb)) { perPetak[p.id] = ra; stat.stasiun++; }
      else if (rb && !ra) { perPetak[p.id] = rb; stat.stasiun++; }
      else if (ra && rb) { perPetak[p.id] = ra + '|' + rb; stat.batas++; }
      else stat.tanpa++;
    });
    return { meta: m, stasiun: perSt, petak: perPetak, stat: stat };
  }

  var JENIS_DEPO = { ka: 'Depo kereta', lok: 'Depo lokomotif', by: 'Balai Yasa' };
  function cocokOsm(osm, lon, lat, jenis, radiusKm) {
    var best = null;
    (osm || []).forEach(function (f) {
      var n = teks(f.nama).toLowerCase();
      // Depo kereta ≠ depo gerbong; depo lokomotif hanya bila namanya menyebut lokomotif.
      if (jenis === 'lok' ? !/lokomotif/.test(n) : !/kereta|rangkaian/.test(n)) return;
      if (!/depo|dipo/.test(n)) return;
      var d = jarakM([lon, lat], [f.lon, f.lat]) / 1000;
      if (d <= radiusKm && (!best || d < best.d)) best = { f: f, d: d };
    });
    return best;
  }

  /**
   * Depo (dari Buku Dukungan Sarana) dan Balai Yasa (dari OSM).
   * Letak depo: bangunan depo OSM terdekat (≤ 3 km dari stasiun induk, jenis cocok) bila ada; selain itu kompleks stasiun induk.
   */
  function fasilitas(depoKa, depoLok, osm, prs, geo, kurasi) {
    var kur = {}; (kurasi || []).forEach(function (k) { kur[k.jenis + '|' + k.kode] = k; });
    var per = {}, out = [];
    function titik(kode) {
      var s = prs.stasiun[kode], g = geo.stasiun[kode];
      if (s && s.lat !== null) return [s.lon, s.lat, s.n];
      if (g) return [g[1], g[0], g[3]];
      return null;
    }
    baris(depoKa).forEach(function (r) {
      var k = teks(r.kode); if (!k) return;
      per['ka|' + k] = { jenis: 'ka', kode: k, nama: teks(r.depo), keterangan: teks(r.jenis), daftarKa: teks(r.daftar_ka), sumber: teks(r.kol_5) };
    });
    baris(depoLok).forEach(function (r) {
      var k = teks(r.depo); if (!k) return;
      per['lok|' + k] = { jenis: 'lok', kode: k, nama: '', buku: teks(r.book), siap: num(r.siap_operasi), perbaikan: num(r.perbaikan),
        siapGuna: num(r.siap_guna), kmHari: num(r.km_per_hari), jamEfektif: num(r.jam_efektif), jamOperasi: num(r.jam_operasi), daftarKa: teks(r.daftar_ka),
        sumber: 'Buku Dukungan Sarana GAPEKA 2025' };
    });
    var stat = { osm: 0, stasiun: 0, tanpaLokasi: 0, balaiYasa: 0 };
    Object.keys(per).forEach(function (id) {
      var d = per[id], k = kur[id], t = titik(k && k.stasiun ? k.stasiun : d.kode);
      if (!t) { stat.tanpaLokasi++; return; }
      if (k) { d.catatanLokasi = k.catatan; d.sumberLokasi = k.sumber; }
      d.stasiunNama = t[2];
      if (!d.nama || /^[A-Za-z]{2,4}$/.test(d.nama)) d.nama = t[2];
      var c = k && k.lat !== undefined ? { f: { lon: k.lon, lat: k.lat, nama: k.nama || '', id: '' }, d: 0, kurasi: true }
        : cocokOsm(osm, t[0], t[1], d.jenis, 3);
      if (c && c.kurasi) { d.lon = c.f.lon; d.lat = c.f.lat; d.lokasi = 'kurasi'; stat.kurasi = (stat.kurasi || 0) + 1; }
      else if (c) { d.lon = c.f.lon; d.lat = c.f.lat; d.lokasi = 'osm'; d.osmNama = c.f.nama; d.osmId = c.f.id; d.jarakKm = Math.round(c.d * 10) / 10; stat.osm++; }
      else { d.lon = t[0]; d.lat = t[1]; d.lokasi = 'stasiun'; stat.stasiun++; }
      d.id = id; d.judul = JENIS_DEPO[d.jenis] + ' ' + (d.jenis === 'ka' ? d.nama : t[2]);
      out.push(d);
    });
    (osm || []).forEach(function (f) {
      if (!/balai\s*yasa/i.test(f.nama)) return;
      stat.balaiYasa++;
      out.push({ id: 'by|' + f.id, jenis: 'by', judul: f.nama, nama: f.nama, lon: f.lon, lat: f.lat, lokasi: 'osm', osmId: f.id, osmNama: f.nama });
    });
    return { daftar: out, stat: stat };
  }

  /**
   * Jawaban Overpass (JSON atau XML) → [{type,id,lat,lon,center,tags}]. Galat Overpass (remark/HTML) → Error berisi pesannya.
   * XML diurai dengan pola sederhana karena beberapa cermin mengabaikan [out:json].
   */
  function elemenOverpass(teksJawab) {
    var t = String(teksJawab || '').replace(/^\uFEFF/, '').trim();
    if (t.charAt(0) === '{') {
      var j = JSON.parse(t);
      if (!j.elements) throw new Error('JSON Overpass tanpa elements' + (j.remark ? ': ' + j.remark : ''));
      if (!j.elements.length && j.remark) throw new Error('Overpass: ' + j.remark);
      return j.elements;
    }
    if (!/<osm[\s>]/.test(t)) {
      // Halaman galat Overpass (XHTML): ambil kalimat "Error: …" agar penyebabnya terbaca di log.
      var pe = /<strong[^>]*>\s*Error\s*<\/strong>\s*:?\s*([\s\S]*?)<\/p>/i.exec(t) || /<title>([\s\S]*?)<\/title>/i.exec(t);
      throw new Error((pe ? 'Overpass menolak: ' + pe[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
        : 'bukan jawaban Overpass: ' + t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 220));
    }
    var atr = function (s, k) { var m = new RegExp('\\b' + k + '="([^"]*)"').exec(s); return m ? m[1] : undefined; };
    var ent = function (v) { return String(v).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); };
    var out = [], re = /<(node|way|relation)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g, m;
    while ((m = re.exec(t))) {
      var e = { type: m[1], id: +atr(m[2], 'id'), tags: {} }, isi = m[4] || '';
      var lat = atr(m[2], 'lat'), lon = atr(m[2], 'lon');
      if (lat !== undefined) { e.lat = +lat; e.lon = +lon; }
      var c = /<center\b([^>]*)\/>/.exec(isi);
      if (c) e.center = { lat: +atr(c[1], 'lat'), lon: +atr(c[1], 'lon') };
      var tr = /<tag\b([^>]*)\/>/g, g;
      while ((g = tr.exec(isi))) e.tags[ent(atr(g[1], 'k'))] = ent(atr(g[1], 'v'));
      out.push(e);
    }
    if (!out.length) { var rm = /<remark>([\s\S]*?)<\/remark>/.exec(t); if (rm) throw new Error('Overpass: ' + rm[1].trim().slice(0, 200)); }
    return out;
  }

  /** GeoJSON Photon / JSON Nominatim → bentuk elemen Overpass (type, id, lat, lon, tags.name, tags.railway). */
  function elemenGeocoder(teksJawab) {
    var j = JSON.parse(String(teksJawab || ''));
    var tipe = { N: 'node', W: 'way', R: 'relation', node: 'node', way: 'way', relation: 'relation' };
    if (j && j.features) {
      return j.features.map(function (f) {
        var p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
        return { type: tipe[p.osm_type] || 'node', id: p.osm_id, lat: +c[1], lon: +c[0],
          tags: { name: p.name || '', railway: p.osm_key === 'railway' ? p.osm_value : '' }, cc: p.countrycode };
      }).filter(function (e) { return !e.cc || e.cc === 'ID'; });
    }
    return (j || []).map(function (r) {
      return { type: tipe[r.osm_type] || 'node', id: r.osm_id, lat: +r.lat, lon: +r.lon,
        tags: { name: r.name || String(r.display_name || '').split(',')[0], railway: r.class === 'railway' ? r.type : '' } };
    });
  }

  /** GeoJSON USGS → [[lon, lat, M, kedalaman km, waktu ms, tempat]], terbaru dulu. Titik tanpa koordinat/magnitudo dibuang. */
  function ringkasGempa(teksJawab) {
    var j = typeof teksJawab === 'string' ? JSON.parse(teksJawab) : teksJawab;
    return (j.features || []).map(function (f) {
      var c = (f.geometry || {}).coordinates || [], p = f.properties || {};
      if (typeof p.mag !== 'number' || typeof c[0] !== 'number' || typeof c[1] !== 'number') return null;
      return [Math.round(c[0] * 1e4) / 1e4, Math.round(c[1] * 1e4) / 1e4, Math.round(p.mag * 10) / 10,
        c[2] === null || c[2] === undefined ? null : Math.round(c[2]), p.time, String(p.place || '')];
    }).filter(Boolean).sort(function (a, b) { return b[4] - a[4]; });
  }

  /** Elemen Overpass → titik ringkas depo/balai yasa (nama wajib memuat depo/dipo/balai yasa), tanpa kembar. */
  function ringkasOsm(el) {
    var out = [], lihat = {};
    (el || []).forEach(function (e) {
      var t = e.tags || {}, nama = String(t.name || t['name:id'] || '').trim();
      var lat = e.lat !== undefined ? e.lat : e.center && e.center.lat, lon = e.lon !== undefined ? e.lon : e.center && e.center.lon;
      if (!nama || lat === undefined || !isFinite(lat) || !/depo|dipo|balai\s*yasa/i.test(nama)) return;
      var k = nama.toLowerCase() + '|' + Math.round(lat * 200) + '|' + Math.round(lon * 200);
      if (lihat[k]) return; lihat[k] = 1;
      out.push({ id: e.type.charAt(0) + e.id, nama: nama, lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, rw: t.railway || '' });
    });
    return out;
  }

  /** Pemeriksaan silang referensi (untuk log editor, tidak tampil di peta). */
  function auditReferensi(koordRows, prs, geo) {
    var beda = [];
    baris(koordRows).forEach(function (r) {
      var k = teks(r.kode_stasiun), g = geo.stasiun[k], lat = num(r.lat), lon = num(r.lon);
      if (!g || lat === null || lon === null) return;
      var d = jarakM([lon, lat], [g[1], g[0]]) / 1000;
      if (d > 1) beda.push({ kode: k, selisihKm: Math.round(d * 10) / 10, sumberLembar: teks(r.sumber_koordinat) });
    });
    beda.sort(function (a, b) { return b.selisihKm - a.selisihKm; });
    return { koordinatBeda: beda };
  }

  /** Paket untuk klien: GeoJSON ringkas + indeks stasiun/petak. */
  function paket(prs, geo, op) {
    var fJalur = geo.jalur.map(function (j, i) {
      return { type: 'Feature', id: i, properties: { listrik: j[0], nama: j[1] },
        geometry: { type: 'LineString', coordinates: dekode(j[2], geo.skala.jalur) } };
    });
    var thi = {}; (op && op.thi || []).forEach(function (t) { t.ruas.forEach(function (id) { thi[id] = t; }); });
    var fPetak = prs.petak.filter(function (p) { return p.g; }).map(function (p, i) {
      var t = thi[p.id];
      var rs = op && op.resor ? (op.resor.petak[p.id] || '') : '';
      return { type: 'Feature', id: i, properties: { id: p.id, a: p.a, b: p.b, blok: p.blok, km0: p.km0, km1: p.km1,
        jarak: p.jarak, lurus: p.lurus ? 1 : 0, thi: t ? t.hi : -1, resor: rs.split('|')[0], resorWarna: warnaResor(rs.split('|')[0]), vmin: p.vmax.length ? Math.min.apply(null, p.vmax.map(function (v) { return v[2]; })) : 0 },
        geometry: { type: 'LineString', coordinates: p.g.map(function (c) { return [r5(c[0]), r5(c[1])]; }) } };
    });
    var fVmax = [];
    prs.petak.forEach(function (p) {
      if (!p.g || p.km1 === null || p.km1 <= p.km0) return;
      p.vmax.forEach(function (v) {
        var f0 = (v[0] - p.km0) / (p.km1 - p.km0), f1 = (v[1] - p.km0) / (p.km1 - p.km0);
        var g = potongGaris(p.g, Math.max(0, f0), Math.min(1, f1));
        if (g.length > 1) fVmax.push({ type: 'Feature', properties: { kmj: v[2], km0: v[0], km1: v[1], petak: p.id },
          geometry: { type: 'LineString', coordinates: g } });
      });
    });
    var fSt = Object.keys(prs.stasiun).filter(function (k) { return prs.stasiun[k].lat !== null; }).map(function (k) {
      var s = prs.stasiun[k];
      return { type: 'Feature', properties: { k: k, n: s.n, w: s.w, besar: s.emp && s.emp.jalur.length >= 4 ? 1 : 0 },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] } };
    });
    var fKej = (op && op.kejadian ? op.kejadian.daftar : []).map(function (e, i) {
      return { type: 'Feature', id: i, properties: { i: i, kelas: e.kelas, menit: e.menit, tgl: e.tgl, cara: e.cara },
        geometry: { type: 'Point', coordinates: [r5(e.lon), r5(e.lat)] } };
    });
    var fFas = (op && op.fasilitas ? op.fasilitas.daftar : []).map(function (d) {
      return { type: 'Feature', properties: { id: d.id, jenis: d.jenis, lokasi: d.lokasi }, geometry: { type: 'Point', coordinates: [r5(d.lon), r5(d.lat)] } };
    });
    var fJpl = (op && op.jpl ? op.jpl.daftar : []).map(function (d, i) {
      return { type: 'Feature', properties: { i: i, jalan: d.jalan }, geometry: { type: 'Point', coordinates: [r5(d.lon), r5(d.lat)] } };
    });
    var fWil = geo.wilayah.map(function (w, i) {
      return { type: 'Feature', id: i, properties: { nama: w[0] },
        geometry: { type: 'MultiPolygon', coordinates: w[1].map(function (r) { return [dekode(r, geo.skala.wilayah)]; }) } };
    });
    var stasiun = {}, petak = {};
    Object.keys(prs.stasiun).forEach(function (k) {
      var s = prs.stasiun[k];
      stasiun[k] = { k: k, n: s.n, w: s.w, upt: s.upt, resor: s.resor, el: s.el, km: s.km, emp: s.emp, petak: s.petak,
        lat: s.lat, lon: s.lon };
    });
    prs.petak.forEach(function (p) {
      petak[p.id] = { id: p.id, a: p.a, b: p.b, blok: p.blok, wilayah: p.wilayah, km0: p.km0, km1: p.km1, jarak: p.jarak,
        vmax: p.vmax, lereng: p.lereng.length ? Math.max.apply(null, p.lereng) : null };
    });
    var blok = {};
    Object.keys(prs.blok).forEach(function (k) {
      var b = prs.blok[k];
      blok[k] = { id: k, lembar: b.lembar, wilayah: b.wilayah, awal: b.awal, akhir: b.akhir,
        titik: b.titik.filter(function (t) { return t.kode; }).map(function (t) { return [t.kode, t.km]; }) };
    });
    return {
      geo: { jalur: fc(fJalur), petak: fc(fPetak), vmax: fc(fVmax), stasiun: fc(fSt), kejadian: fc(fKej), wilayah: fc(fWil), fasilitas: fc(fFas), jpl: fc(fJpl) },
      stasiun: stasiun, petak: petak, blok: blok,
      thi: op && op.thi ? op.thi : [], kejadian: op && op.kejadian ? op.kejadian.daftar : [],
      stat: op && op.kejadian ? op.kejadian.stat : null, lisensi: geo.lisensi,
      fasilitas: op && op.fasilitas ? op.fasilitas.daftar : [], jpl: op && op.jpl ? op.jpl.daftar : [],
      resor: op && op.resor ? { meta: op.resor.meta, stasiun: op.resor.stasiun } : null,
      statRef: { fasilitas: op && op.fasilitas ? op.fasilitas.stat : null, jpl: op && op.jpl ? op.jpl.stat : null, resor: op && op.resor ? op.resor.stat : null }
    };
  }
  /** Warna kategori stabil per kode resor (12 warna redup, beda terang). */
  var PALET_RESOR = ['#4E79A7', '#F28E2B', '#59A14F', '#B07AA1', '#76B7B2', '#EDC948', '#E15759', '#9C755F', '#BAB0AC', '#86BCB6', '#D37295', '#8CD17D'];
  function warnaResor(k) {
    if (!k) return '#B8C0CC';
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
    return PALET_RESOR[h % PALET_RESOR.length];
  }
  function fc(f) { return { type: 'FeatureCollection', features: f }; }
  function r5(x) { return Math.round(x * 1e5) / 1e5; }

  return { dekode: dekode, baris: baris, num: num, parseKm: parseKm, parseTanggal: parseTanggal, prasarana: prasarana,
    posisiKm: posisiKm, rentangPetak: rentangPetak, thiPetak: thiPetak, kejadian: kejadian, paket: paket,
    jpl: jpl, resor: resor, fasilitas: fasilitas, elemenOverpass: elemenOverpass, elemenGeocoder: elemenGeocoder, ringkasGempa: ringkasGempa, ringkasOsm: ringkasOsm, auditReferensi: auditReferensi, jarakM: jarakM,
    titikPada: titikPada, potongGaris: potongGaris, panjangGaris: panjangGaris };
})();

if (typeof module !== 'undefined') module.exports = Model;
