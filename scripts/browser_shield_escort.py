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

    def claim():
        cards = page.locator('.ew-field-card')
        assert cards.count() == 3
        preferred = cards.filter(has_text='燧火机簧')
        pick(preferred if preferred.count() else cards.first)

    pick(page.get_by_role('button', name='标准狩猎'))
    pick(page.get_by_role('button', name='NIGHTMARE 梦魇狩猎', exact=False))
    if touch:
        pick(page.get_by_role('button', name='猎装工坊'))
        pick(page.locator('[data-frame-choice=wheel]'))
        pick(page.locator('.ew-forge-equip'))
    begin(page)
    advance(page, 'reward')
    expect(page.locator('.ew-fork-dossier')).to_contain_text('首波盾卫护阵')
    if case == 'flank':
        pick(page.get_by_role('button', name='接受转棱截阵'))
    claim()
    panel = page.locator('[data-escort]')
    expect(panel).to_have_attribute('data-escort', 'forming')
    hunter = page.get_by_role('meter', name='猎人生命')
    health = int(hunter.get_attribute('aria-valuenow'))
    drive = Controls(page, context, touch)
    if case == 'break':
        drive.play(0, -1, True)
        drive.tick(19)
    drive.play(0, 0, True)
    for _ in range(23):
        drive.tick(6)
        if panel.get_attribute('data-escort') == 'casting':
            break
    expect(panel).to_have_attribute('data-escort', 'casting')
    expect(panel).to_have_attribute('data-exposed', 'false')
    expect(page.locator('.ew-intro')).to_have_count(0)
    take(page, shots, case+'-lock')
    if case in ('wheel', 'flank'):
        drive.play(1, -1, True)
        drive.tick(52)
        expect(panel).to_have_attribute('data-exposed', 'true')
        expect(page.locator('[data-control=attack]')).to_have_attribute('data-state', 'full')
        take(page, shots, case+'-flank')
        drive.reset()
        drive.tick(33)
        expect(panel).to_contain_text('满蓄断咏')
        expect(page.locator('[data-tell=lattice]')).to_have_count(0)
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
        expect(hunter).to_have_attribute('aria-valuenow', str(health - 25))
    print(case, panel.inner_text().replace('\n', ' '), '生命', health, '→', hunter.get_attribute('aria-valuenow'), flush=True)
    take(page, shots, case+'-outcome')
    drive.reset()
    if case == 'flank':
        for _ in range(100):
            if page.locator('[data-prism-order=aim]').count():
                break
            page.evaluate('pilot.advance(3)')
        expect(page.locator('[data-prism-order=aim]')).to_be_visible()
        expect(panel).to_have_count(0)
    advance(page, 'reward')
    claim()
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
    parser.add_argument('--cases', nargs='+', choices=['front','flank','break','wheel'],
                        default=['front','flank','break','wheel'])
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    run(args.cases, args.shots)
