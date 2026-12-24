/* periksa_mapping.js — jalankan modul v5 pada snapshot asli (di luar repo) dan tulis daftar periksa.
   Pakai: node v5/alat/periksa_mapping.js <folder berisi ref.json, core.json, jalan_bb.json> <folder keluaran> */
const fs = require('fs'), path = require('path'), [, , DIR, KEL] = process.argv; if (!KEL) { console.error('Pakai: node v5/alat/periksa_mapping.js <folder data> <folder keluaran>'); process.exit(1); }
const K = require('../murni/kunci.js').V5Kunci, L = require('../murni/lokasi.js').V5Lokasi, W = require('../murni/wpka.js').V5Wpka, R = require('../murni/laporan.js').V5Laporan, G = require('../murni/gerbang.js').V5Gerbang;
const baca = f => JSON.parse(fs.readFileSync(path.join(DIR, f))), ref = baca('ref.json'), core = baca('core.json'), F = Object.fromEntries(core.fields.map((f, i) => [f, i])), hasil = {}, daftar = {};
const csv = (f, d = path.join(__dirname, '../data')) => { if (!fs.existsSync(path.join(d, f))) return []; const L = fs.readFileSync(path.join(d, f), 'utf8').trim().split('\n').map(l => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => m[1] != null ? m[1].replace(/""/g, '"') : m[2])), h = L.shift(); return L.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] || '']))); };
const JP = Object.fromEntries(csv('jpl_petak.csv').map(r => [r.no, r])), KK = Object.fromEntries(csv('koreksi_ka.csv', DIR).map(r => [r.id_kejadian, r])), SR = Object.fromEntries(csv('stasiun_resor.csv').map(r => [r.kode, r]));
const I = K.stasiun(ref.st), P = {}; ref.pj.forEach(p => { P[K.petak(p[0], p[1])] = { w: p[4] }; }); const asli = Object.keys(P).length; K.SAMBUNGAN.forEach(s => { P[K.petak(...s)] ||= { tambah: 1 }; });
daftar.stasiun_dikoreksi = Object.values(I.S).filter(s => s.koreksi).map(s => ({ kode: s.kode, nama: s.nama, wilayah: s.wilayah, sebab: s.koreksi }));
// resor stasiun
const RS = ref.kondisi.resor, pr = {}; Object.entries(RS.pj).forEach(([k, v]) => { pr[k.split('-').sort().join('-')] = v[0]; }); const akt = Object.values(I.S).filter(s => s.aktif); let isi = 0, luar = 0; const golongan = {}; daftar.stasiun_resor_diisi = []; daftar.stasiun_tanpa_resor = [];
akt.forEach(s => { if (RS.st[s.kode]) { isi++; return; } const t = SR[s.kode], r = K.resorDariPetak(s.kode, pr) || (t && t.kode_upt) || ''; if (!r && t) { luar++; (golongan[t.golongan] ||= []).push(s.kode); return; } (r ? daftar.stasiun_resor_diisi : daftar.stasiun_tanpa_resor).push({ kode: s.kode, nama: s.nama, wilayah: s.wilayah, resor: r }); });
hasil.resor_stasiun = { cocok: isi + daftar.stasiun_resor_diisi.length, total: akt.length - luar, sebelum: isi, di_luar_upt_resor_jr: luar, golongan };
// petak jadwal
let tj = 0, tp = 0; const hil = {}; ref.jadwal.forEach(j => { const s = j[4].split('\n').map(l => l.split('|')[0]).filter(Boolean); tj++; let ok = 1; for (let i = 1; i < s.length; i++) { const k = K.petak(s[i - 1], s[i]); if (!P[k]) { ok = 0; hil[k] = (hil[k] || 0) + 1; } } tp += ok; });
hasil.jadwal_berpetak_lengkap = { cocok: tp, total: tj }; daftar.petak_jadwal_tidak_ada = Object.entries(hil).map(([k, n]) => ({ petak: k, jadwal: n }));
// JPL
const jc = {}; let jo = 0; daftar.jpl_tidak_cocok = []; ref.jpl.forEach(j => { const t = JP[j[0]] || {}, c = t.letak ? { k: t.letak, cara: t.keyakinan } : { k: '', cara: '' }; jc[c.cara || 'tidak cocok'] = (jc[c.cara || 'tidak cocok'] || 0) + 1; if (c.k) jo++; else daftar.jpl_tidak_cocok.push({ no: j[0], petak: j[1], jpl: j[2], km: j[3], wilayah: j[11] }); });
hasil.jpl_petak = { cocok: jo, total: ref.jpl.length, cara: jc };
// KA kejadian
const D = K.indeksKa([['LIST KA', ref.ka.map(k => k[0])], ['Buku Daftar Waktu', ref.jadwal.map(j => j[0])], ['Program operasi 2026', Object.keys(ref.prog.ka)]]), E = core.rows.map(r => Object.fromEntries(core.fields.map((f, i) => [f, r[i]]))), kc = {}, tk = {}; let ko = 0, kt = 0;
E.forEach(e => { const kk = KK[e.id]; if (kk) e.ka = kk.ka_seharusnya; if (!e.ka) return; kt++; const c = K.cocokKa(D, e.ka), n = c.k ? c.cara + ', ' + c.sumber : 'tidak cocok'; kc[n] = (kc[n] || 0) + 1; if (c.k) ko++; else { const t = tk[e.ka] ||= { nomor: e.ka, nama: e.kaNama, kejadian: 0, menit: 0 }; t.kejadian++; t.menit += e.menit || 0; } });
hasil.ka_kejadian = { cocok: ko, total: kt, cara: kc }; daftar.ka_tidak_cocok = Object.values(tk).sort((a, b) => b.kejadian - a.kejadian);
// letak
csv('petak_km.csv').forEach(r => { if (P[r.petak]) (P[r.petak].ruas ||= []).push([+r.km_a, +r.km_b, +r.f_a, +r.f_b]); }); daftar.km_di_luar_petak = [];
const XY = Object.fromEntries(Object.entries(ref.peta.st).map(([k, v]) => [k, v])), lc = {}; let lo = 0; E.forEach(e => { const k = e.lokType === 'petak' && e.lokCode ? K.petak(...e.lokCode.split('-')) : '', c = L.letak({ petak: k, km: (e.km5 = L.bacaKm(e.km)), stasiun: e.lokType === 'stasiun' ? e.lokCode : '' }, P, XY); lc[c.cara || 'tidak diletakkan'] = (lc[c.cara || 'tidak diletakkan'] || 0) + 1; if (c.cara) lo++; if (c.periksa) daftar.km_di_luar_petak.push({ id: e.id, wilayah: e.wilayah, petak: k, km: e.km, dibaca: e.km5, judul: e.judul }); }); hasil.letak_kejadian = { cocok: lo, total: E.length, cara: lc };
// WPKA
const H = W.hitung(baca('jalan_bb.json')); hasil.wpka = { cocok: H.gabungan, total: H.isi, rantai: H.rantai, urutan: H.rangkaian, sepakat60: H.sepakat60, sebab: H.sebab }; daftar.wpka_relasi = W.perRelasi(H, 100);
if (fs.existsSync(path.join(DIR, 'wpka_banding.json'))) { const b = baca('wpka_banding.json'), sama = Object.keys(b.a).filter(k => H.siklus[k] && H.siklus[k].cara === 'rantai' && H.siklus[k].w === b.a[k]).length; hasil.wpka.sama_dengan_hitungan_python = sama + ' dari ' + Object.keys(b.a).length; }
const N = E.filter(e => e.ym).map(e => ({ ym: e.ym, kelas: e.kelas, menit: Math.round(e.menit || 0), wilayah: e.wilayah, cross: e.cross, petak: e.lokType === 'petak' && e.lokCode ? K.petak(...e.lokCode.split('-')) : '' })), wl = [...new Set(N.map(e => e.wilayah))].filter(Boolean);
hasil.contoh_oktober = { kini: R.banding(N, '2026-10').kini, daerah: R.daerahPrioritas(N, '2026-10', wl).slice(0, 3), matriks: R.matriks(N, '2026-10').prioritas, petakPrioritasNov: R.petakPrioritas(N, '2026-11').length };
const cak = Object.fromEntries(Object.entries(hasil).filter(([, v]) => v.total).map(([k, v]) => [k, { cocok: v.cocok, total: v.total }])), lm = path.join(KEL, 'cakupan.json'), g = G.periksa(fs.existsSync(lm) ? JSON.parse(fs.readFileSync(lm)) : null, cak);
fs.mkdirSync(KEL, { recursive: true }); if (g.lolos) fs.writeFileSync(lm, JSON.stringify(cak)); fs.writeFileSync(path.join(KEL, 'hasil.json'), JSON.stringify({ hasil, daftar, gerbang: g }, null, 1));
console.log(JSON.stringify(hasil, null, 1)); console.log('petak', asli, '→', Object.keys(P).length, '| gerbang', g.lolos ? 'lolos' : g.tolak.join('; ')); Object.entries(daftar).forEach(([k, v]) => console.log(k, v.length));
