/** titik.js — bagian petak (0–1) → titik di garis rel, dan km tertulis yang tidak cocok dengan petaknya → perbaikan beralasan. Murni. */
(function (akar) {
  'use strict';
  var RAD = Math.PI / 180;
  function m(a, b) { var k = Math.cos((a[1] + b[1]) / 2 * RAD), x = (a[0] - b[0]) * k, y = a[1] - b[1]; return 111195 * Math.sqrt(x * x + y * y); }
  /** Geometri petak tersandi ('lon lat dlon dlat …' ×1e5) → [[lon, lat]…]. */
  function urai(t) { var v = String(t).split(' ').map(Number), o = [], x = 0, y = 0, i; for (i = 0; i + 1 < v.length; i += 2) { x += v[i]; y += v[i + 1]; o.push([x / 1e5, y / 1e5]); } return o; }
  function panjang(L) { for (var s = 0, i = 1; i < L.length; i++) s += m(L[i - 1], L[i]); return s; }
  /** Titik pada bagian f (0–1) sepanjang garis L; 5 desimal (±1 m). */
  function pada(L, f) {
    var s = Math.min(1, Math.max(0, f)) * panjang(L), i, d, u, b = function (x) { return Math.round(x * 1e5) / 1e5; };
    for (i = 1; i < L.length; i++) { d = m(L[i - 1], L[i]); if (s <= d) { u = d ? s / d : 0; return [b(L[i - 1][0] + u * (L[i][0] - L[i - 1][0])), b(L[i - 1][1] + u * (L[i][1] - L[i - 1][1]))]; } s -= d; }
    return [b(L[L.length - 1][0]), b(L[L.length - 1][1])];
  }
  /** Potongan garis antara bagian f1 dan f2 (untuk pekerjaan yang membentang). */
  function potong(L, f1, f2) {
    if (f1 > f2) { var t = f1; f1 = f2; f2 = t; } var p = panjang(L), s = 0, o = [pada(L, f1)], i;
    for (i = 1; i < L.length - 1; i++) { s += m(L[i - 1], L[i]); if (s > f1 * p && s < f2 * p) o.push(L[i]); }
    o.push(pada(L, f2)); return o;
  }

  var POLA = /(\d{1,3})\s*\+\s*(\d{1,3})(?:\s*\/\s*(\d{1,3}))?|km\.?\s*(\d{1,3})[.,](\d{3})(?!\d)/gi;
  /** Semua km di teks, berurutan, beserta rentang s/d: [{km, sampai}]. bacaKm dari lokasi.js. */
  function kmDiTeks(t, bacaKm) {
    var o = [], x, akhir = -1; POLA.lastIndex = 0; t = String(t == null ? '' : t);
    while ((x = POLA.exec(t))) {
      var k = x[1] != null ? bacaKm(x[1] + '+' + x[2] + (x[3] ? '/' + x[3] : '')) : +(x[4] + '.' + x[5]); if (k == null) continue;
      var sela = akhir >= 0 ? t.slice(akhir, x.index) : ''; akhir = POLA.lastIndex;
      if (o.length && o[o.length - 1].sampai == null && /^\s*(s\s*[./]?\s*d\.?|sampai|hingga|–|-)\s*(dengan\s*)?(km\.?)?\s*$/i.test(sela)) o[o.length - 1].sampai = k; else o.push({ km: k });
    }
    return o;
  }
  /** Bagian f pada petak p untuk km, atau null. Ruas yang memuat km didahulukan; kelonggaran hanya untuk ujung ruas terdekat. */
  function bagian(p, km, longgar) {
    var R = (p && p.ruas) || [], i, r, d, dekat = null, jauh = Infinity; for (i = 0; i < R.length; i++) {
      r = R[i]; if (r[0] === r[1]) continue; d = Math.max(Math.min(r[0], r[1]) - km, km - Math.max(r[0], r[1]), 0);
      if (d <= longgar && d < jauh) { jauh = d; dekat = r; if (!d) break; }
    } return dekat && dekat[2] + Math.min(1, Math.max(0, (km - dekat[0]) / (dekat[1] - dekat[0]))) * (dekat[3] - dekat[2]);
  }
  /** Rentang km di dalam petak: titik tengah bagian yang benar-benar di petak itu (ruas acuan yang bersambung digabung). */
  function rentang(p, a, b) {
    var R = (p && p.ruas) || [], i, r, lo, hi, x, y, pj = 0, h = null; for (i = 0; i < R.length; i++) {
      r = R[i]; lo = Math.max(Math.min(r[0], r[1]), Math.min(a, b)); hi = Math.min(Math.max(r[0], r[1]), Math.max(a, b)); if (!(hi > lo)) continue;
      x = r[2] + (lo - r[0]) / (r[1] - r[0]) * (r[3] - r[2]); y = r[2] + (hi - r[0]) / (r[1] - r[0]) * (r[3] - r[2]);
      if (!h) h = [Math.min(x, y), Math.max(x, y)]; else if (Math.min(x, y) <= h[1] + 1e-6 && Math.max(x, y) >= h[0] - 1e-6) h = [Math.min(h[0], x, y), Math.max(h[1], x, y)]; else continue; pj += hi - lo;
    } return pj > 0.05 ? { f: (h[0] + h[1]) / 2, f1: h[0], f2: h[1] } : null;
  }
  /** Petak-petak yang membentuk X–Y (paling banyak 4), dari tetangga T = {kode: [kunci petak]}. */
  function deret(T, x, y) {
    var q = [[x, []]], lihat = {}, i, h; lihat[x] = 1;
    while (q.length) { h = q.shift(); if (h[0] === y) return h[1]; if (h[1].length >= 4) continue; var t = T[h[0]] || []; for (i = 0; i < t.length; i++) { var k = t[i].split('-'), z = k[0] === h[0] ? k[1] : k[0]; if (!lihat[z]) { lihat[z] = 1; q.push([z, h[1].concat(t[i])]); } } }
    return [];
  }
  function tetangga(P) { var T = {}; Object.keys(P).forEach(function (k) { if (!P[k].ruas) return; k.split('-').slice(0, 2).forEach(function (s) { (T[s] = T[s] || []).push(k); }); }); return T; }
  /** e: {petak, km (tertulis), teks: [judul, uraian…]}. → {petak, f, f1, f2, km, cara, yakin} atau null.
      yakin: 'pasti' (km di petaknya) · 'dikoreksi' (bukti dari uraian atau petak sebelah) · 'perkiraan' (satu angka km salah tulis).
      Setiap langkah hanya dipakai bila hasilnya satu-satunya; bila ada dua kemungkinan, tidak ditebak. */
  function tempatkan(e, P, T, bacaKm) {
    var LONGGAR = 0.3, p = P[e.petak], utama = kmDiTeks(/\+/.test(String(e.km)) ? e.km : '', bacaKm), k0 = bacaKm(e.km), lain = [], i, r, f;
    if (!utama.length && k0 != null) utama = [{ km: k0 }];
    (e.teks || []).forEach(function (t) { lain = lain.concat(kmDiTeks(t, bacaKm)); });
    function coba(D, cara, yakin) {
      for (i = 0; i < D.length; i++) {
        if (D[i].sampai != null && (r = rentang(p, D[i].km, D[i].sampai))) return { petak: e.petak, f: r.f, f1: r.f1, f2: r.f2, km: D[i].km, sampai: D[i].sampai, cara: cara + ', tengah ruas pekerjaan', yakin: yakin };
        if ((f = bagian(p, D[i].km, LONGGAR)) != null) return { petak: e.petak, f: f, km: D[i].km, cara: cara, yakin: yakin };
      } return null;
    }
    var h = p && p.ruas && (coba(utama, 'km tertulis', 'pasti') || coba(lain, 'km dari uraian', 'dikoreksi')); if (h) return h;
    var D = utama.concat(lain), u = String(e.petak || '').split('-'); if (!D.length || u.length < 2) return null;
    // petak sebelah, atau salah satu petak pembentuk X–Y, yang memuat km itu (satu-satunya)
    var km, ada = 0; for (i = 0; i < D.length; i++) {
      var K = {}; km = D[i].sampai != null ? (D[i].km + D[i].sampai) / 2 : D[i].km; deret(T, u[0], u[1]).concat(T[u[0]] || [], T[u[1]] || []).forEach(function (k) { if (k !== e.petak && bagian(P[k], km, 0) != null) K[k] = 1; });
      K = Object.keys(K); ada += K.length; if (K.length === 1) return { petak: K[0], f: bagian(P[K[0]], km, 0), km: km, cara: deret(T, u[0], u[1]).indexOf(K[0]) >= 0 ? 'petak antara menurut km' : 'petak sebelah menurut km', yakin: 'dikoreksi' };
    }
    // satu angka km salah tulis atau angka depannya hilang: hanya bila km itu tidak ada di petak sekitar dan hasilnya satu-satunya.
    // Angka satuan tidak dikoreksi (selisih beberapa km lebih mungkin salah petak daripada salah angka).
    if (ada || !p || !p.ruas || !utama.length) return null;
    var a = utama[0].km, bulat = Math.floor(a), pec = a - bulat, C = {}, g = String(bulat), d;
    if (g.length < 3) for (d = 1; d <= 9; d++) C[+(d + g)] = 1;
    for (i = 0; i < g.length - 1; i++) for (d = 0; d <= 9; d++) C[+(g.slice(0, i) + d + g.slice(i + 1))] = 1;
    var L = Object.keys(C).map(Number).filter(function (x) { return x !== bulat && bagian(p, x + pec, 0) != null; });
    return L.length === 1 ? { petak: e.petak, f: bagian(p, L[0] + pec, 0), km: L[0] + pec, cara: 'satu angka km dikoreksi', yakin: 'perkiraan' } : null;
  }
  akar.V5Titik = { urai: urai, panjang: panjang, pada: pada, potong: potong, kmDiTeks: kmDiTeks, tempatkan: tempatkan, tetangga: tetangga, deret: deret, jarak: m };
})(typeof module !== 'undefined' ? module.exports : this);
