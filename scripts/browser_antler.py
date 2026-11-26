"""Earn the stag clasp from camp and follow its visible bearing in the next expedition."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_cart import DIRECTIONS
from browser_fork import archive, trip, RNG
from browser_mirrors import CLOCK, Controls
from browser_smoke import load


def hunt(browser, case, size, shots, frames=None):
    touch = case == 'wheel'
    width, height = size if touch else (1000, 690)
    ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch,
                              is_mobile=touch, reduced_motion='reduce' if touch else 'no-preference')
    errors = []
    page = load(ctx, errors)
    def press(node):
        node.tap(force=True) if touch else node.click(force=True)
    def capture(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots/f'{case}-{width}-{name}.png'))
    if touch:
        press(page.get_by_role('button',name='关闭声音'))
        press(page.get_by_role('button',name='猎装工坊'))
        press(page.locator('[data-frame-choice=wheel]'))
        press(page.locator('.ew-forge-equip'))
    if case == 'keep':
        press(page.get_by_role('button',name='标准狩猎'))
        press(page.get_by_role('button',name='NIGHTMARE 梦魇狩猎',exact=False))
    trip(page, errors, 'vault' if case=='keep' else 'classic', None, mobile=touch, stay_on_victory=True)
    card = page.locator('[data-stag-prize]')
    assert card.is_visible() and card.locator('img').evaluate('img=>img.complete && img.naturalWidth>0')
    book=page.evaluate("JSON.parse(localStorage.getItem('emberward.log.v1'))")
    assert book['wins']==book['runs']==1
    assert book['entries'][0]['hunt']['lord']==(case=='keep')
    before = archive(page)
    assert 'antler' in before['owned']
    assert before['active'] == ('lens' if case=='keep' else None)
    capture('victory')
    if case == 'camp':
        press(card.get_by_role('button',name='返回营地'))
        page.reload()
        press(page.get_by_role('button',name='猎装工坊'))
        press(page.locator('.ew-trophy-cab summary'))
        assert page.get_by_role('button',name='佩戴霜角扣').is_visible() and archive(page)==before
    else:
        page.evaluate(CLOCK)
        page.evaluate(RNG,1026550180)
        press(card.get_by_role('button',name='沿用原装备再出猎' if case=='keep' else '装备霜角扣并再出猎'))
        worn = 'lens' if case=='keep' else 'antler'
        strip = page.locator(f'[data-worn-trophy={worn}]')
        strip.wait_for()
        assert archive(page)['active']==worn
        if case!='keep':
            c = Controls(page,ctx,touch)
            frame_no=0
            def tick(count):
                nonlocal frame_no
                while count>0:
                    n=min(3,count)
                    c.tick(n)
                    if frames:
                        folder=frames/f'{case}-{width}'
                        folder.mkdir(parents=True, exist_ok=True)
                        page.screenshot(path=str(folder/f'{frame_no:04}.jpg'),type='jpeg',quality=92)
                        frame_no+=1
                    count-=n
            attack=page.locator('[data-control=attack]')
            for attempt in range(2):
                c.play(0,0,True)
                for _ in range(26):
                    tick(3)
                    if attack.get_attribute('data-state')=='full': break
                assert attack.get_attribute('data-state')=='full',attack.inner_text()
                if touch: tick(12)
                c.play(0,0,False)
                for _ in range(16):
                    tick(3)
                    if strip.get_attribute('data-antler')=='fallen': break
                if strip.get_attribute('data-antler')=='fallen': break
            assert strip.get_attribute('data-antler')=='fallen',strip.inner_text()
            capture('fall')
            if case=='expire':
                tick(190)
                assert strip.get_attribute('data-antler') is None
                capture('expire')
            else:
                for chase in range(48):
                    if strip.get_attribute('data-antler')!='fallen': break
                    direction = strip.locator('span').inner_text().split(' · ')[0]
                    dx,dz=DIRECTIONS[direction]
                    c.play(dx,dz,touch and chase in (3,4))
                    tick(3)
                assert strip.get_attribute('data-antler')=='loaded',strip.inner_text()
                capture('catch')
                c.play(0,0,False)
                tick(24)
                assert strip.get_attribute('data-antler')=='loaded'
                c.play(0,0,True)
                tick(1)
                c.play(0,0,False)
                for _ in range(20):
                    tick(3)
                    if '命中' in strip.inner_text(): break
                assert '命中' in strip.inner_text(),strip.inner_text()
                assert page.locator('.ew-objective span b').first.inner_text()=='1'
                capture('hit')
                if case=='bow':
                    c.reset()
                    page.get_by_role('button',name='暂停游戏').click()
                    page.get_by_role('button',name='返回营地').click()
                    # Repeat clear wearing the clasp; the abandoned second run adds no log row.
                    trip(page,errors,'classic',None,stay_on_victory=True)
                    assert page.get_by_role('button',name='再次出猎',exact=True).is_visible()
                    assert not page.locator('[data-stag-prize]').count()
                    assert archive(page)['owned'].count('antler')==1
                    assert page.evaluate("JSON.parse(localStorage.getItem('emberward.log.v1')).wins")==2
    assert not errors, errors
    ctx.close()
    print('PASS',case,width,height,flush=True)


def upgrade(browser, profile):
    errors=[]
    ctx=browser.new_context(storage_state=profile)
    page=load(ctx,errors)
    get_book="JSON.parse(localStorage.getItem('emberward.log.v1'))"
    book=page.evaluate(get_book)
    assert book['wins']>0
    for _ in range(2):
        page.get_by_role('button',name='猎装工坊').click()
        page.locator('.ew-trophy-cab summary').click()
        assert page.get_by_role('button',name='佩戴霜角扣').is_visible()
        assert archive(page)['owned'].count('antler')==1 and archive(page)['active'] is None
        assert page.evaluate(get_book)==book
        page.reload()
    assert not errors,errors
    ctx.close()
    print('PASS upgraded classic victory save, retained empty slot and original log',flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--upgrade',type=Path,help='Storage state from a classic-route victory in the pre-clasp production build')
    ap.add_argument('--cases',nargs='*',choices=['bow','wheel','camp','keep','expire'],
                    default=['bow','wheel','camp','keep','expire'])
    ap.add_argument('--shots',type=Path)
    ap.add_argument('--frames',type=Path)
    ap.add_argument('--touch-size',default='390x844')
    args=ap.parse_args()
    with sync_playwright() as p:
        with p.chromium.launch(args=['--enable-unsafe-swiftshader']) as b:
            if args.upgrade: upgrade(b,args.upgrade)
            for case in args.cases:
                hunt(b,case,tuple(map(int,args.touch_size.split('x'))),args.shots,args.frames)
