"""Earn the bell, shoot its seed, and reopen the collection in the production UI."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take
from browser_forge import FRAME_CLOCK

RNG = 'let rng=0x8fe8a123;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296)'


def run(shots=None, frames=None):
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport={'width':1000,'height':640},locale='zh-CN');ctx.add_init_script(RNG)
        p=load(ctx,errors)
        def click(title): p.get_by_role('button',name=title,exact=True).click(force=True)
        def tick(n): p.evaluate('n=>advanceFrames(n)',n)
        def capture(scene,n):
            for j in range(n):
                tick(1)
                if frames:take(p,frames/scene,f'{j:03}')
        def screen(): return p.locator('.ew-play').get_attribute('data-screen')
        def bell(): return p.locator('[data-bell-state]').get_attribute('data-bell-state')
        def start():
            click('开始远征');p.locator('[data-screen="fight"]').wait_for();p.evaluate(FRAME_CLOCK)
        def leave():
            p.keyboard.press('Escape');click('返回营地');p.get_by_role('button',name='猎装工坊').wait_for()
        click('猎装工坊');cab=p.locator('[data-bell-vault]');assert cab.get_attribute('data-bell-vault')=='unseen' and not p.locator('[data-bell-toggle]').count()
        assert cab.locator('img').evaluate('async i=>{await i.decode();return i.naturalWidth>=320}');p.keyboard.press('Escape');start()
        p.keyboard.down('j'); seen=False; collected=False
        for _ in range(260):
            tick(2)
            if bell()=='ground':
                if not seen:
                    seen=True;p.keyboard.up('j');capture('drop',9);take(p,shots,'drop')
                text=p.locator('[data-bell-state] small').inner_text()
                keys=[k for d,k in [('东','d'),('西','a'),('南','s'),('北','w')] if d in text]
                for k in keys:p.keyboard.down(k)
                tick(2)
                for k in keys:p.keyboard.up(k)
            if bell()=='worn':collected=True;break
            assert screen()=='fight',p.locator('.ew-play').inner_text()
        p.keyboard.up('j');assert seen and collected,'Expected ground drop and actual approach pickup'
        assert p.locator('.ew-bell-pickup').is_visible();capture('pickup',9);take(p,shots,'pickup');leave()
        click('远征记录');assert '第一页' in p.locator('dialog').inner_text();p.keyboard.press('Escape')
        p.reload();click('猎装工坊');assert cab.get_attribute('data-bell-vault')=='worn';cab.scroll_into_view_if_needed();take(p,shots,'cabinet');click('摘下收存');p.keyboard.press('Escape');start();assert bell()=='stored';leave()
        click('猎装工坊');p.locator('[data-bell-toggle]').click();p.keyboard.press('Escape');earned=ctx.storage_state();start();assert bell()=='worn'
        print('PASS: real moth drop, compass pickup, immediate equip, abandon without a run record, reload and unequip/re-equip.',flush=True)
        def hunt_seed(mobile):
            paused=False;captured=False;attempt=0
            control=lambda k:p.locator(f'[data-control="{k}"]')
            def use(k):
                if mobile:control(k).tap(force=True)
                else:p.keyboard.press('Space' if k=='dash' else 'j')
            for _ in range(470):
                if screen()=='lost':
                    attempt+=1;assert attempt<5,'No seed burst in four hunts';click('再次出猎');p.locator('[data-screen="fight"]').wait_for()
                if int(p.locator('[data-bell-state]').get_attribute('data-bell-bursts') or '0'):
                    take(p,shots,'touch-burst' if mobile else 'burst');return
                if bell()=='seed':
                    if not paused:
                        p.keyboard.press('Escape');left=p.locator('[data-bell-state] small').inner_text();tick(25)
                        assert screen()=='pause' and left==p.locator('[data-bell-state] small').inner_text();click('继续狩猎');paused=True
                    if not captured:
                        captured=True;take(p,shots,'touch-seed' if mobile else 'seed')
                    for j in range(5):
                        tick(1)
                        if not mobile and frames:take(p,frames/'seed',f'{j:03}')
                    use('attack');first=None
                    for j in range(18):
                        tick(1)
                        if not mobile and frames:take(p,frames/'flight',f'{j:03}')
                        if first is None and int(p.locator('[data-bell-state]').get_attribute('data-bell-bursts')):first=j
                        if first is not None and j==first+2:take(p,shots,'touch-burst' if mobile else 'burst')
                    if int(p.locator('[data-bell-state]').get_attribute('data-bell-bursts')):return
                else:
                    if 'ew-cooling' not in control('dash').get_attribute('class'):use('dash')
                    tick(3)
            raise AssertionError('No burst by player controls: '+p.locator('.ew-play').inner_text())
        hunt_seed(False);ctx.close()
        ctx=browser.new_context(viewport={'width':390,'height':844},locale='zh-CN',has_touch=True,is_mobile=True,reduced_motion='reduce',storage_state=earned);ctx.add_init_script(RNG)
        p=load(ctx,errors);click('猎装工坊');p.locator('[data-frame-choice="wheel"]').tap();p.locator('[data-kit="rime"]').tap();p.locator('.ew-forge-equip').tap();start();assert bell()=='worn';hunt_seed(True)
        print('PASS: keyboard bow and reduced-motion touch wheel planted a real perfect-dodge seed, paused it and burst it using the original attack button.',flush=True)
        ctx.close();browser.close()
    assert not errors,errors


if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--shots',type=Path);ap.add_argument('--frames',type=Path);args=ap.parse_args();run(args.shots,args.frames)
