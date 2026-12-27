"""Run with Python Playwright + Chrome against a local production build."""
import os
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def check_home(browser, width, base):
    context = browser.new_context(viewport={"width": width, "height": 820})
    page = context.new_page()
    requests = []
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: requests.append((req.resource_type, urlsplit(req.url).path)))
    page.goto(base, wait_until="domcontentloaded")
    for _ in range(100):
        if page.evaluate("!!navigator.serviceWorker.controller"):
            break
        page.wait_for_timeout(100)
    else:
        raise AssertionError("Service worker never activated")
    page.wait_for_timeout(1500)  # include the first worker activation and idle prefetch window
    assert sum(kind == "document" for kind, _ in requests) == 1, "Unexpected reload"
    assert not any("quiz" in path for _, path in requests), "Quiz loaded above the fold"
    # The compact header should not download the print-resolution crest.
    assert not any(path == "/emphss-crest-v3.png" for _, path in requests)
    crest = page.locator('header img[alt="EMPHSS Bawli Crest"], nav img[alt="EMPHSS Bawli Crest"]').first
    crest.wait_for(timeout=3000)
    assert crest.evaluate("img => img.complete && img.naturalWidth >= img.clientWidth")
    # Navbar restores the signed-in badge via /me. No other student data belongs here.
    assert sum(path == "/api/students/me" for _, path in requests) <= 1
    # IntentLink preloads visible links. Guard private API traffic independently.
    assert not any(kind == "fetch" and path != "/api/students/me" and path.startswith(("/api/admin/", "/api/fees/", "/api/students/"))
                   for kind, path in requests), "Private data requested from homepage"
    page.locator("#notices").scroll_into_view_if_needed()
    page.locator("#notices h2").wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator('a[href="/student"]:visible').first.click()
    page.wait_for_url("**/student")
    assert not errors, errors
    context.close()
    print(f"Passed homepage performance checks at {width}px")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        for viewport in (390, 820, 1366):
            check_home(chrome, viewport, f"http://127.0.0.1:{port}/")
        chrome.close()
