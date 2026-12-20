"""Run with Python Playwright and Chromium against npm start on localhost:3000."""
import json
import shutil
import sys
from playwright.sync_api import sync_playwright, expect


def check(browser):
    context = browser.new_context(viewport={"width": 360, "height": 640}, has_touch=True, is_mobile=True)
    first, second = context.new_page(), context.new_page()
    url = f"http://localhost:{sys.argv[1] if len(sys.argv) > 1 else '3000'}/"
    first.goto(url)
    first.get_by_text("Add a show manually").click()
    first.get_by_label("TV show title").fill("Bluey")
    first.get_by_role("button", name="Add to shelf").click()
    first.get_by_role("button", name="Go to Tonight · 1 saved").click()
    first.get_by_role("button", name="Household settings").click()
    second.goto(url)
    second.get_by_role("button", name="Shelf").click()
    second.get_by_role("button", name="Add our shows").click()
    second.get_by_text("Add a show manually").click()
    second.get_by_label("TV show title").fill("Hilda")
    storage = "JSON.parse(localStorage.getItem('our-show-v2'))"
    backup = first.evaluate(storage)
    backup["viewers"][0]["name"] = "Test restore"
    first.evaluate("""() => {
      window.sawSuccess = false;
      new MutationObserver(() => {
        if (document.body.textContent.includes('Household backup restored.')) window.sawSuccess = true;
      }).observe(document.body, {subtree: true, childList: true, characterData: true});
    }""")

    def restore(answer):
        first.once("dialog", answer)
        first.locator('input[type=file]').set_input_files({
            "name": "backup.json", "mimeType": "application/json",
            "buffer": json.dumps(backup).encode()
        })

    def concurrent_save(dialog):
        try:
            second.get_by_role("button", name="Add to shelf").click(timeout=4000)
            second.wait_for_function(f"Object.keys({storage}.shelf).length === 2", timeout=4000)
        finally:
            dialog.accept()

    restore(concurrent_save)
    expect(first.get_by_text("Household changed in another tab", exact=False)).to_be_visible()
    expect(first.get_by_role("heading", name="Household", exact=True)).to_be_visible()
    assert not first.evaluate("window.sawSuccess")
    assert len(first.evaluate(storage)["shelf"]) == 2
    restore(lambda dialog: dialog.dismiss())
    expect(first.get_by_text("The current household was kept.")).to_be_visible()
    assert len(first.evaluate(storage)["shelf"]) == 2
    first.evaluate("""() => {
      window.originalSet = Storage.prototype.setItem;
      Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
    }""")
    restore(lambda dialog: dialog.accept())
    expect(first.get_by_text("This browser couldn’t save the backup", exact=False)).to_be_visible()
    assert not first.evaluate("window.sawSuccess")
    assert len(second.evaluate(storage)["shelf"]) == 2
    first.evaluate("() => { Storage.prototype.setItem = window.originalSet; }")
    restore(lambda dialog: dialog.accept())
    first.wait_for_function("window.sawSuccess")
    assert second.evaluate(storage) == backup
    first.reload()
    expect(first.get_by_role("heading", name="Tonight")).to_be_visible()
    assert first.evaluate(storage) == backup
    print("PASS: concurrent restore rejected, cancel and write failure preserved data, retry persisted")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    check(browser)
    browser.close()
