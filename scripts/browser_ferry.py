"""Two real expeditions and a whistle retry using only the production HUD and inputs."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_fork import archive, trip
from browser_mirrors import Controls, CLOCK, RNG
from browser_smoke import load, take


def run(mobile, shots):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        errors = []
        ctx = browser.new_context(viewport={'width':390 if mobile else 1040,'height':844 if mobile else 680},
                                  has_touch=mobile,is_mobile=mobile,locale='zh-CN')
        p = load(ctx,errors)
        def press(node):
            if mobile:
                node.tap(force=True)
            else:
                node.click(force=True)
        capture_prefix = 'touch-' if mobile else ''
        press(p.get_by_role('button',name='查看图鉴'))
        press(p.get_by_role('button',name='灰烬渡口',exact=False))
        art=p.locator('.ew-fork-panorama')
        assert art.evaluate('async img => { await img.decode(); return img.naturalWidth >= 900 && img.naturalWidth / img.naturalHeight === 1.5 }')
        take(p,shots,capture_prefix+'atlas')
        p.keyboard.press('Escape')
        trip(p,errors,'classic',None,stay_on_victory=True)
        assert p.locator('[data-stag-prize]').is_visible()
        press(p.get_by_role('button',name='返回营地'))
        press(p.get_by_role('button',name='猎装工坊'))
        press(p.locator('.ew-trophy-cab summary'))
        press(p.get_by_role('button',name='追踪余羽哨'))
        p.keyboard.press('Escape')
        p.evaluate(RNG,1026550180)
        press(p.get_by_role('button',name='开始远征'))
        p.locator('[data-screen=fight]').wait_for()
        p.evaluate(CLOCK)
        c=Controls(p,ctx,mobile)
        arena=p.locator('.ew-play')
        choices=0;seen=set();x,z,t=0.,2.,0.
        for turn in range(1000):
            phase=arena.get_attribute('data-screen')
            if phase in ('lost','won','error'):break
            if phase=='reward':
                c.reset()
                cards=p.locator('.ew-field-card')
                if choices==1:
                    ferry=p.locator('[data-finale=ferry]');court=p.locator('[data-finale=court]')
                    assert '寻猎目标' in ferry.inner_text() and court.get_attribute('aria-pressed')=='true'
                    names=cards.all_text_contents()
                    for opt in [ferry,court,ferry]:press(opt)
                    assert cards.all_text_contents()==names and '灰烬渡口' in p.locator('.ew-lede').inner_text()
                    assert 'ash-ferry.webp' in ferry.evaluate('el => getComputedStyle(el).backgroundImage')
                    take(p,shots,capture_prefix+'finales')
                preferred=cards.filter(has_text='双生箭羽').or_(cards.filter(has_text='燧火机簧'))
                press(preferred.first if preferred.count() else cards.first)
                choices+=1;x,z,t=0.,2.,0.;continue
            move=p.locator('[data-raven]')
            if move.count():
                state=move.get_attribute('data-raven')
                if state=='wind' and 'second' not in seen and '再掠' in move.inner_text():
                    take(p,shots,('touch-' if mobile else '')+'second');seen.add('second')
                if state not in seen:
                    if state in ('wind','fly','perch'):take(p, shots, ('touch-' if mobile else '')+state)
                    seen.add(state)
            dx=round(max(-1,min(1,(6.6*math.sin(t*.64)-x)*3)))
            dz=round(max(-1,min(1,(6.6*math.cos(t*.64)-z)*3)))
            # Keep a full boss cycle visible. Suppress staggers during the raven fight.
            skills=() if choices==2 else ('nova','skill','ultimate')
            fire=True
            if move.count() and 'second' not in seen:
                life=p.locator('.ew-boss b').inner_text().strip('%')
                # Let the next two-pass sequence finish even with the close-range split relic.
                fire=int(life)>48
            c.play(dx,dz,fire,skills);n=12;c.tick(n)
            d=5.65*n/60/(math.hypot(dx,dz) or 1);x+=dx*d;z+=dz*d;t+=n/60
        c.reset()
        assert phase=='won' and choices==2 and {'wind','fly','perch','fan','second'}<=seen,(phase,choices,seen)
        assert '余羽哨' in p.locator('[data-prize=whistle]').inner_text()
        assert '寻猎完成' in p.locator('.ew-hunt-result').inner_text()
        prize=p.locator('[data-prize=whistle] img')
        assert prize.evaluate('async img => { await img.decode(); return img.naturalWidth >= 512 && img.naturalWidth === img.naturalHeight }')
        take(p,shots,capture_prefix+'prize')
        p.evaluate(RNG,31)
        press(p.get_by_role('button',name='装备余羽哨并再出猎'))
        strip=p.locator('[data-worn-trophy=whistle]');strip.wait_for()
        assert archive(p)['active']=='whistle'
        # Wake the clock with a stick/key tap, then let the opening hounds approach.
        p.evaluate(CLOCK); c=Controls(p,ctx,mobile)
        c.play(1,0,False); c.reset(); c.tick(6)
        c.tick(144)
        c.play(0,0,False,('dash',))
        for _ in range(12):
            c.tick(3)
            if '追兵已转向' in strip.inner_text():break
        assert '追兵已转向' in strip.inner_text(),arena.inner_text()[-1100:]
        take(p,shots,('touch-' if mobile else '')+'whistle')
        c.reset()
        for _ in range(60):
            if arena.get_attribute('data-screen')=='lost':break
            c.tick(60)
        row=p.locator('[data-gear-result=whistle]')
        assert int(row.locator('b').inner_text().split()[0])>0
        press(p.get_by_role('button',name='返回营地'))
        p.reload();p.reload()
        assert 'whistle' in archive(p)['owned'] and archive(p)['active']=='whistle'
        press(p.get_by_role('button',name='远征记录'))
        assert '灰烬渡口' in p.locator('.ew-log').inner_text() and not errors,errors
        print('PASS: court unlock, ferry choice, double flight, victory, whistle lure, recap and reload.',mobile,flush=True)
        ctx.close();browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--mobile',action='store_true');parser.add_argument('--shots',type=Path)
    args=parser.parse_args();run(args.mobile,args.shots)
