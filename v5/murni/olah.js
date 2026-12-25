/* olah.js — snapshot dashboard (core, narr, ref) + data dasar v5 → data peta dan laporan. Murni: dipakai server GAS, alat, dan uji. */
(function (akar) {
  var K = akar.V5Kunci || require('./kunci.js').V5Kunci, L = akar.V5Lokasi || require('./lokasi.js').V5Lokasi, T = akar.V5Titik || require('./titik.js').V5Titik;
  var KELAS = { operasional: 0, sarana: 1, alam: 2, prasarana: 3 }, YAKIN = { pasti: 0, dikoreksi: 1, perkiraan: 2, 'petak saja': 3, stasiun: 4 }, ROMAWI = ['', 'I', 'II', 'III', 'IV'];
  var nk = function (s) { return String(s).split('-').slice(0, 2).sort().join('-'); };
  var kolom = function (core) { var F = {}; core.fields.forEach(function (f, i) { F[f] = i; }); return F; };
  var divre = function (s) { return String(s).replace(/Divre ([1-4])\b/g, function (_, n) { return 'Divre ' + ROMAWI[+n]; }); };
  var sebab = function (s) { return String(s || '').split(' - ').pop().replace(/\bKa\b/g, 'KA').trim() || 'tidak tercatat'; };
  var bulat5 = function (p) { return p.map(function (x) { return Math.round(x * 1e5) / 1e5; }); };
  var geser = function (ym, n) { var b = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return Math.floor(b / 12) + '-' + ('0' + (b % 12 + 1)).slice(-2); };

  /* Bulan laporan: bulan penuh terakhir sebelum `kini` (yyyy-mm-dd) yang memiliki kejadian. */
  function akhir(core, kini) { var F = kolom(core), m = ''; core.rows.forEach(function (r) { var y = r[F.ym]; if (y && y < kini.slice(0, 7) && y > m) m = y; }); return m; }

  /* Bahan letak: baris geometri, km, stasiun, dan perkiraan km dari uraian (berkas di v5/data dan data dasar). */
  function siapkan(a, ref) {
    var P = {}, G = {}, S = {}, PJ = {}, KM = {};
    a.geometri.forEach(function (r) { G[r.petak] = { L: T.urai(r.geom), mutu: r.mutu }; P[r.petak] = {}; });
    a.km.forEach(function (r) { var p = P[r.petak] || (P[r.petak] = {}); (p.ruas || (p.ruas = [])).push([+r.km_a, +r.km_b, +r.f_a, +r.f_b]); });
    Object.keys(ref.peta.st).forEach(function (k) { S[k] = [ref.peta.st[k][1], ref.peta.st[k][0]]; });
    a.stasiun.forEach(function (r) { S[r.kode] = [+r.lon, +r.lat]; });
    ref.pj.forEach(function (p) { var k = K.petak(p[0], p[1]); if (P[k]) PJ[k] = P[k]; });   // petak sebelah hanya dari daftar petak resmi
    (a.koreksi || []).forEach(function (r) { KM[r.id] = r; });
    return { P: P, G: G, S: S, TT: T.tetangga(PJ), I: K.stasiun(ref.st), KM: KM };
  }
  var ALIAS = { PBR: 'PBRX6', POXIDR: 'POSIDR', POSXIDR: 'POSIDR', KLDB: 'KLB' };
  function letakKejadian(core, narr, b) {
    var F = kolom(core), P = b.P, G = b.G, S = b.S, ev = {}, hit = {}, salah = [];
    core.rows.forEach(function (r) {
      var g = function (f) { return r[F[f]]; }, kode = g('lokCode') || '', id = g('id'), o = null, petak = '', h, s, d;
      if (g('lokType') === 'petak' && kode) {
        var q = kode.split('-').map(function (x) { return ALIAS[x.trim()] || x.trim(); });
        petak = q.length === 2 && q.every(function (x) { return b.I.S[x] || S[x]; }) ? K.petak(q[0], q[1]) : (K.kodePetak(b.I, P, kode.replace(/PETAK JALAN|ANTARA|STASIUN|STA\.?\s|DAN HILIR/gi, ' ').replace(/[–—]/g, '-').trim()).k || kode);
        h = T.tempatkan({ petak: petak, km: g('km') || '', teks: [g('judul')].concat([].concat(narr[id] || []).map(String)) }, P, b.TT, L.bacaKm);
        if (h && G[h.petak]) { o = { t: T.pada(G[h.petak].L, h.f), petak: h.petak, km: h.km, cara: h.cara, yakin: G[h.petak].mutu === 'periksa' ? 'perkiraan' : h.yakin }; if (h.f1 != null) o.ruas = [h.f1, h.f2]; }
        else if (G[petak]) o = { t: T.pada(G[petak].L, .5), petak: petak, cara: g('km') ? 'km tidak cocok, tengah petak' : 'km tidak tertulis, tengah petak', yakin: 'petak saja' };
        else { d = T.deret(b.TT, q[0], q[1]).filter(function (k) { return G[k]; }); if (d.length) o = { t: T.pada(G[d[d.length >> 1]].L, .5), petak: d[d.length >> 1], cara: 'petak gabungan, tengah', yakin: 'petak saja' }; }
      } else if (g('lokType') === 'stasiun' && kode) {
        s = ALIAS[kode] || kode; if (!S[s]) s = K.kodeStasiun(b.I, kode.replace(/^(STASIUN|STA\.?)\s*/i, '')).k || s;
        if (S[s]) o = { t: bulat5(S[s]), stasiun: s, cara: 'di emplasemen, titik stasiun', yakin: 'stasiun' };
      }
      var kk = b.KM[id], u = 0;   // perkiraan dari uraian, dibaca satu per satu; hanya dipakai bila km tidak cocok
      if (kk && (!o || o.yakin === 'petak saja')) {
        if (kk.stasiun && S[kk.stasiun]) { o = { t: bulat5(S[kk.stasiun]), stasiun: kk.stasiun, cara: kk.dasar, yakin: 'stasiun' }; u = 1; }
        else if (G[kk.petak]) {
          var W = {}; W[kk.petak] = P[kk.petak]; h = kk.f ? { f: +kk.f } : T.tempatkan({ petak: kk.petak, km: kk.km }, W, {}, Number);
          if (h) { o = { t: T.pada(G[kk.petak].L, h.f), petak: kk.petak, km: kk.km ? +kk.km : undefined, cara: kk.dasar, yakin: kk.yakin }; u = 1; } else salah.push(id + ' ' + kk.petak + ' ' + kk.km);
        }
      }
      var c = o ? (u ? 'uraian dibaca: ' + kk.yakin : o.cara) : 'tidak diletakkan'; hit[c] = (hit[c] || 0) + 1; if (o) ev[id] = o;
    });
    return { ev: ev, ringkas: hit, salah: salah };
  }

  /* Data peta: salinan data dasar + kejadian 12 bulan, THI, WKP, KA, dan tiket terbaru. */
  function peta(dasar, core, ref, ev, ym1) {
    var F = kolom(core), YM = [], YI = {}, pi = {}, i, D = {}; for (i = 0; i < 12; i++) { YM.push(geser(ym1, i - 11)); YI[YM[i]] = i; }
    Object.keys(dasar).forEach(function (k) { D[k] = dasar[k]; });
    D.petak.forEach(function (p, n) { pi[nk(p.id)] = n; p.t = []; p.wk = null; p.ka = []; p.nr = 0; p.rp = 0; });
    var thiYm = ref.kondisi.thiPetak.reduce(function (a, t) { return t[1] > a ? t[1] : a; }, ''), tk = ref.pend.pass.reduce(function (a, q) { return q[0] <= ym1 && q[0] > a ? q[0] : a; }, '');
    ref.kondisi.thiPetak.forEach(function (t) { var m, k; if (t[1] !== thiYm || /EMP/.test(t[3])) return; m = /^(\S+)\s*(.*)/.exec(t[3]); if (!m || m[1].split('-').length !== 2) return; k = pi[nk(m[1])]; if (k != null) D.petak[k].t.push([m[2] || '-', t[4], t[11]]); });
    ref.kondisi.wkp.forEach(function (x) { var k = x[11] && /-/.test(x[11]) ? pi[nk(x[11])] : null, n = YI[String(x[0]).slice(0, 7)], w; if (k == null || n == null) return; w = D.petak[k].wk || (D.petak[k].wk = [0, 0, 0].map(function () { return YM.map(function () { return 0; }); })); w[0][n]++; w[1][n] += x[5] || 0; w[2][n] += x[6] || 0; });
    var rp = {}, pn = {}, JR = {}, lew = {}; ref.pend.pass.forEach(function (q) { if (q[0] === tk) { rp[q[1]] = (rp[q[1]] || 0) + q[6]; pn[q[1]] = (pn[q[1]] || 0) + q[7]; } });
    ref.jadwal.forEach(function (j) { var s = j[4].split('\n').filter(Boolean).map(function (l) { return l.split('|')[0]; }), a, k; JR[j[0]] = j; for (a = 1; a < s.length; a++) { k = nk(s[a - 1] + '-' + s[a]); (lew[k] || (lew[k] = {}))[j[0]] = 1; } });
    D.petak.forEach(function (p) { var A = Object.keys(lew[nk(p.id)] || {}).filter(function (n) { return rp[n]; }).sort(function (a, b) { return rp[b] - rp[a] || (a < b ? -1 : 1); }); p.nr = A.length; p.rp = A.reduce(function (s, n) { return s + rp[n]; }, 0); p.ka = A.slice(0, 10).map(function (n) { return [n, JR[n][1], JR[n][2], rp[n], pn[n]]; }); });
    var E = [], tanpa = 0, sd = '';
    core.rows.forEach(function (e) {
      var g = function (f) { return e[F[f]]; }, y = g('ym'), l = g('lokCode'), o = ev[g('id')], p = -1, sx = '', yk = 9, km = null, ket = ''; if (y && g('d')) { var t = y + '-' + ('0' + g('d')).slice(-2); if (t > sd) sd = t; }
      if (YI[y] == null) return; if (g('lokType') === 'petak' && l && pi[nk(l)] != null) p = pi[nk(l)];
      if (o) { yk = YAKIN[o.yakin]; if (o.petak) { if (pi[nk(o.petak)] != null) p = pi[nk(o.petak)]; if (o.km != null) km = Math.round(o.km * 1000) / 1000; if (yk === 1 || yk === 2 || /pekerjaan$/.test(o.cara)) ket = o.cara; } else if (p < 0 || yk === 4) { sx = o.stasiun; p = -1; } } else tanpa++;
      E.push([YI[y], g('d') || 0, KELAS[g('kelas')], sebab(g('sub')), Math.round(g('menit') || 0), ((g('ka') || '') + ' ' + (g('kaNama') || '')).trim(), p, sx, divre(g('wilayah')), p >= 0 ? String(g('km') || '') : '', o ? o.t[0] : null, o ? o.t[1] : null, g('cross') ? 1 : 0, yk, km, ket]);
    });
    E.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
    D.ev = E; D.ym = YM; D.tanpa = tanpa; D.thiYm = thiYm; D.tiketYm = tk; D.sd = sd; return D;
  }

  /* Data laporan bulanan sejak Januari 2025. uang = { ev: {id: rupiah}, titik: [...], jpl: {...} } dari modul pendapatan dan inventaris JPL dashboard. */
  function bulanan(core, uang, ym1) {
    var F = kolom(core), YM = [], YI = {}, y = '2025-01', W = [], i, sub = [], si = {}, lok = [], li = {}, ev = [], pos = {}, CR = ['', 'temper', 'mogok', 'palang', 'pejabat', 'ramai'];
    for (; y <= ym1; y = geser(y, 1)) { YI[y] = YM.length; YM.push(y); } for (i = 1; i < 10; i++) W.push('Daop ' + i); for (i = 1; i < 5; i++) W.push('Divre ' + ROMAWI[i]);
    var ix = function (A, D, s) { if (D[s] == null) { D[s] = A.length; A.push(s); } return D[s]; };
    core.rows.forEach(function (e) { var g = function (f) { return e[F[f]]; }; if (YI[g('ym')] == null) return; pos[g('id')] = ev.length;
      ev.push([YI[g('ym')], g('d') || 0, KELAS[g('kelas')], Math.round(g('menit') || 0), W.indexOf(divre(g('wilayah'))), CR.indexOf(g('cross') || ''), g('temperLain') ? 1 : 0, { PENUMPANG: 1, BARANG: 2 }[g('kaJenis')] || 0, Math.round((uang.ev[g('id')] || 0) / 1e4) / 100, ix(sub, si, sebab(g('sub'))), ix(lok, li, g('lokasi') || ''), ((g('ka') || '') + ' ' + (g('kaNama') || '')).trim()]); });
    var titik = []; uang.titik.forEach(function (p) { var q = p.ids.map(function (n) { return pos[n]; }).filter(function (n) { return n != null; }); if (q.length > 1) titik.push([p.label.replace(/ · /g, ', '), divre(p.region || ''), p.jaga, q]); });
    return { ym: YM, w: W, sub: sub, lok: lok, ev: ev, titik: titik, jpl: uang.jpl };
  }
  /* Pendapatan terekspos per kejadian dan titik perlintasan: modul dashboard v3 (KAIA, KAIRef, KAIP) dipakai apa adanya. */
  function uang(M, core, ref, kini) {
    var recs = M.KAIA.prepare(core.fields, core.rows), R = M.KAIRef.build(ref, { today: kini }), E = M.KAIP.build(R, R.pend, kini.slice(0, 7)), ev = {}, inv = M.KAIRef.crossingInventory(R, recs, {}), J = R.jpl, n = function (f) { return J.filter(f).length; };
    recs.forEach(function (r) { var x = E.rarOf(r); ev[r.id] = x ? Math.round(x.rp) : 0; });
    return { ev: ev, titik: inv.points.map(function (p) { return { label: p.label, region: p.region, jaga: p.jpl ? p.jpl.jaga || '' : '', ids: p.recs.map(function (r) { return r.id; }) }; }), jpl: { master: J.length, p190: n(function (j) { return j.p190; }), tak: n(function (j) { return j.jaga === 'tidak dijaga'; }), jalan: n(function (j) { return j.jalan; }), linked: inv.linked, total: inv.total } };
  }
  akar.V5Olah = { akhir: akhir, geser: geser, siapkan: siapkan, letakKejadian: letakKejadian, peta: peta, bulanan: bulanan, uang: uang };
})(typeof module !== 'undefined' ? module.exports : this);
