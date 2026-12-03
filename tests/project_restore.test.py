"""Exercise real webR + IndexedDB transaction boundaries in a disposable Chromium profile.
Run: CHROMIUM=/path/to/chromium python3 tests/project_restore.test.py
"""
import functools
import http.server
import os
import shutil
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def wait_for(page, condition):
    deadline = time.monotonic() + 40
    while time.monotonic() < deadline:
        if condition():
            return
        page.wait_for_timeout(40)
    raise AssertionError(page.locator('#status').text_content())


def run_r(page, code):
    page.locator('#editor').fill(code)
    page.locator('#run-all').click()
    wait_for(page, lambda: page.locator('#run-all').is_enabled())
    assert page.locator('#status').get_attribute('data-error') == 'false'


def project_fixture(page, damaged_objects=False):
    return bytes(page.evaluate('''async damaged => {
      const {makeZip}=await import('./assets/zip.mjs');
      const b=text=>new TextEncoder().encode(text);
      const manifest={format:'Lab_R',version:1,activeScript:'sub/new.R',packages:[]};
      const data=[['.lab-r-manifest.json',b(JSON.stringify(manifest))],
                  ['sub/new.R',b('zip_generation <- 2')],['new.txt',b('new')]];
      if(damaged)data.push(['.lab-r-workspace.RData',b('incomplete R data')]);
      return Array.from(new Uint8Array(await makeZip(data).arrayBuffer()));
    }''', damaged_objects))


def open_zip(page, data):
    page.locator('#project-picker').set_input_files(
        {'name': 'project.zip', 'mimeType': 'application/zip', 'buffer': data}
    )


def test_restore():
    serve = functools.partial(QuietServer, directory=ROOT)
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), serve) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                executable = os.environ.get('CHROMIUM') or shutil.which('chromium')
                browser = playwright.chromium.launch(executable_path=executable, headless=True)
                try:
                    page = browser.new_page()
                    page.on('dialog', lambda dialog: dialog.accept())
                    page.goto(f'http://127.0.0.1:{server.server_port}/')
                    wait_for(page, lambda: page.locator('#run-all').is_enabled() and
                             'R version' in page.locator('#version').text_content())
                    run_r(page, 'old_value <- 37L; writeLines("original", "old.txt")')
                    good = project_fixture(page)
                    damaged = project_fixture(page, damaged_objects=True)

                    open_zip(page, damaged)
                    wait_for(page, lambda: page.locator('#status').get_attribute('data-error') == 'true')
                    assert 'old_value <- 37L' in page.locator('#editor').input_value()
                    run_r(page, 'stopifnot(old_value == 37L, readLines("old.txt") == "original", !file.exists("new.txt"))')
                    print('PASS invalid RData leaves the original files and R objects intact')

                    page.evaluate('''() => {
                      const original=IDBObjectStore.prototype.put;
                      IDBObjectStore.prototype.put=function(value,key){
                        const request=original.call(this,value,key);
                        if(key==='state' && value.code==='zip_generation <- 2'){
                          IDBObjectStore.prototype.put=original;
                          window.restoreAborted=true;
                          this.transaction.abort();
                        }
                        return request;
                      };
                    }''')
                    open_zip(page, good)
                    wait_for(page, lambda: page.evaluate('Boolean(window.restoreAborted)') and
                             page.locator('#status').get_attribute('data-error') == 'true')
                    assert 'old_value == 37L' in page.locator('#editor').input_value()
                    run_r(page, 'stopifnot(old_value == 37L, readLines("old.txt") == "original", !file.exists("new.txt"))')
                    print('PASS aborted IndexedDB commit rolls back swapped files and R objects')

                    open_zip(page, good)
                    wait_for(page, lambda: page.locator('#script-name').input_value() == 'sub/new.R' and
                             page.locator('#run-all').is_enabled())
                    assert page.locator('#editor').input_value() == 'zip_generation <- 2'
                    run_r(page, 'stopifnot(!exists("old_value"), !file.exists("old.txt"), readLines("new.txt")=="new")')
                    print('PASS retry commits the new project and active nested path')
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    test_restore()
