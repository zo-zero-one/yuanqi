"""Play the shrine commission from camp using production UI, keyboard and optional touch."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def play(page,ctx,case,mobile,shots):
    def press(button):
        button.tap(force=True) if mobile else button.click(force=True)

    def capture(label):
        take(page,shots,f'{case}-'+label)

    arena=page.locator('.ew-play')
    cards=page.locator('.ew-field-card')
    def advance_to_reward():
        for _ in range(260):
            screen=arena.get_attribute('data-screen')
            if screen=='reward':
                page.evaluate('pilot.reset()')
                return
            assert screen=='fight',arena.inner_text()
            page.evaluate('pilot.advance(4)')
        raise AssertionError('No reward screen')

    def ordinary_relic():
        preferred=cards.filter(has_text='燧火机簧').or_(cards.filter(has_text='双生箭羽'))
        press(preferred.first if preferred.count() else cards.first)

    begin(page)
    advance_to_reward()
    order=page.get_by_role('button',name='接受转棱截阵')
    assert order.get_attribute('aria-pressed')=='false'
    press(order)
    press(page.locator('[data-fork=vault]'))
    press(page.locator('[data-fork=classic]'))
    assert order.get_attribute('aria-pressed')=='false'
    if case!='plain':
        press(order)
    ordinary_relic()
    if case=='plain':
        advance_to_reward()
        assert not page.locator('[data-prism-result]').count()
        assert not cards.filter(has_text='折星扣').count()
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
    advance_to_reward()
    assert expected in page.locator('[data-prism-result]').inner_text()
    capture('result')
    print(case,'touch' if mobile else 'keyboard',expected,flush=True)


def run(cases,mobile,shots):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for case in cases:
            ctx=browser.new_context(viewport={'width':390 if mobile else 1040,'height':844 if mobile else 680},
                                    has_touch=mobile,is_mobile=mobile,locale='zh-CN')
            errors=[]
            page=load(ctx,errors)
            play(page,ctx,case,mobile,shots)
            assert not errors,errors
            ctx.close()
        browser.close()


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--cases',nargs='+',choices=['pack','caster','miss','plain'],default=['pack','caster','miss','plain'])
    p.add_argument('--mobile',action='store_true')
    p.add_argument('--shots',type=Path)
    args=p.parse_args()
    run(args.cases,args.mobile,args.shots)
