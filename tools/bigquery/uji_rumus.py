"""Uji lokal db/bigquery/40_rumus.sql tanpa BigQuery: tabel kai_snap.* dimuat ke DuckDB dari CSV, SQL diterjemahkan sqlglot.

Pemakaian:  python3 -I tools/bigquery/uji_rumus.py <folder_csv> <folder_hasil>
  <folder_csv>/<tabel>.csv  = salinan tab sumber dengan baris judul asli (nama tabel = sumber_tabel.json, mis. bb_real_pranopka.csv).
  Tabel yang tidak ada CSV-nya dilewati, demikian pula rumus yang memakainya.
Tipe kolom mengikuti view kai.* (angka = kai.num, tanggal = kai.tgl, teks kosong = NULL), jadi hasil setara dengan kai_snap.
Hasil tiap rumus ditulis ke <folder_hasil>/<tabel>.csv untuk dibandingkan dengan mesin web app
(tests/server/banding_rumus.js). Data asli tidak boleh masuk repo: simpan kedua folder di luar repo.
Butuh: pip install duckdb sqlglot.
"""
import csv, json, os, re, sys
import duckdb, sqlglot

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
S = json.load(open(os.path.join(ROOT, 'db/schema/sumber_tabel.json'), encoding='utf-8'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))


def snake(h):
    import unicodedata
    h = unicodedata.normalize('NFKD', h).encode('ascii', 'ignore').decode()
    h = h.replace('%', 'pct ').replace('(Rp)', 'rp').replace('&', 'dan')
    h = re.sub(r'[^0-9A-Za-z]+', '_', h).strip('_').lower()
    return ('c_' + h if re.match(r'^\d', h) else h) or 'kolom'


def num(v):
    s = re.sub(r'\s', '', str(v or ''))
    if not s: return None
    if re.match(r'^-?\d{1,3}(\.\d{3})+(,\d+)?$', s): s = s.replace('.', '').replace(',', '.')   # 1.234,5
    elif re.match(r'^-?\d+,\d+$', s): s = s.replace(',', '.')
    try: return float(s)
    except ValueError: return None


BULAN = {m: i + 1 for i, m in enumerate('jan feb mar apr mei jun jul agu sep okt nov des'.split())}
def tgl(v):
    s = str(v or '').strip()
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', s)
    if m: return '%s-%s-%s' % m.groups()
    m = re.match(r'^(\d{1,2})/(\d{1,2})/(\d{4})', s)
    if m: return '%s-%02d-%02d' % (m.group(3), int(m.group(2)), int(m.group(1)))
    if re.match(r'^\d{5}(\.0+)?$', s):
        import datetime; return str(datetime.date(1899, 12, 30) + datetime.timedelta(days=int(float(s))))
    return None


con = duckdb.connect()
con.execute('CREATE SCHEMA kai_snap; CREATE SCHEMA kai_agg;')
ada = set()
for t in S['tables']:
    f = os.path.join(SRC, t['name'] + '.csv')
    if not os.path.exists(f): continue
    rows = list(csv.reader(open(f, encoding='utf-8')))
    head, body = rows[0], rows[1:]
    idx = {h: i for i, h in enumerate(head)}
    cols, seen = [], {}
    for h in t['headers']:
        c = snake(h); n = seen.get(c, 0); seen[c] = n + 1
        cols.append((c + ('_%d' % (n + 1) if n else ''), h, 'N' if h in t.get('num', []) else 'D' if h in t.get('date', []) else 'S'))
    ddl = ', '.join('%s %s' % (c, {'N': 'DOUBLE', 'D': 'DATE', 'S': 'VARCHAR'}[k]) for c, _, k in cols)
    con.execute('CREATE TABLE kai_snap.%s (%s)' % (t['name'], ddl))
    data = []
    for r in body:
        rec = []
        for c, h, k in cols:
            v = r[idx[h]] if h in idx and idx[h] < len(r) else ''
            rec.append(num(v) if k == 'N' else tgl(v) if k == 'D' else (v.strip() or None))
        if any(x is not None for x in rec[:3]): data.append(rec)
    con.executemany('INSERT INTO kai_snap.%s VALUES (%s)' % (t['name'], ','.join('?' * len(cols))), data)
    ada.add(t['name']); print('muat', t['name'], len(data))

sql = open(os.path.join(ROOT, 'db/bigquery/40_rumus.sql'), encoding='utf-8').read()
body = '\n'.join(l for l in sql.splitlines() if not l.lstrip().startswith('--')).replace('${PROJECT}.', '')
for st in [x.strip() for x in re.split(r';\s*\n', body) if x.strip()]:
    name = re.search(r'kai_agg\.([a-z0-9_]+)`', st).group(1)
    perlu = set(re.findall(r'kai_snap\.([a-z0-9_]+)', st))
    agg = set(re.findall(r'kai_agg\.([a-z0-9_]+)', st)) - {name}
    if not perlu <= ada or any(not os.path.exists(os.path.join(OUT, a + '.csv')) for a in agg):
        print('lewati', name, sorted(perlu - ada)); continue
    st = re.sub(r'OPTIONS\(description=".*?"\)\s*AS', 'AS', st, flags=re.S)
    q = sqlglot.transpile(st, read='bigquery', write='duckdb')[0]
    q = re.sub(r'ARRAY_AGG\((.*?) ORDER BY ([^()]*?) LIMIT 1\)\[1\]', r'(ARRAY_AGG(\1 ORDER BY \2))[1]', q)   # DuckDB: tanpa LIMIT di agregat
    con.execute(q)
    n = con.execute('SELECT COUNT(*) FROM kai_agg.%s' % name).fetchone()[0]
    con.execute("COPY kai_agg.%s TO '%s' (HEADER)" % (name, os.path.join(OUT, name + '.csv')))
    print('rumus', name, n, 'baris')
