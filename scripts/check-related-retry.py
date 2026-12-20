"""Run as for check-related-race.py against the local preview-mode build."""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect


def check(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True)
    seed = {"id": "tmdb:41", "title": "Lantern Cove"}
    match = {"id": "tmdb:42", "title": "Puffin Grove"}
    requests = []
    page.route("**/api/tv/search?*", lambda route: route.fulfill(json={"results": [seed]}))
    page.route("**/api/tv/related?*", lambda route: requests.append(route))
    page.goto(f"http://127.0.0.1:{sys.argv[1] if len(sys.argv) > 1 else '3000'}/")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    query = page.get_by_role("searchbox")
    query.fill(seed["title"])
    query.press("Enter")
    button("Add Lantern Cove").press("Enter")
    more = button("More like this for Lantern Cove")
    hide = button("Hide suggestions for Lantern Cove")
    retry = button("Retry for Lantern Cove")
    status = page.locator(".more-like").get_by_role("status")
    with page.expect_request("**/api/tv/related?id=41"):
        more.press("Enter")
    requests[0].fulfill(status=502, json={})
    expect(status).to_contain_text("unavailable")
    expect(retry).to_be_visible()
    assert retry.evaluate("""el => {
      const r = el.getBoundingClientRect();
      return r.right <= innerWidth && r.bottom <= innerHeight &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2));
    }""")
    expect(hide).to_be_focused()
    page.keyboard.press("Tab")
    expect(retry).to_be_focused()
    with page.expect_request("**/api/tv/related?id=41"):
        page.keyboard.press("Enter")
    expect(status).to_contain_text("Looking")
    expect(retry).to_be_disabled()
    page.keyboard.press("Enter")
    page.keyboard.press("Space")
    requests[1].fulfill(json={"results": [match]})
    expect(status).to_contain_text("Related shows from TMDB")
    expect(retry).to_have_count(0)
    expect(hide).to_be_focused()
    expect(button("Go to Tonight · 1 saved")).to_be_visible()
    page.keyboard.press("Tab")
    expect(button("Add Puffin Grove")).to_be_focused()
    page.keyboard.press("Enter")
    expect(button("Added Puffin Grove")).to_be_focused()
    hide.tap()
    with page.expect_request("**/api/tv/related?id=41"):
        more.tap()
    requests[2].fulfill(json={"results": []})
    expect(status).to_contain_text("No more matches")
    expect(retry).to_have_count(0)
    assert len(requests) == 3
    expect(query).to_be_editable()
    button("Go to Tonight · 2 saved").tap()
    expect(page.get_by_role("heading", name="Tonight")).to_be_visible()
    page.close()
    print(width, "PASS")


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    check(chromium, 320, 568)
    check(chromium, 360, 640)
    chromium.close()
