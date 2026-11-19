"""Earn both charms in production, then replay the same opening with the same fire bow."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_forge import FRAME_CLOCK
from browser_smoke import load, take

SEED = 1076623910
RNG = '''seed => { let n=seed, first=true; Math.random=() => {
 if(first){first=false;return n/4294967296}
 n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296
} }'''
HUD = '''() => {const d=(a)=>document.querySelector('['+a+']')?.getAttribute(a)??null,
 t=k=>document.querySelector(k)?.textContent??null;
 return {screen:d('data-screen'),kit:d('data-element'),frame:d('data-frame'),
 area:t('.ew-sector h1'),wave:t('.ew-objective span b'),clock:t('.ew-clock'),
 bell:d('data-bell-state'),bursts:+d('data-bell-bursts'),shuttle:d('data-shuttle-state'),
 crosses:+d('data-shuttle-crossings'),charge:document.querySelector('[data-control="attack"]')?.dataset.state,
 form:d('data-form-event'),kills:t('.ew-tally span:last-child b'),pickup:!!document.querySelector('.ew-bell-pickup img[src="/art/starweave-shuttle.webp"]')}}'''


class Session:
    def __init__(self, browser, errors, shots, diag, name, state=None, mobile=False):
        self.ctx=browser.new_context(viewport={'width':390 if mobile else 1000,'height':844 if mobile else 640},
            device_scale_factor=1,is_mobile=mobile,has_touch=mobile,locale='zh-CN',storage_state=state)
        self.ctx.set_default_timeout(18000)
        self.ctx.set_default_navigation_timeout(25000)
        self.ctx.add_init_script(f'({RNG})(123456789)')
        self.p=load(self.ctx,errors)
        self.name,self.shots,self.diag,self.mobile=name,shots,diag,mobile
        self.trace=[]

    def click(self,loc):
        if self.mobile: loc.tap(force=True)
        else: loc.click(force=True)

    def button(self,label): self.click(self.p.get_by_role('button',name=label,exact=True))
    def tick(self,n=1): self.p.evaluate('n=>advanceFrames(n)',n)
    def hud(self): return self.p.evaluate(HUD)
    def shot(self,label): take(self.p,self.shots,label)

    def note(self,label):
        h=self.hud(); self.trace.append({'event':label,**h}); print(self.name,label,json.dumps(h,ensure_ascii=False),flush=True)
        return h

    def exit(self):
        if self.hud()['screen']=='fight': self.button('暂停游戏')
        self.button('返回营地')
        self.p.get_by_role('button',name='开始远征').wait_for()

    def start(self):
        # Warm the lazy production chunk without advancing the warm-up run. Three.js module
        # initialization otherwise consumes a variable number of random values before the seed.
        self.button('开始远征'); self.p.locator('[data-screen="fight"]').wait_for(); self.exit()
        self.p.evaluate(RNG,SEED)
        self.button('开始远征');self.p.locator('[data-screen="fight"]').wait_for()
        self.p.evaluate(FRAME_CLOCK)
        h=self.note(f'seed={SEED}')
        assert (h['kit'],h['frame'],h['area'],h['wave'],h['clock'],h['kills'])==('cinder','bow','雾松哨境','1','00:00','0'),h
        assert not self.p.locator('[data-try-shuttle]').count(),h
        controls=self.p.locator('[data-control]').evaluate_all('els=>els.map(e=>e.dataset.control).sort()')
        assert controls==sorted(['world','stick','attack','dash','skill','nova','ultimate']),controls
        return h

    def state(self,name):
        return self.ctx.storage_state(path=str(self.diag/f'{name}.json') if self.diag else None)

    def finish(self,failed=False):
        if self.diag:
            (self.diag/f'{self.name}-hud.json').write_text(json.dumps(self.trace,ensure_ascii=False,indent=2))
            if failed:
                (self.diag/f'{self.name}-failure.html').write_text(self.p.content())
                self.p.screenshot(path=str(self.diag/f'{self.name}-failure.png'),timeout=12000)
        self.ctx.close()


def earn(g):
    p=g.p; start=g.start();assert (start['bell'],start['shuttle'])==('unseen','unseen'),start
    assert not p.evaluate("localStorage.getItem('emberward.log.v1')")
    last=None;seen=[];relics=0;moving=set();h=start
    def steer():
        ground=next((id for id in ('shuttle','bell') if h[id]=='ground'),None)
        label=p.locator(f'[data-{ground}-state]').inner_text() if ground else ''
        want={key for compass,key in [('北','w'),('南','s'),('西','a'),('东','d')] if compass in label}
        if ground:assert want,('missing pickup bearing',ground,label)
        for key in moving-want:p.keyboard.up(key)
        for key in want-moving:p.keyboard.down(key)
        moving.clear();moving.update(want)
    p.keyboard.down('j');g.tick()
    for k in range(560):
        if k%4==0:steer()
        if k%8==0: p.keyboard.press('e')
        if k%10==0:p.keyboard.press('q')
        g.tick();h=g.hud()
        state=(h['screen'],h['area'],h['wave'],h['bell'],h['shuttle'])
        if state!=last:
            g.note(f'earn {k}');seen.append(state);last=state
            if h['shuttle']=='ground':g.shot('weaver-drop')
        if h['screen']=='reward':
            assert h['area']=='雾松哨境' and h['kills']=='9' and h['bell']=='worn',h
            choices=p.locator('.ew-field-card');assert choices.count()==3
            g.shot('mistpine-clear');p.keyboard.up('j')
            for key in moving:p.keyboard.up(key)
            moving.clear();g.click(choices.first);relics+=1
            p.locator('[data-screen="fight"]').wait_for();p.keyboard.down('j');g.tick();continue
        assert h['screen']=='fight',h
        if h['shuttle']=='stored': break
    else:raise AssertionError(('no earned shuttle pickup',g.hud()))
    assert relics==1 and h['area']=='沉星祭坛' and h['wave']=='1' and h['bell']=='worn',h
    assert ('fight','沉星祭坛','1','worn','ground') in seen,seen
    receipt=p.locator('.ew-bell-pickup').filter(has_text='星织梭已收存');assert receipt.is_visible() and '暂停' in receipt.inner_text(),h
    g.shot('shuttle-collection');g.state('earned-bell');p.keyboard.up('j')
    for key in moving:p.keyboard.up(key)
    g.button('暂停游戏')
    p.locator('[data-try-shuttle]').wait_for();g.shot('shuttle-optional-try');g.click(p.locator('[data-try-shuttle]'))
    h=g.note('explicit same-run try');assert (h['bell'],h['shuttle'])==('stored','worn'),h
    if h['screen']=='pause':g.button('继续狩猎')
    h=g.hud();assert h['area']=='沉星祭坛' and h['screen']=='fight',h
    g.exit();p.reload();g.button('猎装工坊')
    def vault(id):return p.locator(f'[data-{id}-vault]').get_attribute(f'data-{id}-vault')
    def check(b,s):assert (vault('bell'),vault('shuttle'))==(b,s),(vault('bell'),vault('shuttle'))
    check('stored','worn'); shuttle=g.state('earned-shuttle');g.shot('shuttle-vault')
    assert p.locator('img[src="/art/starweave-shuttle.webp"]').evaluate('i=>i.complete&&i.naturalWidth>0')
    g.click(p.locator('[data-shuttle-toggle]'));check('stored','stored')
    p.reload();g.button('猎装工坊');check('stored','stored');g.click(p.locator('[data-bell-toggle]'));check('worn','stored')
    p.reload();g.button('猎装工坊');check('worn','stored');bell=g.state('earned-bell-reloaded')
    g.click(p.locator('[data-shuttle-toggle]'));check('stored','worn')
    p.reload();g.button('猎装工坊');check('stored','worn')
    assert not p.evaluate("localStorage.getItem('emberward.log.v1')")
    print('PASS real first-region clear, first weaver ground drop and collection without replacing bell; explicit swap, workshop remove/equip and reload, no win/loss.',flush=True)
    return bell,shuttle


def capture(g,frames,scene,k,begin,end):
    if frames and begin<=k<=end:take(g.p,frames/scene,f'{k-begin:03d}')


def compare_bell(g,frames):
    p=g.p;h=g.start();assert (h['bell'],h['shuttle'])==('worn','stored'),h
    g.shot('same-wave-bell');p.keyboard.down('d');g.tick();seed=burst=False
    for k in range(100):
        if k==1:p.keyboard.up('d')
        if k==67:p.keyboard.press('Space')
        if k==77:p.keyboard.down('j')
        if k==78:p.keyboard.up('j')
        g.tick();capture(g,frames,'bell',k,57,97)
        h=g.hud();assert h['screen']=='fight' and h['shuttle']=='stored' and h['crosses']==0,h
        if not seed and h['bell']=='seed':g.note(f'perfect dodge / seed {k}');g.shot('bell-seed');seed=True
        if not burst and h['bursts']==1:g.note(f'seed burst {k}');g.shot('bell-burst');burst=True
    assert seed and burst,(seed,burst,h)


class Touch:
    def __init__(self,g):
        self.g=g;self.cdp=g.ctx.new_cdp_session(g.p)
        self.stick=self.box('stick');self.attack=self.point(self.box('attack'),2)
        self.steering=self.point(self.stick,1,.92)

    def box(self,name):return self.g.p.locator(f'[data-control="{name}"]').bounding_box()
    @staticmethod
    def point(b,id,f=.5):return {'x':b['x']+b['width']*f,'y':b['y']+b['height']*.5,'id':id}
    def send(self,kind,*points):self.cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(points)})
    def move(self,right):
        self.steering=self.point(self.stick,1,.92 if right else .08);self.send('touchMove',self.steering)
    def hold(self):self.send('touchStart',self.steering,self.attack)
    def release(self):self.send('touchEnd',self.attack)


def compare_shuttle(g,frames):
    p=g.p;h=g.start();assert (h['bell'],h['shuttle'])==('stored','worn'),h
    g.shot('same-wave-touch' if g.mobile else 'same-wave-shuttle')
    touch=Touch(g) if g.mobile else None
    if touch:touch.send('touchStart',touch.steering)
    else:p.keyboard.down('d')
    g.tick();full=set();releases=set();moments={};cross=None
    for k in range(133):
        if k in (24,74):
            if touch:touch.hold()
            else:p.keyboard.down('j')
        if k in (44,94):
            assert g.hud()['charge']=='full',(k,g.hud());full.add(k)
            if touch:touch.release();touch.move(k==94)
            else:
                p.keyboard.up('j');p.keyboard.up('d' if k==44 else 'a');p.keyboard.down('a' if k==44 else 'd')
        g.tick();capture(g,frames,'touch' if touch else 'shuttle',k,37 if not touch else 109,129)
        h=g.hud();assert h['screen']=='fight' and h['bell']=='stored' and h['bursts']==0,h
        if k<44:assert h['shuttle']=='worn' and not h['crosses'],(k,h)
        if k<94:assert h['shuttle']!='line' and not h['crosses'],(k,h)
        if h['form']=='release' and (k<65 or k>=94):releases.add(1 if k<65 else 2)
        def mark(label):
            if label not in moments:
                moments[label]=k;g.note(f'{label} {k}');g.shot(('touch-' if touch else 'shuttle-')+label)
        if h['shuttle']=='anchor':mark('first-pin')
        if h['shuttle']=='line':mark('line')
        if h['crosses']>0:
            if cross is None:cross=k;mark('cross')
            if k==cross+4:mark('traveling-star')
        if g.mobile and k==42:g.shot('touch-hold-and-steer')
        if (not touch) and k in (45,95):g.shot('shuttle-release-'+str(1 if k==45 else 2))
    if touch:touch.send('touchEnd')
    else:p.keyboard.up('d')
    assert full=={44,94} and releases=={1,2} and set(moments)=={'first-pin','line','cross','traveling-star'},(full,releases,moments,h)
    assert moments['first-pin']<94<=moments['line']<moments['cross'],moments
    if not touch:
        g.button('暂停游戏');strip=p.locator('[data-shuttle-state] small');frozen=(g.hud()['clock'],strip.text_content());g.tick(160)
        assert (g.hud()['clock'],strip.text_content())==frozen and g.hud()['screen']=='pause' and g.hud()['shuttle']=='line',frozen
        g.button('继续狩猎');g.tick(10);assert g.hud()['shuttle']=='line' and strip.text_content()!=frozen[1],g.hud()
    print('PASS',g.name,'same fire bow and opening; two full releases with lateral movement, pin → line → enemy crossing.',moments,flush=True)


def run(shots=None,frames=None,diag=None):
    errors=[]
    if diag:diag.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'],timeout=30000)
        def scene(name,fn,state=None,mobile=False):
            g=Session(browser,errors,shots,diag,name,state,mobile)
            try:
                result=fn(g);assert not errors,errors
            except BaseException:
                print('FAIL',name,g.hud(),errors,flush=True);g.note('FAIL');g.finish(True);raise
            g.finish();return result
        try:
            bell,shuttle=scene('acquisition',earn)
            scene('bell',lambda g:compare_bell(g,frames),bell)
            scene('shuttle',lambda g:compare_shuttle(g,frames),shuttle)
            scene('touch',lambda g:compare_shuttle(g,frames),shuttle,True)
        finally:browser.close()
    print('PASS no browser errors; only player controls, no state injections.',flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--shots',type=Path);ap.add_argument('--frames',type=Path)
    ap.add_argument('--diagnostics',type=Path,help='HUD traces, failure snapshots and genuine earned browser storage states')
    args=ap.parse_args();run(args.shots,args.frames,args.diagnostics)
