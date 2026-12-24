/**
 * laporan.js — perbandingan bulan (MoM, YoY, YTD), matriks prioritas, peringkat Daop/Divre, daerah prioritas, perlintasan, petak prioritas. Murni.
 * e: {ym, kelas, menit, wilayah, cross, lain, jenis, rp, petak}
 */
(function (akar) {
  'use strict';
  var KELAS = ['operasional', 'sarana', 'alam', 'prasarana'];
  var jml = function (L, f) { return L.reduce(function (a, e) { return a + (f ? f(e) : 1); }, 0); }, menit = function (e) { return e.menit; };
  function geser(ym, n) { var t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
  function sampai(E, ym, n) { var a = geser(ym, 1 - n); return E.filter(function (e) { return e.ym >= a && e.ym <= ym; }); }
  function ubah(a, b) { return b ? (a - b) / b : null; }
  function indikator(L, berat) {
    var x = L.filter(function (e) { return e.cross; }), m = jml(L, menit), o = { kejadian: L.length, menit: m, rerata: L.length ? m / L.length : 0, berat: L.filter(function (e) { return e.menit >= (berat || 120); }).length, lintasN: x.length, lintasMenit: jml(x, menit) };
    KELAS.forEach(function (k) { o[k] = jml(L.filter(function (e) { return e.kelas === k; }), menit); });
    o.rpPenumpang = jml(L.filter(function (e) { return e.jenis === 'PENUMPANG'; }), function (e) { return e.rp || 0; }); o.rpBarang = jml(L.filter(function (e) { return e.jenis === 'BARANG'; }), function (e) { return e.rp || 0; }); o.rp = o.rpPenumpang + o.rpBarang;
    return o;
  }
  /** Lima kolom: bulan ini, bulan lalu, bulan sama tahun lalu, Januari s.d. bulan ini, periode sama tahun lalu. tipis = bulan pembanding yang pencatatannya jauh di bawah median. */
  function banding(E, ym) {
    var b = +ym.slice(5, 7), lalu = geser(ym, -12), pakai = [ym, geser(ym, -1), lalu].map(function (y) { return indikator(E.filter(function (e) { return e.ym === y; })); });
    pakai.push(indikator(sampai(E, ym, b)), indikator(sampai(E, lalu, b)));
    var H = {}; E.forEach(function (e) { H[e.ym] = (H[e.ym] || 0) + 1; });
    var v = Object.keys(H).map(function (k) { return H[k]; }).sort(function (x, y) { return x - y; }), md = v[v.length >> 1] || 0, tipis = [];
    for (var i = b - 1; i >= 0; i--) { var y = geser(lalu, -i); if ((H[y] || 0) < md * 0.25) tipis.push({ ym: y, n: H[y] || 0 }); }
    return { kini: pakai[0], bulanLalu: pakai[1], tahunLalu: pakai[2], ytd: pakai[3], ytdLalu: pakai[4], tipis: tipis };
  }
  function matriks(E, ym) {
    var t = KELAS.map(function (k) { var L = E.filter(function (e) { return e.ym === ym && e.kelas === k; }); return { kelas: k, n: L.length, menit: jml(L, menit) }; });
    var md = function (f) { var s = t.map(f).sort(function (a, b) { return a - b; }); return (s[1] + s[2]) / 2; }, n = md(function (x) { return x.n; }), m = md(menit);
    return { titik: t, tengahN: n, tengahMenit: m, prioritas: t.filter(function (x) { return x.n > n && x.menit > m; }).map(function (x) { return x.kelas; }) };
  }
  /** Nilai sama = peringkat sama. */
  function peringkat(E, ym, W, ukuran) {
    var b = +ym.slice(5, 7), f = ukuran === 'menit' ? menit : function () { return 1; }, B = []; for (var i = b - 1; i >= 0; i--) B.push(geser(ym, -i));
    var N = W.map(function (w) { return B.map(function (y) { return jml(E.filter(function (e) { return e.wilayah === w && e.ym === y; }), f); }); }), rk = function (L) { return L.map(function (x) { return 1 + L.filter(function (z) { return z > x; }).length; }); };
    var R = B.map(function (_, j) { return rk(N.map(function (x) { return x[j]; })); }), K = N.map(function (x) { return x.reduce(function (p, q) { return p + q; }, 0); }), rK = rk(K);
    return { bulan: B, baris: W.map(function (w, i) { var r = R.map(function (q) { return q[i]; }), z = r.length - 1; return { wilayah: w, nilai: N[i], peringkat: r, jumlah: K[i], peringkatJumlah: rK[i], perubahan: z ? r[z - 1] - r[z] : null }; }) };
  }
  /** Tiga kelambatan teratas, lalu tiga frekuensi teratas, tanpa kembar (aturan yang sama dengan slide PPT). */
  function daerahPrioritas(E, ym, W) {
    var h = [], S = {}; [['menit', 'kelambatan'], ['n', 'frekuensi']].forEach(function (u) { var P = peringkat(E, ym, W, u[0]).baris, z = P[0].nilai.length - 1; P.slice().sort(function (a, b) { return a.peringkat[z] - b.peringkat[z]; }).slice(0, 3).forEach(function (x) { if (!x.nilai[z]) return; if (!S[x.wilayah]) { S[x.wilayah] = []; h.push(x.wilayah); } S[x.wilayah].push(u[1] + ' ke-' + x.peringkat[z]); }); });
    return h.map(function (w) { return { wilayah: w, sebab: S[w] }; });
  }
  /** Petak yang perlu diputuskan: minimal 4 kejadian dalam 12 bulan dan 2 kejadian dalam 3 bulan terakhir, urut menit. */
  function petakPrioritas(E, ym, o) {
    o = o || {}; var T = {}, a3 = geser(ym, -2);
    sampai(E, ym, 12).forEach(function (e) { if (!e.petak) return; var q = T[e.petak] = T[e.petak] || { petak: e.petak, n: 0, menit: 0, baru: 0 }; q.n++; q.menit += e.menit; if (e.ym >= a3) q.baru++; });
    return Object.keys(T).map(function (k) { return T[k]; }).filter(function (q) { return q.n >= (o.minimal || 4) && q.baru >= (o.baru || 2); }).sort(function (a, b) { return b.menit - a.menit; });
  }
  akar.V5Laporan = { KELAS: KELAS, geser: geser, ubah: ubah, indikator: indikator, banding: banding, matriks: matriks, peringkat: peringkat, daerahPrioritas: daerahPrioritas, petakPrioritas: petakPrioritas };
})(typeof module !== 'undefined' ? module.exports : this);
