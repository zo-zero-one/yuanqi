"""Start the production game where localStorage access itself throws SecurityError."""
from playwright.sync_api import sync_playwright
from browser_smoke import load
from browser_forge import FRAME_CLOCK


def run():
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--enable-unsafe-swiftshader']); c=b.new_context(locale='zh-CN',viewport={'width':980,'height':680})
        c.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError')}})")
        errors=[]; p=load(c,errors); p.set_default_timeout(8000)
        p.get_by_role('button',name='猎装工坊').click(); star=p.locator('button[data-bow-skill=starRain]'); assert star.get_attribute('aria-pressed')=='true'
        p.locator('button[data-bow-skill=reversePlume]').click(); p.locator('.ew-forge-equip').click(); assert p.get_by_text('本机存储不可用',exact=False).is_visible()
        p.get_by_role('button',name='开始远征').click(); p.locator('.ew-play[data-screen=fight][data-bow-skill=reversePlume]').wait_for(); p.evaluate(FRAME_CLOCK); p.keyboard.press('q'); p.evaluate('advanceFrames(4)'); assert p.locator('[data-form-event=pin]').is_visible()
        for _ in range(70):
            if p.locator('[data-screen=lost]').count():break
            p.evaluate('advanceFrames(12)')
        p.get_by_role('button',name='再次出猎').click(); p.locator('.ew-play[data-screen=fight][data-bow-skill=reversePlume]').wait_for(); assert p.locator('[data-control=skill]').get_attribute('data-state')=='ready'
        p.reload(); p.get_by_role('button',name='猎装工坊').click(); assert star.get_attribute('aria-pressed')=='true'; assert not errors,errors; b.close()
    print('PASS storage getter disabled: cold start, default, page-only equip, actual pin, death/retry and refresh fallback')


if __name__=='__main__':run()
