/* letak_titik.js — koordinat setiap kejadian dan JPL di garis rel, dengan tingkat ketepatannya. Data asli di luar repo.
   Pakai: node v5/alat/letak_titik.js <folder ref.json, core.json, narr.json> <folder keluaran>  → titik.json {ev: {id: {...}}, jpl: {...}, ringkas} */
const fs = require('fs'), path = require('path'), [, , DIR, KEL] = process.argv; if (!KEL) { console.error('Pakai: node v5/alat/letak_titik.js <folder data> <folder keluaran>'); process.exit(1); }
const L = require('../murni/lokasi.js').V5Lokasi, T = require('../murni/titik.js').V5Titik;
const baca = f => JSON.parse(fs.readFileSync(path.join(DIR, f))), ref = baca('ref.json'), core = baca('core.json'), narr = baca('narr.json');
const csvDi = f => { const B = fs.readFileSync(f, 'utf8').trim().split('\n').map(l => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => m[1] != null ? m[1].replace(/""/g, '"') : m[2])), h = B.shift(); return B.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] || '']))); };
const csv = f => csvDi(path.join(__dirname, '../data', f));
const O = require('../murni/olah.js').V5Olah, kor = path.join(DIR, 'koreksi_km.csv');
const B = O.siapkan({ geometri: csv('petak_geometri.csv'), km: csv('petak_km.csv'), stasiun: csv('stasiun_titik.csv'), koreksi: fs.existsSync(kor) ? csvDi(kor) : [] }, ref), { P, G, S, TT } = B;
const H = O.letakKejadian(core, narr, B), ev = H.ev, hit = H.ringkas, jpl = {}, hitJ = {}; if (H.salah.length) console.error('km koreksi di luar petak:', H.salah);
const tak = [];
csv('jpl_petak.csv').forEach(r => {
  let k = r.letak, c0 = ''; const km = L.bacaKm(r.km);
  if (/^ST:/.test(k)) { const C = (TT[k.slice(3)] || []).filter(x => G[x] && T.tempatkan({ petak: x, km: r.km }, { [x]: P[x] }, {}, L.bacaKm)); if (C.length === 1) k = C[0]; else c0 = k.slice(3); }
  let h = k && !c0 && T.tempatkan({ petak: k, km: r.km }, P, TT, L.bacaKm), c;
  if (h && h.cara !== 'satu angka km dikoreksi' && G[h.petak]) { jpl[r.no] = { t: T.pada(G[h.petak].L, h.f), petak: h.petak, km, yakin: G[h.petak].mutu === 'periksa' || r.keyakinan === 'perkiraan' ? 'perkiraan' : h.yakin }; c = h.cara; } else if (c0 && S[c0]) { jpl[r.no] = { t: S[c0], stasiun: c0, km, yakin: 'stasiun' }; c = 'titik stasiun'; } else { c = 'tidak dipasang'; tak.push([r.no, r.no_jpl, k, r.km, r.wilayah].join(' ')); }
  hitJ[c] = (hitJ[c] || 0) + 1;
});
fs.mkdirSync(KEL, { recursive: true }); fs.writeFileSync(path.join(KEL, 'titik.json'), JSON.stringify({ ev, jpl, ringkas: { kejadian: hit, jpl: hitJ } })); console.log(hit, hitJ); console.log(tak.join(' | '));
