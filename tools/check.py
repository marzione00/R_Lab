#!/usr/bin/env python3
"""Run release checks; --browser also requires the local Chromium integration suites."""
from pathlib import Path
import argparse
import os
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(command, env=None):
    print('CHECK:', ' '.join(map(str, command)), flush=True)
    subprocess.run(command, cwd=ROOT, env=env, check=True)


def browser_environment():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as error:
        raise RuntimeError('Installare tests/requirements.txt e Chromium prima dei test browser.') from error
    for tool in ('openssl', 'pdftotext'):
        if not shutil.which(tool):
            raise RuntimeError(f'Requisito browser mancante: {tool}')
    with sync_playwright() as playwright:
        candidates = [os.environ['CHROMIUM']] if os.environ.get('CHROMIUM') else [
            playwright.chromium.executable_path, shutil.which('chromium'),
        ]
    for candidate in filter(None, candidates):
        try:
            probe = subprocess.run([candidate, '--version'], capture_output=True, timeout=15, check=True)
        except (OSError, subprocess.SubprocessError):
            continue
        print(probe.stdout.decode(errors='replace').strip(), flush=True)
        return {**os.environ, 'CHROMIUM': candidate}
    raise RuntimeError('Chromium non disponibile: python -m playwright install chromium oppure impostare CHROMIUM a un eseguibile funzionante. Nessuna suite browser è stata superata.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', action='store_true', help='Richiede anche tutte le quattro suite Chromium locali; un requisito mancante è un errore.')
    args = parser.parse_args()
    try:
        node = shutil.which('node')
        if not node:
            raise RuntimeError('Node.js non disponibile.')
        run([node, '--test', *[str(p.relative_to(ROOT)) for p in sorted((ROOT / 'tests').glob('*.test.mjs'))]])
        run([sys.executable, 'tools/verify_release.py'])
        if args.browser:
            env = browser_environment()
            for script in ('browser.test.py', 'runtime.test.py', 'project_restore.test.py', 'ui_regressions.py'):
                run([sys.executable, 'tests/' + script], env=env)
        print('PASS: verifiche richieste completate.' if args.browser else 'PASS: verifiche Node e integrità completate. Test browser non richiesti; usare --browser.', flush=True)
        return 0
    except (RuntimeError, subprocess.CalledProcessError) as error:
        print('FAIL:', error, file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
