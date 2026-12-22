"""Run with Python Playwright and Chromium against a local npm start.

Use PORT for the preview/more-like-25-c41 preview build, PORT --off for production.
All browser API responses are synthetic.
"""
import shutil
import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


def show(number):
    return dict(id=f'tmdb:{number}', title=f'Series {number}', firstAirYear='2024')


def check(browser, port, width, scale, off=False):
    page = browser.new_page(viewport=dict(width=width, height=640), is_mobile=True, has_touch=True)
    calls, pending = [], []

    def route(request):
        url = urlsplit(request.request.url)
        if url.hostname != '127.0.0.1':
            return request.abort()
        if not url.path.startswith('/api/'):
            return request.continue_()
        key = next(iter(parse_qs(url.query).values()))[0]
        calls.append(key)
        if key == 'Late':
            pending.append(request)
            return
        # Series 2 occurs in both lists. Only its deliberately saved row gets a shortcut.
        ids = {'Seed': [1, 2], '1': range(2, 8), 'Other': [9]}[key]
        request.fulfill(json=dict(results=[show(i) for i in ids]))

    page.route('**/*', route)
    page.goto(f'http://127.0.0.1:{port}/')
    page.add_style_tag(content=f'html {{ font-size: {scale}% !important }}')
    query = page.get_by_role('searchbox')

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    shortcut = button('Search for another')

    def add(number, top=None):
        scope = page.locator('.more-like') if top is not None else page
        title = f'Series {number} (2024)'
        target = scope.get_by_role('button', name='Add ' + title, exact=True)
        target.focus()
        if top is not None:
            target.evaluate('(el,y) => scrollBy(0, el.getBoundingClientRect().top - y)', top)
        page.keyboard.press('Enter')
        saved = scope.get_by_role('button', name='Added ' + title, exact=True)
        expect(saved).to_be_focused()
        expect(shortcut).to_have_count(1)
        expect(saved.locator('..').get_by_text('Search for another')).to_have_count(1)
        rect = shortcut.bounding_box()
        assert saved.bounding_box()['y'] >= 0
        assert rect['y'] + rect['height'] <= page.locator('.catalog-footer').bounding_box()['y']
        page.keyboard.press('Enter')  # Repeated Add must be inert.
        page.keyboard.press('Tab')
        expect(shortcut).to_be_focused()

    page.get_by_text('Add a show manually').click()
    draft = page.get_by_label('TV show title')
    draft.fill('Keep this')
    query.fill('Seed')
    query.press('Enter')
    add(1)
    if off:
        expect(page.locator('.more-like')).to_have_count(0)
        assert calls == ['Seed']
        page.close()
        return

    button('More like this for Series 1 (2024)').click()
    add(7, 507)
    add(2, 420)
    add(5, 12)
    shortcut.press('Enter')
    expect(query).to_be_focused()
    assert query.evaluate('e => e.selectionStart === 0 && e.selectionEnd === 4')
    expect(page.locator('.more-like li')).to_have_count(6)
    assert calls == ['Seed', '1']

    page.keyboard.type('Late')
    with page.expect_request('**/search?q=Late'):
        query.press('Enter')
    query.fill('Other')
    query.press('Enter')
    add(9)
    pending[0].fulfill(json=dict(results=[show(66)]))
    expect(draft).to_have_value('Keep this')
    expect(button('Added Series 9 (2024)')).to_be_visible()
    assert calls == ['Seed', '1', 'Late', 'Other']
    button('Go to Tonight · 5 saved').click()
    expect(page.locator('.hero h2')).to_be_visible()
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for width in (320, 360):
        for scale in (100, 150):
            check(browser, int(sys.argv[1]), width, scale, '--off' in sys.argv)
            print('Passed', width, scale)
    browser.close()
