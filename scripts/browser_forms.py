"""Test both frames against dist via normal player controls; capture optional live frames."""
import argparse
from itertools import combinations
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take
from browser_forge import FRAME_CLOCK


def run(shots, frames):
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for mobile in (False, True):
            ctx = browser.new_context(viewport={'width':390 if mobile else 1000,'height':844 if mobile else 640},locale='zh-CN',has_touch=mobile,is_mobile=mobile,device_scale_factor=1)
            ctx.add_init_script('let rng=0x8fe8a123; Math.random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296)')
            p = load(ctx, errors); click = lambda el: el.tap(force=True) if mobile else el.click(force=True)
            el = lambda c: p.locator(f'[data-control="{c}"]')
            frame = 'wheel' if mobile else 'bow'; kit = 'arc' if mobile else 'cinder'
            click(p.get_by_role('button',name='猎装工坊')); click(p.locator('[data-frame-choice="wheel"]')); click(p.locator('[data-kit="rime"]'))
            p.keyboard.press('Escape'); assert '烬纹连弩' in p.locator('.ew-forge-trigger').inner_text()
            click(p.get_by_role('button',name='猎装工坊')); click(p.locator(f'[data-frame-choice="{frame}"]')); click(p.locator(f'[data-kit="{kit}"]'))
            if mobile: take(p,shots,'plate')
            click(p.locator('.ew-forge-equip')); p.reload(); click(p.get_by_role('button',name='开始远征'))
            p.locator(f'[data-screen="fight"][data-frame="{frame}"]').wait_for(); p.evaluate(FRAME_CLOCK)
            tick = lambda n:p.evaluate('n=>advanceFrames(n)',n)
            def sample(name,n):
                for j in range(n):
                    tick(1)
                    if frames: take(p,frames/name,f'{j:03}')
            assert p.locator('.ew-clock').inner_text()=='00:00'
            if not mobile:
                for n in (8,7):
                    p.keyboard.press('j'); tick(n)
                p.keyboard.press('j'); tick(2)
                assert p.locator('[data-form-event="finisher"]').is_visible(); take(p,shots,'third-beat')
                tick(9); p.mouse.move(605,325); p.mouse.down(); tick(22)
                assert el('attack').get_attribute('data-state')=='full'
                p.evaluate("window.dispatchEvent(new Event('blur'))"); p.mouse.up(); click(p.get_by_role('button',name='继续狩猎')); tick(3)
                assert el('attack').get_attribute('data-state')!='full' and not p.locator('[data-form-event="release"]').count()
                p.keyboard.down('j'); tick(19); assert el('attack').get_attribute('data-state')=='full'
                p.keyboard.up('j'); sample('release',3); assert p.locator('[data-form-event="release"]').is_visible(); take(p,shots,'release')
                p.keyboard.press('q'); sample('star-lock',3); assert p.locator('[data-form-event="starAim"]').is_visible(); sample('star-fall',6)
                assert p.locator('[data-form-event="starRain"]').is_visible() and el('skill').get_attribute('data-state')=='cooling'; take(p,shots,'star-rain'); sample('star-tail',8)
            else:
                ids=('ultimate','skill','attack','dash','nova','stick')
                for w,h in [(320,700),(844,390),(390,844)]:
                    p.set_viewport_size({'width':w,'height':h}); boxes={k:el(k).bounding_box() for k in ids}
                    for k,r in boxes.items():
                        assert r['width']>=44 and r['height']>=44 and r['x']>=0 and r['x']+r['width']<=w+1,(k,r)
                        assert p.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("[data-control]")?.dataset.control',[r['x']+r['width']*.5,r['y']+r['height']*.5])==k,(w,k,r)
                    for a,b in combinations(ids,2):
                        u,v=boxes[a],boxes[b]; assert u['x']+u['width']<=v['x'] or v['x']+v['width']<=u['x'] or u['y']+u['height']<=v['y'] or v['y']+v['height']<=u['y'],(w,a,b)
                cdp=ctx.new_cdp_session(p)
                def touch(kind,*points): cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(points)})
                def pt(k,id,frac=.5):
                    r=el(k).bounding_box(); return {'x':r['x']+r['width']*frac,'y':r['y']+r['height']*.5,'id':id}
                atk,stick=pt('attack',1),pt('stick',2,.72)
                touch('touchStart',atk); tick(20); assert el('attack').get_attribute('data-state')=='full'; touch('touchCancel'); tick(3)
                assert not p.locator('[data-form-event="release"]').count()
                touch('touchStart',stick); touch('touchStart',stick,atk); tick(20); take(p,shots,'held-wheel')
                assert el('attack').get_attribute('data-state')=='full'
                touch('touchEnd',atk); sample('wheel-out',3); assert p.locator('[data-form-event="release"]').is_visible(); take(p,shots,'wheel-out')
                skill=pt('skill',3); touch('touchStart',stick,skill); sample('wheel-recall',3); assert p.locator('[data-form-event="recall"]').is_visible(); take(p,shots,'wheel-recall')
                touch('touchEnd',skill); sample('wheel-back',7); touch('touchEnd'); tick(2)
                assert el('skill').get_attribute('data-state')=='cooling'
                print('PASS: multi-touch hold, cancel, release, recall and six nonoverlapping controls.',flush=True)
            if not mobile:
                counter=False
                for attempt in range(4):
                    for j in range(65):
                        if p.locator('[data-screen="lost"]').count(): break
                        if el('skill').get_attribute('data-state')=='counter':
                            p.keyboard.press('q'); sample('counter',3); assert p.locator('[data-form-event="reversal"]').is_visible() and el('skill').get_attribute('data-state')=='cooling'
                            take(p,shots,'counter'); sample('counter-tail',6); counter=True; break
                        if el('dash').get_attribute('class').find('ew-cooling')<0: p.keyboard.press('Space')
                        tick(5)
                    if counter: break
                    if p.locator('[data-screen="lost"]').count(): click(p.get_by_role('button',name='再次出猎')); p.locator('[data-screen="fight"]').wait_for(); tick(3)
                assert counter,'no perfect dodge confirmed by HUD'
                print('PASS: manual third beat, pause drops charge, long-release, two-stage ground skill and perfect dodge -> Q.',flush=True)
            ctx.close()
        browser.close()
    assert not errors,errors


if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('--shots',type=Path); ap.add_argument('--frames',type=Path); opts=ap.parse_args(); run(opts.shots,opts.frames)
