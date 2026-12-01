/**
 * test_registri.js — registri sumber data (34_Registri.gs): parse tertutup, gabung partisi, readKondisi_ lewat registri
 * menghasilkan Kondisi yang sama dengan tab lama, cadangan ke lokasi lama bila registri kosong/rusak, RHI kereta & gerbong
 * per partisi tahun. Data sintetis emulator.
 */
const assert = require('assert');
const { run, SS } = require('../emulator/emu.js');
const J = c => JSON.parse(run('JSON.stringify(' + c + ')'));
const id = s => (s + '_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx').slice(0, 32);

// 1. parse: hanya status aktif & kunci dikenal; ID & tab divalidasi; urut tahun
const P = J(`Registri.parse([['kunci','tahun','spreadsheet_id','tab','status'],
  ['rhi_lok','2027','${id('L27')}','RHI','aktif'], ['rhi_lok','2026','${id('L26')}','RHI','aktif'], ['thi','','${id('T')}','THI','arsip'],
  ['lain','','${id('X')}','A','aktif'], ['rhi_kg','2026','${id('K26')}','RHI_Kereta_Bulanan; RHI_Gerbong_Bulanan','aktif']])`);
assert.deepStrictEqual(Object.keys(P).sort(), ['rhi_kg', 'rhi_lok']);
assert.deepStrictEqual(P.rhi_lok.map(s => s.tahun), ['2026', '2027']);
assert.deepStrictEqual(P.rhi_kg[0].tabs, ['RHI_Kereta_Bulanan', 'RHI_Gerbong_Bulanan']);
assert.throws(() => run(`Registri.parse([['kunci','spreadsheet_id','tab','status'],['thi','../x','THI','aktif']])`), /tidak sah/);
assert.throws(() => run(`Registri.sources('rahasia')`), /tidak dikenal/);

// 2. gabungPartisi_: kolom dipetakan menurut judul partisi pertama
const G = J(`gabungPartisi_([[['a','b'],[1,2]], [['b','c','a'],[20,30,10]], []])`);
assert.deepStrictEqual(G, [['a', 'b'], [1, 2], [10, 20]]);

// 3. tanpa registri → tab lama
const base = run(`JSON.stringify(Kondisi.build(readKondisi_(), '2026-10', []))`);

// 4. registri: THI dipecah dua partisi, RHI & WKP satu berkas → hasil Kondisi identik
const src = SS['1HmlF2DL4KeHGVSO87aQAKu86dbfrnZohkCA7SsaL3OM'], mk = (n, tabs) => ({ getId: () => n, getName: () => n, getSheetByName: t => tabs[t] || null });
const sheet = rows => ({ getLastRow: () => rows.length, getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
  getRange: (r, c, n, m) => ({ getValues: () => rows.slice(r - 1, r - 1 + n).map(x => { const o = x.slice(c - 1, c - 1 + m); while (o.length < m) o.push(''); return o; }) }),
  getDataRange() { return this.getRange(1, 1, rows.length, this.getLastColumn()); } });
const thi = src.getSheetByName('THI').rows, half = Math.floor(thi.length / 2);
SS[id('T1')] = mk('THI-1', { THI: sheet(thi.slice(0, half)) });
SS[id('T2')] = mk('THI-2', { THI: sheet([thi[0]].concat(thi.slice(half))) });
SS[id('R')] = mk('RHI', { RHI: sheet(src.getSheetByName('RHI').rows) });
SS[id('W')] = mk('WKP', { WKP: sheet(src.getSheetByName('WKP').rows) });
SS[id('REG')] = mk('Registri', { Dataset: sheet([['kunci', 'tahun', 'spreadsheet_id', 'tab', 'status'],
  ['thi', '2025', id('T1'), 'THI', 'aktif'], ['thi', '2026', id('T2'), 'THI', 'aktif'], ['rhi_lok', '2026', id('R'), 'RHI', 'aktif'], ['wkp', '', id('W'), 'WKP', 'aktif']]) });
run(`PropertiesService.getScriptProperties().setProperty('REGISTRY_DB_ID', '${id('REG')}'); Registri.reset();`);
assert.strictEqual(run(`JSON.stringify(Kondisi.build(readKondisi_(), '2026-10', []))`), base, 'Kondisi lewat registri berbeda dengan tab lama');
assert.ok(run(`Registri.info().dataset.thi.length`) === 2);

// 5. registri rusak (ID tidak sah) → peringatan, kembali ke tab lama
SS[id('REG')].getSheetByName('Dataset').getRange = sheet([['kunci', 'spreadsheet_id', 'tab', 'status'], ['thi', 'x', 'THI', 'aktif']]).getRange;
run(`Registri.reset();`);
assert.strictEqual(run(`JSON.stringify(Kondisi.build(readKondisi_(), '2026-10', []))`), base, 'registri rusak tidak kembali ke tab lama');

// 6. RHI kereta & gerbong dari dua partisi tahun
const rk = SS.RHI_SARANA_SINTETIS, kb = rk.getSheetByName('RHI_Kereta_Bulanan').rows, gb = rk.getSheetByName('RHI_Gerbong_Bulanan').rows;
const n0 = kb.length + gb.length - 2;
SS[id('K26')] = mk('Ringkas 2026', { RHI_Kereta_Bulanan: sheet(kb), RHI_Gerbong_Bulanan: sheet([gb[0]]) });
SS[id('K27')] = mk('Ringkas 2027', { RHI_Kereta_Bulanan: sheet([kb[0]]), RHI_Gerbong_Bulanan: sheet(gb) });
SS[id('REG2')] = mk('Registri', { Dataset: sheet([['kunci', 'tahun', 'spreadsheet_id', 'tab', 'status'],
  ['rhi_kg', '2027', id('K27'), 'RHI_Kereta_Bulanan;RHI_Gerbong_Bulanan', 'aktif'], ['rhi_kg', '2026', id('K26'), 'RHI_Kereta_Bulanan;RHI_Gerbong_Bulanan', 'aktif']]) });
run(`PropertiesService.getScriptProperties().setProperty('REGISTRY_DB_ID', '${id('REG2')}'); Registri.reset();`);
const r = J(`RhiS.sync(true)`);
assert.strictEqual(r.changed, true); assert.strictEqual(r.counts.RHI_Kereta_Bulanan + r.counts.RHI_Gerbong_Bulanan, n0, 'jumlah baris RHI kereta/gerbong per partisi');
assert.ok(/Ringkas 2026 \+ Ringkas 2027/.test(run(`JSON.parse(PropertiesService.getScriptProperties().getProperty('RHI_POINTER')).db`)), 'urutan partisi tahun');
console.log('LULUS — registri: parse tertutup, gabung partisi, Kondisi identik dengan tab lama, cadangan lokasi lama, RHI kereta/gerbong per tahun.');
