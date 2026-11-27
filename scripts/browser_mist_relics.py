"""Verify three seeded approaches before collection, both upgrades, and skipping a find."""
from playwright.sync_api import expect, sync_playwright

from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load


def reveal(page, seed, encounter, title):
    begin(page, seed)
    objective = page.locator('.ew-objective')
    scout = objective.locator('[data-mist-encounter]')
    finds = page.get_by_label('雾松遗物')
    for _ in range(300):
        if scout.count():
            break
        page.evaluate('pilot.advance(2)')
    expect(scout).to_have_attribute('data-mist-encounter', encounter)
    expect(scout).to_have_text(title)
    expect(objective.locator('span b').first).to_have_text('1')
    expect(finds).to_have_count(0)
    page.evaluate('pilot.reset()')
    for _ in range(10):
        page.evaluate('framesFor(6)')
        if finds.count():
            break
    expect(finds.get_by_text('走近拾取一件')).to_be_visible()
    expect(finds.locator('small')).to_have_count(2)
    return finds


def hunt(page, context, seed, encounter, title, item, name, upgrade, route, hint):
    finds = reveal(page, seed, encounter, title)
    move = Controls(page, context, False)
    held = page.locator('[data-mist-held]')
    for _ in range(70):
        if held.count():
            break
        direction = finds.locator(f'[data-mist-find={item}]').inner_text().split()[0]
        move.play(int('东' in direction) - int('西' in direction),
                  int('南' in direction) - int('北' in direction), False)
        move.tick(6)
    move.reset()
    expect(held).to_have_attribute('data-mist-held', item)
    expect(finds).to_have_count(0)
    # Finish walking or waiting for entry with the field still live.
    move.tick(66)
    expect(page.locator('[data-mist-encounter]')).to_have_attribute('data-mist-encounter', encounter)
    expect(page.locator('.ew-objective span b').first).to_have_text('2')
    advance(page, 'reward')
    cards = page.locator('.ew-field-card')
    expect(cards).to_have_count(3)
    page.locator(f'[data-fork={route}]').click()
    expect(page.locator('[data-mist-route]')).to_contain_text(hint)
    cards.filter(has_text=upgrade).click()
    expect(page.locator('[data-screen=fight]')).to_be_visible()
    expect(held).to_contain_text('倒地续线' if item == 'twinBell' else '满钉断咏')
    print(f'{title} · {name} → {upgrade}，已在所选路线装备', flush=True)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx = browser.new_context(viewport={'width':1040,'height':680}, locale='zh-CN')
        errors = []
        page = load(ctx, errors)
        reveal(page, 22, 'classic', '棘羽散阵')
        advance(page, 'reward')
        expect(page.locator('.ew-field-card')).to_have_count(3)
        expect(page.locator('[data-mist-held]')).to_have_count(0)
        expect(page.locator('[data-mist-route]')).to_have_count(0)
        assert not errors, errors
        ctx.close()
        print('棘羽散阵 · 跳过遗物，清场三选一', flush=True)
        for case in [(23,'wolves','狼群过林','twinBell','双生铃','续响铃舌','nest','巢母与掠翅同场'),
                     (21,'beacon','咒灵围灯','rendNail','裂甲钉','断咏钉头','classic','三钉齐拔可断裁线')]:
            ctx = browser.new_context(viewport={'width':1040,'height':680}, locale='zh-CN')
            errors = []
            hunt(load(ctx, errors), ctx, *case)
            assert not errors, errors
            ctx.close()
        browser.close()


if __name__ == '__main__':
    run()
