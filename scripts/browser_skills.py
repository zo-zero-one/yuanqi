"""Full hunter-art cycle from production assets, real combat input and a controlled frame clock."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take
from browser_forge import FRAME_CLOCK


def run(shots, frames):
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for kit, name, mobile in [('cinder','坠日',False), ('rime','霜脊',False), ('arc','巡雷',True)]:
            context = browser.new_context(viewport={'width':390 if mobile else 960,'height':844 if mobile else 620}, has_touch=mobile, is_mobile=mobile, device_scale_factor=1, locale='zh-CN', reduced_motion='reduce' if mobile else 'no-preference')
            page = load(context, errors)
            click = lambda el: el.tap(force=True) if mobile else el.click(force=True)
            click(page.get_by_role('button',name='猎装工坊')); click(page.locator(f'[data-kit="{kit}"]'))
            assert name in page.locator('.ew-armory').inner_text()
            click(page.locator('.ew-forge-equip')); click(page.get_by_role('button',name='开始远征'))
            page.locator('[data-screen="fight"]').wait_for(); seal = page.locator('[data-control="ultimate"]')
            assert name in seal.inner_text() and '0%' in seal.inner_text()
            page.evaluate(FRAME_CLOCK); tick = lambda n: page.evaluate('n=>advanceFrames(n)', n)
            if mobile:
                for w,h in [(320,700),(844,390),(390,844)]:
                    page.set_viewport_size({'width':w,'height':h}); rect = seal.bounding_box()
                    assert rect['width'] >= 44 and rect['height'] >= 44
                    assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("[data-control]")?.dataset.control', [rect['x']+rect['width']/2,rect['y']+rect['height']/2]) == 'ultimate'
                    for control in ('attack','stick','dash','nova'):
                        r=page.locator(f'[data-control="{control}"]').bounding_box()
                        assert rect['x']+rect['width']<=r['x'] or r['x']+r['width']<=rect['x'] or rect['y']+rect['height']<=r['y'] or r['y']+r['height']<=rect['y']
                page.touchscreen.tap(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
            else: page.keyboard.press('r')
            tick(25); assert page.locator('.ew-clock').inner_text()=='00:00'
            if mobile:
                cdp=context.new_cdp_session(page); r=page.locator('[data-control="attack"]').bounding_box(); pt={'id':1,'x':r['x']+r['width']/2,'y':r['y']+r['height']/2}
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt]})
            else: page.keyboard.down('j')
            for _ in range(100):
                tick(4)
                if seal.get_attribute('data-state')=='ready': break
            assert seal.get_attribute('data-state')=='ready', page.locator('.ew-play').inner_text()
            index = 0
            def advance(n):
                nonlocal index
                if not frames:
                    tick(n); return
                for _ in range(n):
                    tick(1); take(page,frames/kit,f'{index:03}'); index += 1
            if mobile: cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else: page.keyboard.up('j')
            tick(18)
            for _ in range(12):
                if seal.get_attribute('data-state') == 'ready': break
                tick(3)
            assert seal.get_attribute('data-state') == 'ready'
            vitals=page.locator('.ew-vitals').bounding_box(); feedback=page.locator('.ew-feedback').bounding_box()
            assert feedback['y'] + feedback['height'] <= vitals['y'] - 3
            if mobile: click(seal)
            else: page.keyboard.press('r')
            advance(3); assert seal.get_attribute('data-state')=='wind'; take(page,shots,kit+'-wind')
            page.evaluate("window.dispatchEvent(new Event('blur'))"); tick(40)
            assert page.locator('[data-screen="pause"]').is_visible() and seal.get_attribute('data-state')=='wind'
            assert name in page.locator('.ew-field-dialog').inner_text(); click(page.get_by_role('button',name='继续狩猎'))
            for _ in range(12):
                advance(1)
                if seal.get_attribute('data-state')=='release': break
            assert seal.get_attribute('data-state')=='release'; advance(2); take(page,shots,kit+'-strike'); advance(16); tick(6)
            assert seal.get_attribute('data-state')=='charging' and '100%' not in seal.inner_text()
            for _ in range(75):
                tick(10)
                if page.locator('[data-screen="lost"]').count(): break
                if page.locator('[data-screen="reward"]').count(): click(page.locator('.ew-field-card').first)
            assert '终式 1' in page.locator('.ew-runstats').inner_text(timeout=4000)
            click(page.get_by_role('button',name='再次出猎')); assert '0%' in seal.inner_text()
            click(page.get_by_role('button',name='暂停游戏')); click(page.get_by_role('button',name='返回营地')); page.reload()
            click(page.get_by_role('button',name='远征记录')); assert '终式 1' in page.locator('.ew-log').inner_text()
            context.close(); print('PASS:',name,'touch' if mobile else 'keyboard',flush=True)
        browser.close()
    assert not errors, errors

if __name__ == '__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('--shots',type=Path); ap.add_argument('--frames',type=Path)
    opts=ap.parse_args(); run(opts.shots, opts.frames)
