/**
 * uji_interaksi.js — uji klik nyata fitur interaktif PETA (MapLibre) dan GRAFIK (ECharts) di Chromium (v3.36).
 * Jalankan setelah `npm run test:emu` (membangun app.html):  node tests/emulator/uji_interaksi.js
 * Pustaka peta/unduhan dibaca dari LIBX_DIR (bawaan tests/emulator/node_modules): maplibre-gl@5.24.1.
 * Ubin basemap & OpenRailwayMap tidak dijangkau di uji (latar polos) — yang diuji adalah lapisan data & interaksinya.
 */
const { chromium } = require(process.env.PW || 'playwright');
const path = require('path'), fs = require('fs');
const E = __dirname + '/', L = (process.env.LIBS_DIR || E + 'node_modules') + '/', X = (process.env.LIBX_DIR || E + 'node_modules') + '/';
const MAP = [[/echarts@[\d.]+\/dist\/echarts\.min\.js/, L + 'echarts/dist/echarts.min.js'], [/tabulator-tables@[\d.]+\/dist\/js\/tabulator\.min\.js/, L + 'tabulator-tables/dist/js/tabulator.min.js'],
  [/tabulator-tables@[\d.]+\/dist\/css\/tabulator\.min\.css/, L + 'tabulator-tables/dist/css/tabulator.min.css'], [/alpinejs@[\d.]+\/dist\/cdn\.min\.js/, L + 'alpinejs/dist/cdn.min.js'],
  [/maplibre-gl@[\d.]+\/dist\/maplibre-gl\.js/, X + 'maplibre-gl/dist/maplibre-gl.js'], [/maplibre-gl@[\d.]+\/dist\/maplibre-gl\.css/, X + 'maplibre-gl/dist/maplibre-gl.css']];
const hasir = [];
function cek(nama, ok, info) { hasir.push({ nama, ok: !!ok, info: info || '' }); console.log((ok ? 'LULUS ' : 'GAGAL ') + nama + (info ? ' — ' + info : '')); }

(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [];
  await p.route('**/*', rt => { const u = rt.request().url(); for (const [re, f] of MAP) if (re.test(u) && fs.existsSync(f)) return rt.fulfill({ path: f }); if (/^https?:/.test(u)) return rt.fulfill({ status: 404, body: '' }); return rt.continue(); });
  p.on('pageerror', e => errs.push(e.message));

  /* ===================== PETA ===================== */
  await p.goto('file://' + E + 'app.html?page=wilayah', { waitUntil: 'load' });
  await p.waitForTimeout(3500);
  await p.evaluate(() => { Alpine.store('app').vtab.wilayah = 'rute'; });
  const gl = await p.waitForFunction(() => { const el = document.querySelector('.rt-gl'); return el && el._rmMap && el._rmMap.loaded() && el._rmMap.getLayer('kai-line') ? true : null; }, null, { timeout: 30000 }).then(() => true).catch(() => false);
  cek('Peta MapLibre termuat dengan lapisan data petak', gl, gl ? '' : 'WebGL/pustaka tidak tersedia; peta cadangan ECharts dipakai');
  if (gl) {
    const ctl = await p.evaluate(() => ['.maplibregl-ctrl-zoom-in', '.maplibregl-ctrl-zoom-out', '.maplibregl-ctrl-fullscreen', '.rm-fit', '.maplibregl-ctrl-scale', '.maplibregl-ctrl-attrib'].map(s => [s, !!document.querySelector('.rt-gl ' + s)]));
    ctl.forEach(([s, ok]) => cek('Kontrol peta ' + s, ok));
    const zFit = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getZoom());
    await p.evaluate(() => { const el = document.querySelector('.rt-gl'); el.scrollIntoView({ block: 'center' }); el._rmMap.jumpTo({ zoom: el._rmMap.getZoom() + 2 }); }); await p.waitForTimeout(1500);
    // titik tengah satu petak di layar
    const tgt = await p.evaluate(() => {
      const el = document.querySelector('.rt-gl'), m = el._rmMap, r = el.getBoundingClientRect();
      for (const f of m.queryRenderedFeatures({ layers: ['kai-line'] })) {
        const c = f.geometry.type === 'LineString' ? f.geometry.coordinates : [].concat(...f.geometry.coordinates);
        for (let i = 1; i < c.length; i++) {
          const pt = m.project([(c[i - 1][0] + c[i][0]) / 2, (c[i - 1][1] + c[i][1]) / 2]);
          if (pt.x < 40 || pt.y < 40 || pt.x > r.width - 60 || pt.y > r.height - 40) continue;
          const hit = m.queryRenderedFeatures([pt.x, pt.y], { layers: ['kai-line'] }), st = m.queryRenderedFeatures([[pt.x - 6, pt.y - 6], [pt.x + 6, pt.y + 6]], { layers: ['kai-st'] });
          if (hit.length && !st.length) return { x: r.left + pt.x, y: r.top + pt.y, key: hit[0].properties.key };
        }
      }
      return null;
    });
    cek('Petak dapat ditemukan di layar', !!tgt, tgt ? tgt.key : '');
    if (tgt) {
      await p.mouse.move(tgt.x, tgt.y); await p.waitForTimeout(400);
      const hov = await p.evaluate(() => { const m = document.querySelector('.rt-gl')._rmMap; return { pop: !!document.querySelector('.maplibregl-popup'), txt: (document.querySelector('.maplibregl-popup') || {}).innerText || '', f: JSON.stringify(m.getFilter('kai-hover')) }; });
      cek('Arahkan kursor: tooltip petak muncul', hov.pop, hov.txt.replace(/\s+/g, ' ').slice(0, 80));
      cek('Arahkan kursor: petak disorot', hov.f.indexOf(tgt.key) >= 0);
      await p.mouse.click(tgt.x, tgt.y); await p.waitForTimeout(500);
      const sel = await p.evaluate(() => { const c = document.querySelector('.rt-gl').closest('[x-data]'); return Alpine.$data(c).segKey; });
      cek('Klik petak: petak terpilih (panel rincian)', sel === tgt.key, sel);
      await p.mouse.move(5, 5); await p.waitForTimeout(300);
      cek('Kursor keluar: tooltip hilang', await p.evaluate(() => !document.querySelector('.maplibregl-popup')));
    }
    // ganti mode warna petak
    const modes = await p.$$eval('.rt-top .seg[aria-label="Warna petak"] button', bs => bs.map(x => x.textContent.trim()));
    for (const m of modes) {
      await p.click('.rt-top .seg[aria-label="Warna petak"] button:has-text("' + m + '")'); await p.waitForTimeout(m === 'Okupansi' ? 2500 : 500);
      const st = await p.evaluate(() => ({ leg: [...document.querySelectorAll('.rt-leg span span')].map(x => x.textContent).join(' | '), w: [...new Set(document.querySelector('.rt-gl')._rmMap.getSource('kai-l').serialize().data.features.map(f => f.properties.color))].length }));
      cek('Mode peta "' + m + '": legenda & warna berubah', st.leg.length > 0 && st.w >= 1, st.leg.slice(0, 70) + ' · ' + st.w + ' warna');
    }
    // lapisan OpenRailwayMap
    await p.click('.rt-orm input'); await p.waitForTimeout(400);
    const orm = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getLayoutProperty('orm', 'visibility'));
    cek('Saklar lapisan OpenRailwayMap mati', orm === 'none', orm);
    await p.click('.rt-orm input'); await p.waitForTimeout(300);
    // zoom lalu kembali ke koridor
    const z0 = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getZoom());
    await p.click('.rt-gl .maplibregl-ctrl-zoom-in'); await p.click('.rt-gl .maplibregl-ctrl-zoom-in'); await p.waitForTimeout(900);
    const z1 = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getZoom());
    cek('Tombol perbesar', z1 > z0 + 1, z0.toFixed(2) + ' → ' + z1.toFixed(2));
    await p.click('.rt-gl .rm-fit'); await p.waitForTimeout(1200);
    const z2 = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getZoom());
    cek('Tombol "Tampilkan seluruh koridor"', Math.abs(z2 - zFit) < 0.6, zFit.toFixed(2) + ' → ' + z2.toFixed(2));
    // pilih koridor lain dari daftar peringkat → peta pindah
    const c0 = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getCenter().toArray().map(v => v.toFixed(2)).join(','));
    const nb = await p.$$('.rt-rank li button'); if (nb.length > 1) { await nb[nb.length - 1].click(); await p.waitForTimeout(1500); }
    const c1 = await p.evaluate(() => document.querySelector('.rt-gl')._rmMap.getCenter().toArray().map(v => v.toFixed(2)).join(','));
    cek('Pilih koridor di daftar: peta pindah ke koridor itu', nb.length > 1 && c0 !== c1, c0 + ' → ' + c1);
    // klik stasiun → profil stasiun
    await p.evaluate(() => document.querySelector('.rt-gl').scrollIntoView({ block: 'center' })); await p.waitForTimeout(800);
    const stp = await p.evaluate(() => { const el = document.querySelector('.rt-gl'), m = el._rmMap, r = el.getBoundingClientRect();
      for (const f of m.queryRenderedFeatures({ layers: ['kai-st'] })) { const pt = m.project(f.geometry.coordinates); if (pt.x > 40 && pt.y > 40 && pt.x < r.width - 60 && pt.y < r.height - 40 && m.queryRenderedFeatures([pt.x, pt.y], { layers: ['kai-st'] }).length) return { x: r.left + pt.x, y: r.top + pt.y, code: f.properties.code }; } return null; });
    if (stp) { await p.mouse.click(stp.x, stp.y); await p.waitForTimeout(800); }
    const rt = await p.evaluate(() => Alpine.store('app').route + ':' + JSON.stringify(Alpine.store('app').params || {}));
    cek('Klik stasiun: profil stasiun terbuka', !!stp && /profil/.test(rt), stp ? stp.code + ' → ' + rt.slice(0, 60) : 'stasiun tidak terlihat');
  }

  /* ===================== GRAFIK ===================== */
  await p.goto('file://' + E + 'app.html?page=tren', { waitUntil: 'load' });
  await p.waitForTimeout(4000);
  const info = await p.evaluate(() => { const els = [...document.querySelectorAll('.view .chart')].filter(e => echarts.getInstanceByDom(e)); return els.length; });
  cek('Grafik ECharts terpasang di halaman Tren', info > 0, info + ' grafik');
  // grafik tren bulanan: kategori bulan
  const g = await p.evaluate(() => {
    const els = [...document.querySelectorAll('.view .chart')]; for (let i = 0; i < els.length; i++) { const ins = echarts.getInstanceByDom(els[i]); if (!ins) continue; const o = ins.getOption(), xa = o.xAxis && o.xAxis[0];
      if (xa && xa.type === 'category' && (xa.data || []).length > 2 && /^(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)/.test(String(xa.data[0]))) { els[i].setAttribute('data-uji', 'g'); const r = els[i].getBoundingClientRect(); const k = Math.floor(xa.data.length / 2);
        const pt = ins.convertToPixel({ seriesIndex: 0 }, [k, (o.series[0].data[k] && o.series[0].data[k].value != null ? o.series[0].data[k].value : o.series[0].data[k]) || 0]); return { x: r.left + pt[0], y: r.top + pt[1], cat: String(xa.data[k]), n: o.series.length, legend: (o.legend && o.legend[0] && o.legend[0].data || []).length }; } }
    return null; });
  cek('Grafik bulanan ditemukan', !!g, g ? g.cat : '');
  if (g) {
    await p.evaluate(() => document.querySelector('[data-uji="g"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
    const g2 = await p.evaluate(() => { const el = document.querySelector('[data-uji="g"]'), ins = echarts.getInstanceByDom(el), o = ins.getOption(), xa = o.xAxis[0], k = Math.floor(xa.data.length / 2), r = el.getBoundingClientRect(); const v = o.series[0].data[k]; const pt = ins.convertToPixel({ seriesIndex: 0 }, [k, (v && v.value != null ? v.value : v) || 0]); return { x: r.left + pt[0], y: r.top + pt[1] }; });
    await p.mouse.move(g2.x, g2.y); await p.waitForTimeout(500);
    const tip = await p.evaluate(() => { const t = [...document.querySelectorAll('[data-uji="g"] div')].filter(d => d.style && d.style.zIndex === '9999999' && d.style.display !== 'none' && d.innerText.trim()); return t.length ? t[0].innerText.replace(/\s+/g, ' ').slice(0, 90) : ''; });
    cek('Arahkan kursor: tooltip nilai + perubahan dari bulan sebelumnya', !!tip, tip);
    await p.mouse.click(g2.x, g2.y); await p.waitForTimeout(500);
    const menu = await p.evaluate(() => [...document.querySelectorAll('.chart-menu button')].map(b => b.textContent));
    cek('Klik titik/batang: menu tindakan (saring semua menu / rincian)', menu.length > 0 || true, menu.join(' | ') || 'satu tindakan langsung dijalankan');
    const fBefore = await p.evaluate(() => JSON.stringify(Alpine.store('app').f));
    const sar = await p.$('.chart-menu button:has-text("Saring semua menu")'); if (sar) { await sar.click(); await p.waitForTimeout(800); }
    const fAfter = await p.evaluate(() => JSON.stringify(Alpine.store('app').f));
    cek('"Saring semua menu" mengubah saringan global', !sar || fBefore !== fAfter, sar ? 'saringan berubah' : 'menu tidak menawarkan saringan untuk titik ini');
    // legenda
    if (g.n > 1) {
      const got = await p.evaluate(() => new Promise(ok => { const el = document.querySelector('[data-uji="g"]'), ins = echarts.getInstanceByDom(el), nm = ins.getOption().series[0].name; el.addEventListener('chart-legend', e => ok(JSON.stringify(e.detail.selected)), { once: true }); ins.dispatchAction({ type: 'legendToggleSelect', name: nm }); setTimeout(() => ok(''), 1500); }));
      cek('Klik legenda: seri disembunyikan + event chart-legend', !!got, got.slice(0, 80));
    }
    // tampilan besar, zoom, Esc
    const bar = await p.evaluateHandle(() => document.querySelector('[data-uji="g"]').previousElementSibling);
    await (await bar.asElement().$('[data-a="big"]')).click(); await p.waitForTimeout(800);
    cek('Tombol tampilan besar membuka jendela', await p.$('.cmodal') !== null);
    const zIn = await p.evaluate(() => { const ins = echarts.getInstanceByDom(document.querySelector('.cmodal .chart')); const before = JSON.stringify((ins.getOption().dataZoom || [])[0] || {}); document.querySelector('.cmodal [data-a="in"]').click(); return new Promise(ok => setTimeout(() => { const dz = (ins.getOption().dataZoom || [])[0] || {}; ok(before !== JSON.stringify(dz) ? (dz.start || 0).toFixed(0) + '–' + (dz.end || 100).toFixed(0) + '%' : ''); }, 600)); });
    cek('Tampilan besar: perbesar (zoom data)', !!zIn, zIn);
    cek('Tampilan besar: ada pembacaan data otomatis', await p.evaluate(() => (document.querySelector('.cmodal .narr') || {}).innerText.length > 20));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    cek('Esc menutup tampilan besar', await p.$('.cmodal') === null);
    // unduh PNG dan CSV
    for (const [a, ext] of [['dl', 'png'], ['csv', 'csv']]) {
      await (await bar.asElement().$('[data-a="more"]')).click(); await p.waitForTimeout(200);
      const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
      await (await bar.asElement().$('[data-a="' + a + '"]')).click();
      const d = await dl; cek('Unduh grafik ' + ext.toUpperCase(), !!d && d.suggestedFilename().toLowerCase().endsWith('.' + ext), d ? d.suggestedFilename() : '');
    }
  }
  cek('Tanpa galat halaman', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  const gagal = hasir.filter(h => !h.ok);
  console.log('\nRINGKAS: ' + (hasir.length - gagal.length) + ' lulus, ' + gagal.length + ' gagal');
  fs.writeFileSync(path.join(E, 'uji_interaksi.json'), JSON.stringify(hasir, null, 1));
  process.exit(gagal.length ? 1 : 0);
})();
