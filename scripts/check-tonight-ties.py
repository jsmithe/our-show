"""Run with Python Playwright and Chromium against npm start.
Use check-tonight-ties.py PORT for the exact pilot build, PORT --off otherwise.
"""
import shutil
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright


def check(browser, width, scale, split=False, favorites=False):
    page = browser.new_page(viewport=dict(width=width, height=640), is_mobile=True, has_touch=True)
    page.set_default_timeout(4000)
    calls, delayed = [], []
    titles = {f'tmdb:{i}': dict(id=f'tmdb:{i}', title=letter, firstAirYear='2024')
              for i, letter in enumerate('ABCDEFG', 101)}
    titles['tmdb:104']['title'] = 'D and the Unusually Long Adventure Across the Sky'
    shelf = {key: dict(preferences={}, progress={}) for key in titles}
    if split:
        titles = dict(list(titles.items())[:2])
        shelf = {'tmdb:101': dict(preferences={'1': 'love', '2': 'dislike'}, progress={}),
                 'tmdb:102': dict(preferences={'2': 'love', '1': 'dislike'}, progress={})}
    if favorites:
        titles = dict(list(titles.items())[:3])
        shelf = {key: dict(preferences={'1': 'love', '2': 'okay' if key == 'tmdb:103' else 'love'},
                           progress={}) for key in titles}
    state = dict(onboarding='done', services=['Netflix'] if split else [],
                 viewers=[dict(id=i, name=f'Viewer {i}') for i in (1, 2)], watching=[1, 2],
                 nextViewer=3, shelf=shelf, titles=titles, tonight=dict(day='2000-1-1', passed=[], pick=None))

    def route(request):
        url = urlsplit(request.request.url)
        if url.hostname != '127.0.0.1':
            return request.abort()
        if url.path.endswith('/watch-providers'):
            series = int(url.query.split('=')[1])
            calls.append(series)
            if calls == [101]:
                delayed.append(request)
                return
            return request.fulfill(json=dict(services=['Netflix'], validForMs=60000,
                link=f'https://www.themoviedb.org/tv/{series}/watch?locale=US'))
        request.continue_()

    page.route('**/*', route)
    page.goto('http://127.0.0.1:' + (sys.argv[1] if len(sys.argv) > 1 else '3000'))
    expect(page.get_by_role('searchbox')).to_be_visible()
    page.evaluate("s => localStorage.setItem('our-show-v2', JSON.stringify(s))", state)
    page.add_init_script("""{
        const original = window.fetch;
        window.cancelled = [];
        window.fetch = (url, options) => {
            if (String(url).includes('/watch-providers')) {
                options.signal.addEventListener('abort', () => window.cancelled.push(url));
            }
            return original(url, options);
        };
    }""")
    page.reload()
    page.add_style_tag(content=f'html {{ font-size: {scale}%; }}')
    heading = page.locator('.hero h2')
    expect(heading).to_have_text('A')

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('our-show-v2'))")

    before = saved()
    if '--off' in sys.argv:
        expect(page.locator('.alternatives')).to_have_count(0)
        expect(heading).to_have_accessible_name('A')
        assert heading.get_attribute('tabindex') is None
        button('Not tonight').tap()
        expect(heading).to_have_text('B')
        button('Undo').tap()
        expect(heading).to_have_text('A')
        assert saved() == before and not calls
        page.close()
        print('PASS gate off, ordinary pass/Undo')
        return
    if favorites:
        for day in range(2):
            expect(heading).to_have_text('A')
            expect(page.locator('.alternatives h2')).to_have_text('Other options tonight')
            expect(page.locator('.alternatives button')).to_have_text(['B (2024)'])
            expect(button('C (2024)')).to_have_count(0)
            snapshot = saved()
            assert snapshot['tonight']['pick'] is None and not snapshot['tonight']['passed']
            assert snapshot['shelf'] == before['shelf']
            button('B (2024)').tap()
            expect(heading).to_have_text('B')
            expect(heading).to_be_in_viewport(ratio=1)
            expect(heading).to_be_focused()
            expect(page.locator('.hero-copy')).to_contain_text('Everyone watching loves it.')
            assert saved() == snapshot and calls == [102] * day
            if day == 0:
                button('Let’s watch').tap()
                expect(page.locator('.watch-link')).to_be_visible()
                assert saved()['tonight']['pick'] == 'tmdb:102' and calls == [102]
                page.clock.set_fixed_time(page.evaluate('(Date.now() + 86400000) / 1000'))
                page.evaluate("window.dispatchEvent(new Event('focus'))")
        print('PASS shared favorites, next-day reset', calls)
        page.close()
        return
    if split:
        expect(button("B (2024)")).to_be_visible()
        if not delayed:
            page.wait_for_event('request', predicate=lambda req: req.url.endswith('id=101'))
        assert calls == [101]
        button('B (2024)').tap()
        expect(heading).to_have_text('B')
        expect(page.locator('.hero-copy')).to_contain_text('One loves it. One usually passes.')
        link = page.locator('.watch-link')
        expect(link).to_have_attribute('href', 'https://www.themoviedb.org/tv/102/watch?locale=US')
        assert page.evaluate('window.cancelled') == ['/api/tv/watch-providers?id=101']
        delayed[0].fulfill(json=dict(services=[], link=None, validForMs=60000))
        page.wait_for_timeout(100)
        assert calls == [101, 102] and saved() == before
        expect(link).to_be_visible()
        page.locator('.watching summary').tap()
        page.get_by_text('Viewer 2', exact=True).tap()
        expect(heading).to_have_text('A')
        expect(page.locator('.alternatives')).to_have_count(0)
        expect(page.locator('.hero-copy')).to_contain_text('A favorite for this viewer.')
    else:
        expect(page.locator('.hero-copy')).to_contain_text('No one watching has rated')
        expect(page.locator('.alternatives h2')).to_have_text('Other options tonight')
        more = button('Show more options')
        more.press('Enter')
        fewer = button('Show fewer options')
        expect(fewer).to_be_focused()
        expect(fewer).to_be_in_viewport(ratio=1)
        assert page.locator('nav').bounding_box()['y'] >= page.locator('.alternatives').bounding_box()['y'] + page.locator('.alternatives').bounding_box()['height']
        expect(page.locator('#more-options button').first).to_be_in_viewport(ratio=1)
        for _ in range(4):
            page.keyboard.press('Tab')
            expect(page.locator(':focus')).to_be_in_viewport(ratio=1)
        expect(button('G (2024)')).to_be_focused()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.keyboard.press('Enter')
        expect(heading).to_have_text('G')
        expect(heading).to_be_focused()
        expect(heading).to_be_in_viewport(ratio=1)
        assert saved() == before and not calls
        button('Let’s watch').tap()
        expect(page.locator('.watch-link')).to_be_visible()
        assert calls == [107] and saved()['tonight']['pick'] == 'tmdb:107'
        button('Reopen decision').tap()
        expect(heading).to_have_text('G')
        button('Not tonight').tap()
        expect(heading).to_have_text('A')
        assert saved()['tonight']['passed'] == ['tmdb:107']
        assert button('Undo').bounding_box()['y'] < page.locator('.alternatives').bounding_box()['y']
        button('Undo').tap()
        expect(more).to_be_visible()
        assert saved() == before and calls == [107]
        more.tap()
        page.locator('#more-options button').first.tap()
        expect(heading).to_have_text(titles['tmdb:104']['title'])
        expect(heading).to_be_focused()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        button('A (2024)').tap()
        expect(heading).to_have_text('A')
        button('B (2024)').tap()
        expect(heading).to_have_text('B')
        assert saved() == before and calls == [107]
        page.clock.set_fixed_time(page.evaluate('(Date.now() + 86400000) / 1000'))
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(heading).to_have_text('A')
    page.close()
    print('PASS', width, scale, split, calls)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    if '--off' in sys.argv:
        check(browser, 320, 100)
    else:
        check(browser, 320, 100, favorites=True)
    for width in (() if '--off' in sys.argv else (320, 360)):
        for scale in (100, 150):
            check(browser, width, scale)
        check(browser, width, 100, True)
    browser.close()
