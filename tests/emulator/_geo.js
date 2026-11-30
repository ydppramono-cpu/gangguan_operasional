const { chromium } = require('playwright');
const L = require('path').resolve(__dirname, 'node_modules') + '/';
const MAP = [[/echarts@[\d.]+\/dist\/echarts\.min\.js/, L + 'echarts/dist/echarts.min.js'], [/tabulator-tables@[\d.]+\/dist\/js\/tabulator\.min\.js/, L + 'tabulator-tables/dist/js/tabulator.min.js'],
  [/tabulator-tables@[\d.]+\/dist\/css\/tabulator\.min\.css/, L + 'tabulator-tables/dist/css/tabulator.min.css'], [/alpinejs@[\d.]+\/dist\/cdn\.min\.js/, L + 'alpinejs/dist/cdn.min.js']];
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.route('**/*', rt => { const u = rt.request().url(); for (const [re, f] of MAP) if (re.test(u)) return rt.fulfill({ path: f }); if (/^https?:/.test(u)) return rt.fulfill({ status: 404, body: '' }); return rt.continue(); });
  await p.goto('file://' + __dirname + '/app.html?page=wilayah', { waitUntil: 'load' }); await p.waitForTimeout(6000);
  const r = await p.evaluate(new (Object.getPrototypeOf(async function(){}).constructor)(require('fs').readFileSync(process.argv[2], 'utf8')));
  console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); await b.close(); })();
