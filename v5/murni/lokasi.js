/** lokasi.js — letak kejadian: km tertulis, lalu tengah petak, lalu stasiun, lalu tidak diletakkan. Murni. */
(function (akar) {
  'use strict';
  /** Km tertulis → km desimal. '397+1/2' = antara hm 1 dan 2 (397,15); '28+700/800' = antara meter 700 dan 800 (28,75); '129+9/0' = 129,95.
      Rentang 's/d' memakai km awal. Tidak terbaca = null. */
  function bacaKm(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v).toLowerCase().replace(/^\s*km\.?\s*/, '').replace(/\s/g, ''), m = /^(\d{1,3})\+(\d{1,3})(?:\/(\d{1,3}))?/.exec(s);
    var bul = function (x) { return Math.round(x * 1000) / 1000; };
    if (m) {
      var skala = Math.pow(10, m[2].length), a = +m[2] / skala;
      if (m[3] == null || m[3].length > m[2].length) return bul(+m[1] + a);
      var b = +m[3] / Math.pow(10, m[3].length); if (b < a && +m[3] === 0) b = 1;
      return bul(+m[1] + (a + b) / 2);
    }
    m = /^(\d{1,3})(?:[.,](\d{1,3}))?$/.exec(s);
    return m ? +(m[1] + '.' + (m[2] || 0)) : null;
  }
  /** Toleransi di luar ujung petak (km): papan km dan letak as stasiun bisa berselisih sampai 300 m. */
  var LONGGAR = 0.3;
  /** e: {petak, km, stasiun}; P: {kunci: {ruas: [[km_a, km_b, f_a, f_b]…]}}, a = kode pertama pada kunci; S: {kode: [lat, lon]}.
      → {cara, petak, f, stasiun, periksa}. f = bagian jarak dari stasiun a (0–1). periksa = km tertulis di luar petaknya. */
  function letak(e, P, S) {
    var p = e.petak && P[e.petak], i, r, lo, hi;
    if (p) {
      var ada = e.km !== '' && e.km != null && isFinite(e.km), R = p.ruas || [];
      if (ada) for (i = 0; i < R.length; i++) {
        r = R[i]; lo = Math.min(r[0], r[1]); hi = Math.max(r[0], r[1]);
        if (hi > lo && e.km >= lo - LONGGAR && e.km <= hi + LONGGAR) {
          var g = Math.min(1, Math.max(0, (e.km - r[0]) / (r[1] - r[0])));
          return { cara: 'km', petak: e.petak, f: r[2] + g * (r[3] - r[2]) };
        }
      }
      var o = { cara: 'tengah petak', petak: e.petak, f: 0.5 };
      if (ada && R.length) o.periksa = 'km ' + e.km + ' di luar petak';
      return o;
    }
    if (e.stasiun && S[e.stasiun]) return { cara: 'stasiun', stasiun: e.stasiun };
    return { cara: '' };
  }
  akar.V5Lokasi = { letak: letak, bacaKm: bacaKm };
})(typeof module !== 'undefined' ? module.exports : this);
