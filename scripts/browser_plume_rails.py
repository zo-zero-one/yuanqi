"""Read the split-rail warning with the feather fan open in the production encounter."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take
from browser_mirrors import CLOCK, Controls, HUD
from browser_fork import RNG, archive


def run(shots, nightmare):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx = browser.new_context(viewport={'width':1040,'height':680}, locale='zh-CN')
        errors = []; p = load(ctx, errors); p.set_default_timeout(9000)
        if nightmare:
            p.get_by_role('button',name='标准狩猎').click(); p.get_by_role('button',name='NIGHTMARE 梦魇狩猎',exact=False).click()
        p.get_by_role('button',name='猎装工坊').click(); p.locator('button[data-bow-skill=reversePlume]').click(); p.locator('.ew-forge-equip').click()
        p.evaluate(RNG,1026550180); p.get_by_role('button',name='开始远征').click(); p.wait_for_function("document.querySelector('.ew-play[data-bow-skill=reversePlume]')?.dataset.screen==='fight'",polling=100,timeout=24000); p.evaluate(CLOCK)
        c = Controls(p,ctx,False); x,z,t = 0.,2.,0.; claims=0; seen=False; prize=False; seen_deer=False
        for turn in range(2400):
            h=p.evaluate(HUD); phase=h['phase']
            if phase=='won':break
            assert phase!='lost',(turn,h,claims,seen)
            if phase=='reward':
                c.reset(); cards=p.locator('.ew-field-card'); assert cards.count()==3
                if claims==0:
                    p.locator('[data-fork=vault]').click(); p.get_by_role('button',name='接受碎镜围猎').click(); pref=cards.filter(has_text='双生箭羽').or_(cards.filter(has_text='贯星弩芯')).or_(cards.filter(has_text='燧火机簧'))
                else:
                    assert claims==1 and archive(p)['owned']==['lens']; prize=True; pref=cards.filter(has_text='镜步')
                (pref.first if pref.count() else cards.first).click(); claims+=1; x,z,t=0.,2.,0.; c.tick(1); continue
            field=h['mirror'] is not None; seeking=field and not seen; deer=h['area']=='鹿王庭'; seen_deer|=deer
            if seeking and h['tell']=='press' and p.locator('[data-control=skill]').get_attribute('data-state')=='ready':
                dx=1 if x<=0 else -1; c.play(dx,0,False,['skill']); p.keyboard.press('Space'); c.tick(2)
                for j in range(22):
                    c.tick(2); p.wait_for_timeout(3); event=p.locator('[data-form-event]').get_attribute('data-form-event') if p.locator('[data-form-event]').count() else ''
                    if event in ('sweep','strike') and p.evaluate(HUD)['tell']=='press':
                        c.tick(5); take(p,shots,'rails-fan'+('-nightmare' if nightmare else '')); c.tick(6); assert p.evaluate(HUD)['tell']=='press'; seen=True; print('PASS live feather fan and locked twin tracks',h['hp'],event,flush=True);break
                x+=dx*5.65*(2+2*(j+1)+(11 if seen else 0))/60; continue
            tx,tz=6.6*math.sin(t*.64),6.6*math.cos(t*.64)
            if nightmare and deer:tx,tz=5.8*math.sin(t*.84),5.8*math.cos(t*.84)
            if seeking:tx,tz=3.,2.4
            dx=(1 if tx>x else -1) if abs(tx-x)>.30 else 0; dz=(1 if tz>z else -1) if abs(tz-z)>.30 else 0
            n=4 if seeking else 6 if nightmare and deer else 18; fire=(nightmare and h['tell']!='press') if seeking else (not nightmare or not deer or round(t*60)%78<72)
            c.play(dx,dz,fire,[] if seeking else ['ultimate','nova'] if h['area']=='沉星密室' and h['wave']==2 else ['skill','ultimate','nova'])
            c.tick(n); p.wait_for_timeout(2); d=5.65*n/60/(math.hypot(dx,dz) or 1);x=max(-10.8,min(10.8,x+dx*d));z=max(-10.8,min(10.8,z+dz*d));t+=n/60
        assert (p.evaluate(HUD)['phase'],claims,seen,prize,seen_deer)==('won',2,True,True,True),(p.evaluate(HUD),claims,seen,prize,seen_deer)
        assert not errors,errors;print('PASS actual commission, two choices, lens, deer, victory:', 'nightmare' if nightmare else 'hunt');browser.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--shots',type=Path);ap.add_argument('--nightmare',action='store_true');args=ap.parse_args();run(args.shots,args.nightmare)
