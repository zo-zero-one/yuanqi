"""Earn training through production controls, use the next rank and hit a real boss with Q."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser_hunt_links import advance
from browser_moorings import begin, expedition
from browser_smoke import load, take


def run(shots, session_only):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport={'width':1000,'height':680}, locale='zh-CN')
        if session_only:
            ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})")
        errors=[]
        p=load(ctx,errors)
        def button(name): return p.get_by_role('button',name=name,exact=True)
        hp=p.get_by_role('meter',name='猎人生命')
        def home():
            button('暂停游戏').click(force=True)
            button('返回营地').click(force=True)
        begin(p)
        expect(hp).to_have_attribute('aria-valuemax','100')
        for level, cap, hit, skill in [(1,100,'21 → 23.1','26 → 28.6'),(2,115,'23.1 → 25.2','28.6 → 31.2')]:
            expect(p.locator('.ew-life-title strong')).to_contain_text(f'{level} 级')
            advance(p,'reward')
            growth=p.get_by_role('region',name='本局升级')
            expect(growth).to_contain_text(f'{level} → {level+1} 级')
            expect(growth).to_contain_text(f'{cap} → {cap+15}')
            expect(growth).to_contain_text(hit)
            expect(growth).to_contain_text(skill)
            p.set_viewport_size({'width':390,'height':844})
            assert growth.evaluate('el=>el.scrollWidth<=el.clientWidth')
            p.set_viewport_size({'width':1000,'height':680})
            cards=p.locator('.ew-field-card')
            cards.filter(has_not_text='常青心木').filter(has_not_text='贯星弩芯').first.click()
            expect(hp).to_have_attribute('aria-valuemax',str(cap+15))
        expect(p.locator('.ew-life-title strong')).to_contain_text('3 级')
        advance(p,'won')
        expect(p.locator('[data-training-result]')).to_contain_text('100 → 110')
        take(p,shots,'rank-earned')
        button('沿用原装备再出猎').click(force=True)
        expect(hp).to_have_attribute('aria-valuemax','110')
        expect(p.locator('.ew-life-title strong')).to_contain_text('1 级')
        home()
        if not session_only: p.reload()
        button('猎人修习').click()
        expect(p.locator('[data-training-rank]')).to_contain_text('110')
        p.get_by_role('radio',name='武技专精',exact=False).check()
        expect(p.locator('.ew-training-loadout')).to_contain_text('28.08 × 2')
        take(p,shots,'camp')
        p.set_viewport_size({'width':390,'height':844})
        assert p.locator('.ew-training').evaluate('el=>el.scrollWidth<=el.clientWidth')
        take(p,shots,'camp-mobile')
        button('关闭').click()
        if not session_only: p.reload()
        button('猎人修习').click()
        expect(p.get_by_role('radio',name='武技专精',exact=False)).to_be_checked()
        button('关闭').click()
        p.set_viewport_size({'width':1000,'height':680})
        begin(p)
        expedition(p,stop_at_finale=True)
        boss=p.get_by_role('meter',name='霜冠鹿王生命')
        expect(boss).to_have_attribute('aria-valuenow','1150')
        p.keyboard.press('q')
        p.evaluate('framesFor(48)')
        expect(boss).to_have_attribute('aria-valuenow','1083')
        expect(p.locator('.ew-boss-health')).to_have_text('1083 / 1150')
        take(p,shots,'boss-q')
        for _ in range(180):
            if p.locator('[data-screen=lost]').count(): break
            p.evaluate('framesFor(45)')
        expect(p.locator('[data-training-result]')).to_contain_text('110 → 120')
        button('再次出猎').click(force=True)
        expect(hp).to_have_attribute('aria-valuemax','120')
        assert not errors,errors
        ctx.close()
        browser.close()
        print('PASS: win 100→110, same-page retry, camp focus, two Q impacts 1150→1083, loss 110→120;', 'session-only storage' if session_only else 'persisted through reload')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--shots',type=Path)
    parser.add_argument('--session-only',action='store_true')
    args=parser.parse_args()
    run(args.shots,args.session_only)
