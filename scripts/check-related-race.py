"""Run with Python Playwright and Chromium against a local preview-mode build.

VERCEL_ENV=preview VERCEL_GIT_COMMIT_REF=preview/more-like-25-c41 npm run build
VERCEL_ENV=preview VERCEL_GIT_COMMIT_REF=preview/more-like-25-c41 npm start -- --hostname 127.0.0.1
python3 scripts/check-related-race.py [port]
"""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect


def check(browser):
    page = browser.new_page(viewport={"width": 360, "height": 640}, is_mobile=True, has_touch=True)
    first, second = [{"id": f"tmdb:{i}", "title": name} for i, name in enumerate(["Alpha", "Beta"], 1)]
    others = [{"id": f"tmdb:{i}", "title": f"Choice {i}"} for i in range(3, 9)]
    pending = []
    page.route("**/api/tv/search?*", lambda route: route.fulfill(json={"results": [first, second]}))
    page.route("**/api/tv/related?*", lambda route: pending.append(route))
    page.goto(f"http://127.0.0.1:{sys.argv[1] if len(sys.argv) > 1 else '3000'}/")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    query = page.get_by_role("searchbox")
    query.fill("Synthetic")
    query.press("Enter")
    button("Add Alpha").tap()
    with page.expect_request("**/api/tv/related?id=1"):
        button("More like this for Alpha").tap()
    button("Add Beta").tap()
    expect(button("Go to Tonight · 2 saved")).to_be_visible()
    assert len(pending) == 1
    pending[0].fulfill(json={"results": [second, *others]})
    rows = page.get_by_role("list", name="More like Alpha").get_by_role("heading")
    expect(rows).to_have_text([item["title"] for item in others])
    expect(button("Go to Tonight · 2 saved")).to_be_visible()
    button("Add Choice 3").tap()
    expect(button("Added Choice 3")).to_be_disabled()
    button("Go to Tonight · 3 saved").tap()
    expect(page.get_by_role("heading", name="Tonight")).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="Tonight")).to_be_visible()
    assert set(page.evaluate("Object.keys(JSON.parse(localStorage['our-show-v2']).shelf)")) == {"tmdb:1", "tmdb:2", "tmdb:3"}
    assert len(pending) == 1
    print("PASS: delayed results excluded the second save, six choices remained, only explicit adds persisted")


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    check(chromium)
    chromium.close()
