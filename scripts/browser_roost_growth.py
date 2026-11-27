"""Earn one rank and compare both fire bows on the same nightmare roost seed."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def compare_rank(page, context, rank, shots, release):
    boss = page.get_by_role('meter', name='琥珀巢母生命')
    guard = page.get_by_role('meter', name='掠翅护卫生命')
    kills = page.locator('.ew-tally b').last
    cue = page.locator('.ew-objective strong')
    begin(page, 2147483648)
    hunter = page.get_by_role('meter', name='猎人生命')
    expect(hunter).to_have_attribute('aria-valuemax', str(100 + 10 * rank))
    expect(page.locator('[data-worn-trophy]')).to_have_count(0)
    advance(page, 'reward')
    page.locator('[data-fork=nest]').click()
    core = page.locator('.ew-field-card').filter(has_text='贯星弩芯')
    expect(core).to_contain_text('22.05 → 27.56' if rank else '21 → 26.25')
    core.click()

    for _ in range(230):
        if kills.inner_text() == '18':
            break
        page.evaluate('pilot.advance(2)')
    expect(kills).to_have_text('18')
    page.evaluate('pilot.reset()')
    drive = Controls(page, context, False)
    for _ in range(60):
        if boss.count():
            break
        drive.tick(3)
    expect(boss).to_have_attribute('aria-valuenow', '842')
    expect(guard).to_have_attribute('aria-valuenow', '99')

    if rank == 0 and not release:
        desktop = page.viewport_size
        page.set_viewport_size({'width': 390, 'height': 844})
        objective = page.locator('.ew-objective').bounding_box()
        row = guard.bounding_box()
        assert row['y'] >= objective['y'] + objective['height']
        assert 0 <= row['x'] and row['x'] + row['width'] <= 390
        take(page, shots, 'guard-narrow')
        page.set_viewport_size(desktop)

    # Keep J held across the kill. Releasing a full draw would add a charged arrow.
    drive.play(0, 0, True)
    readings = [99]
    for _ in range(60):
        drive.tick(3)
        if not guard.count():
            break
        current = int(guard.get_attribute('aria-valuenow'))
        if current != readings[-1]:
            readings.append(current)
            if current == 3:
                take(page, shots, 'rank-0-third')
    expect(guard).to_have_count(0)
    expect(kills).to_have_text('19')
    expect(boss).to_have_attribute('aria-valuenow', '842')
    assert readings == ([99, 72, 44] if rank else [99, 73, 47, 3]), readings
    if rank:
        take(page, shots, 'rank-1-third')

    cast = False
    releases = 0
    for _ in range(120):
        tell = cue.get_attribute('data-tell')
        if tell == 'wingbeat':
            break
        use_skill = tell == 'husks' and not cast
        if use_skill:
            expect(page.locator('[data-control=skill]')).to_have_attribute('aria-label', '武技，就绪')
            cast = True
        # In the second comparison, release at the pods and again on the next full draw.
        if release and cast and releases < 2 and page.locator('[data-control=attack]').get_attribute('data-state') == 'full':
            drive.play(0, 0, False, ('skill',) if use_skill else ())
            drive.tick(3)
            drive.play(0, 0, True)
            releases += 1
        elif use_skill:
            drive.play(0, 0, True, ('skill',))
        drive.tick(3)
    assert releases == (2 if release else 0)
    assert cast
    expect(cue).to_have_attribute('data-tell', 'wingbeat')
    eyebrow = page.locator('.ew-boss > span')
    expect(eyebrow).to_contain_text('7.35 米' if release and rank else '6.7 米')
    radius = eyebrow.inner_text()
    health = boss.get_attribute('aria-valuenow')
    print(f'兵刃 {rank} 阶，护卫 {readings} → 击倒，巢母 {health}/842，{radius}', flush=True)
    take(page, shots, f'rank-{rank}-wingbeat')
    if rank and not release:
        # The phase may change after the ring locks. Its active warning keeps its original size.
        for _ in range(18):
            if int(boss.get_attribute('aria-valuenow')) <= 437:
                break
            drive.tick(3)
        assert int(boss.get_attribute('aria-valuenow')) <= 437
        expect(page.locator('.ew-boss > span')).to_contain_text('6.7 米')
    drive.reset()
    advance(page, 'reward')
    page.locator('.ew-field-card').filter(has_text='蜜囊').click()
    advance(page, 'won')


def run(shots, release):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=['--enable-unsafe-swiftshader'])
        context = browser.new_context(viewport={'width': 1040, 'height': 680},
                                      locale='zh-CN', reduced_motion='reduce')
        errors = []
        page = load(context, errors)
        page.get_by_role('button', name='标准狩猎').click()
        page.get_by_role('button', name='NIGHTMARE 梦魇狩猎', exact=False).click()
        compare_rank(page, context, 0, shots, release)
        expect(page.locator('[data-training-result]')).to_contain_text('100 → 110')
        page.get_by_role('button', name='返回营地', exact=True).click()
        page.get_by_role('button', name='猎装工坊').click()
        page.locator('.ew-trophy-cab summary').click()
        page.get_by_role('button', name='卸下蜕羽披扣').click()
        page.reload()
        compare_rank(page, context, 1, shots, release)
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--shots', type=Path)
    parser.add_argument('--release', action='store_true', help='release on the seedpods and again when fully drawn')
    args = parser.parse_args()
    run(args.shots, args.release)
