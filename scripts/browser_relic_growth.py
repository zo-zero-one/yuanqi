"""Check relic forecasts against ordinary production inputs and the displayed health meters."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def verify_volley(page, context, case, shots):
    cards = page.locator('.ew-field-card')
    drive = Controls(page, context, False)
    if case == 'twin':
        choice = cards.filter(has_text='双生箭羽')
        expect(choice).to_contain_text('普通主箭与两侧箭全中 44.1')
    else:
        spring = cards.filter(has_text='燧火机簧')
        expect(spring).to_contain_text('300 → 217 毫秒')
        choice = spring if case == 'flint' else cards.filter(has_text='小小太阳')
    choice.scroll_into_view_if_needed()
    take(page, shots, case+'-offer')
    choice.click()
    advance(page, 'reward')
    # Keep the bow's damage and cadence identical to its first reward loadout.
    neutral = cards.filter(has_text='狐影披扣').or_(cards.filter(has_text='常青心木')).or_(cards.filter(has_text='小小太阳'))
    neutral.first.click()
    boss = page.get_by_role('meter', name='霜冠鹿王生命')
    expect(boss).to_have_attribute('aria-valuenow', '1518')
    drive.tick(3)

    def burst(frames, settle):
        drive.play(0, 0, True)
        drive.tick(frames)
        drive.reset()
        drive.tick(settle)

    if case == 'twin':
        burst(3, 31)
        expect(boss).to_have_attribute('aria-valuenow', '1497')
        take(page, shots, 'twin-far')
        drive.play(0, -1, False)
        drive.tick(32)
        drive.reset()
        burst(3, 20)
        expect(boss).to_have_attribute('aria-valuenow', '1453')
        take(page, shots, 'twin-near')
        print('鹿王，远射 1518 → 1497，靠近再射 1497 → 1453', flush=True)
    else:
        burst(16, 32)
        after = '1476' if case == 'flint' else '1497'
        expect(boss).to_have_attribute('aria-valuenow', after)
        take(page, shots, case+'-burst')
        print(f'{case}，按住 16 步，鹿王 1518 → {after}', flush=True)
    advance(page, 'won')


def run_case(page, context, case, shots):
    touch = case == 'wheel'
    def pick(button):
        button.tap() if touch else button.click()

    pick(page.get_by_role('button', name='标准狩猎'))
    pick(page.get_by_role('button', name='NIGHTMARE 梦魇狩猎', exact=False))
    if touch:
        pick(page.get_by_role('button', name='猎装工坊'))
        pick(page.locator('[data-frame-choice=wheel]'))
        pick(page.locator('.ew-forge-equip'))
    begin(page, 0 if case in ('flint','control') else 2147483648)
    advance(page, 'reward')
    if case in ('flint','control','twin'):
        verify_volley(page, context, case, shots)
        return

    cards = page.locator('.ew-field-card')
    expect(cards).to_have_count(3)
    core = cards.filter(has_text='贯星弩芯')
    root = cards.filter(has_text='常青心木')
    expect(core).to_contain_text('环刃去程伤害' if touch else '普通主箭伤害')
    expect(core).to_contain_text('18.06 → 22.58' if touch else '21 → 26.25')
    # The combat HUD remains behind the inert reward dialog.
    meter = page.locator('[role=meter][aria-label=猎人生命]')
    hp = int(meter.get_attribute('aria-valuenow'))
    cap = int(meter.get_attribute('aria-valuemax'))
    supply = min(18, cap-hp)
    expect(root).to_contain_text(f'{hp}/{cap} → {hp+30+supply}/{cap+30}')
    expect(root).to_contain_text(f'其中换区补给 +{supply}')
    if case == 'root':
        assert hp < cap
    twin = cards.filter(has_text='双生箭羽')
    expect(twin).to_contain_text('单支侧箭伤害')
    expect(twin).to_contain_text('11.55')
    expect(twin).to_contain_text('去程环刃与两侧箭全中 41.16' if touch else '普通主箭与两侧箭全中 44.1')
    option = root if case == 'root' else core
    option.scroll_into_view_if_needed()
    assert option.evaluate('el=>el.scrollWidth<=el.clientWidth')
    take(page, shots, case+'-offer')
    if case == 'bow':
        page.keyboard.press(core.locator('kbd').inner_text().lstrip('0'))
    else:
        pick(option)
    expect(page.locator('.ew-sector h1')).to_have_text('沉星祭坛')
    gain = 30 if case == 'root' else 0
    expect(meter).to_have_attribute('aria-valuenow', str(hp+gain+supply))
    expect(meter).to_have_attribute('aria-valuemax', str(cap+gain))
    if case == 'root':
        take(page, shots, 'root-arrival')
        print(f'心木 {hp}/{cap} → {hp+gain+supply}/{cap+gain}，含换区补给 {supply}', flush=True)

    drive = Controls(page, context, touch)
    if case != 'root':
        # Approach the leading wolf from its flank; the ordinary tap now aims at it.
        side = int(page.locator('[data-escort]').get_attribute('data-pounce'))
        drive.play(side, 0, False)
        drive.tick(49)
        drive.play(0, -1, False)
        drive.tick(34)
        drive.reset()
        drive.play(0, 0, True)
        drive.tick(3)
        drive.reset()
        drive.tick(18)
        take(page, shots, case+'-wolf')

    advance(page, 'reward')
    # Keep the next hit a single ordinary primary.
    pick(cards.filter(has_not_text='双生箭羽').first)
    if case != 'root':
        boss = page.get_by_role('meter', name='霜冠鹿王生命')
        full = int(boss.get_attribute('aria-valuemax'))
        expect(boss).to_have_attribute('aria-valuenow', str(full))
        drive.play(0, -1, False)
        drive.tick(22)
        drive.play(0, 0, True)
        drive.tick(3)
        drive.reset()
        for _ in range(18):
            drive.tick(3)
            if int(boss.get_attribute('aria-valuenow')) != full:
                break
        damage = 22.575 if touch else 26.25
        expect(boss).to_have_attribute('aria-valuenow', str(math.ceil(full-damage)))
        take(page, shots, case+'-boss')
        print(f'{case} 普通直击 {damage:g}，鹿王血条 {full} → {math.ceil(full-damage)}', flush=True)
    advance(page, 'won')
    if case == 'root':
        expect(page.locator('[data-training-result]')).to_contain_text('100 → 110')
        page.get_by_role('button', name='返回营地', exact=True).click()
        page.reload()
        begin(page, 2147483648)
        expect(meter).to_have_attribute('aria-valuemax', '110')
        advance(page, 'reward')
        expect(core).to_contain_text('22.05 → 27.56')
        core.scroll_into_view_if_needed()
        take(page, shots, 'rank-one-offer')
        pick(core)
        expect(page.locator('.ew-sector h1')).to_have_text('沉星祭坛')
        print('一阶兵刃，普通主箭 22.05 → 27.56', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    cases = ['bow','wheel','root','flint','control','twin']
    parser.add_argument('--cases', nargs='+', choices=cases, default=cases)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for case in args.cases:
            touch = case == 'wheel'
            width, height = (390,844) if touch else (1040,680)
            context = browser.new_context(viewport={'width':width,'height':height}, has_touch=touch,
                                          is_mobile=touch, locale='zh-CN')
            errors = []
            run_case(load(context,errors), context, case, args.shots)
            assert not errors, errors
            context.close()
            print('PASS',case,flush=True)
        browser.close()
