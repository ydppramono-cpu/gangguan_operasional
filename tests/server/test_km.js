/* Uji pembacaan km (01_Domain parseKm) dan petak JPL Divre IV menurut km (41_SeedJplLetak, 09_Ref). */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const src = f => fs.readFileSync(path.join(__dirname, '..', '..', 'src', f), 'utf8'), ctx = { console }; vm.createContext(ctx);
['00_Config.gs', '01_Domain.gs', '09_Ref.gs', '41_SeedJplLetak.gs'].forEach(f => vm.runInContext(src(f), ctx));
const D = vm.runInContext('Domain', ctx);
[['397+1/2', 397.15], ['28+700/800', 28.75], ['100/200', null], ['16 + 100/200', 16.15], ['129+9/0', 129.95], ['154+5/4', 154.45], ['km 86+200', 86.2], ['10+6/7', 10.65], ['51+733', 51.733], ['0+0/1', 0.05], ['381+1 S/D 384+4', 381.1], ['84.007', 84.007], ['198', 198], ['-', null], ['', null]]
  .forEach(x => assert.strictEqual(D.parseKm(x[0]), x[1], x[0]));
const h = ['No', 'Antara', 'No JPL', 'KM+HM', 'Provinsi', 'Kabupaten/Kota', 'Kategori jalan', 'Lebar (m)', 'Status JPL', 'Penjaga', 'Daop/Divre', 'Prioritas 190'];
const jpl = [h, ['1243', 'NRR-TLY', '66', '301+426', 'SUMATERA SELATAN', 'OGAN KOMERING ULU', '', '', '', '', 'DIVRE IV TANJUNGKARANG', ''], ['1297', 'X-Y', '', '5+612', '', '', '', '', '', '', 'DIVRE IV TANJUNGKARANG', ''], ['1', 'LEMAHABANG-KEDUNGGEDE', '124', '51+733', 'JAWA BARAT', '', '', '', '', '', 'DAOP 1 JAKARTA', '1']];
const R = vm.runInContext('buildRef_', ctx)({ ka: [], st: [], pj: [], sar: [], jpl, jadwal: [], ops: [], depo: [], ruj: [], jplOsm: [] }).jpl;
assert.strictEqual(R[0][1], 'ASM-SKU', 'petak Divre IV menurut km'); assert.strictEqual(R[1][1], '', 'km rangkap utama/cabang tidak ditebak'); assert.strictEqual(R[2][1], 'LEMAHABANG-KEDUNGGEDE', 'wilayah lain tidak diubah');
console.log('uji km & JPL: LULUS');
