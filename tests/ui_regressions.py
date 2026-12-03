"""Production UI regressions in Chromium with the bundled webR engine.

Run from a checkout with Python Playwright, Chromium and pdftotext installed.
CHROMIUM selects the browser executable. LAB_R_ROOT can point to an extracted ZIP.
"""
import functools
import http.server
import os
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import expect, sync_playwright


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page):
    ui = page.locator
    expect(ui('#run-all')).to_be_enabled(timeout=120000)
    editor = ui('#editor')
    for code in ['mean(x)', 'v[1]', 'mean(c(1, 2))', 'x <- "a(b"', '# (test']:
        editor.fill('')
        editor.press_sequentially(code)
        assert editor.input_value() == code, (editor.input_value(), code)
    print('PASS keyboard delimiters, nesting, strings and comments', flush=True)

    ui('#tab-files').click()
    ui('#file-picker').set_input_files([
        {'name': n, 'mimeType': 'text/csv', 'buffer': b'x\n1\n'}
        for n in ('a.csv', 'b.csv')
    ])
    expect(ui('#file-list .resource-item')).to_have_count(2)
    ui('#file-filter').fill('a.csv')
    ui('#refresh-files').click()
    expect(ui('#refresh-files')).to_be_enabled()
    expect(ui('#file-list .resource-item:visible strong')).to_have_text(['a.csv'])
    print('PASS persistent file filter', flush=True)

    editor.fill("prezzi <- data.frame(x=c(NA,-2,-10,1.2,1.11,Inf,NaN,-Inf), "
                "etichetta=c('a','b','c','d','e','f','g','h'))")
    ui('#run-all').click()
    ui('#tab-env').click()
    ui('#env-list .resource-item').filter(has_text='prezzi').get_by_role(
        'button', name='Visualizza').click()
    heading = ui('#viewer-content th button').first
    values = ui('#viewer-content tbody tr td:first-child')
    heading.click()
    expect(values).to_have_text(['-Inf', '-10', '-2', '1.11', '1.2', 'Inf', 'NA', 'NaN'])
    heading.click()
    expect(values).to_have_text(['Inf', '1.2', '1.11', '-2', '-10', '-Inf', 'NA', 'NaN'])
    print('PASS real R numeric order; missing values last in both directions', flush=True)

    ui('#tab-notebook').click()
    ui('#add-text-cell').click()
    ui('#notebook-cells textarea').fill('# Risultati\nUna singola pagina.')
    pdf = page.pdf(format='A4')
    body = subprocess.run(['pdftotext', '-', '-'], input=pdf,
                          stdout=subprocess.PIPE, check=True).stdout.decode()
    assert body.count('\f') == 1 and 'Una singola pagina' in body, repr(body)
    print('PASS printed short notebook occupies exactly one A4 page', flush=True)

    for source in ("for (i in 1:550) cat(i, paste(rep('x', 32),collapse=''), '\\n'); "
                   "stop('Fine con errore')", "stop('La seconda cella è stata eseguita')"):
        ui('#add-r-cell').click()
        ui('#notebook-cells textarea').last.fill(source)
    ui('#run-notebook').click()
    expect(ui('#status')).to_contain_text('Fine con errore', timeout=30000)
    outputs = ui('#notebook-cells .cell-output')
    expect(outputs.first).to_contain_text('Fine con errore')
    expect(outputs.last).to_have_text('Non eseguita')
    print('PASS cell error beyond the display limit stops the notebook', flush=True)


if __name__ == '__main__':
    root = Path(os.environ.get('LAB_R_ROOT', Path(__file__).resolve().parents[1]))
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(QuietServer, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                args=['--disable-dev-shm-usage'])
            page = browser.new_page(viewport={'width': 1440, 'height': 900})
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            check(page)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
