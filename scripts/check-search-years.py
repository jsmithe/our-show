"""Run with Python Playwright and Chromium against npm start on localhost:3000."""
import re
import shutil
import sys
from playwright.sync_api import sync_playwright, expect


def check(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True, is_mobile=True)
    results = [
        {"id": "tmdb:1", "title": "River Kite", "firstAirYear": "2005"},
        {"id": "tmdb:2", "title": "River Kite", "firstAirYear": "2024"},
        {"id": "tmdb:3", "title": "River Delta"},
    ]
    page.route("**/api/tv/search?*", lambda route: route.fulfill(json={"results": results}))
    page.goto(f"http://127.0.0.1:{sys.argv[1] if len(sys.argv) > 1 else '3000'}/")
    search = page.get_by_role("searchbox")
    search.fill("River")
    search.press("Enter")
    buttons = page.get_by_role("list", name="Search results").get_by_role("button", name=re.compile(r"^Add(ed)? "))
    expect(buttons).to_have_count(3)
    for index, label in enumerate(["River Kite (2005)", "River Kite (2024)", "River Delta"]):
        button = buttons.nth(index)
        expect(button).to_have_accessible_name("Add " + label)
        expect(button).to_have_text("Add")
        for _ in range(8):
            page.keyboard.press("Tab")
            if button.evaluate("el => el === document.activeElement"):
                break
        expect(button).to_be_focused()
        page.keyboard.press("Enter")
        expect(button).to_be_focused()
        expect(button).to_have_accessible_name("Added " + label)
        expect(button).to_have_text("Added")
        expect(button).to_be_disabled()
        expect(page.get_by_role("status").filter(has_text=label + " added to your shelf.")).to_have_count(1)
        shortcut = page.get_by_role("button", name="Search for another", exact=True)
        expect(shortcut).to_have_count(1)
        page.keyboard.press("Tab")
        expect(shortcut).to_be_focused()
        assert shortcut.evaluate("""el => {
            const r = el.getBoundingClientRect();
            return r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 1));
        }""")
    page.keyboard.press("Enter")
    expect(search).to_be_focused()
    expect(search).to_have_value("River")
    assert search.evaluate("el => el.selectionStart === 0 && el.selectionEnd === el.value.length")
    expect(buttons).to_have_count(3)
    page.get_by_role("button", name="Go to Tonight · 3 saved").press("Enter")
    expect(page.get_by_role("heading", name="Tonight")).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="Tonight")).to_be_visible()
    assert page.evaluate("Object.values(JSON.parse(localStorage['our-show-v2']).titles)") == results
    page.close()
    print(width, "PASS")


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    check(chromium, 320, 568)
    check(chromium, 360, 640)
    chromium.close()
