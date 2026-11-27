"""Start in camp and verify the nightmare shrine's first cross via production controls."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def play(page, context, case, shots):
    touch = case == 'wheel'
    def pick(button):
        button.tap() if touch else button.click()

    def claim(required=None):
        cards = page.locator('.ew-field-card')
        assert cards.count() == 3
        preferred = cards.filter(has_text=required or '燧火机簧')
        if required:
            expect(preferred).to_have_count(1)
        pick(preferred if preferred.count() else cards.first)

    def check_stats(mode):
        pick(page.get_by_role('button',name='猎人修习'))
        table=page.get_by_role('table',name=mode+'敌方强度')
        for name, move, standard, nightmare in [
            ('雾松咒灵', '咒灵弹', (72, 13), (95, 19)),
            ('祭坛咒灵', '咒灵弹', (88, 17), (116, 25)),
            ('雾松棘铃蛾', '粉环', (61, 15), (81, 22)),
            ('巢穴棘铃蛾', '粉环', (82, 18), (108, 26)),
            ('祭坛精英盾卫', '重砸', (192, 30), (253, 44)),
            ('霜冠鹿王', '冲锋', (1150, 34), (1518, 49)),
            ('渡火鸦', '掠袭', (960, 24), (1267, 35)),
        ]:
            hp, hit = standard if mode=='标准' else nightmare
            row=table.get_by_role('row').filter(has=page.get_by_role('rowheader',name=name))
            expect(row.get_by_role('cell')).to_have_text([str(hp), move, str(hit)])
        pick(page.get_by_role('button',name='关闭',exact=True))

    if case in ('stats', 'front'):
        check_stats('标准')
    pick(page.get_by_role('button', name='标准狩猎'))
    pick(page.get_by_role('button', name='NIGHTMARE 梦魇狩猎', exact=False))
    if case in ('stats', 'front'):
        check_stats('梦魇')
    if case=='stats':
        print('营地标准、梦魇敌方强度表验证通过', flush=True)
        return
    if touch:
        pick(page.get_by_role('button', name='猎装工坊'))
        pick(page.locator('[data-frame-choice=wheel]'))
        pick(page.locator('.ew-forge-equip'))
    comparison = case in ('flank', 'blocked')
    seed = {'flank':2147483648, 'blocked':0}.get(case, 1026550180)
    begin(page, seed)
    advance(page, 'reward')
    expect(page.locator('.ew-fork-dossier')).to_contain_text('首波盾卫护阵')
    if comparison:
        pick(page.get_by_role('button', name='接受转棱截阵'))
    claim('贯星弩芯' if comparison else None)
    panel = page.locator('[data-escort]')
    expect(panel).to_have_attribute('data-escort', 'forming')
    hunter = page.get_by_role('meter', name='猎人生命')
    health = int(hunter.get_attribute('aria-valuenow'))
    side = int(panel.get_attribute('data-pounce'))
    expect(panel).to_contain_text('左狼先扑' if side == -1 else '右狼先扑')
    drive = Controls(page, context, touch)
    if case == 'break':
        drive.play(0, -1, True)
        drive.tick(19)
    drive.play(0, 0, True)
    drive.tick(84 - (22 if case == 'break' else 0))
    expect(panel).to_have_attribute('data-escort', 'casting')
    expect(panel).to_have_attribute('data-exposed', 'false')
    expect(page.locator('.ew-intro')).to_have_count(0)
    take(page, shots, case+'-lock')
    if comparison or touch:
        attack = page.locator('[data-control=attack]')
        if comparison:
            assert side == (1 if case == 'blocked' else -1)
        drive.play(1 if comparison else -side, -1, True)
        drive.tick(52)
        expect(panel).not_to_have_attribute('data-pounce', str(side))
        if case == 'blocked':
            expect(hunter).to_have_attribute('aria-valuenow', str(health - 22))
            expect(page.get_by_text('首扑命中 · 蓄力中断', exact=True)).to_be_visible()
            expect(panel).to_contain_text('后排已露 · 蓄满再松手')
            expect(attack).not_to_have_attribute('data-state', 'full')
            take(page, shots, case+'-hit')
        else:
            expect(panel).to_have_attribute('data-exposed', 'true')
            expect(panel).to_contain_text('后排已露 · 松手断咏')
            expect(attack).to_have_attribute('data-state', 'full')
            take(page, shots, case+'-flank')
        drive.reset()
        drive.tick(72 if comparison else 33)
        if case == 'blocked':
            expect(panel).to_have_attribute('data-escort', 'released')
        else:
            expect(panel).to_contain_text('满蓄断咏')
            expect(page.locator('[data-tell=lattice]')).to_have_count(0)
        if comparison:
            expect(hunter).to_have_attribute('aria-valuenow', str(health - (22 if case == 'blocked' else 0)))
    elif case == 'break':
        drive.play(0, 0, True, ('nova',))
        drive.tick(9)
        expect(panel).to_have_attribute('data-escort-shield', '已破')
        expect(panel).to_have_attribute('data-escort', 'casting')
        take(page, shots, case+'-shield')
        drive.tick(86)
        drive.play(1, 1, True, ('dash',))
        drive.tick(36)
        expect(panel).to_contain_text('首道裁线已落')
        expect(hunter).to_have_attribute('aria-valuenow', str(health))
    else:
        drive.tick(128)
        expect(panel).to_have_attribute('data-escort', 'released')
        expect(hunter).to_have_attribute('aria-valuenow', str(health - 29))
    print(case, panel.inner_text().replace('\n', ' '), '生命', health, '→', hunter.get_attribute('aria-valuenow'), flush=True)
    take(page, shots, case+'-outcome')
    drive.reset()
    if comparison:
        for _ in range(100):
            if page.locator('[data-prism-order=aim]').count():
                break
            page.evaluate('pilot.advance(3)')
        expect(page.locator('[data-prism-order=aim]')).to_be_visible()
        expect(panel).to_have_count(0)
    advance(page, 'reward')
    claim()
    if case=='front':
        expect(page.get_by_role('meter',name='霜冠鹿王生命')).to_have_attribute('aria-valuenow','1518')
        start=int(hunter.get_attribute('aria-valuenow'))
        for _ in range(45):
            drive.tick(6)
            if int(hunter.get_attribute('aria-valuenow')) != start:
                break
        expect(hunter).to_have_attribute('aria-valuenow',str(start-49))
        print(f'鹿王冲锋，生命 {start} → {start-49}',flush=True)
    advance(page, 'won')


def run(cases, shots):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for case in cases:
            touch = case == 'wheel'
            width, height = (390, 844) if touch else (1040, 680)
            ctx = browser.new_context(viewport={'width':width, 'height':height},
                                      has_touch=touch, is_mobile=touch, locale='zh-CN')
            errors = []
            play(load(ctx, errors), ctx, case, shots)
            assert not errors, errors
            ctx.close()
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cases', nargs='+', choices=['stats','front','flank','blocked','break','wheel'],
                        default=['front','flank','blocked','break','wheel'])
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    run(args.cases, args.shots)
