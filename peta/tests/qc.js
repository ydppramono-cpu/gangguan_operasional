/**
 * qc.js — QC lengkap peta setiap ada kode atau data baru (aturan tetap: CLAUDE.md "QC peta").
 *
 *   npm run peta:qc                       data contoh repo
 *   PETA_PAKET=/jalur/paket.json npm run peta:qc   data asli (paket dari bangun_paket.js, di luar repo)
 *
 * Langkah: ESLint peta → uji model → mutu data paket → rakit pratinjau → uji tampilan Chromium
 * (desktop 1440 px + seluler 400 px; galat konsol, teks meluap, kartu menutupi rel/laci, garis skema, teks terlarang).
 * Tangkapan layar di /tmp/peta_qc (atau PETA_QC_OUT). Berhenti di langkah pertama yang gagal.
 */
'use strict';
const { execFileSync } = require('child_process');
const path = require('path');
const AKAR = path.join(__dirname, '..', '..');
const paket = process.env.PETA_PAKET || path.join(AKAR, 'peta', 'data', 'contoh_paket.json');
const out = process.env.PETA_QC_OUT || '/tmp/peta_qc';
const hal = path.join(out, 'pratinjau.html');
const langkah = [
  ['ESLint', 'npx', ['eslint', 'peta/src/**/*.{gs,html}', 'peta/tools/*.js', 'peta/tests/*.js']],
  ['Uji model', 'node', ['peta/tests/test_model.js']],
  ['Mutu data', 'node', ['peta/tests/qc_data.js', paket]],
  ['Rakit pratinjau', 'node', ['peta/tools/rakit.js', 'pratinjau', '--paket', paket, '--keluar', hal, '--awal', '106.70,-6.95,106.98,-6.57']],
  ['Uji tampilan', 'node', ['peta/tests/tangkap.js', hal, out]]
];
require('fs').mkdirSync(out, { recursive: true });
for (const [nama, cmd, args] of langkah) {
  process.stdout.write('▶ ' + nama + '\n');
  try { execFileSync(cmd, args, { cwd: AKAR, stdio: 'inherit' }); } catch (e) { console.error('✖ QC peta gagal di langkah: ' + nama); process.exit(1); }
}
console.log('✔ QC peta lulus — tangkapan layar di ' + out);
