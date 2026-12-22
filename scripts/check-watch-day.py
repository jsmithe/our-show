"""Run with Python Playwright and Chromium against local npm start (optional port)."""
import shutil
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright


def check(browser, selected, advance, event):
    page = browser.new_page(viewport=dict(width=320, height=640), has_touch=True, is_mobile=True, timezone_id='America/Chicago')
    calls = []

    def route(request):
        url = urlsplit(request.request.url)
        if url.hostname != '127.0.0.1':
            return request.abort()
        if url.path.endswith('/watch-providers'):
            series = int(url.query.split('=')[1])
            calls.append(series)
            return request.fulfill(json=dict(services=['Netflix'], validForMs=60000,
                link=f'https://www.themoviedb.org/tv/{series}/watch?locale=US'))
        request.continue_()

    page.route('**/*', route)
    page.clock.set_fixed_time('2026-12-23T05:59:45Z' if event == 'fresh' else '2026-12-22T18:00:00Z')
    page.goto('http://127.0.0.1:' + (sys.argv[1] if len(sys.argv) > 1 else '3000'))
    expect(page.get_by_role('searchbox')).to_be_visible()
    titles = {f'tmdb:{i}': dict(id=f'tmdb:{i}', title=name) for i, name in enumerate('AB', 101)}
    state = dict(onboarding='done', services=['Netflix'] if selected else [], titles=titles,
                 viewers=[dict(id=1, name='Viewer')], nextViewer=2, watching=[1],
                 shelf={key: dict(preferences={}, progress={}) for key in titles},
                 tonight=dict(day='2026-12-22', passed=[], pick=None))
    page.evaluate("s => localStorage.setItem('our-show-v2', JSON.stringify(s))", state)
    page.reload()
    heading = page.locator('.hero h2')
    link = page.locator('.watch-link')
    expect(heading).to_have_text('A')
    if selected:
        expect(link).to_be_visible()
    if event == 'fresh':
        page.clock.set_fixed_time('2026-12-23T06:00:15Z')
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        page.wait_for_timeout(200)
        assert calls == [101]
        assert page.evaluate("JSON.parse(localStorage['our-show-v2']).tonight.day") == '2026-12-23'
        page.close()
        return True
    page.get_by_role('button', name='Not tonight').tap()
    expect(heading).to_have_text('B')
    if selected:
        expect(link).to_be_visible()
    else:
        assert not calls
    page.get_by_role('button', name='Let’s watch').tap()
    expect(page.get_by_role('button', name='Reopen decision')).to_be_visible()
    expect(link).to_be_visible()
    before = list(calls)
    assert before == ([101, 102] if selected else [102])

    # Simulate suspended timers while wall time moves beyond the provider TTL.
    page.clock.set_fixed_time('2026-12-23T18:00:00Z' if advance else '2026-12-22T18:02:00Z')
    page.evaluate("() => window.dispatchEvent(new Event('focus'))" if event == 'focus' else
                  "() => document.dispatchEvent(new Event('visibilitychange'))")
    expect(heading).to_have_text('A' if advance else 'B')
    if advance and not selected:
        expect(link).to_have_count(0)
    else:
        expect(link).to_have_attribute('href', f'https://www.themoviedb.org/tv/{101 if advance else 102}/watch?locale=US')
    page.wait_for_timeout(200)
    decision = page.evaluate("JSON.parse(localStorage['our-show-v2']).tonight")
    print(selected, advance, event, calls, decision, flush=True)
    if advance:
        assert decision == dict(day='2026-12-23', passed=[], pick=None)
    else:
        assert decision == dict(day='2026-12-22', passed=['tmdb:101'], pick='tmdb:102')
    page.close()
    return calls == before + (([101] if selected else []) if advance else [102])


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    results = [check(browser, selected, advance, event) for selected, advance, event in [
        (True, False, 'fresh'), (False, True, 'focus'), (True, True, 'visibilitychange'),
        (False, False, 'visibilitychange'), (True, False, 'focus')]]
    browser.close()
    assert all(results), results
