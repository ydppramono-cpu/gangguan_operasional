/* peta.js: MapLibre, lapisan data, sorotan, dan label stasiun. */
const fc = f => ({ type: 'FeatureCollection', features: f });
const garis = g => { const o = []; for (let i = 0; i < g.length; i += 2) o.push([g[i], g[i + 1]]); return o; };
/* peta luar: hanya satu yang menyala. Di purwarupa (tanpa server GAS) tidak dapat dimuat. */
const LUAR = [
  { id: 'banjir', n: 'Banjir sungai, 100 tahunan', c: '#2171b5', o: .7, u: 'https://ows.globalfloods.eu/glofas-ows/ows.py?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=FloodHazard100y&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE', a: 'Banjir © Copernicus GloFAS (JRC), bukan peta resmi nasional' },
  { id: 'longsor', n: 'Kerentanan longsor', c: '#d7191c', o: .55, u: 'https://maps.nccs.nasa.gov/mapping/rest/services/landslide_viewer/Landslide_Susceptibility_Update_2023/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image&dpi=96', a: 'Longsor © NASA, resolusi sekitar 1 km' },
  { id: 'gempa', n: 'Gempa 12 bulan, M 4,5 ke atas', c: '#7b4fa0', a: 'Gempa © USGS' }
];
const Peta = {
  async luar(id) {
    const m = App.map, L = LUAR.find(l => l.id === id); if (!this.siap) return;
    LUAR.forEach(l => { if (m.getLayer('luar-' + l.id)) m.setLayoutProperty('luar-' + l.id, 'visibility', l.id === id ? 'visible' : 'none'); });
    this.luarAktif = id; const st = $('#sluar'); if (st) st.textContent = L ? 'Sumber: ' + L.a + '.' : ''; if (!L || m.getLayer('luar-' + id)) return;
    if (L.u) { m.addSource('luar-' + id, { type: 'raster', tiles: [L.u], tileSize: 256, maxzoom: 19, attribution: L.a }); m.addLayer({ id: 'luar-' + id, type: 'raster', source: 'luar-' + id, paint: { 'raster-opacity': L.o } }, 'rel'); setTimeout(() => { const t = $('#sluar'); if (t && this.luarAktif === id && !m.isSourceLoaded('luar-' + id)) t.textContent = 'Server peta luar belum menjawab. Gambar muncul sendiri bila servernya siap.'; }, 12000); return; }
    try {
      const d = new Date(); d.setFullYear(d.getFullYear() - 1);
      const g = await (await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=-10&maxlatitude=6.5&minlongitude=94&maxlongitude=116&minmagnitude=4.5&starttime=${d.toISOString().slice(0, 10)}`)).json();
      if (m.getSource('luar-gempa')) return; m.addSource('luar-gempa', { type: 'geojson', data: g, attribution: L.a });
      m.addLayer({ id: 'luar-gempa', type: 'circle', source: 'luar-gempa', layout: { visibility: this.luarAktif === 'gempa' ? 'visible' : 'none' }, paint: { 'circle-radius': ['interpolate', ['exponential', 1.6], ['get', 'mag'], 4.5, 3, 7.5, 24], 'circle-color': L.c, 'circle-opacity': .3, 'circle-stroke-color': L.c, 'circle-stroke-width': 1 } }, 'rel');
    } catch { if (st) st.textContent = 'Data gempa USGS tidak dapat dimuat. Coba lagi beberapa saat.'; }
  },
  lapis: { kejadian: true, stasiun: true, nama: true, jplp: false, jpl: false, depo: false },
  buat() {
    const D = App.D, map = App.map = new maplibregl.Map({
      container: 'peta', attributionControl: false, minZoom: 3.6, maxZoom: 18.5, maxPitch: 75, dragRotate: false, fadeDuration: 150,
      style: { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: {}, layers: [{ id: 'laut', type: 'background', paint: { 'background-color': css('--sea') } }] }, bounds: this.kotak.semua, fitBoundsOptions: { padding: this.pad() }
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© kontributor OpenStreetMap, ODbL' }), 'bottom-right');
    map.on('load', () => {
      map.addSource('darat', { type: 'geojson', data: fc(D.land.map(g => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [garis([...g, g[0], g[1]])] } }))) });
      map.addLayer({ id: 'darat', type: 'fill', source: 'darat', paint: { 'fill-color': css('--land'), 'fill-outline-color': css('--line') } });
      map.addSource('rel', { type: 'geojson', data: fc(D.rel.map(g => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: garis(g) } }))) });
      map.addLayer({ id: 'rel', type: 'line', source: 'rel', paint: { 'line-color': css('--rel'), 'line-width': 1.2 } });
      map.addSource('petak', { type: 'geojson', data: this.fPetak() });
      const lebar = t => ['interpolate', ['linear'], ['zoom'], 5, 1.6 * t, 9, 4 * t, 13, 6 * t, 17, 7 * t];
      map.addLayer({ id: 'pilih', type: 'line', source: 'petak', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': css('--ink'), 'line-width': lebar(2), 'line-opacity': ['case', ['boolean', ['feature-state', 'pilih'], false], 1, ['boolean', ['feature-state', 'hover'], false], .35, 0] } });
      map.addLayer({ id: 'petak', type: 'line', source: 'petak', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': lebar(1) } });
      map.addLayer({ id: 'petak-kena', type: 'line', source: 'petak', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 16 } });
      map.addSource('jpl', { type: 'geojson', data: fc(D.jpl.map((j, i) => ({ type: 'Feature', properties: { i, p: j[6] }, geometry: { type: 'Point', coordinates: [j[4], j[5]] } }))) });
      const jpl = (id, p, c) => map.addLayer({ id, type: 'circle', source: 'jpl', filter: ['==', ['get', 'p'], p], layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 12, 6], 'circle-color': c, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });
      jpl('jpl', 0, '#d8b23a'); jpl('jplp', 1, '#a61e12');
      map.addSource('st', { type: 'geojson', data: fc(D.st.map(s => ({ type: 'Feature', properties: { k: s[0] }, geometry: { type: 'Point', coordinates: [s[3], s[4]] } }))) });
      map.addLayer({ id: 'stasiun', type: 'circle', source: 'st', minzoom: 7, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 1.8, 10, 4, 13, 6], 'circle-color': css('--bg'), 'circle-stroke-color': css('--ink'), 'circle-stroke-width': 1.5 } });
      map.addSource('ev', { type: 'geojson', data: this.fEv() });
      map.addLayer({ id: 'kejadian', type: 'circle', source: 'ev', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, ['min', 16, ['*', .2, ['sqrt', ['get', 'm']]]], 11, ['min', 34, ['+', 3, ['*', .45, ['sqrt', ['get', 'm']]]]]], 'circle-color': css('--k0'), 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 6, .28, 8.5, ['case', ['>', ['get', 'a'], 2], .1, .42], 14, ['case', ['>', ['get', 'a'], 2], .1, .75]], 'circle-stroke-color': ['case', ['>', ['get', 'a'], 2], css('--k0'), css('--bg')], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 7, 0, 8.5, 1.2] } }, 'stasiun');
      map.addLayer({ id: 'pusat', type: 'circle', source: 'ev', minzoom: 11, filter: ['<', ['get', 'a'], 3], paint: { 'circle-radius': 2.5, 'circle-color': css('--ink') } });
      map.addSource('depo', { type: 'geojson', data: fc(D.fas.map((f, i) => ({ type: 'Feature', properties: { i }, geometry: { type: 'Point', coordinates: [f[2], f[3]] } }))) });
      map.addLayer({ id: 'depo', type: 'circle', source: 'depo', layout: { visibility: 'none' }, paint: { 'circle-radius': 7, 'circle-color': '#2f7d5b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
      map.addSource('titik', { type: 'geojson', data: fc([]) });
      map.addLayer({ id: 'titik', type: 'circle', source: 'titik', paint: { 'circle-radius': 8, 'circle-color': css('--or'), 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
      map.on('error', e => { const id = String(e.sourceId || '').replace('luar-', ''), st = $('#sluar'); if (id && id === this.luarAktif && st) st.textContent = 'Server peta luar tidak menjawab. Sebagian gambar mungkin kosong.'; });
      this.interaksi(map); this.label(); map.on('move', () => this.label());
      this.siap = true; document.body.dataset.siap = '1'; this.segar(); if (App.menu !== 'ringkas') map.resize(); Dasar.pasang();
    });
  },
  kotak: { semua: [[95, -8.7], [114.6, 5.6]], Jawa: [[105.8, -8.6], [114.6, -5.8]], 'Sumatera Selatan': [[102.7, -5.7], [105.6, -2.8]], 'Sumatera Barat': [[99.9, -1.1], [101, -.4]], 'Sumatera Utara': [[96.8, 1.9], [100.2, 5.3]] },
  pad() { const b = innerWidth > 767, p = document.body.classList.contains('tanpapanel'), l = !$('#laci').classList.contains('tutup'); return b ? { left: l ? 330 : 70, right: p ? 40 : innerWidth > 1023 ? 420 : 340, top: 60, bottom: 220 } : { left: 20, right: 20, top: 90, bottom: innerHeight * .4 }; },
  ke(b, o = {}) { App.map.fitBounds(b, { padding: this.pad(), duration: 1100 * gerak(), maxZoom: 11.5, ...o }); },
  kePetak(L, o) { let a = 180, b = 90, c = -180, d = -90; L.forEach(p => { for (let i = 0; i < p.g.length; i += 2) { a = Math.min(a, p.g[i]); c = Math.max(c, p.g[i]); b = Math.min(b, p.g[i + 1]); d = Math.max(d, p.g[i + 1]); } }); if (c > -180) this.ke([[a, b], [c, d]], o); },
  fPetak() { const s = App.sorot; return fc(App.D.petak.map((p, i) => ({ type: 'Feature', id: i, properties: { c: s ? (s.has(i) ? css('--or') : css('--rel')) : warnaPetak(p) }, geometry: { type: 'LineString', coordinates: garis(p.g) } }))); },
  fEv() {
    const G = {};
    App.L.forEach((e, j) => { if (e[10] == null) return; const k = e[10] + ',' + e[11], q = G[k] ||= { m: 0, n: 0, j, a: e[13], c: [e[10], e[11]] }; q.m += e[4]; q.n++; });
    return fc(Object.values(G).sort((a, b) => b.m - a.m).map(q => ({ type: 'Feature', properties: { m: q.m, n: q.n, j: q.j, a: q.a }, geometry: { type: 'Point', coordinates: q.c } })));
  },
  segar() {
    if (!this.siap) return; const m = App.map;
    m.getSource('petak').setData(this.fPetak()); m.getSource('ev').setData(this.fEv());
    const v = (id, y) => m.setLayoutProperty(id, 'visibility', y ? 'visible' : 'none');
    v('kejadian', this.lapis.kejadian && App.menu !== 'batubara'); v('pusat', this.lapis.kejadian && App.menu !== 'batubara'); v('stasiun', this.lapis.stasiun); v('jpl', this.lapis.jpl); v('jplp', this.lapis.jplp); v('depo', this.lapis.depo);
    Dasar.tombol(); this.label(); if (this.aktif != null) m.setFeatureState({ source: 'petak', id: this.aktif }, { pilih: true });
  },
  tema() { Dasar.pasang(); const m = App.map, p = (a, b, c) => m.setPaintProperty(a, b, css(c)); p('laut', 'background-color', '--sea'); p('darat', 'fill-color', '--land'); p('darat', 'fill-outline-color', '--line'); p('rel', 'line-color', '--rel'); p('pilih', 'line-color', '--ink'); p('stasiun', 'circle-color', '--bg'); p('stasiun', 'circle-stroke-color', '--ink'); p('kejadian', 'circle-color', '--k0'); p('pusat', 'circle-color', '--ink'); m.setPaintProperty('kejadian', 'circle-stroke-color', ['case', ['>', ['get', 'a'], 2], css('--k0'), css('--bg')]); this.segar(); },
  tandai(i) { const m = App.map; if (!this.siap) return; if (this.aktif != null) m.setFeatureState({ source: 'petak', id: this.aktif }, { pilih: false }); this.aktif = i; if (i != null) m.setFeatureState({ source: 'petak', id: i }, { pilih: true }); },
  titik(c) { if (this.siap) App.map.getSource('titik').setData(fc(c ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }] : [])); },
  interaksi(m) {
    let h = null; const tip = $('#tip');
    const cari = pt => { const kotak = [[pt.x - 5, pt.y - 5], [pt.x + 5, pt.y + 5]]; for (const l of m.getZoom() >= 9 ? ['depo', 'jplp', 'jpl', 'stasiun', 'kejadian', 'petak-kena'] : ['depo', 'jplp', 'jpl', 'stasiun', 'petak-kena', 'kejadian']) { if (m.getLayoutProperty(l, 'visibility') === 'none') continue; const f = m.queryRenderedFeatures(kotak, { layers: [l] })[0]; if (f) return [l, f]; } };
    m.on('mousemove', e => {
      const r = cari(e.point), i = r && r[0] === 'petak-kena' ? r[1].id : null;
      if (h !== i) { if (h != null) m.setFeatureState({ source: 'petak', id: h }, { hover: false }); h = i; if (h != null) m.setFeatureState({ source: 'petak', id: h }, { hover: true }); }
      m.getCanvas().style.cursor = r ? 'pointer' : ''; tip.hidden = !r; if (!r) return;
      tip.innerHTML = this.isiTip(r); const x = Math.min(e.point.x + 14, m.getCanvas().clientWidth - 300); tip.style.left = x + 'px'; tip.style.top = e.point.y + 14 + 'px';
    });
    m.on('mouseout', () => { tip.hidden = true; });
    m.on('click', e => { const r = cari(e.point); if (!r) return; tip.hidden = true; if (r[0] === 'petak-kena') Rincian.petak(r[1].id); else if (r[0] === 'stasiun') Rincian.stasiun(r[1].properties.k); else if (r[0] === 'kejadian') { const x = App.L[r[1].properties.j]; x[6] >= 0 ? Rincian.petak(x[6]) : Rincian.stasiun(x[7]); } });
  },
  isiTip([l, f]) {
    const D = App.D, q = f.properties;
    if (l === 'petak-kena') { const p = D.petak[f.id]; return `<b>${esc(namaPetak(p))}</b>${F.n(p.m)} menit dari ${p.nE} kejadian<br>THI terendah ${F.n(p.hi, 1)}`; }
    if (l === 'stasiun') { const s = App.st[q.k]; return `<b>${esc(s.s[1])} (${q.k})</b>${F.n(s.m)} menit dari ${s.n} kejadian`; }
    if (l === 'kejadian') return q.n > 1 ? `<b>${F.n(q.m)} menit</b>${q.n} kejadian di titik ini<br>${TEPAT[q.a]}` : this.isiKejadian(App.L[q.j]);
    if (l === 'depo') { const d = D.fas[q.i]; return `<b>${esc(d[1])}</b>${d[4] ? 'KA: ' + esc(d[4].slice(0, 110)) : ''}`; }
    const j = D.jpl[q.i]; return `<b>JPL ${esc(j[0])}</b>Km ${esc(j[1])}, ${esc(j[2])}<br>Jalan ${esc(j[3])}${j[6] ? ', prioritas' : ''}<br>${TEPAT[j[8]]}`;
  },
  isiKejadian(e) { return `<b>${esc(e[3])}</b>${F.tgl(e)}${e[5] ? ', KA ' + esc(e[5]) : ''}<br>${e[14] != null ? 'Km ' + F.km(e[14]) + ', ' : ''}${F.n(e[4])} menit<br>${TEPAT[e[13]]}${e[13] === 1 || e[13] === 2 ? `. Tertulis km ${esc(e[9] || '–')}` : ''}`; },
  /** Terbang ke pin satu kejadian dan tampilkan isinya. */
  kePin(e) {
    if (!this.siap || e[10] == null) return; const c = [e[10], e[11]], m = App.map; this.titik(c); this.pin?.remove();
    this.pin = new maplibregl.Popup({ offset: 12, closeButton: true, maxWidth: '280px', className: 'pin' }).setLngLat(c).setHTML(this.isiKejadian(e)).addTo(m); this.pin.on('close', () => this.titik(null));
    m.fitBounds([c, c], { padding: this.pad(), maxZoom: e[13] > 2 ? 12 : 15, duration: 1100 * gerak() });
  },
  label() {
    const m = App.map, el = $('#label'); if (!m || !this.lapis.nama || !App.st || document.body.classList.contains('penuh')) { el.innerHTML = ''; return; }
    const z = m.getZoom(), W = el.clientWidth, H = el.clientHeight, ada = [], out = [];
    const L = this.urut || (this.urut = App.D.st.map(s => [s, App.st[s[0]].m + (/Kota|Gambir|Tawang|Bandung$|Yogyakarta|Kertapati|Medan|Padang$|Malang$|Jember|Merak|Tarahan|Pasarturi|Cirebon$|Purwokerto|Solobalapan|Madiun/.test(s[1]) ? 1e6 : 0)]).sort((a, b) => b[1] - a[1]));
    const maks = z < 6 ? 12 : z < 8 ? 30 : 70;
    for (const [s] of L) {
      if (out.length >= maks) break; const p = m.project([s[3], s[4]]); if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) continue;
      const w = s[1].length * 7 + 10, b = [p.x + 6, p.y - 9, p.x + 6 + w, p.y + 9]; if (ada.some(a => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])) continue;
      ada.push(b); out.push(`<span style="transform:translate(${b[0].toFixed()}px,${b[1].toFixed()}px)">${esc(s[1])}</span>`);
    }
    el.innerHTML = out.join('');
  }
};
