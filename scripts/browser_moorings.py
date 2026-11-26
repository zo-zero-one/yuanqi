"""Play the court, ferry and accepted rematch through normal production controls."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser_fork import PILOT, RNG
from browser_mirrors import Controls
from browser_smoke import load, take

# Use one virtual display clock for both the navigation pilot and precise manual inputs.
CLOCK = PILOT.replace('return window.pilot=', '''
 window.framesFor=n=>{for(let i=0;i<n;i++){
   now+=1000/60; const callbacks=[...jobs.values()]; jobs.clear(); for(const cb of callbacks)cb(now)
 }};
 return window.pilot=''')


def begin(page):
    page.evaluate(RNG,1026550180)
    page.get_by_role('button',name='开始远征').click()
    page.locator('[data-screen=fight]').wait_for()
    page.evaluate(CLOCK)


def expedition(page, ferry=False, rematch=False, on_deck=None):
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
            if claims == 2 and on_deck:
                on_deck()
        elif screen == 'fight':
            page.evaluate('pilot.advance(7)')
        else:
            raise AssertionError(phase.inner_text())
    raise AssertionError('Expedition did not reach settlement')


def break_posts(page, ctx, shots):
    drive = Controls(page,ctx,False)
    counter = page.locator('[data-moorings]')
    drive.play(1,0,False)
    drive.tick(35)
    assert counter.get_attribute('data-moorings')=='0'
    drive.play(-1,0,False)
    drive.tick(85)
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


def run(shots):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport={'width':1040,'height':680},locale='zh-CN')
        errors=[]
        page=load(ctx,errors)
        begin(page)
        expedition(page)
        page.get_by_role('button',name='返回营地').click()
        begin(page)
        expedition(page,ferry=True)
        assert page.locator('[data-prize=whistle]').is_visible()
        page.get_by_role('button',name='返回营地').click()
        begin(page)
        expedition(page,ferry=True,rematch=True,on_deck=lambda:break_posts(page,ctx,shots))
        assert '两桩已断' in page.locator('.ew-field-dialog').inner_text()
        take(page,shots,'rematch-result')
        assert not errors,errors
        print('PASS: court unlock, first ferry victory, optional order, two swept posts and rematch settlement.')
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--shots',type=Path)
    run(parser.parse_args().shots)
