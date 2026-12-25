/* dasar.js: peta dasar terbuka tanpa kunci. OpenFreeMap (vektor, data OpenStreetMap), Mapterhorn (relief), Sentinel-2 2016 (CC BY 4.0).
   Lapisan dasar diberi awalan "b-" dan selalu berada di bawah lapisan data. Bila server tidak terjangkau, daratan bawaan aplikasi dipakai. */
const Dasar = {
  J: [['standar', 'Standar', 'Terang atau gelap, bersih'], ['jalan', 'Jalan', 'Jalan, bangunan, nama tempat'], ['relief', 'Relief', 'Bukit dan lereng'], ['satelit', 'Satelit', 'Citra Sentinel-2, 2016']],
  OFM: 'https://tiles.openfreemap.org/styles/', pilih: 'standar', gaya: {}, dem: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
  hidup: () => !!window.google?.script?.run,
  async ambilGaya(n) { return this.gaya[n] ||= await fetch(this.OFM + n).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); },
  gelap: () => document.documentElement.dataset.mode === 'dark',
  async pasang(j = this.pilih) {
    const m = App.map; this.pilih = j; this.tombol(); if (!m || !Peta.siap || !this.hidup()) return;
    const gl = this.gelap(), n = j === 'jalan' && !gl ? 'liberty' : gl && j !== 'satelit' ? 'dark' : 'positron', tanda = this.urutan = (this.urutan || 0) + 1; let g;
    try { g = await this.ambilGaya(n); } catch { delete this.gaya[n]; this.pesan('Peta dasar tidak terjangkau. Daratan sederhana dipakai, lapisan rel dan data tetap lengkap.'); return; }
    if (tanda !== this.urutan) return;
    m.getStyle().layers.filter(l => l.id.startsWith('b-')).forEach(l => m.removeLayer(l.id));
    Object.entries(g.sources).forEach(([k, s]) => { if (!m.getSource('b-' + k)) m.addSource('b-' + k, s); });
    if (g.sprite && this.sprit !== g.sprite) { m.setSprite(g.sprite); this.sprit = g.sprite; }
    const taruh = l => { try { m.addLayer(l, 'rel'); } catch (e) { console.warn('lapisan dasar', l.id, e.message); } };
    if (j === 'satelit') { if (!m.getSource('b-s2')) m.addSource('b-s2', { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14, attribution: '<a href="https://cloudless.eox.at">EOxCloudless</a> oleh EOX (data Copernicus Sentinel 2016 dan 2017, diubah)' }); taruh({ id: 'b-s2', type: 'raster', source: 'b-s2' }); }
    g.layers.forEach(l => {
      if (j === 'satelit' && l.type !== 'symbol') return; if (/poi|housenumber|oneway|railway/.test(l.id) || (j !== 'jalan' && /highway.*name|name.*highway|shield/.test(l.id))) return;
      /* nama kota ditinggalkan bila sama dengan nama stasiun, dan seluruhnya di peta dasar selain Jalan, supaya label tidak bertumpuk */
      if (l.type === 'symbol' && /city|town/.test(l.id) && j !== 'jalan') return;
      const c = { ...l, id: 'b-' + l.id };
      if (l.type === 'symbol' && l.layout?.['text-field'] && !/highway|road|shield/.test(l.id)) { const nm = ['coalesce', ['get', 'name:latin'], ['get', 'name']]; c.layout = { ...l.layout, 'text-field': nm }; if (/^(label|place)_/.test(l.id) && (!l.filter || typeof l.filter[1] !== 'string')) c.filter = ['all', ...(l.filter ? [l.filter] : []), ['!', ['in', nm, ['literal', this.nst ||= [...new Set(App.D.st.map(s => s[1]))]]]]]; } if (l.source) c.source = 'b-' + l.source; taruh(c);
      if (j === 'relief' && /^water$/.test(l.id)) this.relief(taruh, gl);
    });
    /* rel OpenStreetMap dari ubin vektor yang sama: seluruh jalur, termasuk jalur emplasemen */
    taruh({ id: 'b-relosm', type: 'line', source: 'b-openmaptiles', 'source-layer': 'transportation', minzoom: 9, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': j === 'satelit' ? '#ffe08a' : css('--mut'), 'line-width': ['interpolate', ['linear'], ['zoom'], 9, .7, 14, 1.6, 18, 3] } });
    ['darat', 'laut'].forEach(k => m.setLayoutProperty(k, 'visibility', 'none')); this.tigaD(this.d3); this.pesan('');
  },
  sumberDem(k) { const m = App.map; if (!m.getSource(k)) m.addSource(k, { type: 'raster-dem', tiles: [this.dem], encoding: 'terrarium', tileSize: 512, maxzoom: 12, attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>' }); },
  relief(taruh, gl) { this.sumberDem('b-dem'); taruh({ id: 'b-relief', type: 'hillshade', source: 'b-dem', paint: { 'hillshade-exaggeration': .55, 'hillshade-shadow-color': gl ? '#000' : '#5b6472', 'hillshade-highlight-color': gl ? '#39445a' : '#fff', 'hillshade-accent-color': gl ? '#11151d' : '#8b95a3' } }); },
  /** Medan 3D: kamera miring di atas ketinggian asli, dilebihkan 1,4 kali supaya lereng terbaca. */
  tigaD(y) { const m = App.map, b = $('#b3d'); this.d3 = y; b?.setAttribute('aria-pressed', !!y); if (!m || !Peta.siap || !this.hidup()) return; if (y) this.sumberDem('dem3d'); try { m.setTerrain(y ? { source: 'dem3d', exaggeration: 1.4 } : null); } catch (e) { console.warn(e); } if (y) { m.dragRotate.enable(); m.touchZoomRotate.enableRotation(); } else { m.dragRotate.disable(); m.touchZoomRotate.disableRotation(); } },
  miring(y) { this.tigaD(y); App.map?.easeTo({ pitch: y ? 58 : 0, bearing: y ? -18 : 0, duration: 900 * gerak() }); },
  pesan(t) { const s = $('#sdasar'); if (s) s.textContent = t; },
  tombol() { $$('[data-dasar]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dasar === this.pilih)); }
};
