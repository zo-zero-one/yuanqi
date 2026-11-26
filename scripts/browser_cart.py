"""Play expeditions from camp using the on-screen cart directions and ordinary controls."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load
from browser_fork import archive, RNG
from browser_mirrors import CLOCK, Controls, HUD

DIRECTIONS = {'北': (0,-1), '东北': (1,-1), '东': (1,0), '东南': (1,1),
              '南': (0,1), '西南': (-1,1), '西': (-1,0), '西北': (-1,-1)}
CART = """() => {
 const el=document.querySelector('[data-cart]');
 return el && {...el.dataset, label:el.querySelector('b').textContent};
}"""


def run_case(ctx, case, shots, errors):
    page = load(ctx, errors)
    touch = case == 'wheel'
    def click(node):
        if touch: node.tap(force=True)
        else: node.click(force=True)
    def shot(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots/f'{case}-{name}.png'))

    if touch:
        click(page.get_by_role('button',name='猎装工坊'))
        click(page.locator('[data-frame-choice=wheel]'))
        click(page.locator('.ew-forge-equip'))
    before = archive(page).get('clears',{}).get('nest',0)
    page.evaluate(RNG,1026550180)
    click(page.get_by_role('button',name='开始远征'))
    page.locator('[data-screen=fight]').wait_for()
    page.evaluate(CLOCK)
    c = Controls(page,ctx,touch)
    claims = 0
    x,z,t = 0.,2.,0.
    visiting = 0
    detached = False
    resumed = False
    paused = False
    seen = set()
    result = None

    for turn in range(1600):
        h = page.evaluate(HUD)
        phase = h['phase']
        if phase == 'won': break
        assert phase not in ('lost','error'), (case,turn,h,result)
        if phase == 'reward':
            c.reset()
            cards = page.locator('.ew-field-card')
            if claims == 0:
                click(page.locator('[data-fork=nest]'))
                order = page.get_by_role('button',name='接受护送萤车')
                click(order)
                click(page.locator('[data-fork=vault]'))
                mirror = page.get_by_role('button',name='接受碎镜围猎')
                assert mirror.get_attribute('aria-pressed')=='false'
                click(mirror)
                click(page.locator('[data-fork=nest]'))
                assert order.get_attribute('aria-pressed')=='false'
                click(order)
                if case == 'cancel': click(order)
                shot('order')
                preferred = cards.filter(has_text='双生箭羽').or_(cards.filter(has_text='燧火机簧')).or_(cards.filter(has_text='贯星弩芯'))
            else:
                assert claims == 1 and archive(page)['clears']['nest']==before+1
                if case != 'cancel':
                    assert result and page.locator('.ew-fork-award').filter(has_text='护送萤车').count()==1
                preferred = cards.filter(has_text='蜜囊')
            target = preferred.first if preferred.count() else cards.first
            if touch: click(target)
            else: page.keyboard.press(str(target.evaluate('el=>[...el.parentElement.children].indexOf(el)+1')))
            claims += 1
            x,z,t=0.,2.,0.
            c.tick(1)
            continue

        data = page.evaluate(CART)
        fire = True
        skills = ['skill','ultimate','nova']
        n = 18
        tx,tz = 6.6*math.sin(t*.64),6.6*math.cos(t*.64)
        dx = (tx>x)-(tx<x) if abs(tx-x)>.3 else 0
        dz = (tz>z)-(tz<z) if abs(tz-z)>.3 else 0
        if case=='cancel':
            assert not data
        if data and data['cart']=='active':
            visiting += 1
            n = 6
            progress = int(data['progress'])
            moving = data['moving']=='true'
            fire = case in ('bow','wheel','late')
            skills = ['nova'] if fire else []
            if case=='late':
                dx,dz= (1 if x<8 else 0),(1 if z<5 else 0)
            elif case=='broken':
                dx,dz= (1 if x<8 else 0),(1 if z<5 else 0)
            elif not moving:
                direction=data['label'].split(' · ')[-1].split()[0]
                dx,dz=DIRECTIONS[direction]
                if case=='wheel' and detached: resumed=True
            else:
                dx,dz=(1,0) if progress<50 else (0,-1)
                if visiting%3!=0: dx,dz=0,0
            if case=='wheel' and 14<=progress<48 and not resumed:
                if moving: dx,dz=0,-1
                else: detached=True
            if not paused and moving:
                c.reset()
                page.keyboard.press('Escape')
                page.locator('[data-screen=pause]').wait_for()
                frozen=page.evaluate(CART)
                c.tick(120)
                assert frozen==page.evaluate(CART)
                click(page.get_by_role('button',name='继续狩猎'))
                paused=True
            if h['tell']=='swoop' and 'lock' not in seen:
                seen.add('lock');shot('lock')
            if int(data['shell'])==1 and 'impact' not in seen:
                seen.add('impact');shot('impact')
            if 46<=progress<=56 and 'bend' not in seen:
                seen.add('bend');shot('bend')
        elif data:
            if not result:
                result=data['cart'];shot(result)
                print(case,result,visiting,seen,flush=True)
        if h['area']=='棘羽巢穴' and h['wave']==1 and case in ('bow','wheel'):
            # Approach the trailhead while clearing the first wave.
            if t>1.8:
                dx=(1 if -3>x else -1) if abs(-3-x)>.3 else 0
                dz=(1 if 2>z else -1) if abs(2-z)>.3 else 0
        c.play(dx,dz,fire,skills)
        c.tick(n)
        page.wait_for_timeout(2)
        k=5.65*n/60/(math.hypot(dx,dz) or 1)
        x=max(-10.8,min(10.8,x+dx*k))
        z=max(-10.8,min(10.8,z+dz*k))
        t+=n/60
    assert h['phase']=='won' and claims==2, (case,h,result)
    expected={'cancel':None,'bow':'delivered','wheel':'delivered','late':'late','broken':'broken'}[case]
    assert result==expected, (case,result,visiting,seen)
    if touch: assert detached and resumed, (case,detached,resumed)
    click(page.get_by_role('button',name='返回营地'))
    page.reload()
    book=archive(page)
    assert book['clears']['nest']==before+1
    assert 'plume' in book['owned']
    if before>=1: assert 'shell' in book['owned']
    assert not errors,errors
    page.close()
    print('PASS',case,result,'claims',claims,'nest victories',before+1,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cases',nargs='+',choices=['cancel','bow','wheel','broken','late'],default=['cancel','bow','broken','late','wheel'])
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    with sync_playwright() as pw:
        with pw.chromium.launch(args=['--enable-unsafe-swiftshader']) as browser:
            desktop=browser.new_context(viewport={'width':1040,'height':680},locale='zh-CN')
            mobile=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='zh-CN',reduced_motion='reduce')
            for case in args.cases:
                run_case(mobile if case=='wheel' else desktop,case,args.shots,[])
