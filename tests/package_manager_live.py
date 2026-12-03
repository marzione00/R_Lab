"""Regression test for the real webR package manager on a local HTTPS deployment.

Start a disposable local HTTPS server for the repository. Then run:
  python3 tests/package_manager_live.py https://127.0.0.1:8443/
The browser starts with a fresh, isolated profile. Requires Python Playwright,
Chromium (set CHROMIUM if needed) and access to the webR package repository.
"""
import argparse
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    args = parser.parse_args()
    address = urlsplit(args.url)
    if address.scheme != "https" or address.hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("Supply the HTTPS URL of a local test deployment.")

    proxy_url = os.environ.get("HTTPS_PROXY")
    proxy = {"server": proxy_url, "bypass": "127.0.0.1,localhost,::1"} if proxy_url else None
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"),
            proxy=proxy,
        )
        context = browser.new_context(ignore_https_errors=True, service_workers="block")
        page = context.new_page()
        page.on("dialog", lambda dialog: dialog.accept())
        page.goto(args.url, wait_until="domcontentloaded")
        run_all = page.locator("#run-all")
        expect(page.locator("#status")).to_contain_text("Sessione R pronta", timeout=120000)

        def ready():
            expect(run_all).to_be_enabled(timeout=120000)

        def run(code, expected):
            page.locator("#editor").fill(code)
            run_all.click()
            ready()
            expect(page.locator("#console-output .log-stdout").last).to_contain_text(expected)

        def open_packages():
            page.locator("#tab-packages").click()

        def show_cache():
            open_packages()
            panel = page.locator("#panel-packages details").first
            if panel.get_attribute("open") is None:
                panel.locator("summary").click()

        def cache(action, message):
            show_cache()
            page.locator("#library-cache-" + action).click()
            ready()
            expect(page.locator("#library-cache-status")).to_contain_text(message)

        cache("open", "Cache montata")
        page.locator("#package-name").fill("praise")
        page.locator("#package-form button").click()
        ready()
        expect(page.locator("#package-list")).to_contain_text("praise")

        # Downgrade only the synthetic metadata. Keep the actual installed bytes
        # so the test can verify that failures preserve an existing package.
        run("""
qa_lib <- .libPaths()[1]
qa_meta <- file.path(qa_lib, 'praise', 'Meta', 'package.rds')
qa_saved <- readRDS(qa_meta)
qa_version <- unname(qa_saved$DESCRIPTION['Version'])
qa_saved$DESCRIPTION['Version'] <- '0.0.1'
saveRDS(qa_saved,qa_meta)
qa_path <- file.path(qa_lib,'praise','DESCRIPTION')
writeLines(sub('^Version: .*','Version: 0.0.1',readLines(qa_path)),qa_path)
# Real installs change the containing library's mtime. Our metadata-only
# fixture must invalidate R's installed.packages() directory cache too.
Sys.setFileTime(qa_lib, Sys.time()+60)
invisible(installed.packages())
cat('QA-old',as.character(packageVersion('praise')))
""", "QA-old 0.0.1")

        open_packages()
        page.locator("#refresh-packages").click()
        ready()
        page.locator("#catalog-refresh").click()
        ready()
        page.locator("#catalog-query").fill("praise")
        update = page.locator("#catalog-list .resource-item").filter(
            has=page.get_by_text("praise", exact=True)
        ).get_by_role("button", name="Aggiorna", exact=True)
        expect(update).to_be_visible()

        # A local repository advertises the expected version but contains no
        # binary. The update must fail before the current package is replaced.
        run("""
qa_repos <- getOption('webr_pkg_repos')
qa_repo <- tempfile()
qa_index <- file.path(qa_repo, 'bin','emscripten','contrib',paste(R.version$major,
  strsplit(R.version$minor,'[.]')[[1]][1],sep='.'))
dir.create(qa_index,recursive=TRUE)
writeLines(c('Package: praise',paste('Version:',qa_version)), file.path(qa_index,'PACKAGES'))
options(webr_pkg_repos=paste0('file://',qa_repo))
cat('QA-local-fixture')
""", "QA-local-fixture")
        open_packages()
        update.click()
        ready()
        expect(page.locator("#status")).to_have_attribute("data-error", "true")
        run("""
stopifnot(as.character(packageVersion('praise'))=='0.0.1', file.exists(qa_meta))
options(webr_pkg_repos=qa_repos)
cat('QA-previous-intact')
""", "QA-previous-intact")

        open_packages()
        update.click()
        ready()
        expect(page.locator("#status")).to_have_attribute("data-error", "false")
        run("""
stopifnot(as.character(packageVersion('praise'))==qa_version,
          length(praise::praise())==1L)
cat('QA-updated')
""", "QA-updated")
        cache("save", "Cache sincronizzata")
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("#status")).to_contain_text("Sessione R pronta", timeout=120000)
        cache("open", "Cache montata")
        run("stopifnot(startsWith(find.package('praise'), '/lab-r-library-v060/')); cat('QA-restored')",
            "QA-restored")
        cache("clear", "Cache svuotata")
        cache("open", "Cache montata")
        run("stopifnot(!length(find.package('praise', lib.loc='/lab-r-library-v060', quiet=TRUE))); cat('QA-empty')",
            "QA-empty")
        cache("clear", "Cache svuotata")
        # Also exercise deletion while R is running and the cache is unmounted.
        cache("clear", "Cache svuotata")
        cache("open", "Cache montata")
        page.get_by_text('Script e progetto', exact=True).click()
        page.locator("#purge-data").click()
        expect(page.locator("#status")).to_contain_text("Dati locali di Lab_R cancellati", timeout=20000)
        names = page.evaluate("indexedDB.databases().then(rows => rows.map(row => row.name))")
        assert "/lab-r-library-v060" not in names
        print("PASS: failed-update recovery, binary update, persistence, repeated clear/remount and full purge")
        browser.close()


if __name__ == "__main__":
    main()
