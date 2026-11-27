"""Verify both hunt links on the production court, starting each expedition at camp."""
import argparse
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load, take


def advance(page, goal):
    arena = page.locator('.ew-play')
    for _ in range(250):
        screen = arena.get_attribute('data-screen')
        if screen == goal:
            page.evaluate('pilot.reset()')
            return
        assert screen == 'fight', arena.inner_text()
        page.evaluate('pilot.advance(6)')
    raise AssertionError('Expedition did not reach ' + goal)


def cooldown(page, control):
    label = page.locator(f'[data-control={control}]').get_attribute('aria-label')
    match = re.search(r'冷却 ([\d.]+)', label)
    if match:
        return float(match[1])
    assert '就绪' in label, label
    return 0


def expedition(page, context, wheel, shots):
    frame = 'wheel' if wheel else 'bow'
    def pick(button):
        button.tap() if wheel else button.click()

    def capture(label):
        take(page, shots, f'{frame}-{label}')

    def option(value):
        return page.locator(f'[data-link-option={value}]')

    def claim():
        cards = page.locator('.ew-field-card')
        assert cards.count() == 3
        preferred = cards.filter(has_text='贯星弩芯').or_(cards.filter(has_text='燧火机簧'))
        pick(preferred.first if preferred.count() else cards.first)

    if wheel:
        pick(page.get_by_role('button', name='猎装工坊'))
        pick(page.locator('[data-frame-choice=wheel]'))
        pick(page.locator('.ew-forge-equip'))
        pick(page.get_by_role('button', name='猎人修习'))
        page.get_by_role('radio', name='武技专精', exact=False).check()
        pick(page.get_by_role('button', name='关闭', exact=True))
    begin(page)
    advance(page, 'reward')
    style, other = ('skillFirst', 'drawFirst') if wheel else ('drawFirst', 'skillFirst')
    expect(option(style)).to_have_attribute('aria-pressed', 'true')
    pick(option(other))
    expect(option(other)).to_have_attribute('aria-pressed', 'true')
    pick(option(style))
    capture('style')
    claim()
    strip = page.locator('[data-link-uses]')
    expect(strip).to_contain_text('武技起手' if wheel else '满蓄起手')
    advance(page, 'reward')
    expect(option('pursuit')).to_have_attribute('aria-pressed', 'true')
    pick(option('escape' if wheel else 'pursuit'))
    capture('finish')
    claim()
    boss = page.get_by_role('meter', name='霜冠鹿王生命')
    expect(boss).to_have_attribute('aria-valuenow', '1150')
    uses = int(strip.get_attribute('data-link-uses'))
    drive = Controls(page, context, wheel)

    if wheel:
        drive.play(0, -1, False, ('dash',))
        drive.tick(24)
        drive.reset()
    drive.play(0, 0, True)
    drive.tick(57)
    expect(page.locator('[data-control=attack]')).to_have_attribute('data-state', 'full')
    if wheel:
        drive.play(0, 0, True, ('skill',))
        drive.tick(6)
    else:
        drive.reset()
        drive.tick(32)
    expect(strip).to_have_attribute('data-marked', 'true')
    expect(strip).to_contain_text('满蓄追印' if wheel else '武技追印')
    expect(page.locator('.ew-intro')).to_have_count(0)
    capture('mark')
    if wheel:
        dash = cooldown(page, 'dash')
        skill = cooldown(page, 'skill')
        drive.reset()
        drive.tick(12)
        expect(strip).to_have_attribute('data-link-uses', str(uses + 1))
        after = cooldown(page, 'skill')
        assert dash > .23 and cooldown(page, 'dash') == 0, dash
        assert 1.55 < skill - after < 1.9, (skill, after)
        print(f'回锋 · 回身，闪避 {dash} → 就绪，武技 {skill} → {after} 秒', flush=True)
    else:
        hp = int(boss.get_attribute('aria-valuenow'))
        drive.play(0, 0, False, ('skill',))
        drive.tick(42)
        after = int(boss.get_attribute('aria-valuenow'))
        # Two level-three stars at 31.2 plus the flat 36-point finisher, rounded on the HUD.
        assert hp - after in (98,99), (hp,after)
        print(f'引弦 · 追斩，两段星雨 {hp} → {after}，共 98.4 伤害', flush=True)
    expect(strip).to_have_attribute('data-link-uses', str(uses + 1))
    expect(strip).to_contain_text('闪避就绪' if wheel else '追伤 +36')
    capture('hit')
    drive.reset()
    advance(page, 'won')
    recap = page.locator('[data-link-total]')
    expect(recap).to_contain_text('回锋 · 回身' if wheel else '引弦 · 追斩')
    assert int(recap.get_attribute('data-link-total')) >= uses + 1
    capture('won')
    print(frame, recap.inner_text(), flush=True)


def run(frames, shots):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for frame in frames:
            wheel = frame == 'wheel'
            size = (390, 844) if wheel else (1040, 680)
            ctx = browser.new_context(viewport=dict(zip(('width', 'height'), size)),
                                      locale='zh-CN', has_touch=wheel, is_mobile=wheel)
            errors = []
            page = load(ctx, errors)
            expedition(page, ctx, wheel, shots)
            assert not errors, errors
            ctx.close()
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--frames', nargs='+', choices=['bow', 'wheel'], default=['bow', 'wheel'])
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    run(args.frames, args.shots)
