"""Exercise real frontier expeditions with keyboard inputs; never change game state or storage."""
import argparse
import json
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser_smoke import load
from browser_win import DRIVER
from browser_shuttle import RNG

AREAS = {'classic': '沉星祭坛', 'nest': '棘羽巢穴', 'vault': '沉星密室'}
BOSSES = {'nest': '琥珀巢母', 'vault': '碎曜仪主'}
PRIZES = {'nest': ['plume', 'shell'], 'vault': ['lens', 'facetguard']}
PILOT = DRIVER.replace("send('KeyE',true);send('KeyE',false);", "for(const k of ['KeyE','KeyQ','KeyR']){send(k,true);send(k,false)};")


def archive(page):
    return json.loads(page.evaluate("localStorage.getItem('emberward.spoils.v1')") or '{}')


def trip(page, errors, route, shots, mobile=False, frames=None, stay_on_victory=False, on_reward=None):
    page.reload(); page.get_by_role('button',name='开始远征').wait_for(); page.evaluate('document.fonts.ready'); page.evaluate(RNG,1026550180)
    action=lambda node: node.tap(force=True) if mobile else node.click(force=True)
    before=archive(page); count=before.get('clears',{}).get(route,0); old_active=before.get('active'); got=None
    page.bring_to_front(); start=page.get_by_role('button',name='开始远征'); start.tap() if mobile else start.click(); arena=page.locator('.ew-play')
    try: page.locator('[data-screen="fight"]').wait_for(timeout=15000)
    except Exception as exc: raise AssertionError((route,page.url,errors,page.evaluate('({visibility:document.visibilityState,body:document.body?.innerText?.slice(0,500)})'))) from exc
    page.evaluate(PILOT)
    forecast_hp=None
    claims=0; seen=set(); photographed=set(); clips=set(); ticks=0
    def photo(key):
        if shots and key not in photographed:
            shots.mkdir(parents=True,exist_ok=True); page.screenshot(path=str(shots/f'{route}-{key}.png'),animations='disabled'); photographed.add(key)
    while ticks<650:
        ticks+=1; phase=arena.get_attribute('data-screen')
        if phase in ('won','lost','error'):break
        if phase=='reward':
            cards=page.locator('.ew-field-card'); assert cards.count()==3
            if claims==0:
                opts=page.locator('[data-fork]'); assert opts.count()==3 and page.locator('[data-fork=classic]').get_attribute('aria-pressed')=='true'
                if route!='classic':
                    opt=page.locator(f'[data-fork={route}]'); action(opt); assert opt.get_attribute('aria-pressed')=='true'; assert AREAS[route] in page.locator('.ew-lede').inner_text()
                    preview=page.get_by_role('list',name='路线敌方强度').get_by_role('listitem')
                    expect(preview).to_have_count(2)
                    expect(preview.first).to_contain_text(BOSSES[route])
                    forecast_hp=re.search(r'(\d+) 生命', preview.first.inner_text()).group(1)
                    page.keyboard.press('Escape'); page.keyboard.press('Escape'); assert opt.get_attribute('aria-pressed')=='true'
                photo('departure'); preferred=cards.filter(has_text='双生箭羽').or_(cards.filter(has_text='贯星弩芯')).or_(cards.filter(has_text='燧火机簧'))
            else:
                assert claims==1 and not page.locator('[data-fork]').count()
                if route!='classic':
                    prize_order=PRIZES[route]; got=prize_order[count] if count<2 else None
                    expected=set(before.get('owned',[]))|({got} if got else set()); saved=archive(page); assert set(saved['owned'])==expected and saved['clears'][route]==count+1 and saved['active']==(old_active or got),(saved,route,count)
                    assert ('额外 3 余烬' if got is None else '已') in page.locator('.ew-fork-award').inner_text(); photo('spoils'); preferred=cards.filter(has_text='蜜囊' if route=='nest' else '镜步')
                else: preferred=cards.filter(has_text='贯星弩芯')
            if on_reward:
                on_reward(page, claims)
            page.evaluate('window.pilot.reset()'); target=preferred.first if preferred.count() else cards.first
            if claims==0 and not mobile:
                idx=target.evaluate('el => [...el.parentElement.children].indexOf(el)'); page.keyboard.press(str(idx+1))
            else:
                target.scroll_into_view_if_needed(); action(target)
            claims+=1; continue
        title=page.locator('.ew-sector h1').inner_text(); seen.add(title)
        if route!='classic' and title==AREAS[route]:
            boss=page.get_by_role('meter',name=BOSSES[route]+'生命'); tell=page.locator('.ew-objective strong').get_attribute('data-tell')
            if boss.count():
                if BOSSES[route] not in seen:
                    expect(boss).to_have_attribute('aria-valuemax',forecast_hp)
                seen.add(BOSSES[route])
                if mobile:
                    lower=page.locator('.ew-objective').bounding_box(); upper=page.locator('.ew-boss').bounding_box(); assert lower['y']+lower['height']<upper['y'],(route,lower,upper)
                if tell in ('husks','wingbeat','geode','press'):
                    photo('tell-'+tell)
                    if frames and tell not in clips:
                        clips.add(tell); directory=frames/f'{route}-{tell}'; directory.mkdir(parents=True,exist_ok=True)
                        for i in range(17):
                            if arena.get_attribute('data-screen')!='fight':break
                            page.screenshot(path=str(directory/f'{i:03}.jpg'), type='jpeg', quality=90,animations='disabled'); page.evaluate('window.pilot.advance(1)'); page.wait_for_timeout(8)
                    elif shots and 'impact-'+tell not in photographed:
                        for _ in range(16):
                            page.evaluate('window.pilot.advance(1)');page.wait_for_timeout(8)
                            if arena.get_attribute('data-screen')!='fight' or page.locator('.ew-objective strong').get_attribute('data-tell')!=tell:break
                        if arena.get_attribute('data-screen')=='fight':photo('impact-'+tell)
                elif not page.locator('.ew-intro').count():photo('boss')
            elif not page.locator('.ew-intro').count():photo('terrain')
        page.evaluate('window.pilot.advance(5)');page.wait_for_timeout(10)
    assert arena.get_attribute('data-screen')=='won' and claims==2,(route,claims,seen,arena.inner_text()[-850:]); assert {'雾松哨境',AREAS[route],'鹿王庭'}<=seen,seen
    if route!='classic':assert BOSSES[route] in seen,seen
    if route=='classic':
        saved=archive(page)
        assert set(saved['owned'])==set(before.get('owned',[]))|{'antler'}
        assert saved['clears']==before.get('clears',{'nest':0,'vault':0}) and saved['active']==old_active
    photo('victory')
    if stay_on_victory:
        assert not errors,errors
        return
    action(page.get_by_role('button',name='返回营地'));page.reload();action(page.get_by_role('button',name='远征记录')); assert '狩猎成功' in page.locator('.ew-log').inner_text()
    latest=page.locator('.ew-log > div').first.inner_text(); assert AREAS[route] in latest,latest
    if route!='classic':
        assert archive(page)['clears'][route]==count+1 and '领主已讨伐' in latest
        page.keyboard.press('Escape');action(page.get_by_role('button',name='猎装工坊')); action(page.locator('.ew-trophy-cab summary'))
        for id in archive(page)['owned']: assert page.locator(f'[data-trophy={id}] button').count()==1
        worn=archive(page)['active']; target=got or PRIZES[route][0]
        if worn==target:
            action(page.get_by_role('button',name='卸下'+page.locator(f'[data-trophy={target}] h3').inner_text())); assert archive(page)['active'] is None
        action(page.locator(f'[data-trophy={target}] button')); assert archive(page)['active']==target
        page.reload(); action(page.get_by_role('button',name='开始远征'));page.locator(f'[data-worn-trophy={target}]').wait_for();action(page.get_by_role('button',name='暂停游戏'));action(page.locator('.ew-trophy-menu summary'));action(page.locator(f'[data-field-trophy={target}]'));assert archive(page)['active'] is None
        action(page.locator(f'[data-field-trophy={target}]')); assert archive(page)['active']==target;action(page.get_by_role('button',name='返回营地'))
    assert not errors,errors; return route,got,claims


def run(routes,shots,mobile,frames=None):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--enable-unsafe-swiftshader']);ctx=b.new_context(viewport={'width':390 if mobile else 1040,'height':844 if mobile else 680}, is_mobile=mobile,has_touch=mobile,locale='zh-CN');ctx.add_init_script(f'({RNG})(123456789)'); errors=[]; page=load(ctx,errors)
        page.get_by_role('button',name='猎人修习').click()
        table=page.get_by_role('table',name='标准敌方强度')
        for name,stats in [('琥珀巢母',['638','羽潮','26']),('棘羽掠翅',['75','俯冲','15']),
                           ('碎曜仪主',['737','双轨单侧','30']),('执镜侍',['97','落晶','18'])]:
            expect(table.get_by_role('row').filter(has=page.get_by_role('rowheader',name=name)).get_by_role('cell')).to_have_text(stats)
        page.get_by_role('button',name='关闭',exact=True).click()
        for route in routes: print('PASS',trip(page,errors,route,shots,mobile,frames),flush=True)
        ctx.close();b.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--routes',nargs='+',choices=list(AREAS),default=['classic','nest','vault','nest','vault','nest','vault']);ap.add_argument('--shots',type=Path);ap.add_argument('--mobile',action='store_true');ap.add_argument('--frames',type=Path);a=ap.parse_args();run(a.routes,a.shots,a.mobile,a.frames)
