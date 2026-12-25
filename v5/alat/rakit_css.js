/* rakit_css.js — kompilasi tampilan/gaya.tw.css → gaya.css dengan Tailwind CSS 4 (statis, tanpa CDN). Pakai: npm run v5:css (perlu `npm i` sekali). */
const { execFileSync } = require('child_process'), path = require('path'), fs = require('fs'), T = path.join(__dirname, '../tampilan');
execFileSync('npx', ['@tailwindcss/cli', '-i', path.join(T, 'gaya.tw.css'), '-o', path.join(T, 'gaya.css'), '--minify'], { stdio: 'inherit', cwd: path.join(__dirname, '../..') });
console.log('gaya.css', fs.statSync(path.join(T, 'gaya.css')).size, 'bita');
