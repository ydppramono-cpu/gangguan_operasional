"""Buku Daftar Waktu GAPEKA 2026 Divre I, II, III-IV: jadwal per stasiun dari lapisan teks PDF (pdftotext -layout).
Pakai: python3 -I tools/gapeka2026/parse_dw_sumatera.py <folder berisi dw5.txt dw6.txt dw7.txt> <keluaran.csv>
"Ls" = langsung, "Berh"/"Sb" = berhenti sebentar tanpa jam. Menggantikan hasil OCR lama (parse_dw_ocr.py) untuk Sumatera."""
import os,sys,csv
import re,json,collections as C
BK={'dw5':'DW KA Divre I Sumut 2026','dw6':'DW KA Divre II Sumbar 2026','dw7':'DW KA Divre III-IV Sumsel 2026'}
T=r'(\d\d:\d\d:\d\d|Ls|Berh|Sb|-)'
ROW=re.compile(r'^\s*(\d{1,3})\s+(.+?)\s*\(([A-Z0-9 .]+?)\)\s+(\d{1,3}|-)\s+'+T+r'\s+'+T+r'\s*(.*)$')
def baca(d='.'):
    out=C.OrderedDict();sisa=[]
    for f in BK:
        cur=None
        for ln in open(os.path.join(d,f+'.txt'),encoding='utf-8').read().replace('\f','\n').split('\n'):
            m=re.match(r'^\s*KA\s+(\S+(?:\s*-\s*\S+)*?)\s*\((.+)\)\s*Relasi\s+(.+?)\s*$',ln)
            if m and not re.match(r'^\s{8,}',ln):
                k=re.sub(r'\s','',m[1]);cur=(k,m[2],re.sub(r'\s*-\s*','-',m[3]));
                if k in out and out[k]['r']: sisa.append(('KA berulang',k,f))
                out.setdefault(k,dict(nama=m[2],rel=cur[2],buku=BK[f],r=[]));continue
            m=ROW.match(ln)
            if m and cur:
                out[cur[0]]['r'].append(dict(urut=int(m[1]),nama=m[2].strip(),kode=m[3].replace(' ',''),v=m[4],dtg=m[5],brk=m[6],ket=m[7].strip()));continue
            m=re.match(r'^\s*([19])\s+(\d+|-)\s+'+T+r'\s+'+T+r'\s*(.*)$',ln)
            if m and cur and f=='dw6' and cur[0][:2] in('B2','B3'):
                out[cur[0]]['r'].append(dict(urut=int(m[1]),nama='Bandara Internasional Minangkabau',kode='BIM',v=m[2],dtg=m[3],brk=m[4],ket=m[5].strip()));continue
            if cur and re.search(r'\d\d:\d\d:\d\d',ln): sisa.append((f,cur[0],ln.strip()[:120]))
    return out,sisa
if __name__=='__main__':
    o,s=baca(sys.argv[1]); m=lambda t:int(t[:2])*60+int(t[3:5]); salah=len(s)
    for k,x in o.items():
        if [r['urut'] for r in x['r']]!=list(range(1,len(x['r'])+1)) and 'Sumbar' not in x['buku']: salah+=1; print('urutan',k)
        a=None
        for r in x['r']:
            for t in (r['dtg'],r['brk']):
                if t[0].isdigit():
                    if a is not None and (m(t)-a)%1440>720: salah+=1; print('jam mundur',k,r['kode'],t)
                    a=m(t)
    with open(sys.argv[2],'w',newline='',encoding='utf-8') as f:
        w=csv.writer(f); w.writerow('no_ka,nama_ka,relasi,urut,kode_stasiun,nama_stasiun,vmax_kmj,datang,berangkat,keterangan,sumber_buku'.split(','))
        for k,x in o.items():
            for r in x['r']: w.writerow([k,x['nama'],x['rel'],r['urut'],r['kode'],r['nama'],r['v'],r['dtg'],r['brk'],r['ket'],x['buku']])
    print(len(o),'KA',sum(len(x['r']) for x in o.values()),'baris, masalah',salah); sys.exit(1 if salah else 0)
