"""
normalisasi_css.py — petakan nilai px lepas ke token desain (v3.28, sistem 4-pt).

Dipakai: python3 -I tools/desain/normalisasi_css.py [--cek]
  tanpa argumen : tulis ulang src/Css.App.html + style="" di src/View.*.html, src/Part.*.html
  --cek         : hanya laporkan nilai yang belum memakai token (gagal bila ada); dipanggil npm run check

Token (src/Css.Tokens.html):
  spasi  --sp-0 2 · --sp-1 4 · --sp-2 8 · --sp-3 12 · --sp-4 16 · --sp-5 24 · --sp-6 32 · --sp-7 48
  huruf  --fs-xs 12 · --fs-sm 13 · --fs-md 14 · --fs-lg 16 · --fs-xl 20 · --fs-2xl 28 (+ --fs-kpi clamp)
  radius --r-sm 4 · --r-md 8 · --r-lg 12 (+ 999px pil, 50% bulat)
Idempoten: nilai yang sudah var(...) dibiarkan.
"""
import re, sys, glob, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SP = {0: '0', 1: '1px', 2: 'var(--sp-0)', 3: 'var(--sp-1)', 4: 'var(--sp-1)', 5: 'var(--sp-1)', 6: 'var(--sp-2)', 7: 'var(--sp-2)', 8: 'var(--sp-2)',
      9: 'var(--sp-2)', 10: 'var(--sp-3)', 11: 'var(--sp-3)', 12: 'var(--sp-3)', 13: 'var(--sp-3)', 14: 'var(--sp-4)', 15: 'var(--sp-4)',
      16: 'var(--sp-4)', 17: 'var(--sp-4)', 18: 'var(--sp-4)', 19: 'var(--sp-5)', 20: 'var(--sp-5)', 21: 'var(--sp-5)', 22: 'var(--sp-5)',
      24: 'var(--sp-5)', 26: 'var(--sp-6)', 28: 'var(--sp-6)', 30: 'var(--sp-6)', 32: 'var(--sp-6)', 36: 'var(--sp-7)', 40: 'var(--sp-7)', 48: 'var(--sp-7)'}
def fs(v):
    if v <= 12.5: return 'var(--fs-xs)'
    if v <= 13.5: return 'var(--fs-sm)'
    if v <= 15: return 'var(--fs-md)'
    if v <= 18: return 'var(--fs-lg)'
    if v <= 23: return 'var(--fs-xl)'
    return 'var(--fs-2xl)'
def rad(v):
    if v <= 5: return 'var(--r-sm)'
    if v <= 10: return 'var(--r-md)'
    return 'var(--r-lg)'

NUM = re.compile(r'(?<![\w.#-])(-?)(\d+(?:\.\d+)?)px\b')
def map_sp(val):
    def f(m):
        n = float(m.group(2))
        if n != int(n) or int(n) not in SP: return m.group(0)
        t = SP[int(n)]
        if m.group(1): return '0' if t == '0' else ('-1px' if t == '1px' else 'calc(-1 * ' + t + ')')
        return t
    return NUM.sub(f, val)
def map_one(val, fn):
    m = re.fullmatch(r'\s*(\d+(?:\.\d+)?)px\s*', val)
    return (' ' if val.startswith(' ') else '') + fn(float(m.group(1))) if m else val
def map_rad(val):
    return NUM.sub(lambda m: rad(float(m.group(2))) if not m.group(1) else m.group(0), val)

DECL = re.compile(r'(?<![-\w])(padding(?:-(?:top|right|bottom|left|inline|block))?|margin(?:-(?:top|right|bottom|left|inline|block))?|gap|row-gap|column-gap|font-size|border-radius)(\s*:\s*)([^;}"\']+)')
def fix(text):
    def f(m):
        p, sep, v = m.group(1), m.group(2), m.group(3)
        if 'clamp(' in v or 'calc(' in v: return m.group(0)
        if p == 'font-size': nv = map_one(v, fs)
        elif p == 'border-radius': nv = map_rad(v)
        else: nv = map_sp(v)
        return p + sep + nv
    return DECL.sub(f, text)

def targets():
    out = [os.path.join(ROOT, 'src/Css.App.html')]
    out += sorted(glob.glob(os.path.join(ROOT, 'src/View.*.html')) + glob.glob(os.path.join(ROOT, 'src/Part.*.html')))
    return out

def only_styles(path, text):
    if path.endswith('Css.App.html'): return fix(text)
    # View/Part: hanya isi style="..." dan blok <style>
    text = re.sub(r'style="([^"]*)"', lambda m: 'style="' + fix(m.group(1)) + '"', text)
    return re.sub(r'(<style>)(.*?)(</style>)', lambda m: m.group(1) + fix(m.group(2)) + m.group(3), text, flags=re.S)

def leftovers(path, text):
    seg = text if path.endswith('Css.App.html') else ';'.join(re.findall(r'style="([^"]*)"', text))
    bad = []
    for m in DECL.finditer(seg):
        v = m.group(3)
        if 'clamp(' in v or 'calc(' in v: continue
        for n in NUM.finditer(v):
            x = float(n.group(2))
            if m.group(1) == 'border-radius' and x in (0, 999): continue
            if m.group(1) not in ('font-size', 'border-radius') and x in (0, 1): continue
            bad.append(m.group(0).strip()[:60])
    return bad

if __name__ == '__main__':
    cek = '--cek' in sys.argv
    total = 0
    for p in targets():
        s = open(p, encoding='utf-8').read()
        if cek:
            b = leftovers(p, s)
            if b: print(os.path.relpath(p, ROOT), len(b), b[:4]); total += len(b)
        else:
            n = only_styles(p, s)
            if n != s: open(p, 'w', encoding='utf-8').write(n); print('diperbarui', os.path.relpath(p, ROOT))
    if cek:
        print('nilai px di luar token:', total)
        sys.exit(1 if total else 0)
