/* letak_titik.js — koordinat setiap kejadian dan JPL di garis rel, dengan tingkat ketepatannya. Data asli di luar repo.
   Pakai: node v5/alat/letak_titik.js <folder ref.json, core.json, narr.json> <folder keluaran>  → titik.json {ev: {id: {...}}, jpl: {...}, ringkas} */
const fs = require('fs'), path = require('path'), [, , DIR, KEL] = process.argv; if (!KEL) { console.error('Pakai: node v5/alat/letak_titik.js <folder data> <folder keluaran>'); process.exit(1); }
const K = require('../murni/kunci.js').V5Kunci, L = require('../murni/lokasi.js').V5Lokasi, T = require('../murni/titik.js').V5Titik;
const baca = f => JSON.parse(fs.readFileSync(path.join(DIR, f))), ref = baca('ref.json'), core = baca('core.json'), narr = baca('narr.json');
const csv = f => { const B = fs.readFileSync(path.join(__dirname, '../data', f), 'utf8').trim().split('\n').map(l => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => m[1] != null ? m[1].replace(/""/g, '"') : m[2])), h = B.shift(); return B.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] || '']))); };
const P = {}, G = {}, S = {}; csv('petak_geometri.csv').forEach(r => { const L = T.urai(r.geom); G[r.petak] = { L, mutu: r.mutu }; P[r.petak] = {}; });
csv('petak_km.csv').forEach(r => { ((P[r.petak] ||= {}).ruas ||= []).push([+r.km_a, +r.km_b, +r.f_a, +r.f_b]); });
Object.entries(ref.peta.st).forEach(([k, v]) => { S[k] = [v[1], v[0]]; }); const ST = {}; csv('stasiun_titik.csv').forEach(r => { S[r.kode] = [+r.lon, +r.lat]; ST[r.kode] = r.sumber; });
const PJ = {}; ref.pj.forEach(p => { const k = K.petak(p[0], p[1]); if (P[k]) PJ[k] = P[k]; });   // petak sebelah hanya dari daftar petak resmi, bukan gabungan
const TT = T.tetangga(PJ), I = K.stasiun(ref.st), F = Object.fromEntries(core.fields.map((f, i) => [f, i])), ev = {}, jpl = {}, hit = {}, hitJ = {};
const ALIAS = { PBR: 'PBRX6', POXIDR: 'POSIDR', POSXIDR: 'POSIDR', KLDB: 'KLB' }, rapi = s => s.split('-').map(x => ALIAS[x.trim()] || x.trim());
const dekat = (x, d) => d && d.reduce((a, b) => a == null || T.jarak(x, b) < T.jarak(x, a) ? b : a, null);
core.rows.forEach(r => {
  const g = f => r[F[f]], kode = g('lokCode') || ''; let o = null, petak = '';
  if (g('lokType') === 'petak' && kode) {
    const q = rapi(kode); petak = q.length === 2 && q.every(x => I.S[x] || S[x]) ? K.petak(...q) : (K.kodePetak(I, P, kode.replace(/PETAK JALAN|ANTARA|STASIUN|STA\.?\s|DAN HILIR/gi, ' ').replace(/[–—]/g, '-').trim()).k || kode);
    const h = T.tempatkan({ petak, km: g('km') || '', teks: [g('judul'), ...[].concat(narr[g('id')] || []).map(String)] }, P, TT, L.bacaKm);
    if (h && G[h.petak]) { o = { t: T.pada(G[h.petak].L, h.f), petak: h.petak, km: h.km, cara: h.cara, yakin: G[h.petak].mutu === 'periksa' ? 'perkiraan' : h.yakin }; if (h.f1 != null) o.ruas = [h.f1, h.f2]; }
    else if (G[petak]) o = { t: T.pada(G[petak].L, .5), petak, cara: g('km') ? 'km tidak cocok, tengah petak' : 'km tidak tertulis, tengah petak', yakin: 'petak saja' };
    else { const d = T.deret(TT, ...q).filter(k => G[k]); if (d.length) o = { t: T.pada(G[d[d.length >> 1]].L, .5), petak: d[d.length >> 1], cara: 'petak gabungan, tengah', yakin: 'petak saja' }; }
  } else if (g('lokType') === 'stasiun' && kode) {
    let s = ALIAS[kode] || kode; if (!S[s]) s = K.kodeStasiun(I, kode.replace(/^(STASIUN|STA\.?)\s*/i, '')).k || s; if (S[s]) o = { t: S[s].map(x => Math.round(x * 1e5) / 1e5), stasiun: s, cara: 'di emplasemen, titik stasiun', yakin: 'stasiun' };
  }
  const c = o ? o.cara : 'tidak diletakkan'; hit[c] = (hit[c] || 0) + 1; if (o) ev[g('id')] = o;
});
const tak = [];
csv('jpl_petak.csv').forEach(r => {
  let k = r.letak, c0 = ''; const km = L.bacaKm(r.km);
  if (/^ST:/.test(k)) { const C = (TT[k.slice(3)] || []).filter(x => G[x] && T.tempatkan({ petak: x, km: r.km }, { [x]: P[x] }, {}, L.bacaKm)); if (C.length === 1) k = C[0]; else c0 = k.slice(3); }
  let h = k && !c0 && T.tempatkan({ petak: k, km: r.km }, P, TT, L.bacaKm), c;
  if (h && h.cara !== 'satu angka km dikoreksi' && G[h.petak]) { jpl[r.no] = { t: T.pada(G[h.petak].L, h.f), petak: h.petak, km, yakin: G[h.petak].mutu === 'periksa' || r.keyakinan === 'perkiraan' ? 'perkiraan' : h.yakin }; c = h.cara; } else if (c0 && S[c0]) { jpl[r.no] = { t: S[c0], stasiun: c0, km, yakin: 'stasiun' }; c = 'titik stasiun'; } else { c = 'tidak dipasang'; tak.push([r.no, r.no_jpl, k, r.km, r.wilayah].join(' ')); }
  hitJ[c] = (hitJ[c] || 0) + 1;
});
fs.mkdirSync(KEL, { recursive: true }); fs.writeFileSync(path.join(KEL, 'titik.json'), JSON.stringify({ ev, jpl, ringkas: { kejadian: hit, jpl: hitJ } })); console.log(hit, hitJ); console.log(tak.join(' | '));
