#!/usr/bin/env python3
"""Verify or restore the bundled webR release from an independently verified distribution."""
import argparse
import hashlib
import re
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'vendor' / 'webr'
MANIFEST = 'VERIFIED_SHA256SUMS'

def hashes(folder, exclude_manifest=False):
    entries = {}
    for path in folder.rglob('*'):
        if path.is_symlink():
            raise ValueError(f'Collegamento simbolico inatteso: {path}')
        name = path.relative_to(folder).as_posix()
        if path.is_file() and not (exclude_manifest and name == MANIFEST):
            entries[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    return entries

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dist', type=Path, help='Distribuzione originale estratta di webR 0.6.0')
    parser.add_argument('hashes', type=Path, help='Manifesto SHA-256 fidato dei file upstream')
    args = parser.parse_args()
    manifest_text = args.hashes.read_text(encoding='utf-8')
    expected = {}
    for line in manifest_text.splitlines():
        match = re.fullmatch(r'([0-9a-f]{64})  (.+)', line)
        if not match or match[2] in expected:
            raise SystemExit('Manifesto non valido')
        expected[match[2]] = match[1]
    if not {'webr.mjs', 'R.js', 'R.wasm', 'webr-worker.js'} <= expected.keys() or hashes(args.dist) != expected:
        raise SystemExit('Distribuzione incompleta o diversa dal manifesto')
    if TARGET.exists():
        if hashes(TARGET, exclude_manifest=True) != expected or (TARGET / MANIFEST).read_text() != manifest_text:
            raise SystemExit('Il runtime presente differisce dalla distribuzione indicata.')
    else:
        TARGET.parent.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=TARGET.parent) as temporary:
            stage = Path(temporary) / 'webr'
            shutil.copytree(args.dist, stage)
            (stage / MANIFEST).write_text(manifest_text, encoding='utf-8')
            stage.rename(TARGET)
    print('Runtime webR 0.6.0 verificato. Controllare la release con tools/verify_release.py.')

if __name__ == '__main__':
    main()
