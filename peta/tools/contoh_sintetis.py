"""contoh_sintetis.py — data contoh untuk repo publik (uji lokal, emulator, pengembang).

- Prasarana: subset Basis Data Prasarana untuk blok Jakarta Kota–Bogor–Sukabumi (I-3-S2) dan Sukabumi–Padalarang
  (II-2-S1); data GAPEKA ini sejenis seed GAPEKA yang sudah ada di repo.
- THI dan kejadian: SINTETIS (acak, benih tetap), tidak menggambarkan kondisi nyata. Paket diberi tanda contoh=True.

Pemakaian:
  python3 -I peta/tools/xlsx_ke_tab.py prasarana.xlsx peta/data/contoh_tab.json --blok I-3-S2,II-2-S1
  python3 -I peta/tools/contoh_sintetis.py
  node peta/tools/bangun_paket.js --tab peta/data/contoh_tab.json --thi peta/data/contoh_thi.json \
       --gangguan peta/data/contoh_gangguan.json --keluar peta/data/contoh_paket.json
"""
import json, os, random

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'peta/data')
SKEMA = json.load(open(os.path.join(ROOT, 'db/schema/sumber_tabel.json'), encoding='utf-8'))
H = {t['name']: t['headers'] for t in SKEMA['tables']}


def main():
    rnd = random.Random(20261219)
    tab = json.load(open(os.path.join(DATA, 'contoh_tab.json'), encoding='utf-8'))
    hp = tab['petak'][0]
    petak = [dict(zip(hp, r)) for r in tab['petak'][1:]]
    petak = [p for p in petak if p['dari_stasiun'] and p['ke_stasiun'] and p['dari_stasiun'] != p['ke_stasiun']
             and (p['km_ke'] or 0) > (p['km_dari'] or 0)]
    thi = [H['thi']]
    for p in petak:
        for jalur in (['HU', 'HI'] if rnd.random() < 0.4 else ['TG']):
            r = {h: '' for h in H['thi']}
            hi = round(rnd.uniform(30, 98), 1)
            r.update({'Wilayah': p['wilayah'].split(' ')[0] + ' ' + p['wilayah'].split(' ')[1], 'Periode': '2026-11',
                      'Bulan': 'November 2026', 'Tingkat': 'Petak', 'Unit': p['dari_stasiun'] + '-' + p['ke_stasiun'] + ' ' + jalur,
                      'Healthy Index': hi, 'Condition Index': round(min(100, hi + rnd.uniform(0, 20)), 1),
                      'Maintenance Index': round(rnd.uniform(0, 100), 1),
                      'Konstruksi - Badan Jalan dan Lereng (50%)': rnd.choice([100, 100, 100, 66.7]),
                      'Konstruksi - Drainase (30%)': rnd.choice([100, 100, 66.7, 33.3, 0]),
                      'Konstruksi - Lingkungan (20%)': rnd.choice([100, 66.7, 85.6]),
                      'Panjang Petak Jalan (mSp)': round((p['jarak_km'] or 1) * 1000), 'Kode UPT JR': '1.' + str(rnd.randint(17, 19)),
                      'Grade Healthy Index': 'contoh'})
            thi.append([r[h] for h in H['thi']])
    sub = [('Alam', 'Alam - Longsor'), ('Alam', 'Alam - Roda selip akibat hujan'), ('Jalan Rel & Jembatan', 'Jalan Rel - Rel patah'),
           ('Sarana', 'Lokomotif - Gangguan Sistem Angin'), ('Anak Perusahaan & Eksternal', 'Eksternal - Ka tertemper orang'),
           ('Pengendalian', 'Pengendalian - Persilangan')]
    gg = [H['gangguan_induk']]
    for i in range(60):
        p = rnd.choice(petak)
        kat, s = rnd.choice(sub)
        km = rnd.uniform(p['km_dari'], p['km_ke'])
        hari = 46000 + rnd.randint(0, 340)
        r = {h: '' for h in H['gangguan_induk']}
        r.update({'Tanggal kejadian': hari, 'Kategori gangguan': kat, 'Subgangguan': s, 'Wilayah kejadian': 'Daop 1',
                  'Judul gangguan': 'Contoh ' + s.split(' - ')[1].lower(),
                  'Petak jalan': p['dari_stasiun'] + '-' + p['ke_stasiun'] if rnd.random() < 0.8 else '',
                  'Stasiun': p['dari_stasiun'] if rnd.random() < 0.3 else '',
                  'Kilometer': '%d+%03d' % (int(km), round((km - int(km)) * 1000)) if rnd.random() < 0.6 else '',
                  'Total Andil Kelka (menit)': rnd.choice([0, 3, 5, 12, 29, 45, 88, 160]),
                  'Keterangan kejadian': 'Data contoh sintetis untuk uji tampilan.'})
        gg.append([r[h] for h in H['gangguan_induk']])
    json.dump(thi, open(os.path.join(DATA, 'contoh_thi.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(gg, open(os.path.join(DATA, 'contoh_gangguan.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('thi', len(thi) - 1, 'gangguan', len(gg) - 1)


if __name__ == '__main__':
    main()
