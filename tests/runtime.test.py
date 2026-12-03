"""Smoke and lifecycle tests for the shipped app over loopback HTTPS under /Lab_R/.
Requires Python Playwright, Chromium, and OpenSSL. No external packages are downloaded.
"""
import base64
from contextlib import contextmanager
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import ssl
import subprocess
import tempfile
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


class Handler(SimpleHTTPRequestHandler):
    reject_runtime = False

    def log_message(self, *_):
        pass

    def end_headers(self):
        # Keep HTTP cache from hiding removal of files in this test server.
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/Lab_R'))

    def do_GET(self):
        if self.reject_runtime and urlsplit(self.path).path.endswith('/vendor/webr/webr.mjs'):
            self.send_error(503)
            return
        super().do_GET()


@contextmanager
def serve(root):
    with tempfile.TemporaryDirectory() as temp:
        cert = Path(temp) / 'cert.pem'
        key = Path(temp) / 'key.pem'
        subprocess.run([
            'openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
            '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1',
            '-keyout', str(key), '-out', str(cert),
        ], check=True, capture_output=True)
        pub = subprocess.check_output(['openssl', 'x509', '-in', str(cert), '-noout', '-pubkey'])
        der = subprocess.check_output(['openssl', 'pkey', '-pubin', '-outform', 'der'], input=pub)
        pin = base64.b64encode(hashlib.sha256(der).digest()).decode()
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert, key)
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(root))) as server:
            server.socket = tls.wrap_socket(server.socket, server_side=True)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f'https://127.0.0.1:{server.server_port}/Lab_R/', pin
            finally:
                server.shutdown()
                thread.join()


def main():
    root = Path(os.environ.get('LAB_R_ROOT', Path(__file__).resolve().parents[1]))
    with serve(root) as (url, pin), sync_playwright() as playwright:
        executable = os.environ.get('CHROMIUM') or shutil.which('chromium') or playwright.chromium.executable_path
        browser = playwright.chromium.launch(executable_path=executable, args=[
            '--disable-dev-shm-usage', '--ignore-certificate-errors-spki-list=' + pin,
        ])
        context = browser.new_context(viewport={'width': 1440, 'height': 960})
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.on('dialog', lambda dialog: dialog.accept())
        status = page.locator('#status')
        Handler.reject_runtime = True
        page.goto(url)
        expect(status).to_contain_text('Motore R non disponibile', timeout=30000)
        expect(page.locator('#project-backup')).to_be_enabled()
        Handler.reject_runtime = False
        page.locator('#retry').click()
        expect(status).to_contain_text('Sessione R pronta', timeout=120000)
        expect(page.locator('#version')).to_contain_text('R version 4.6.0')
        print('PASS Avvio e nuovo tentativo dopo errore temporaneo del modulo locale', flush=True)
        page.locator('#editor').fill((root / 'tests' / 'smoke.R').read_text(encoding='utf-8'))
        page.locator('#run-all').click()
        expect(page.locator('#console-output .log-stdout').filter(has_text='PASS — R base, lm, CSV, RDS')).to_have_count(1, timeout=60000)
        expect(page.locator('#run-all')).to_be_enabled(timeout=30000)
        assert page.locator('#plot-container canvas').count() > 0
        page.locator('#tab-files').click()
        row = page.locator('#file-list .resource-item').filter(has_text='test-lab-r.csv')
        with page.expect_download() as download:
            row.get_by_role('button', name='↓ Scarica').click()
        assert download.value.path().read_bytes().splitlines() == [b'"x","y"', b'1,3', b'2,5', b'3,7', b'4,9', b'5,11']
        print('PASS Smoke R reale, grafico e CSV scaricato byte per byte', flush=True)
        # A reload activates the installed worker before the purge.
        page.evaluate('navigator.serviceWorker.ready.then(r => Boolean(r.active))')
        page.reload()
        expect(page.locator('#run-all')).to_be_enabled(timeout=120000)
        assert page.evaluate('Boolean(navigator.serviceWorker.controller)')
        page.get_by_text('Script e progetto', exact=True).click()
        page.locator('#purge-data').click()
        expect(status).to_contain_text('cancellati', timeout=20000)
        assert page.evaluate('caches.keys()') == []
        databases = {db['name'] for db in page.evaluate('indexedDB.databases()')}
        assert not databases.intersection({'GeoStat-Lab-R-v1', '/lab-r-library-v060'}), databases
        # Exercise shell recovery with the runtime unavailable so offline R is never assumed.
        Handler.reject_runtime = True
        page.reload()
        expect(status).to_contain_text('Motore R non disponibile', timeout=20000)
        urls = page.evaluate("""async () => {
          const names = await caches.keys();
          const cache = await caches.open(names.find(k => k.startsWith('lab-r-shell-')));
          return (await cache.keys()).map(r => new URL(r.url).pathname);
        }""")
        assert '/Lab_R/index.html' in urls and '/Lab_R/assets/app.mjs' in urls
        assert all(path.startswith('/Lab_R/') and '/vendor/' not in path for path in urls)
        context.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        expect(status).to_contain_text('Motore R non disponibile', timeout=20000)
        expect(page.locator('#import-files')).to_be_enabled()
        assert page.evaluate('Boolean(navigator.serviceWorker.controller)')
        assert not errors, errors
        print('PASS Cancellazione, ripristino cache dopo visita online e riapertura offline', flush=True)
        browser.close()


if __name__ == '__main__':
    main()
