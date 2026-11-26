"""Earn both pieces, then replay a frost-weave follow-up with movement, attacks and two dashes."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_cart import DIRECTIONS
from browser_fork import RNG
from browser_gear_recap import earn
from browser_mirrors import CLOCK, Controls
from browser_smoke import load, take


def pursuit(page, ctx, mobile, shots):
    page.evaluate(CLOCK)
    page.evaluate(RNG, 2)
    def press(node):
        node.tap(force=True) if mobile else node.click(force=True)
    press(page.get_by_role('button',name='开始远征'))
    page.locator('[data-screen=fight]').wait_for()
    controls=Controls(page,ctx,mobile)
    strip=page.locator('[data-worn-trophy=antler]')
    dash=page.locator('[data-control=dash]')
    circle=[(1,0),(0,1),(-1,0),(0,-1)]
    # Replay a square patrol. Let the first fang melt, approach the second from the east,
    # then cross behind the pursuing pack. All times index 50ms of ordinary input.
    for n in range(180):
        dx,dz=circle[(n//24)%4]
        if 49<=n<72:
            dx,dz=0,-1
        if 141<=n<180:
            dx,dz=-1,int(n>=160 and n%2==0)
        # Hold the trigger through pickup so a new touch never spends the fang early.
        controls.play(dx,dz,n%23<19 or n>=161)
        if n==0: controls.tick(1)  # First RAF establishes the time origin.
        controls.tick(3)
        if n>=140: page.wait_for_timeout(12)
    for _ in range(6):
        hint=strip.locator('span').inner_text()
        if '星结已现' in hint:break
        direction=hint.split(' · ')[0]
        dx,dz=DIRECTIONS.get(direction,(-1,0))
        controls.play(dx,dz,True); controls.tick(3)
        page.wait_for_timeout(10)
    assert '星结已现' in strip.inner_text(), (strip.inner_text(),page.locator('[data-shuttle-state]').inner_text(),page.locator('.ew-clock').inner_text())
    assert int(page.locator('[data-shuttle-crossings]').get_attribute('data-shuttle-crossings'))>0
    take(page,shots,'frost-weave-mark')
    controls.play(0,0,False,['dash'])
    controls.tick(3)
    controls.play(0,-1,False)
    controls.tick(12)
    assert '冷却' in dash.get_attribute('aria-label')
    controls.play(0,0,True)
    for _ in range(9):
        controls.tick(3)
        if '星角回步' in strip.inner_text(): break
    assert '星角回步' in strip.inner_text() and '就绪' in dash.get_attribute('aria-label')
    take(page,shots,'frost-weave-hit')
    controls.play(0,1,False,['dash']); controls.tick(12)
    assert '冷却' in dash.get_attribute('aria-label')
    controls.reset()
    for _ in range(320):
        screen = page.locator('.ew-play').get_attribute('data-screen')
        if screen in ('lost','won'):
            break
        if screen == 'reward':
            press(page.locator('.ew-field-card').first)
        elif screen=='fight':
            controls.tick(30)
        else:
            raise AssertionError(screen)
    assert page.locator('.ew-play').get_attribute('data-screen') in ('lost','won')
    assert '成功追击 1 次' in page.locator('.ew-weave-result').inner_text()


def run(mobile, shots):
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        errors=[]
        state=earn(b,errors)
        b.close()
        b=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx=b.new_context(storage_state=state,viewport={'width':390 if mobile else 1040,'height':844 if mobile else 700},
                          is_mobile=mobile,has_touch=mobile,locale='zh-CN')
        p=load(ctx,errors)
        p.bring_to_front()
        p.emulate_media(reduced_motion='reduce' if mobile else 'no-preference')
        # Warm up the lazy Play module before installing the deterministic gameplay seed.
        p.get_by_role('button',name='开始远征').click()
        p.get_by_role('button',name='暂停游戏').click()
        p.get_by_role('button',name='返回营地').click()
        pursuit(p,ctx,mobile,shots)
        assert not errors,errors
        print('PASS: marked crossing, real dash cooldown, fang hit, second dash and result tally',mobile,flush=True)
        ctx.close();b.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--mobile',action='store_true');ap.add_argument('--shots',type=Path)
    args=ap.parse_args();run(args.mobile,args.shots)
