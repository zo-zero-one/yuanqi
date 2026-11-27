"""Compare responses to the nightmare matron on the same production expedition."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser_cart import DIRECTIONS
from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def expedition(page, ctx, case, shots):
    page.get_by_role('button', name='标准狩猎').click()
    page.get_by_role('button', name='NIGHTMARE 梦魇狩猎', exact=False).click()
    begin(page)
    advance(page, 'reward')
    route_stats=page.get_by_role('list', name='路线敌方强度').get_by_role('listitem')
    page.locator('[data-fork=vault]').click()
    expect(route_stats).to_have_text(['碎曜仪主 973 生命 · 双轨单侧 44 伤害','执镜侍 128 生命 · 落晶 26 伤害'])
    page.locator('[data-fork=nest]').click()
    expect(route_stats).to_have_text(['琥珀巢母 842 生命 · 羽潮 38 伤害','棘羽掠翅 99 生命 · 俯冲 22 伤害'])
    expect(page.locator('.ew-fork-dossier')).to_contain_text('提前击倒掠翅')
    page.locator('.ew-field-card').filter(has_text='燧火机簧').click()

    boss=page.get_by_role('meter', name='琥珀巢母生命')
    hunter=page.get_by_role('meter', name='猎人生命')
    tell=page.locator('.ew-objective strong')
    kills=page.locator('.ew-tally b').last
    for _ in range(140):
        if boss.count():
            break
        page.evaluate('pilot.advance(2)')
    expect(boss).to_have_attribute('aria-valuenow','842')
    page.evaluate('pilot.reset()')
    drive=Controls(page, ctx, False)
    # Shoot toward the matron's perch, then walk inside as her seedpods lock behind us.
    page.mouse.move(520,230)
    page.mouse.down()
    drive.tick(96)
    drive.play(0,-1,False)
    drive.tick(84)
    drive.reset()

    if case=='pickoff':
        drive.tick(12)
        # Turn back on the pursuing guard with a charged release before the wingbeat.
        page.mouse.move(590,500)
        page.mouse.up()
        drive.tick(1)
        page.mouse.down()
        drive.tick(18)
        drive.play(0,0,False,('nova',))
        for _ in range(22):
            assert not tell.get_attribute('data-roost-open')
            if kills.inner_text()=='19':
                break
            drive.tick(3)
        expect(kills).to_have_text('19')
        page.mouse.up()
    for _ in range(85):
        if (case=='pickoff' and tell.get_attribute('data-tell')=='wingbeat') or tell.get_attribute('data-roost-open'):
            break
        drive.tick(3)
    side=tell.get_attribute('data-roost-open')
    if case=='pickoff':
        expect(tell).to_have_text('羽潮 · 贴身进内圈')
        assert side is None
    else:
        assert side, (case,tell.inner_text(),kills.inner_text(),boss.count())
    expect(page.locator('.ew-boss > span')).to_contain_text('7.35 米')
    guard=page.get_by_role('meter',name='掠翅护卫生命')
    expect(guard).to_have_count(0 if case=='pickoff' else 1)
    health=int(hunter.get_attribute('aria-valuenow'))
    boss_hp=int(boss.get_attribute('aria-valuenow'))
    assert boss_hp < 842*.52
    expect(kills).to_have_text('19' if case=='pickoff' else '18')
    take(page,shots,case+'-lock')
    if case=='cross':
        drive.play(*DIRECTIONS[side],False)
        drive.tick(32)
        drive.reset()
    elif case=='pulse':
        drive.play(0,0,False,('nova',))
        drive.tick(6)
        assert not tell.get_attribute('data-tell')
    drive.tick({'hold':60,'cross':28,'pulse':54,'pickoff':60}[case])
    after=int(hunter.get_attribute('aria-valuenow'))
    after_boss=int(boss.get_attribute('aria-valuenow'))
    assert not tell.get_attribute('data-roost-open')
    print(case,side,'猎人',health,after,'巢母',boss_hp,after_boss,flush=True)
    take(page,shots,case+'-outcome')
    assert after==health-(22 if case=='hold' else 0),(case,health,after)
    if case=='cross':
        assert after_boss<boss_hp
    page.mouse.up()
    advance(page,'reward')
    expect(page.locator('.ew-fork-award').last).to_contain_text('蜕羽披扣')
    page.locator('.ew-field-card').filter(has_text='蜜囊').click()
    advance(page,'won')


def run(cases, shots):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for case in cases:
            ctx=browser.new_context(viewport={'width':1040,'height':680},locale='zh-CN',reduced_motion='reduce')
            errors=[]
            expedition(load(ctx,errors),ctx,case,shots)
            assert not errors,errors
            ctx.close()
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cases', nargs='+', choices=['hold','cross','pulse','pickoff'],default=['hold','cross','pulse','pickoff'])
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    run(args.cases,args.shots)
