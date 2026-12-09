"""Satu sumber kode (keputusan pemilik 9 Des 2026): paket tempel hanya boleh dibangun dari kode yang sama dengan GitHub.

Dijalankan otomatis oleh tools/pack.py sebelum membangun dist/. Gagal (kode 1) bila:
  1. kode lokal TERTINGGAL dari origin/main (ada commit sesi lain yang belum ditarik) -> `git pull --rebase` dulu;
  2. src/ atau tools/ punya perubahan yang belum di-commit -> commit + push dulu (paket = isi commit);
  3. commit lokal belum di-push ke origin/main;
  4. CONFIG.APP_VERSION tidak sama dengan package.json, atau tidak lebih besar dari versi terpasang terakhir
     (tools/versi_terpasang.txt, diperbarui setiap rilis).
Darurat saja (mis. tanpa jaringan): PACK_PAKSA=1 python3 tools/pack.py dist — tetap tercatat sebagai peringatan.
"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git(*a):
    return subprocess.run(('git',) + a, cwd=ROOT, capture_output=True, text=True)


def ver(s):
    return tuple(int(x) for x in s.split('.'))


def cek():
    salah = []
    if git('fetch', '-q', 'origin', 'main').returncode != 0:
        salah.append('tidak dapat menghubungi GitHub (git fetch origin main gagal)')
    else:
        if git('merge-base', '--is-ancestor', 'origin/main', 'HEAD').returncode != 0:
            salah.append('kode lokal TERTINGGAL dari GitHub (origin/main punya commit yang belum ada di sini) -> git pull --rebase')
        elif git('rev-list', '--count', 'origin/main..HEAD').stdout.strip() != '0':
            salah.append('ada commit lokal yang belum di-push ke GitHub -> git push origin main')
    kotor = git('status', '--porcelain', '--', 'src', 'tools', 'package.json').stdout.strip()
    if kotor:
        salah.append('perubahan belum di-commit:\n    ' + kotor.replace('\n', '\n    '))
    cfg = open(os.path.join(ROOT, 'src', '00_Config.gs'), encoding='utf-8').read()
    v_app = re.search(r"APP_VERSION:\s*'([\d.]+)'", cfg).group(1)
    v_pkg = json.load(open(os.path.join(ROOT, 'package.json')))['version']
    if v_app != v_pkg:
        salah.append('APP_VERSION %s berbeda dengan package.json %s' % (v_app, v_pkg))
    p = os.path.join(ROOT, 'tools', 'versi_terpasang.txt')
    v_ter = open(p).read().strip() if os.path.exists(p) else '0.0.0'
    if ver(v_app) <= ver(v_ter):
        salah.append('APP_VERSION %s tidak lebih besar dari versi terpasang terakhir %s (tools/versi_terpasang.txt)' % (v_app, v_ter))
    return v_app, salah


if __name__ == '__main__':
    v, salah = cek()
    if salah:
        print('CEK SUMBER GAGAL — paket tempel tidak dibangun:\n  - ' + '\n  - '.join(salah))
        sys.exit(1)
    print('Cek sumber OK: v%s = isi GitHub origin/main' % v)
