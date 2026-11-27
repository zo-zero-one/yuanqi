"""Earn both charms in production and check the actual slot on both sides of each departure."""
from playwright.sync_api import expect, sync_playwright

from browser_hunt_links import advance
from browser_moorings import begin
from browser_smoke import load


def reach_choices(page, route, arriving=None):
    begin(page)
    if arriving:
        expect(page.locator(f'[data-{arriving}-state=worn]')).to_be_visible()
    advance(page, 'reward')
    page.locator(f'[data-fork={route}]').click()
    cards = page.locator('.ew-field-card')
    preferred = cards.filter(has_text='贯星弩芯').or_(cards.filter(has_text='燧火机簧'))
    (preferred.first if preferred.count() else cards.first).click()
    advance(page, 'reward')
    expect(cards).to_have_count(3)
    return cards


def claim_text(card, text):
    action = card.locator('.ew-field-card-claim')
    expect(action).to_have_text(text)
    expect(action).to_be_visible()


def check_departure(page, charm, boss):
    expect(page.get_by_role('meter', name=boss+'生命')).to_be_visible()
    expect(page.locator(f'[data-{charm}-state=worn]')).to_be_visible()
    other = 'shuttle' if charm=='bell' else 'bell'
    expect(page.locator(f'[data-{other}-state]')).to_have_attribute(f'data-{other}-state','stored')


def run():
    with sync_playwright() as pw:
        with pw.chromium.launch(args=['--enable-unsafe-swiftshader']) as browser:
            ctx = browser.new_context(viewport={'width':1040,'height':680},locale='zh-CN')
            errors = []
            page = load(ctx, errors)
            cards = reach_choices(page, 'vault')
            names = cards.locator(':scope > strong').all_text_contents()
            weave = cards.filter(has_text='续织')
            claim_text(weave,'换佩星织梭并领取')
            claim_text(cards.filter(has_text='镜步'),'保留棘羽铃并领取')
            page.locator('[data-try-shuttle]').click()
            claim_text(weave,'保留星织梭并领取')
            page.locator('[data-try-bell]').click()
            assert names == cards.locator(':scope > strong').all_text_contents()
            claim_text(weave,'换佩星织梭并领取')
            page.keyboard.press(str(names.index('续织')+1))
            check_departure(page,'shuttle','霜冠鹿王')
            advance(page,'won')
            page.reload()

            cards = reach_choices(page, 'nest', 'shuttle')
            page.set_viewport_size({'width':390,'height':760})
            shell = cards.filter(has_text='蜜囊')
            claim_text(cards.filter(has_text='复鸣'),'换佩棘羽铃并领取')
            claim_text(shell,'保留星织梭并领取')
            page.locator('[data-finale=ferry]').click()
            shell.click()
            check_departure(page,'shuttle','渡火鸦')
            page.reload()

            cards = reach_choices(page, 'nest', 'shuttle')
            echo = cards.filter(has_text='复鸣')
            claim_text(echo,'换佩棘羽铃并领取')
            echo.click()
            check_departure(page,'bell','霜冠鹿王')
            page.reload()
            begin(page)
            expect(page.locator('[data-bell-state=worn]')).to_be_visible()
            assert not errors, errors
            print('续织换梭入王庭；蜜囊留梭入渡口；复鸣换铃入王庭，刷新重征仍佩铃。',flush=True)
            ctx.close()


if __name__=='__main__':
    run()
