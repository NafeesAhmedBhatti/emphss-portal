"""Run against a loopback HTTPS production build (set HTTPS_PORT). No form is submitted."""
import os

from playwright.sync_api import expect, sync_playwright


def check_admissions(browser, base):
    context = browser.new_context(
        viewport={"width": 360, "height": 740}, has_touch=True, ignore_https_errors=True
    )
    context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base + "/") else r.abort())
    page = context.new_page()
    page.set_default_timeout(10000)
    page.goto(base + "/admissions", wait_until="networkidle")
    select = page.get_by_role("button", name="Class Applying For", exact=True)
    select.press("Enter")
    expect(page.get_by_role("option", name="Nursery", exact=True)).to_be_focused()
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    expect(select).to_have_text("LKG")
    expect(select).to_be_focused()
    select.press("ArrowDown")
    page.keyboard.press("End")
    expect(page.get_by_role("option", name="Class 12th")).to_be_focused()
    page.keyboard.press("Escape")
    expect(select).to_be_focused()
    expect(select).to_have_text("LKG")

    day = page.get_by_role("button", name="Birth Day", exact=True)
    day.press("Enter")
    search = page.get_by_role("textbox", name="Filter Birth Day")
    expect(search).to_be_focused()
    search.fill("27")
    search.press("ArrowDown")
    page.keyboard.press("Enter")
    expect(day).to_have_text("27")
    day.press("Enter")
    search.press("Tab")
    expect(page.get_by_role("button", name="Birth Month", exact=True)).to_be_focused()

    for width, height in [(320, 568), (568, 320), (640, 320), (768, 1024)]:
        page.set_viewport_size({"width": width, "height": height})
        day.evaluate("e => e.scrollIntoView({block:'center', behavior:'instant'})")
        day.tap()
        options = page.get_by_role("listbox", name="Birth Day")
        expect(options).to_be_in_viewport(ratio=0.99)
        page.get_by_role("option", name="31", exact=True).tap()
        expect(day).to_have_text("31")
    context.close()


if __name__ == "__main__":
    url = "https://127.0.0.1:" + str(int(os.environ.get("HTTPS_PORT", "3968")))
    with sync_playwright() as pw:
        for engine in (pw.chromium, pw.firefox, pw.webkit):
            browser = engine.launch(channel="chrome") if engine == pw.chromium else engine.launch()
            check_admissions(browser, url)
            browser.close()
            print(engine.name, "admissions keyboard and touch PASS")
