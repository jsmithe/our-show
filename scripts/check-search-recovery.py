"""Python Playwright + Chromium against npm start on localhost (optional port argument)."""
import shutil
import sys
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import expect, sync_playwright


def check(browser, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True, has_touch=True)
    pending = []
    hit = dict(results=[dict(id='tmdb:123', title='Cloud Harbor', firstAirYear='2024',
                             overview='Two friends build a floating lighthouse.')])

    def route(request):
        url = urlsplit(request.request.url)
        if url.hostname != '127.0.0.1':
            return request.abort()
        if url.path != '/api/tv/search':
            return request.continue_()
        text = parse_qs(url.query)['q'][0]
        if text == 'Slow':
            pending.append(request)
            return
        if text == 'Error':
            return request.fulfill(status=503, json=dict(error='Unavailable'))
        request.fulfill(json=hit if text == 'Cloud Harbor' else dict(results=[]))

    page.route('**/*', route)
    page.goto('http://127.0.0.1:' + (sys.argv[1] if len(sys.argv) > 1 else '3000'))
    query = page.get_by_role('searchbox')
    summary = page.get_by_text('Add a show manually')
    draft = page.get_by_label('TV show title')
    add = page.get_by_role('button', name='Add Cloud Harbor (2024)')

    def search(text):
        query.fill(text)
        query.press('Enter')
        if text == 'Cloud Harbor':
            expect(add).to_be_visible()
        elif text != 'Slow':
            expect(draft).to_be_visible()

    search('Cloud Harbor')
    expect(draft).to_be_hidden()
    search('Clod Habor')
    expect(draft).to_have_value('Clod Habor')
    search('Cloud Harbor')
    print(width, height, 'manual', draft.is_visible(), 'title', page.locator('.result-copy h2').bounding_box(),
          'Add', add.bounding_box(), flush=True)
    expect(draft).to_be_hidden()
    expect(add).to_be_in_viewport(ratio=1)
    expect(query).to_be_focused()
    search('Error')
    expect(draft).to_have_value('Error')
    search('Cloud Harbor')
    expect(draft).to_be_hidden()
    summary.click()
    search('Clod Habor')
    search('Cloud Harbor')
    expect(draft).to_be_visible()
    summary.click()
    search('Clod Habor')
    with page.expect_request('**/search?q=Slow'):
        search('Slow')
    draft.focus()
    pending.pop().fulfill(json=hit)
    expect(add).to_be_visible()
    expect(draft).to_be_focused()
    draft.fill('My own draft')
    search('Cloud Harbor')
    expect(draft).to_have_value('My own draft')
    expect(draft).to_be_visible()
    with page.expect_request('**/search?q=Slow'):
        search('Slow')
    search('Error')
    expect(page.locator('.search-status')).to_have_text('Unavailable')
    pending.pop().fulfill(json=hit)
    expect(draft).to_have_value('My own draft')
    assert not page.evaluate("JSON.parse(localStorage.getItem('our-show-v2'))?.shelf")
    page.get_by_role('button', name='Add to shelf').click()
    page.get_by_role('button', name='Go to Tonight · 1 saved').click()
    expect(page.locator('.hero h2')).to_have_text('My own draft')
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for size in [(320, 568), (360, 640)]:
        check(browser, *size)
    browser.close()
