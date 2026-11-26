"""Play the production build from camp. Only clock, seeded RNG and player controls are driven."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load
from browser_fork import RNG, archive

CLOCK = '''() => {let now=performance.now(),id=0;const jobs=new Map();window.requestAnimationFrame=f=>{jobs.set(++id,f);return id};window.cancelAnimationFrame=i=>jobs.delete(i);window.framesFor=n=>{for(let j=0;j<n;){const group=Math.min(6,n-j);j+=group;now+=group*1000/60;const f=[...jobs.values()];jobs.clear();for(const cb of f)cb(now)}}}'''
HUD = '''() => {const q=s=>document.querySelector(s),m=q('[data-mirror-field]');return {phase:q('.ew-play').dataset.screen,wave:+q('.ew-objective span b')?.textContent,area:q('.ew-sector h1')?.textContent,mirror:m?[m.dataset.left,m.dataset.right,m.dataset.window]:null,tell:q('.ew-objective strong')?.dataset.tell,boss:q('.ew-boss strong')?.textContent,hp:q('[aria-label="猎人生命"]')?.getAttribute('aria-valuenow')}}'''

class Controls:
    def __init__(self,p,ctx,touch):
        self.p=p; self.touch=touch; self.keys=set(); self.points={}; self.box={}; self.cdp=ctx.new_cdp_session(p) if touch else None
    def tick(self,n): self.p.evaluate('n=>framesFor(n)',n)
    def point(self,key,id,x=0,z=0):
        if key not in self.box: self.box[key]=self.p.locator(f'[data-control={key}]').bounding_box()
        b=self.box[key]; r=min(b['width'],b['height'])*.35
        return dict(id=id,x=b['x']+b['width']/2+x*r,y=b['y']+b['height']/2+z*r)
    def contacts(self,wanted):
        for i in list(self.points):
            if i not in wanted:
                ended=self.points.pop(i); self.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[ended]})
        for i,pt in wanted.items():
            if i not in self.points:
                self.points[i]=pt;self.dispatch('touchStart')
            elif self.points[i]!=pt:
                self.points[i]=pt;self.dispatch('touchMove')
    def dispatch(self,kind):self.cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(self.points.values())})
    def play(self,x,z,fire,skills=()):
        if self.touch:
            n=math.hypot(x,z) or 1; want={}
            if x or z:want[1]=self.point('stick',1,x/n,z/n)
            if fire:want[2]=self.point('attack',2)
            self.contacts(want)
            for key in skills:
                self.contacts({**want,3:self.point(key,3)});self.contacts(want)
        else:
            want={k for k,down in [('d',x>0),('a',x<0),('s',z>0),('w',z<0),('j',fire)] if down}
            for k in self.keys-want:self.p.keyboard.up(k)
            for k in want-self.keys:self.p.keyboard.down(k)
            self.keys=want
            for key in skills:self.p.keyboard.press({'dash':'Space','nova':'e','skill':'q','ultimate':'r'}[key])
    def reset(self):self.play(0,0,False);self.box.clear()

def trip(p,ctx,case,shots=None,frames=None,nightmare=False):
    mobile=case=='touch'; click=lambda el:el.tap(force=True) if mobile else el.click(force=True)
    if nightmare:
        click(p.get_by_role('button',name='标准狩猎'));click(p.get_by_role('button',name='NIGHTMARE 梦魇狩猎',exact=False))
    if mobile:
        if p.get_by_role('button',name='关闭声音').count():click(p.get_by_role('button',name='关闭声音'))
        assert p.get_by_role('button',name='开启声音').is_visible()
        click(p.get_by_role('button',name='猎装工坊'));click(p.locator('[data-frame-choice=wheel]'));click(p.locator('.ew-forge-equip'))
    p.bring_to_front();p.locator('dialog[open]').wait_for(state='hidden');p.evaluate(RNG,1026550180);start=p.get_by_role('button',name='开始远征');start.tap() if mobile else start.click()
    try:p.locator('[data-screen=fight]').wait_for(timeout=20000)
    except Exception as exc:raise AssertionError((case,p.url,'camp did not reach fight',str(exc))) from exc
    p.evaluate(CLOCK)
    c=Controls(p,ctx,mobile); c.tick(2); retrying=False; seen=set(); claims=0; proven=False; paused=False; cleared=False; record=0; clip=[]; laststate=None; x,z,t=0.,2.,0.; boss_t=0
    def image(key):
        if shots and key not in seen:
            shots.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(shots/f'{case}-{key}.png'));seen.add(key)
    for turn in range(3200):
        h=p.evaluate(HUD); phase=h['phase'];m=h['mirror'];lord=h['boss']=='碎曜仪主'; vault=h['area']=='沉星密室'; target='press' if case=='press' else 'nova'; contract=case in ('nova','press','touch','loss')
        if phase=='won':assert claims==2; cleared=True; break
        if phase=='lost':
            if case!='loss' or retrying:raise AssertionError((case,turn,h,x,z,t,proven))
            assert laststate and not archive(p).get('clears',{}).get('vault');assert p.evaluate("JSON.parse(localStorage.getItem('emberward.log.v1')).entries[0].won") is False
            c.reset();click(p.get_by_role('button',name='再次出猎'));p.locator('[data-screen=fight]').wait_for();assert not p.locator('[data-mirror-field]').count();retrying=True;claims=0;x,z,t=0.,2.,0.;continue
        if phase=='reward':
            c.reset();cards=p.locator('.ew-field-card');assert cards.count()==3
            if not claims:
                def route(k):click(p.locator(f'[data-fork={k}]'))
                switch=p.get_by_role('button',name='接受碎镜围猎');assert not switch.count();route('vault');assert switch.get_attribute('aria-pressed')=='false'
                if retrying:return
                if not p.evaluate("getComputedStyle(document.querySelector('.ew-mirror-contract')).backgroundImage.includes('mirror-commission.webp')"):raise AssertionError('commission illustration not visible')
                if case!='plain':
                    click(switch);assert switch.get_attribute('aria-pressed')=='true';route('nest');assert not switch.count();route('vault');assert switch.get_attribute('aria-pressed')=='false';click(switch)
                    p.keyboard.press('Escape');p.keyboard.press('Escape');assert switch.get_attribute('aria-pressed')=='true'
                    if case=='cancel':click(switch);assert switch.get_attribute('aria-pressed')=='false'
                image('contract');preferred=cards.filter(has_text='双生箭羽').or_(cards.filter(has_text='贯星弩芯')).or_(cards.filter(has_text='燧火机簧'))
            else:
                assert archive(p)['clears']['vault']==1;assert archive(p)['owned']==['lens'];preferred=cards.filter(has_text='镜步')
            click(preferred.first if preferred.count() else cards.first);claims+=1;x,z,t=0.,2.,0.;c.tick(1);continue
        if vault and h['wave'] in (1,2):assert not m
        if lord:
            assert bool(m)==contract
            if laststate is None: print('boss',case,turn,round(x,1),round(z,1),h,flush=True)
            laststate=m or [];boss_t+=1
        if m:
            image('arena');confirmed=target in m[:2]
            if confirmed and not proven:
                assert target!='press' or m[2]=='true';image('fracture');proven=True;record=24 if target=='press' else 16;print('fracture',case,turn,m,flush=True)
            if confirmed and not paused:
                c.reset();p.evaluate("window.dispatchEvent(new Event('blur'))");p.locator('[data-screen=pause]').wait_for();c.tick(120);assert p.evaluate(HUD)['mirror']==m;click(p.get_by_role('button',name='继续狩猎'));paused=True
            if mobile and not proven and boss_t==1:
                for w,hh in [(844,390),(390,844)]:
                    p.set_viewport_size({'width':w,'height':hh});p.evaluate('document.body.offsetHeight');c.box.clear();a=p.locator('.ew-objective').bounding_box();b=p.locator('.ew-boss').bounding_box();assert a['y']+a['height']<=b['y'] or a['x']+a['width']<=b['x'],(w,a,b)
                    for key in ('stick','attack','dash','nova'):
                        bb=p.locator(f'[data-control={key}]').bounding_box();assert bb['y']>=b['y']+b['height'],(key,bb,b)
                    image(f'{w}-hud')
        if case=='nova' and archive(p).get('clears',{}).get('vault'):
            c.reset();assert proven; p.get_by_role('button',name='暂停游戏').click();p.get_by_role('button',name='返回营地').click();p.reload();assert archive(p)['owned']==['lens'];assert archive(p)['clears']['vault']==1;assert not p.evaluate("localStorage.getItem('emberward.log.v1')");return
        n=3 if m and (not proven or record>0) else 18
        if m and not proven:
            if case=='loss':c.play(0,0,False);c.tick(30);continue
            tx,tz=((5.6 if mobile else -5.6),1) if target=='nova' else (3.0,2.4)
            active=nightmare and target=='press' and h['tell']!='press';skills=['skill'] if active else ['nova'] if target=='nova' and math.hypot(x-tx,z-tz)<3.0 else []
        elif m and record>0:
            tx,tz=x,z;active=target=='press' and record>4;skills=[]
            if target=='press' and record==4:assert p.locator('[data-control=attack]').get_attribute('data-state')=='full'
        else:
            tx,tz=6.6*math.sin(t*.64),6.6*math.cos(t*.64);active=True;skills=['skill','ultimate'] if contract and vault and h['wave']==2 else ['skill','ultimate','nova']
        dx=(1 if tx>x else -1) if abs(tx-x)>.30 else 0;dz=(1 if tz>z else -1) if abs(tz-z)>.30 else 0
        deer=nightmare and h['area']=='鹿王庭' and not mobile
        if deer:active=turn%5!=0
        c.play(dx,dz,active,skills)
        if deer and turn%7==0 and (dx or dz):p.keyboard.press('Space')
        if mobile and (dx or dz) and (turn%31==0 or (skills and 'nova' in skills and m and not proven)):
            assert p.locator('[data-control=stick]').evaluate('el=>!!el.style.getPropertyValue("--sx")');assert not active or p.locator('.ew-play').get_attribute('data-firing')=='true'
        c.tick(n);p.wait_for_timeout(2);dist=5.65*n/60/(math.hypot(dx,dz) or 1);x=max(-10.8,min(10.8,x+dx*dist));z=max(-10.8,min(10.8,z+dz*dist));t+=n/60
        if frames and m and (not proven or record>0):
            directory=frames/case;directory.mkdir(parents=True,exist_ok=True);file=directory/f'{turn:04}.jpg';p.screenshot(path=str(file),type='jpeg',quality=87);clip.append(file)
            if len(clip)>43 and not proven:clip.pop(0).unlink()
        if record:record-=1
    assert cleared and (not contract or proven),(case,claims,proven,cleared);assert archive(p)['clears']['vault']==1

def run(args):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader']);errors=[]
        for case in args.cases:
            mob=case=='touch';ctx=browser.new_context(viewport={'width':390 if mob else 1040,'height':844 if mob else 680},has_touch=mob,is_mobile=mob,locale='zh-CN',reduced_motion='reduce' if mob else 'no-preference');p=load(ctx,errors);trip(p,ctx,case,args.shots,args.frames,args.nightmare);ctx.close();assert not errors,errors;print('PASS',case,flush=True)
        browser.close()
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--cases',nargs='+',choices=['plain','cancel','nova','press','touch','loss'],default=['plain','cancel','nova','press','touch','loss']);ap.add_argument('--shots',type=Path);ap.add_argument('--frames',type=Path);ap.add_argument('--nightmare',action='store_true');run(ap.parse_args())
