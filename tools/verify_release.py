#!/usr/bin/env python3
"""Verify files against a trusted SHA256SUMS; --refresh after reviewed changes.
This is not a signature and does not authenticate remote dependencies.
"""
from pathlib import Path
import argparse, base64, hashlib, re, sys
ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'SHA256SUMS'

def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def included():
    return sorted(p for p in ROOT.rglob('*') if p.is_file() and p != MANIFEST and not any(part in ('.git','__pycache__','.pytest_cache') for part in p.relative_to(ROOT).parts) and p.suffix != '.pyc')

def sri(path): return 'sha384-'+base64.b64encode(hashlib.sha384(path.read_bytes()).digest()).decode('ascii')
def update_sri():
    p=ROOT/'index.html'; h=p.read_text(encoding='utf-8')
    for tag, attr, src in [('link','href','assets/workbench.css'),('link','href','assets/workspace.css'),('script','src','assets/app.mjs')]:
        pattern=rf'<{tag}\b[^>]*\b{attr}="{re.escape(src)}"[^>]*>'
        def replace(m):
            v=re.sub(r'\s+integrity="[^"]*"','',m.group(0)); return v[:-1]+' integrity="'+sri(ROOT/src)+'">'
        h,n=re.subn(pattern,replace,h); assert n==1,src
    p.write_text(h,encoding='utf-8')

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--refresh',action='store_true');args=parser.parse_args()
    if args.refresh:
        update_sri()
        MANIFEST.write_text(''.join(f'{sha(p)}  {p.relative_to(ROOT).as_posix()}\n' for p in included()),encoding='utf-8')
    expected={}
    for line in MANIFEST.read_text(encoding='utf-8').splitlines():
        m=re.fullmatch(r'([a-f0-9]{64})  (.+)',line)
        if not m or m[2] in expected: raise SystemExit('Manifesto non valido')
        expected[m[2]]=m[1]
    actual={p.relative_to(ROOT).as_posix():sha(p) for p in included()}
    if actual!=expected:
        for k in sorted(actual.keys()|expected.keys()):
            if actual.get(k)!=expected.get(k): print('DIFFERENZA:',k,file=sys.stderr)
        return 1
    html=(ROOT/'index.html').read_text(encoding='utf-8')
    for src in ('assets/workbench.css','assets/workspace.css','assets/app.mjs'):
        if f'integrity="{sri(ROOT/src)}"' not in html: print('SRI non coerente:',src,file=sys.stderr); return 1
    print(f'PASS: SHA-256 di {len(actual)} file e SRI di 3 risorse locali coerenti')
    return 0
if __name__=='__main__': sys.exit(main())
