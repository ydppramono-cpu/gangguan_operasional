/* rakit_gas.js — rakit aplikasi v5 menjadi 3 berkas editor GAS: Kode.gs, Index.html, appsscript.json. Pakai: node v5/alat/rakit_gas.js <folder keluaran> */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../..'), K = process.argv[2] || path.join(R, 'dist_v5'), b = f => fs.readFileSync(path.join(R, f), 'utf8');
fs.mkdirSync(K, { recursive: true });
const v3 = ['Js.Analytics', 'Js.Ref', 'Js.Pendapatan', 'Js.Okupansi'].map(f => `  // src/${f}.html\n` + b(`src/${f}.html`).match(/<script>([\s\S]*?)<\/script>/)[1]).join('\n');
const kode = [b('v5/gas/00_Server.js'),
  '/* ===== modul murni v5 ===== */', ...['kunci', 'lokasi', 'titik', 'olah', 'armada'].map(f => b(`v5/murni/${f}.js`).replace(/\)\(typeof module !== 'undefined' \? module\.exports : this\);/, ')(globalThis);')),
  '/* ===== modul dashboard v3 (pendapatan terekspos, inventaris JPL, okupansi), tidak diubah ===== */', `function modulV3_() {\n  var window = {}, document = { addEventListener: function () {} }; window.KAI = { cap: function (s) { return s; }, fmt: {}, data: {} }; window.window = window; var KAI = window.KAI, KAIA, KAIRef, KAIP;\n${v3}\n  return window;\n}`].join('\n\n');
fs.writeFileSync(path.join(K, 'Kode.gs'), kode);
const T = 'v5/tampilan/', aman = s => s.replace(/<\/script/gi, '<\\/script');
let h = b(T + 'index.html').replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/<meta name="viewport"[^>]*>\n/, '').replace('<link rel="stylesheet" href="gaya.css">', () => `<style>\n${b(T + 'gaya.css')}\n</style>`);
h = h.replace(/<head>/, '<head>\n<base target="_top">').replace(/<script src="([a-z]+\.js)"><\/script>/g, (_, f) => `<script>\n${aman(b(T + f))}\n</script>`);
if (/src="[a-z]+\.js"|href="gaya/.test(h)) throw new Error('masih ada berkas lokal di Index');
fs.writeFileSync(path.join(K, 'Index.html'), h); fs.copyFileSync(path.join(R, 'v5/gas/appsscript.json'), path.join(K, 'appsscript.json'));
new Function(kode); console.log(fs.readdirSync(K).map(f => f + ' ' + fs.statSync(path.join(K, f)).size).join(', '));
