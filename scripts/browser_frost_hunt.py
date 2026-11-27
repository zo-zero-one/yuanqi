"""Check the frost shade through the camp guide, real court fight and victory screen."""
from playwright.sync_api import expect, sync_playwright
from browser_hunt_links import advance
from browser_mirrors import Controls
from browser_moorings import begin
from browser_smoke import load


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        context = browser.new_context(viewport={'width':1040,'height':680}, locale='zh-CN')
        errors = []
        page = load(context, errors)
        page.get_by_role('button', name='猎人修习').click()
        row = page.get_by_role('row', name='鹿王霜影 130 侧射 14')
        expect(row).to_be_visible()
        page.get_by_role('button', name='关闭', exact=True).click()
        begin(page)
        for _ in range(2):
            advance(page, 'reward')
            cards = page.locator('.ew-field-card')
            flint = cards.filter(has_text='燧火机簧')
            (flint if flint.count() else cards.first).click()

        stag = page.get_by_role('meter', name='霜冠鹿王生命')
        shade = page.get_by_role('meter', name='霜影生命')
        arena = page.locator('.ew-play')
        expect(stag).to_have_attribute('aria-valuemax','1150')
        expect(shade).to_have_count(0)
        # Normal arrows bring the stag to half. Hold fire there so it has time to start a volley.
        drive = Controls(page, context, False)
        for i in range(400):
            if shade.count() or arena.get_attribute('data-screen') != 'fight':
                break
            hp = int(stag.get_attribute('aria-valuenow'))
            x,z = [(1,0),(0,-1),(-1,0),(0,1)][(i//16)%4]
            drive.play(x,z,hp>575)
            drive.tick(6)
        drive.reset()
        assert shade.count(), arena.inner_text()
        expect(shade).to_have_attribute('aria-valuemax','130')
        expect(shade).to_contain_text('紫线侧射')
        hp = int(stag.get_attribute('aria-valuenow'))
        assert 0 < hp <= 575, hp
        print(f'鹿王 {hp}/1150，霜影 {shade.get_attribute("aria-valuenow")}/130，侧射已锁线',flush=True)
        advance(page,'won')
        expect(page.locator('[data-stag-prize]')).to_be_visible()
        assert not errors,errors
        context.close()
        browser.close()


if __name__ == '__main__':
    run()
