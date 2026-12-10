/* Uji kejadian ganda lintas sumber (02_Transform gandaLintasSumber_, audit 10 Des 2026): JASUM ↔ V2 dan baris V2 kembar dihitung sekali. */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = {}; vm.createContext(ctx);
['00_Config.gs', '02_Transform.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src', f), 'utf8'), ctx));
const F = vm.runInContext('CORE_FIELDS', ctx), I = {}; F.forEach((f, i) => { I[f] = i; });
function row(o) { const r = F.map(() => ''); Object.keys(o).forEach(k => { r[I[k]] = o[k]; }); return r; }
const base = { ym: '2026-02', d: 13, wilayah: 'Divre 3', q: '' };
const rows = [
  row(Object.assign({}, base, { id: 'GOOGLE:1', sumber: 'GOOGLE', hm: 1435, ka: '4050', menit: 360, judul: 'GANGGUAN RANGKAIAN KA BARATARAHAN', kmv: 300.5 })),
  row(Object.assign({}, base, { id: 'JASUM:A:1', sumber: 'JASUM', hm: 1434, ka: '4050', menit: 26, judul: 'Gangguan pengereman Gerbong', kmv: '' })),        // sama: KA sama, jam lintas tengah malam 1 menit
  row(Object.assign({}, base, { id: 'JASUM:A:2', sumber: 'JASUM', hm: 600, ka: '', menit: 10, judul: 'Ka tertemper orang', kmv: 300.9 })),           // beda: jam jauh
  row(Object.assign({}, base, { id: 'GOOGLE:2', sumber: 'GOOGLE', hm: 900, ka: '148', menit: 50, judul: 'Goyangan Keras', kmv: '' })),
  row(Object.assign({}, base, { id: 'GOOGLE:3', sumber: 'GOOGLE', hm: 900, ka: '148', menit: 50, judul: 'goyangan  keras', kmv: '' })),              // V2 kembar
  row(Object.assign({}, base, { id: 'GOOGLE:4', sumber: 'GOOGLE', hm: 900, ka: '92', menit: 23, judul: 'Goyangan Keras', kmv: '' }))                 // beda menit & KA → tetap
];
const aux = [{ kas: { 4050: 1 }, judulN: 'gangguan rangkaian ka baratarahan' }, { kas: { 4050: 1 }, judulN: 'gangguan pengereman gerbong' }, { kas: {}, judulN: 'ka tertemper orang' },
  { kas: { 148: 1 }, judulN: 'goyangan keras' }, { kas: { 148: 1, 433: 1 }, judulN: 'goyangan keras' }, { kas: { 92: 1 }, judulN: 'goyangan keras' }];
ctx.__r = rows; ctx.__a = aux; ctx.__s = {};
const keep = vm.runInContext('gandaLintasSumber_(__r, __a, __s)', ctx);
const ids = keep.map(r => r[I.id]);
assert.deepStrictEqual(ids, ['GOOGLE:1', 'JASUM:A:2', 'GOOGLE:2', 'GOOGLE:4'], 'yang dihitung: ' + ids.join(', '));
assert.strictEqual(ctx.__s.gandaN, 2);
assert.ok(/Juga tercatat di JASUM/.test(keep[0][I.q]), 'baris V2 mencatat kaitan JASUM');
assert.ok(/Baris kembar GOOGLE:3/.test(keep[2][I.q]), 'baris V2 mencatat kembarannya');
console.log('LULUS — kejadian ganda: JASUM ↔ V2 dan V2 kembar dihitung sekali (' + ctx.__s.gandaN + ' baris tidak dihitung)');
