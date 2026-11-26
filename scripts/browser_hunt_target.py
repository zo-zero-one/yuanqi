"""Follow a marked item across normal production expeditions using the existing fork pilot."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_fork import archive, trip, RNG, PILOT
from browser_smoke import load


def run(browser, mobile, shots):
    ctx = browser.new_context(viewport={'width': 390 if mobile else 1040, 'height': 844 if mobile else 700},
                              has_touch=mobile, is_mobile=mobile, locale='zh-CN')
    ctx.add_init_script(f'({RNG})(123456789)')
    errors = []
    page = load(ctx, errors)
    def press(node):
        node.tap() if mobile else node.click()
    def button(name):
        press(page.get_by_role('button', name=name, exact=True))
    def cabinet():
        button('猎装工坊')
        button('查看藏柜与寻猎目标 ↓')
        if not page.locator('.ew-trophy-cab').evaluate('e => e.open'):
            press(page.locator('.ew-trophy-cab summary'))
    def marked():
        return page.evaluate("localStorage.getItem('emberward.hunt-target.v1')") or None
    def photo(label, node):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            node.screenshot(path=str(shots/f'{label}.png'), animations='disabled')

    cabinet()
    button('追踪棘羽铃'); button('追踪星织梭')
    assert page.locator('.ew-hunt-mark[aria-pressed=true]').count() == 1
    button('取消追踪星织梭')
    assert marked() is None and not page.locator('.ew-hunt-note').count()

    if mobile:
        button('追踪霜角扣')
        button('关闭')
        page.reload()
        assert '霜冠鹿王' in page.locator('.ew-camp-target').inner_text()
        def stag(p, stage):
            if stage == 0:
                assert p.locator('.ew-marked-route').count() == 0
                assert '三条路都通往鹿王庭' in p.locator('.ew-fork-target').inner_text()
            assert marked() == 'antler'
        trip(page, errors, 'nest', None, mobile=True, stay_on_victory=True, on_reward=stag)
        assert '霜角扣已入藏' in page.locator('.ew-hunt-result').inner_text() and marked() is None
        button('装备霜角扣并再出猎')
        page.locator('[data-worn-trophy=antler]').wait_for()
        button('暂停游戏'); button('返回营地')
        cabinet(); button('追踪星织梭')
        assert '换下棘羽铃。星织梭配霜角扣' in page.locator('.ew-hunt-note').inner_text()
        button('关闭')
        def shuttle(p, stage):
            if stage == 0:
                assert p.locator('[data-fork]:has(.ew-marked-route)').evaluate_all('els=>els.map(e=>e.dataset.fork)') == ['classic','vault']
                hint = p.locator('.ew-fork-target')
                assert '星织梭配霜角扣' in hint.inner_text()
                assert hint.locator('img').evaluate('img => img.complete && img.naturalWidth > 0')
                assert p.locator('.ew-field-dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                photo('shuttle-touch', p.locator('.ew-fork-dossier'))
            else:
                assert marked() is None
                assert '星织梭已入藏' in p.locator('.ew-hunt-result').inner_text()
        trip(page, errors, 'vault', None, mobile=True, stay_on_victory=True, on_reward=shuttle)
        assert archive(page)['active']=='antler'
        assert json.loads(page.evaluate("localStorage.getItem('emberward.charms.v2')"))['active']=='bell'
        print('PASS: portrait touch, shared stag destination, equip and retry, both shuttle sources, vault pickup preserves both worn slots.', flush=True)
    else:
        button('追踪蜜壳心甲')
        assert '本趟先获蜕羽披扣，再胜获蜜壳心甲' in page.locator('.ew-hunt-note').inner_text()
        button('关闭')
        page.reload()
        assert '蜜壳心甲' in page.locator('.ew-camp-target').inner_text()
        for run_no,route in enumerate(['classic','nest','nest']):
            def shell(p, stage):
                if stage == 0:
                    assert p.locator('[data-fork]:has(.ew-marked-route)').get_attribute('data-fork')=='nest'
                    assert '琥珀巢母' in p.locator('.ew-fork-target').inner_text()
                    expected = '本趟先获蜕羽披扣，再胜获蜜壳心甲' if run_no < 2 else '本趟获胜即可入藏'
                    assert expected in p.locator('.ew-fork-target').inner_text()
                    assert marked() == 'shell'
                    if run_no == 0:
                        photo('shell-detour', p.locator('.ew-fork-dossier'))
                elif run_no < 2:
                    assert marked() == 'shell'
                    if run_no == 1:
                        assert '下次出猎' in p.locator('.ew-hunt-result').inner_text()
                else:
                    assert marked() is None
                    assert '蜜壳心甲已入藏' in p.locator('.ew-hunt-result').inner_text()
            trip(page, errors, route, None, stay_on_victory=True, on_reward=shell)
            button('返回营地')
        page.reload()
        assert not page.locator('.ew-camp-target').count()
        cabinet()
        assert page.get_by_role('button',name='佩戴蜜壳心甲').is_visible()
        assert not page.get_by_role('button',name='追踪蜜壳心甲').count()
        assert archive(page)['active']=='plume'
        print('PASS: mark, replace, cancel, reload, classic detour, first nest prerequisite, second nest completion, original trophy retained.', flush=True)
    assert not errors, errors
    ctx.close()


def first_charm_without_storage(browser):
    errors = []
    ctx = browser.new_context(viewport={'width': 1040, 'height': 700})
    ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})")
    page = load(ctx, errors)
    page.get_by_role('button', name='猎装工坊').click()
    page.get_by_role('button', name='追踪棘羽铃').click()
    page.get_by_role('button', name='关闭', exact=True).click()
    page.get_by_role('button', name='开始远征').click()
    page.locator('[data-screen=fight]').wait_for()
    page.get_by_role('button', name='暂停游戏').click()
    assert '首只棘铃蛾' in page.locator('.ew-hunt-result').inner_text()
    page.get_by_role('button', name='返回营地').click()
    assert '棘羽铃' in page.locator('.ew-camp-target').inner_text()
    page.evaluate(RNG, 1026550180)
    page.get_by_role('button', name='开始远征').click()
    page.locator('[data-screen=fight]').wait_for()
    page.evaluate(PILOT)
    for _ in range(160):
        if page.locator('[data-screen=reward]').count():
            break
        page.evaluate('window.pilot.advance(5)')
        page.wait_for_timeout(10)
    assert '棘羽铃已入藏' in page.locator('.ew-hunt-result').inner_text()
    assert not page.locator('.ew-fork-target, .ew-marked-route').count()
    assert page.locator('[data-fork=classic]').get_attribute('aria-pressed') == 'true'
    assert not errors, errors
    ctx.close()
    print('PASS: storage denied, exit and return with the mark, earn the bell before the fork.', flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--mobile',action='store_true')
    ap.add_argument('--shots',type=Path)
    args=ap.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        run(browser,args.mobile,args.shots)
        if not args.mobile:
            first_charm_without_storage(browser)
        browser.close()
