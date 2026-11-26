"""Play the shrine commission from camp using production UI, keyboard and optional touch."""
import argparse
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def play(page,ctx,case,mobile,shots,frame):
    def press(button):
        button.tap(force=True) if mobile else button.click(force=True)

    def capture(label):
        take(page,shots,f'{case}-'+label)

    arena=page.locator('.ew-play')
    cards=page.locator('.ew-field-card')
    def advance_to(screen_goal):
        for _ in range(260):
            screen=arena.get_attribute('data-screen')
            if screen==screen_goal:
                page.evaluate('pilot.reset()')
                return
            assert screen=='fight',arena.inner_text()
            page.evaluate('pilot.advance(4)')
        raise AssertionError('Did not reach '+screen_goal)

    def ordinary_relic():
        preferred=cards.filter(has_text='燧火机簧').or_(cards.filter(has_text='双生箭羽'))
        press(preferred.first if preferred.count() else cards.first)

    if frame=='wheel':
        press(page.get_by_role('button',name='猎装工坊'))
        press(page.locator('[data-frame-choice=wheel]'))
        press(page.locator('.ew-forge-equip'))
    begin(page)
    assert arena.get_attribute('data-frame')==frame
    advance_to('reward')
    assert cards.count()==3 and not cards.filter(has_text='折星扣').count()
    order=page.get_by_role('button',name='接受转棱截阵')
    assert order.get_attribute('aria-pressed')=='false'
    press(order)
    press(order)
    assert order.get_attribute('aria-pressed')=='false'
    press(order)
    press(page.locator('[data-fork=vault]'))
    press(page.locator('[data-fork=classic]'))
    assert order.get_attribute('aria-pressed')=='false'
    if case!='plain':
        press(order)
    ordinary_relic()
    if case=='plain':
        advance_to('reward')
        assert not page.locator('[data-prism-result]').count()
        assert cards.count()==3 and not cards.filter(has_text='折星扣').count()
        ordinary_relic()
        advance_to('won')
        return

    drive=Controls(page,ctx,mobile)
    west=case in ('pack','miss')
    drive.play(-1,0,True)
    drive.tick(56 if west else 22)
    drive.reset()
    drive.play(0,1,True)
    drive.tick(4)
    drive.reset()
    # Hold this plate through the first wave. Save nova for the second.
    wave=page.locator('.ew-objective span b')
    objective=page.locator('.ew-objective strong')
    for _ in range(330):
        if wave.inner_text()=='2':
            break
        firing='准备下一波' not in objective.inner_text()
        drive.play(0,0,firing,('skill','ultimate') if firing else ())
        drive.tick(6)
        assert arena.get_attribute('data-screen')=='fight',arena.inner_text()
    drive.reset()
    panel=page.locator('[data-prism-order]')
    assert panel.get_attribute('data-rail')==('crosswise' if west else 'diagonal'),panel.inner_text()
    if case=='caster':
        for _ in range(65):
            if objective.get_attribute('data-tell')=='lattice':
                break
            drive.tick(3)
        assert objective.get_attribute('data-tell')=='lattice'
    elif case=='pack':
        drive.tick(165)
    capture('aim')
    drive.play(0,0,False,('nova',))
    drive.tick(6)
    capture('locked')
    drive.tick(24)
    assert panel.get_attribute('data-prism-order')=='fired',panel.inner_text()
    expected={'pack':'截住双狼','caster':'打断裁线','miss':'未截住双狼或裁线'}[case]
    assert expected in panel.inner_text(),panel.inner_text()
    capture('strike')
    drive.reset()
    advance_to('reward')
    assert expected in page.locator('[data-prism-result]').inner_text()
    capture('result')
    print(case,frame,'touch' if mobile else 'keyboard',expected,flush=True)
    assert cards.count()==3
    clasp=cards.filter(has_text='折星扣')
    if case=='miss':
        assert not clasp.count()
        ordinary_relic()
        advance_to('won')
        assert expected in page.locator('[data-prism-result]').inner_text()
        return

    assert clasp.count()==1
    press(clasp)
    panel=page.locator('[data-clasp-uses]')
    assert page.locator('.ew-sector h1').inner_text()=='鹿王庭'
    drive.play(0,-1,False)
    drive.tick(48)
    drive.reset()
    for _ in range(100):
        if '震荡可打断' in panel.inner_text():
            break
        drive.tick(3)
    assert '震荡可打断' in panel.inner_text(),arena.inner_text()
    expect(page.locator('.ew-intro')).to_have_count(0)
    capture('boss-wind')
    drive.play(0,0,True,('nova',))
    drive.tick(12)
    assert '打断成功' in panel.inner_text(),arena.inner_text()
    drive.tick(48)
    assert page.locator('[data-control=attack]').get_attribute('data-state')=='full'
    def cooldown():
        label=page.locator('[data-control=nova]').get_attribute('aria-label')
        return float(re.search(r'冷却 ([0-9.]+)',label).group(1))
    before=cooldown()
    capture('boss-full')
    drive.reset()
    drive.tick(21)
    expect(panel).to_have_attribute('data-clasp-uses','1')
    after=cooldown()
    assert 2.1 < before-after < 2.6,(before,after)
    capture('boss-hit')
    advance_to('won')
    assert expected in page.locator('[data-prism-result]').inner_text()
    assert int(page.locator('[data-clasp-total]').get_attribute('data-clasp-total'))>=1
    capture('won')
    print('鹿王庭',frame,'震荡冷却',before,'→',after,'秒，通关',flush=True)


def run(cases,mobile,shots,frame):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for case in cases:
            ctx=browser.new_context(viewport={'width':390 if mobile else 1040,'height':844 if mobile else 680},
                                    has_touch=mobile,is_mobile=mobile,locale='zh-CN')
            errors=[]
            page=load(ctx,errors)
            play(page,ctx,case,mobile,shots,frame)
            assert not errors,errors
            ctx.close()
        browser.close()


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--cases',nargs='+',choices=['pack','caster','miss','plain'],default=['pack','caster','miss','plain'])
    p.add_argument('--mobile',action='store_true')
    p.add_argument('--shots',type=Path)
    p.add_argument('--frame',choices=['bow','wheel'],default='bow')
    args=p.parse_args()
    run(args.cases,args.mobile,args.shots,args.frame)
