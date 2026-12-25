/* armada.js — data menu Sarana (RHI per unit + gangguan per unit) dan Ekonomi KA (okupansi, pendapatan, biaya). Murni: server GAS, alat, dan uji. */
(function (akar) {
  var ST = { HEALTHY: 'H', MONITOR: 'M', DECLINING: 'D', POOR: 'P', CRITICAL: 'C' };
  var bersih = function (s) { return String(s || '').toUpperCase().replace(/\s+/g, ''); }, r1 = function (x) { return x == null ? null : Math.round(x * 10) / 10; };
  var daerah = function (s) { return String(s || '').replace(/^DAOP/i, 'Daop').replace(/^DIVRE/i, 'Divre'); };

  /* unit: [nomor, jenis L|K|G, tipe, dipo, daerah, RHI terakhir, RHI terendah bulan itu, status, [RHI akhir per bulan], kejadian, menit, kejadian 3 bulan terakhir]
     ev: [bulan idx, tanggal, [unit idx] (kosong bila nomor tidak tercatat; satu kejadian dapat menyebut beberapa unit dan dihitung pada tiap unit), jenis sarana, gangguan, menit, KA, wilayah, lokasi] */
  function sarana(core, ref, rhikg, YM) {
    var F = {}, YI = {}, U = {}, out = [], ix = {}, bl = {}, ev = [], sebab = function (s) { return String(s || '').split(' - ').pop().replace(/\bKa\b/g, 'KA').trim() || 'tidak tercatat'; };
    core.fields.forEach(function (f, i) { F[f] = i; }); YM.forEach(function (y, i) { YI[y] = i; });
    var taruh = function (no, j, tipe, dipo, dae, ym, hi, mn, st) { var u = U[no] || (U[no] = { no: no, j: j, h: {} }); bl[ym] = 1; u.h[ym] = [hi, mn, st]; if (!u.ym || ym >= u.ym) { u.ym = ym; u.tipe = tipe; if (dipo) u.dipo = dipo; if (dae) u.dae = dae; } };
    ref.kondisi.rhi.forEach(function (r) { var q = core.units[r[0]] || []; taruh(r[0], 'L', q[0] || r[1], q[1] || '', '', r[2], r[4], r[6], ST[r[7]] || ''); });
    ((rhikg && rhikg.rows) || []).forEach(function (r) { taruh(r[1], r[0], r[2], r[4], daerah(r[5]), r[3], r[7], r[9], r[10]); });
    var B = Object.keys(bl).sort(), akhir = B[B.length - 1];
    core.rows.forEach(function (e) {
      var g = function (f) { return e[F[f]]; }, i = YI[g('ym')]; if (i == null || g('kelas') !== 'sarana') return; var N = bersih(g('sarana')).split('|').filter(function (x, k, a) { return x && a.indexOf(x) === k; }), mt = Math.round(g('menit') || 0);
      N.forEach(function (no) { var u = U[no]; if (!u) { var q = core.units[no] || []; u = U[no] = { no: no, j: ({ Lokomotif: 'L', Kereta: 'K', Gerbong: 'G', Pembangkit: 'P', KRD: 'R', KRL: 'R' })[g('jenis')] || 'X', h: {}, tipe: q[0] || '', dipo: q[1] || (N.length < 2 && g('depo')) || '' }; }
        if (!u.dipo && N.length < 2 && g('depo')) u.dipo = g('depo'); u.n = (u.n || 0) + 1; u.m = (u.m || 0) + mt; if (i >= YM.length - 3) u.b = (u.b || 0) + 1; });
      ev.push([i, g('d') || 0, N, g('jenis') || 'tidak tercatat', sebab(g('sub')), mt, ((g('ka') || '') + ' ' + (g('kaNama') || '')).trim(), g('wilayah') || '', g('lokasi') || '']);
    });
    Object.keys(U).sort().forEach(function (k) { var u = U[k], a = u.h[akhir]; if (!a && !u.n) return; ix[k] = out.length; out.push([k, u.j, u.tipe || '', u.dipo || '', u.dae || '', a ? r1(a[0]) : null, a ? r1(a[1]) : null, a ? a[2] : '', B.map(function (y) { return u.h[y] ? r1(u.h[y][0]) : null; }), u.n || 0, u.m || 0, u.b || 0]); });
    ev.forEach(function (x) { x[2] = x[2].map(function (n) { return ix[n]; }); }); ev.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
    return { ym: YM, rhi: B, unit: out, ev: ev, kg: !!rhikg };
  }

  /* ka: [grup, nama, nomor, jenis, daerah, hari tercatat, penumpang, pendapatan tiket, okupansi, okupansi hari kerja, okupansi libur, marjin, marjin hari kerja, marjin libur,
     bagian hari kerja marjin negatif, bagian libur marjin negatif, [COPA: bulan, pendapatan, BLT, BTLT, BLTT, laba, perjalanan] | null, label, cara tautan, [[penumpang, pendapatan, okupansi] per bulan]] */
  function ekonomi(O, copa, hari) {
    var H = hari.t.OKUP_KA_HARI, C = copa.t.COPA_BULAN, bi = H.c.indexOf('tanggal'), ci = C.c.indexOf('bulan'), y = {}, z = {}; H.r.forEach(function (r) { y[String(r[bi]).slice(0, 7)] = 1; }); C.r.forEach(function (r) { z[r[ci]] = 1; });
    var Y = Object.keys(y).sort(), Z = Object.keys(z).sort(), M = O.build({ hari: H, copa: C, nomor: copa.t.COPA_NOMOR }, { m0: Y[0], m1: Y[Y.length - 1], basis: 'bltt' }), R = O.rekom(M, {}, {}, {}), p2 = function (x) { return x == null ? null : Math.round(x * 1000) / 1000; }, b0 = function (x) { return x == null ? null : Math.round(x); };
    var ka = R.map(function (r) {
      var u = r.u, c = u.copa, T = {}; u.days.forEach(function (d) { var t = T[d.ym] || (T[d.ym] = [0, 0, []]); t[0] += d.pnp; t[1] += d.pend; t[2].push(d.lf); });
      return [u.grup || '', u.nama, u.nomor.join(', '), u.jenis, daerah(u.pemilik), u.nHari, b0(u.pnp), b0(u.pend), p2(u.lf), p2(u.kerja.lf), p2(u.libur.lf), b0(u.marjin), b0(u.kerja.marjin), b0(u.libur.marjin), p2(u.kerja.neg), p2(u.libur.neg),
        c ? [c.n, b0(c.pend), b0(c.blt), b0(c.btlt), b0(c.bltt), b0(c.laba), c.frek] : null, r.label, u.how, Y.map(function (m) { var t = T[m]; return t ? [t[0], Math.round(t[1]), p2(O.med(t[2]))] : null; })];
    }).sort(function (a, b) { return b[7] - a[7]; });
    return { ym: Y, copa: Z, ka: ka };
  }
  akar.V5Armada = { sarana: sarana, ekonomi: ekonomi };
})(typeof module !== 'undefined' ? module.exports : this);
