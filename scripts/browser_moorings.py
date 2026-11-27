"""Play the court, ferry and accepted rematch through normal production controls."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser_fork import PILOT, RNG, archive
from browser_mirrors import Controls
from browser_smoke import load, take

# Use one virtual display clock for both the navigation pilot and precise manual inputs.
CLOCK = PILOT.replace('return window.pilot=', '''
 window.framesFor=n=>{for(let i=0;i<n;){
   const group=Math.min(3,n-i); i+=group; now+=group*1000/60; const callbacks=[...jobs.values()]; jobs.clear(); for(const cb of callbacks)cb(now)
 }};
 return window.pilot=''')


def begin(page, seed=1026550180):
    page.evaluate(RNG,seed)
    page.get_by_role('button',name='开始远征').click()
    page.locator('[data-screen=fight]').wait_for()
    page.evaluate(CLOCK)


def expedition(page, ferry=False, rematch=False, on_deck=None, stop_at_finale=False):
    phase = page.locator('.ew-play')
    claims = 0
    for _ in range(400):
        screen = phase.get_attribute('data-screen')
        if screen == 'won':
            assert claims == 2
            return
        if screen == 'reward':
            page.evaluate('pilot.reset()')
            cards = page.locator('.ew-field-card')
            if claims == 1 and ferry:
                destination = page.locator('[data-finale=ferry]')
                destination.click(force=True)
                order = page.get_by_role('checkbox',name='断缆委托',exact=False)
                if rematch:
                    order.check()
                    page.locator('[data-finale=court]').click(force=True)
                    destination.click(force=True)
                    assert not order.is_checked()
                    order.check()
                else:
                    assert not order.count()
            preferred = cards.filter(has_text='贯星弩芯').or_(cards.filter(has_text='燧火机簧'))
            (preferred.first if preferred.count() else cards.first).click(force=True)
            claims += 1
            if claims == 2 and stop_at_finale:
                return
            if claims == 2 and on_deck:
                on_deck()
        elif screen == 'fight':
            page.evaluate('pilot.advance(7)')
        else:
            raise AssertionError(phase.inner_text())
    raise AssertionError('Expedition did not reach settlement')


def break_posts(page, ctx, shots, mobile):
    drive = Controls(page,ctx,mobile)
    counter = page.locator('[data-moorings]')
    drive.play(1,0,False)
    drive.tick(35)
    assert counter.get_attribute('data-moorings')=='0'
    drive.reset()
    drive.play(-1,0,False)
    drive.tick(85)
    drive.reset()
    drive.play(0,-1,False)
    drive.tick(37)
    drive.reset()
    assert counter.get_attribute('data-moorings')=='1'
    take(page,shots,'first-post')
    # Wait alongside the western post through recovery, fan, reposition and the new lock.
    for _ in range(30):
        drive.tick(10)
        if page.locator('[data-raven=wind]').count():
            break
    assert page.locator('[data-raven=wind]').count()
    drive.play(-1,0,False)
    drive.tick(82)
    drive.reset()
    drive.tick(18)
    assert counter.get_attribute('data-moorings')=='2',page.locator('.ew-objective').inner_text()
    take(page,shots,'second-post')


def follow_up(page,ctx,shots,mobile):
    page.evaluate(RNG,31)
    equip = page.get_by_role('button',name='装备回潮钩并再出猎')
    equip.tap(force=True) if mobile else equip.click(force=True)
    strip = page.locator('[data-worn-trophy=tidehook]')
    strip.wait_for()
    page.evaluate(CLOCK)
    drive=Controls(page,ctx,mobile)
    drive.play(1,0,False)
    drive.tick(2)
    drive.reset()
    directions=[(0,-1),(1,0),(0,1),(-1,0)]
    attempt=0
    for _ in range(280):
        hint=strip.inner_text()
        if '回潮追击 · 命中' in hint:
            take(page,shots,'hook-hit')
            break
        if '横避成功' in hint:
            drive.play(0,0,True)
        elif '冲线锁定' in hint:
            dx,dz=directions[attempt%4]
            drive.reset()
            drive.play(dx,dz,False)
            drive.tick(17)
            attempt+=1
        else:
            drive.reset()
        drive.tick(3)
    else:
        raise AssertionError('No counter landed in the first wave')
    drive.reset()
    for _ in range(80):
        if page.locator('[data-screen=lost]').count():
            break
        drive.tick(60)
    result=page.locator('[data-gear-result=tidehook]')
    assert int(result.locator('b').inner_text().split()[0])>0
    take(page,shots,'hook-recap')
    page.get_by_role('button',name='返回营地').click(force=True)
    page.reload()
    assert archive(page)['active']=='tidehook'
    page.get_by_role('button',name='猎装工坊').click(force=True)
    cabinet=page.locator('.ew-trophy-cab')
    if not cabinet.evaluate('el=>el.open'):
        cabinet.locator('summary').click(force=True)
    assert page.get_by_role('button',name='卸下回潮钩').is_visible()


def run(shots,mobile):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport={'width':390 if mobile else 1040,'height':844 if mobile else 680},locale='zh-CN',has_touch=mobile,is_mobile=mobile)
        errors=[]
        page=load(ctx,errors)
        begin(page)
        expedition(page)
        page.get_by_role('button',name='返回营地').click()
        begin(page)
        expedition(page,ferry=True)
        assert page.locator('[data-prize=whistle]').is_visible()
        page.get_by_role('button',name='返回营地').click()
        page.get_by_role('button',name='猎装工坊').click(force=True)
        page.locator('.ew-trophy-cab summary').click(force=True)
        page.get_by_role('button',name='追踪回潮钩').click(force=True)
        page.keyboard.press('Escape')
        begin(page)
        expedition(page,ferry=True,rematch=True,on_deck=lambda:break_posts(page,ctx,shots,mobile))
        assert '两桩已断' in page.locator('.ew-field-dialog').inner_text()
        take(page,shots,'rematch-result')
        assert page.locator('[data-prize=tidehook]').is_visible()
        assert '寻猎完成' in page.locator('.ew-hunt-result').inner_text()
        follow_up(page,ctx,shots,mobile)
        assert not errors,errors
        print('PASS: court unlock, first ferry victory, optional order, two swept posts, new prize, first-wave counter, gear recap and saved equipment.')
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--shots',type=Path)
    parser.add_argument('--mobile',action='store_true')
    args=parser.parse_args()
    run(args.shots,args.mobile)
