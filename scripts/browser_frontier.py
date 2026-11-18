"""Exercise faction tells and counterplay via the production UI. No game-state hooks."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take
from browser_forge import FRAME_CLOCK
from browser_win import DRIVER


def run(shots, frames):
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx = browser.new_context(viewport={'width': 1000, 'height': 640}, locale='zh-CN')
        ctx.add_init_script('let rng=0x8fe8a123;Math.random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296)')
        p = load(ctx, errors)
        click = lambda label: p.get_by_role('button', name=label).click(force=True)
        click('查看雾松哨境区域情报'); assert '棘铃蛾' in p.locator('dialog').inner_text(); click('下一区域'); assert '折星棱镜' in p.locator('dialog').inner_text(); p.keyboard.press('Escape')
        click('猎人手册'); assert '借敌招' in p.locator('dialog').inner_text(); p.keyboard.press('Escape')
        click('开始远征'); arena = p.locator('.ew-play'); arena.locator('[data-landmark="bloom"][data-phase="ready"]').wait_for()
        p.evaluate(FRAME_CLOCK)
        tick = lambda n: p.evaluate('n=>advanceFrames(n)', n)
        def sample(scene, count, start=0):
            for i in range(count):
                tick(1)
                if frames: take(p, frames/scene, f'{start+i:03}')
        def seek(css, n=100):
            for _ in range(n):
                if p.locator(css).count(): return
                tick(2)
            raise AssertionError(f'{css}: {arena.inner_text()}')
        p.keyboard.down('d'); tick(15); p.keyboard.up('d')
        seek('[data-tell="pollen"]'); sample('01-ring', 8); take(p, shots, 'pollen-warning')
        seek('[data-landmark="bloom"][data-phase="primed"][data-source="enemy"]')
        p.keyboard.press('Escape'); tick(40); assert arena.get_attribute('data-screen')=='pause'; click('继续狩猎')
        assert p.locator('[data-landmark="bloom"][data-phase="primed"]').count()
        sample('02-bloom', 10); seek('[data-landmark="bloom"][data-phase="spent"][data-source="enemy"]'); sample('02-bloom', 4, 10); take(p, shots, 'borrowed-bloom'); sample('02-bloom', 7, 14)
        print('PASS: a real pollen ring lit the flower, pause preserved its fuse, and it discharged.', flush=True)
        p.keyboard.press('Escape'); click('返回营地'); click('开始远征'); seek('[data-landmark="bloom"][data-phase="ready"]')
        p.evaluate(DRIVER)
        for _ in range(120):
            if arena.get_attribute('data-screen')!='fight': break
            p.evaluate('window.pilot.advance(5)')
        assert arena.get_attribute('data-screen')=='reward', arena.inner_text()
        p.evaluate('window.pilot.reset()'); p.evaluate(FRAME_CLOCK)
        p.locator('.ew-field-card').first.click(force=True)
        seek('[data-landmark="prism"][data-phase="ready"]'); seek('[data-tell="lattice"]'); assert not p.locator('.ew-intro').count()
        p.keyboard.down('s'); p.keyboard.down('d'); sample('03-cross', 9); p.keyboard.up('s'); p.keyboard.up('d'); take(p, shots, 'lattice-warning')
        seek('[data-landmark="prism"][data-source="enemy"][data-phase="primed"]'); sample('04-prism', 6); seek('[data-landmark="prism"][data-source="enemy"][data-phase="spent"]'); sample('04-prism', 4, 6); take(p, shots, 'borrowed-prism'); sample('04-prism', 7, 10)
        assert arena.get_attribute('data-screen')=='fight' and p.locator('.ew-shield-line').is_visible()
        print('PASS: real first-zone clear, locked cross, diagonal escape and borrowed prism alongside the shield elite.', flush=True)
        ctx.close()
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='zh-CN', has_touch=True, is_mobile=True, reduced_motion='reduce')
        p = load(ctx, errors); p.get_by_role('button', name='开始远征').tap(); ready=p.locator('[data-landmark="bloom"][data-phase="ready"]'); ready.wait_for(); p.evaluate(FRAME_CLOCK)
        cdp=ctx.new_cdp_session(p)
        def finger(name, ident, frac):
            r=p.locator(f'[data-control="{name}"]').bounding_box(); return {'id':ident,'x':r['x']+r['width']*frac,'y':r['y']+r['height']*.5}
        stick=finger('stick',1,.95); dash=finger('dash',2,.5)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[stick]}); tick(2)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[stick,dash]}); tick(6)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); seek('[data-landmark="bloom"][data-phase="spent"][data-source="hunter"]'); take(p,shots,'touch-bloom')
        print('PASS: reduced-motion touch, simultaneous movement and dash activate the flower.',flush=True)
        ctx.close(); browser.close()
    assert not errors, errors


if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('--shots',type=Path); ap.add_argument('--frames',type=Path); args=ap.parse_args(); run(args.shots,args.frames)
