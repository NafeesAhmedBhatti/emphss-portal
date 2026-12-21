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
    assert not any(kind == "fetch" and path in {"/register", "/results", "/student", "/about"}
                   for kind, path in requests), "Unrequested route prefetched"
    with page.expect_request("**/api/daily-quiz*"):
        page.locator("#daily-learning").scroll_into_view_if_needed()
    page.locator("#daily-learning h2").wait_for()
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
