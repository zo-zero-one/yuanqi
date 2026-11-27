"""Run against a production build: python scripts/browser_smoke.py [--shots DIRECTORY]."""
import argparse
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
ORIGIN = 'http://emberward.test'


def load(context, errors):
    def resource(route):
        path = (DIST / urlsplit(route.request.url).path.lstrip('/')).resolve()
        if not path.is_relative_to(DIST):
            return route.abort()
        if not path.is_file():
            if path.suffix:
                errors.append(f'Missing {path.name}')
                return route.fulfill(status=404, body='not found')
            path = DIST / 'index.html'
        route.fulfill(path=str(path), content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
    context.route(ORIGIN + '/**', resource)
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(ORIGIN)
    page.get_by_role('button', name='开始远征').wait_for()
    page.evaluate('document.fonts.ready')
    return page


def take(page, shots, name):
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(shots / f'{name}.png'))


def run(shots):
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        desktop = browser.new_context(viewport={'width': 1080, 'height': 690}, locale='zh-CN')
        page = load(desktop, errors)
        take(page, shots, 'camp')
        page.get_by_role('button', name='猎人手册').click()
        page.get_by_role('button', name='遗物目录').click()
        names = page.locator('.ew-relics h3').all_text_contents()
        assert len(names) == len(set(names)) == 15 and {'续响铃舌', '断咏钉头', '双生铃', '裂甲钉', '折星扣', '复鸣', '蜜囊', '续织', '镜步'}.issubset(names), names
        page.keyboard.press('Escape')
        page.get_by_role('button', name='标准狩猎').click()
        page.get_by_role('button', name='NIGHTMARE 梦魇狩猎', exact=False).click()
        page.reload()
        page.get_by_role('button', name='梦魇狩猎').click()
        page.get_by_role('button', name='THE HUNT 标准狩猎', exact=False).click()
        page.get_by_role('button', name='查看鹿王庭区域情报').click()
        assert page.locator('dialog h2').inner_text() == '鹿王庭'
        page.keyboard.press('Escape')
        page.get_by_role('button', name='开始远征').click()
        arena = page.locator('.ew-play[data-screen="fight"]')
        arena.wait_for()
        page.wait_for_timeout(500)
        assert page.get_by_role('meter', name='猎人生命').get_attribute('aria-valuenow') == '100'
        assert page.locator('.ew-clock').inner_text() == '00:00'
        assert page.locator('canvas').evaluate("c=>!!c.getContext('webgl2')")
        page.keyboard.press('Escape')
        page.get_by_role('button', name='继续狩猎').click()
        world = arena.locator('canvas').bounding_box()
        page.mouse.move(world['x'] + world['width'] * .70, world['y'] + world['height'] * .49)
        page.mouse.down(); page.wait_for_function("document.querySelector('.ew-clock')?.textContent !== '00:00'"); page.mouse.up()
        page.keyboard.down('j'); page.keyboard.down('d')
        page.wait_for_timeout(560)
        page.keyboard.press('Space'); page.keyboard.press('e')
        page.keyboard.up('d')
        page.wait_for_function("document.querySelector('.ew-dash')?.classList.contains('ew-cooling')")
        take(page, shots, 'battle')
        page.keyboard.up('j')
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        page.locator('.ew-play[data-screen="pause"]').wait_for()
        page.get_by_role('button', name='继续狩猎').click()
        page.locator('.ew-play[data-screen="lost"]').wait_for(timeout=95000)
        page.get_by_role('button', name='再次出猎').click()
        arena.wait_for(); page.keyboard.press('Escape')
        page.get_by_role('button', name='返回营地').click()
        page.reload(); page.get_by_role('button', name='远征记录').click()
        assert page.locator('.ew-log>div').count() == 1
        assert '远征失利' in page.locator('.ew-log').inner_text()
        desktop.close()
        mobile = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=1, locale='zh-CN')
        touch = load(mobile, errors)
        take(touch, shots, 'mobile-camp')
        touch.get_by_role('button', name='开始远征').tap()
        touch.locator('.ew-play[data-screen="fight"]').wait_for()
        assert touch.locator('[data-control="stick"]').is_visible()
        cdp = mobile.new_cdp_session(touch)
        def point(control, i, x=.5):
            b = touch.locator(f'[data-control="{control}"]').bounding_box()
            return {'x': b['x']+b['width']*x, 'y': b['y']+b['height']*.5, 'id': i}
        finger, trigger = point('stick', 1, .8), point('attack', 2)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[finger,trigger]})
        touch.wait_for_function("document.querySelector('.ew-play')?.dataset.firing === 'true'")
        touch.wait_for_timeout(800)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        touch.get_by_role('button', name='震荡，就绪').tap()
        touch.wait_for_function("document.querySelector('.ew-nova')?.classList.contains('ew-cooling')")
        take(touch, shots, 'mobile-battle')
        touch.get_by_role('button', name='暂停游戏').tap()
        touch.set_viewport_size({'width':844,'height':390})
        assert touch.get_by_role('button', name='继续狩猎').is_visible()
        touch.get_by_role('button', name='返回营地').tap()
        assert touch.get_by_role('button', name='开始远征').is_visible()
        mobile.close(); browser.close()
    assert not errors, '\n'.join(errors)
    print('PASS: production assets, WebGL 2, guide/atlas, difficulty persistence, safe entry, mouse, keyboard, skills, pause, loss/retry, journal, multi-touch and landscape. No browser errors.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('--shots', type=Path)
    run(parser.parse_args().shots)
