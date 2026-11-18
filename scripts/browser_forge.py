"""Production UI: equip kits, hold the first lamp, trigger a charged shot, and read the journal."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take

FRAME_CLOCK = '''() => {
 const jobs = new Map(); let id = 0, now = performance.now();
 window.requestAnimationFrame = cb => { jobs.set(++id,cb); return id };
 window.cancelAnimationFrame = key => jobs.delete(key);
 window.advanceFrames = count => { for(let i=0;i<count;i++){now+=50;const f=[...jobs.values()];jobs.clear();for(const cb of f)cb(now)} };
}'''


def run(shots):
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for mobile in (False, True):
            context = browser.new_context(viewport={'width':390 if mobile else 1120,'height':844 if mobile else 700}, is_mobile=mobile, has_touch=mobile, device_scale_factor=1, locale='zh-CN')
            page = load(context, errors)
            choose = lambda locator: locator.tap(force=True) if mobile else locator.click(force=True)
            choose(page.get_by_role('button',name='猎装工坊'))
            assert page.locator('.ew-forge-list button').count() == 3
            kit, label = ('arc','引雷快弩') if mobile else ('rime','霜棘重弩')
            choose(page.locator(f'[data-kit="{kit}"]'))
            assert label in page.locator('.ew-forge-spec').inner_text()
            take(page,shots,'forge-touch' if mobile else 'forge-rime')
            choose(page.get_by_role('button',name='装备'+label))
            page.reload(); assert label in page.locator('.ew-forge-trigger').inner_text()
            choose(page.get_by_role('button',name='开始远征'))
            page.locator(f'.ew-play[data-screen="fight"][data-element="{kit}"]').wait_for()
            assert label in page.locator('.ew-kit-strip').inner_text()
            assert page.locator('[data-beacon="away"]').is_visible()
            page.evaluate(FRAME_CLOCK)
            tick = lambda n: page.evaluate('n=>window.advanceFrames(n)',n)
            if mobile:
                choose(page.locator('[data-control="dash"]')); tick(7)
                assert '已充电' in page.locator('.ew-kit-strip').inner_text()
                cdp = context.new_cdp_session(page); box = page.locator('[data-control="attack"]').bounding_box()
                pt={'x':box['x']+box['width']/2,'y':box['y']+box['height']/2,'id':1}
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt]}); tick(28)
                cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); tick(2)
                assert '已充电' not in page.locator('.ew-kit-strip').inner_text()
                take(page,shots,'arc-touch')
                choose(page.get_by_role('button',name='暂停游戏'))
                choose(page.get_by_role('button',name='返回营地'))
                assert page.evaluate("localStorage.getItem('emberward.log.v1')") is None
            else:
                page.keyboard.down('a'); tick(17); page.keyboard.up('a'); tick(6)
                assert page.locator('[data-beacon="inside"]').is_visible()
                take(page,shots,'lamp-capturing'); tick(45)
                assert '疾射' in page.locator('[data-beacon="lit"]').inner_text()
                for _ in range(36):
                    tick(16)
                    if page.locator('[data-screen="lost"]').count(): break
                assert '点灯 1' in page.locator('.ew-runstats').inner_text()
                page.get_by_role('button',name='再次出猎').click(force=True)
                assert page.locator('[data-element="rime"][data-screen="fight"]').is_visible()
                page.keyboard.press('Escape');page.get_by_role('button',name='返回营地').click(force=True)
                page.reload();page.get_by_role('button',name='远征记录').click()
                assert label in page.locator('.ew-log').inner_text() and '点灯 1' in page.locator('.ew-log').inner_text()
            context.close()
        browser.close()
    assert not errors, errors
    print('PASS: desktop and touch equip; reload and retry preserve kits; real controls capture lamp/reward and spend arc charge; saved mastery and uncounted exit verified.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('--shots',type=Path); run(parser.parse_args().shots)
