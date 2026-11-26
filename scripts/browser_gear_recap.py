"""Earn a loadout in the production build, then compare the result with its combat HUD."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_cart import DIRECTIONS
from browser_fork import trip
from browser_mirrors import CLOCK, Controls
from browser_shuttle import Session, compare_shuttle
from browser_smoke import load

BOOK = "JSON.parse(localStorage.getItem('emberward.log.v1'))"


def rows(page):
    return {r.get_attribute('data-gear-result'): int(r.locator('b').inner_text().split()[0])
            for r in page.locator('[data-gear-result]').all()}


def earn(browser, errors):
    ctx = browser.new_context(viewport={'width': 1040, 'height': 720})
    page = load(ctx, errors)
    trip(page, errors, 'classic', None, stay_on_victory=True)
    assert rows(page) == {'bell': 0}, rows(page)
    assert page.locator('[data-stag-prize]').is_visible()
    before = page.evaluate(BOOK)
    page.get_by_role('button', name='前往藏柜').click()
    cabinet = page.get_by_role('dialog', name='猎装藏柜')
    assert cabinet.is_visible() and not page.locator('.ew-play').count()
    cabinet.get_by_role('button', name='佩戴星织梭').click()
    cabinet.get_by_role('button', name='佩戴霜角扣').click()
    cabinet.get_by_role('button', name='追踪蜜壳心甲').click()
    cabinet.get_by_role('button', name='返回营地').click()
    assert '蜜壳心甲' in page.locator('.ew-camp-target').inner_text()
    assert page.evaluate(BOOK) == before
    profile = ctx.storage_state()
    ctx.close()
    return profile


def chase_clasp(page, controls, strip):
    # Follow the bearing shown to the player, then wait until a reward shot actually connects.
    for _ in range(4):
        if strip.get_attribute('data-antler') not in ('loaded', 'fallen'):
            controls.play(0,0,True)
            for _ in range(26):
                controls.tick(3)
                if page.locator('[data-control=attack]').get_attribute('data-state') == 'full':
                    break
            controls.play(0,0,False)
            for _ in range(18):
                controls.tick(3)
                if strip.get_attribute('data-antler') == 'fallen':
                    break
        for _ in range(52):
            if strip.get_attribute('data-antler')!='fallen':
                break
            direction = strip.locator('span').inner_text().split(' · ')[0]
            controls.play(*DIRECTIONS[direction],False)
            controls.tick(3)
        controls.reset()
        if strip.get_attribute('data-antler')=='loaded':
            controls.tick(24)
            controls.play(0,0,True); controls.tick(1); controls.reset()
            for _ in range(25):
                controls.tick(3)
                if '命中' in strip.inner_text():
                    return
        assert page.locator('[data-screen=fight]').count()
    raise AssertionError('unconfirmed heavy hit: '+strip.inner_text())


def outcome(browser, errors, profile, mobile, shots):
    game = Session(browser, errors, None, None, '触屏复盘' if mobile else '配装复盘', profile, mobile)
    page = game.p
    compare_shuttle(game, None)
    strip = page.locator('[data-worn-trophy=antler]')
    # Change the frame driver while paused, with no outstanding battle frame.
    game.button('暂停游戏')
    page.evaluate(CLOCK)
    game.button('继续狩猎')
    controls = Controls(page, game.ctx, mobile)
    chase_clasp(page, controls, strip)
    crosses = int(page.locator('[data-shuttle-crossings]').get_attribute('data-shuttle-crossings'))
    assert crosses > 0
    game.button('暂停游戏')
    game.button('试戴棘羽铃')
    game.button('继续狩猎')
    for _ in range(200):
        controls.tick(30)
        if page.locator('[data-screen=lost]').count():
            break
    page.get_by_role('heading', name='余火未熄').wait_for(timeout=3000)
    assert rows(page) == {'bell':0, 'shuttle':crosses, 'antler':1}, rows(page)
    assert '本局已换下' in page.locator('[data-gear-result=shuttle]').inner_text()
    assert '角扣重击命中' in page.locator('[data-gear-result=antler]').inner_text()
    recap = page.get_by_role('region', name='配装复盘')
    assert recap.evaluate('el=>el.scrollWidth<=el.clientWidth')
    if shots:
        shots.mkdir(parents=True,exist_ok=True)
        recap.screenshot(path=str(shots/('recap-touch.png' if mobile else 'recap-desktop.png')))
    before = page.evaluate(BOOK)
    assert before['runs']==2 and before['wins']==1
    game.button('前往藏柜')
    assert page.get_by_role('dialog',name='猎装藏柜').is_visible()
    game.button('佩戴星织梭')
    game.button('返回营地')
    game.button('开始远征')
    page.locator('[data-worn-trophy=antler]').wait_for()
    assert page.locator('[data-shuttle-state=worn]').is_visible()
    assert page.locator('[data-shuttle-crossings]').get_attribute('data-shuttle-crossings')=='0'
    assert page.evaluate(BOOK)==before and not errors, errors
    game.finish()
    print('PASS recap, direct cabinet, loadout retained, next hunt reset', mobile, crosses, flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--shots',type=Path); ap.add_argument('--mobile',action='store_true')
    args=ap.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        errors=[]
        profile=earn(browser,errors)
        outcome(browser,errors,profile,args.mobile,args.shots)
        browser.close()
