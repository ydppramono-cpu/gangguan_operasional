"""siapkan_geometri.py — bangkitkan peta/src/10_SeedGeometri.gs (jangan disunting tangan).

Isi seed (semua data terbuka, boleh masuk repo publik):
- jalur  : seluruh rel OSM (db/csv/peta_jalur_osm.csv) + tanda listrik. © kontributor OpenStreetMap, ODbL 1.0.
- petak  : geometri petak A-B (db/csv/peta_petak_geometri.csv), turunan rel OSM yang sama.
- stasiun: koordinat + elevasi stasiun (db/csv/master_stasiun.csv, kolom lat/lon/elevasi_m).
- wilayah: batas kabupaten/kota Indonesia (geoBoundaries gbOpen IDN ADM2, sumber BPS/OCHA, CC BY 3.0 IGO),
           disederhanakan ±0,005° (±550 m). Dipakai sebagai lapisan batas wilayah dan latar darat cadangan.

Koordinat disimpan sebagai bilangan bulat (×1e5 untuk rel/petak, ×1e3 untuk wilayah) dengan selisih berurutan
agar seed kecil; dekoder ada di 01_Model.gs (Model.dekode).

Pemakaian:
  python3 -I peta/tools/siapkan_geometri.py [geoBoundaries-IDN-ADM2_simplified.geojson]
  (tanpa argumen: unduh berkas geoBoundaries ke .scratch/). Butuh shapely.
"""
import csv, json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CSV = os.path.join(ROOT, 'db/csv')
OUT = os.path.join(ROOT, 'peta/src/10_SeedGeometri.gs')
ADM_URL = ('https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/'
           'gbOpen/IDN/ADM2/geoBoundaries-IDN-ADM2_simplified.geojson')


def wkt_line(w):
    m = re.search(r'LINESTRING\s*\((.*)\)', w)
    return [tuple(map(float, p.split())) for p in m.group(1).split(',')] if m else []


def enc(pts, sc):
    out, px, py = [], 0, 0
    for x, y in pts:
        ix, iy = round(x * sc), round(y * sc)
        out += [ix - px, iy - py]
        px, py = ix, iy
    return out


def main():
    from shapely.geometry import shape, mapping
    jalur = []
    with open(os.path.join(CSV, 'peta_jalur_osm.csv'), encoding='utf-8') as f:
        for r in csv.DictReader(f):
            p = wkt_line(r['wkt'])
            if len(p) > 1:
                jalur.append([1 if r['listrik'] == '1' else 0, r['nama_lintas_osm'] or '', enc(p, 1e5)])
    petak = {}
    with open(os.path.join(CSV, 'peta_petak_geometri.csv'), encoding='utf-8') as f:
        for r in csv.DictReader(f):
            p = wkt_line(r['wkt'])
            if len(p) > 1:
                petak[r['petak']] = enc(p, 1e5)
    stasiun = {}
    with open(os.path.join(CSV, 'master_stasiun.csv'), encoding='utf-8') as f:
        for r in csv.DictReader(f):
            if r['lat'] and r['lon']:
                el = round(float(r['elevasi_m'])) if r['elevasi_m'] else None
                stasiun[r['kode_stasiun']] = [round(float(r['lat']), 5), round(float(r['lon']), 5), el,
                                              r['nama_stasiun'], r['wilayah'], r['kode_upt'], r['nama_resor']]
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.scratch/idn_adm2.geojson')
    if not os.path.exists(src):
        os.makedirs(os.path.dirname(src), exist_ok=True)
        urllib.request.urlretrieve(ADM_URL, src)
    wilayah = []
    for ft in json.load(open(src, encoding='utf-8'))['features']:
        g = shape(ft['geometry']).simplify(0.005, preserve_topology=True)
        polys = [g] if g.geom_type == 'Polygon' else list(g.geoms)
        rings = []
        for p in polys:
            if p.area < 0.0004:      # pulau sangat kecil (< ±5 km²) tidak digambar
                continue
            rings.append(enc(list(p.exterior.coords), 1e3))
        if rings:
            wilayah.append([ft['properties']['shapeName'], rings])
    seed = {
        'versi': 1,
        'lisensi': {
            'jalur': '© kontributor OpenStreetMap, ODbL 1.0',
            'wilayah': 'geoBoundaries IDN ADM2 (sumber BPS, WFP, OCHA ROAP), CC BY 3.0 IGO',
        },
        'skala': {'jalur': 1e5, 'petak': 1e5, 'wilayah': 1e3},
        'jalur': jalur, 'petak': petak, 'stasiun': stasiun, 'wilayah': wilayah,
    }
    body = json.dumps(seed, ensure_ascii=False, separators=(',', ':'))
    head = ('/**\n * 10_SeedGeometri.gs — geometri rel, petak, koordinat stasiun, batas kabupaten/kota (dibangkitkan).\n'
            ' * Jangan disunting tangan: jalankan python3 -I peta/tools/siapkan_geometri.py.\n'
            ' * Rel & petak: © kontributor OpenStreetMap, ODbL 1.0. Batas wilayah: geoBoundaries (BPS/OCHA), CC BY 3.0 IGO.\n */\n')
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(head + 'var SEED_GEOMETRI = ' + body + ';\n')
    print('jalur', len(jalur), 'petak', len(petak), 'stasiun', len(stasiun), 'wilayah', len(wilayah),
          'ukuran', round(len(body) / 1024), 'KB')


if __name__ == '__main__':
    main()
