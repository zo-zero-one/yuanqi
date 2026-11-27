"""Verify both field finds and their departure rewards in the production build."""
from playwright.sync_api import expect, sync_playwright

from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load


def hunt(page, context, item, name, upgrade, route, hint):
    begin(page)
    finds = page.get_by_label('雾松遗物')
    for _ in range(300):
        if finds.count():
            break
        page.evaluate('pilot.advance(2)')
    expect(finds.get_by_text('走近拾取一件')).to_be_visible()
    expect(finds.locator('small')).to_have_count(2)
    page.evaluate('pilot.reset()')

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
    advance(page, 'reward')
    cards = page.locator('.ew-field-card')
    expect(cards).to_have_count(3)
    page.locator(f'[data-fork={route}]').click()
    expect(page.locator('[data-mist-route]')).to_contain_text(hint)
    cards.filter(has_text=upgrade).click()
    expect(page.locator('[data-screen=fight]')).to_be_visible()
    expect(held).to_contain_text('倒地续线' if item == 'twinBell' else '满钉断咏')
    print(f'{name} → {upgrade}，已在所选路线装备', flush=True)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for case in [('twinBell','双生铃','续响铃舌','nest','巢母与掠翅同场'),
                     ('rendNail','裂甲钉','断咏钉头','classic','三钉齐拔可断裁线')]:
            ctx = browser.new_context(viewport={'width':1040,'height':680}, locale='zh-CN')
            errors = []
            hunt(load(ctx, errors), ctx, *case)
            assert not errors, errors
            ctx.close()
        browser.close()


if __name__ == '__main__':
    run()
