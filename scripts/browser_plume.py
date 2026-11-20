"""Play the production dist with real inputs. --frames exports native renders 50 ms apart.

star/ and hit/ use identical controls, viewport, seed and sample indices. fold/ starts
late in the stationary wait; touch/ is a separate reduced-motion two-finger take.
"""
import argparse
import hashlib
from itertools import combinations
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser_forge import FRAME_CLOCK
from browser_fork import trip as frontier_trip
from browser_shuttle import RNG
from browser_smoke import load, take

SEED = 7654321
STAR, PLUME = 'starRain', 'reversePlume'
NAMES = {STAR: '星雨钉阵', PLUME: '回翎扇阵', 'wheel': '镜轮回潮'}
HUD = '''() => {
 const q=s=>document.querySelector(s), t=s=>q(s)?.textContent, a=(s,k)=>q(s)?.getAttribute(k);
 const d=q('.ew-play')?.dataset;
 return {screen:d?.screen,frame:d?.frame,kit:d?.element,skill:d?.bowSkill,area:t('.ew-sector h1'),
 mode:t('.ew-field-eyebrow'),wave:t('.ew-objective span b'),clock:t('.ew-clock'),kills:+t('.ew-tally span:last-child b'),
 hp:+a('[aria-label="猎人生命"]','aria-valuenow'),focus:a('[data-control=ultimate]','aria-label'),
 cue:a('[data-form-event]','data-form-event'),q:a('[data-control=skill]','data-state'),
 cooldown:a('[data-control=skill]','aria-label'),bell:a('[data-bell-state]','data-bell-state'),
 shuttle:a('[data-shuttle-state]','data-shuttle-state'),trophy:a('[data-worn-trophy]','data-worn-trophy')};
}'''


class Game:
    def __init__(self, browser, args, errors, mobile=False):
        self.mobile, self.shots, self.frames = mobile, args.shots, args.frames
        self.ctx = browser.new_context(viewport={'width': 390 if mobile else 1040, 'height': 844 if mobile else 680},
            has_touch=mobile, is_mobile=mobile, locale='zh-CN', device_scale_factor=1,
            reduced_motion='reduce' if mobile else 'no-preference')
        self.ctx.set_default_timeout(7000)
        self.ctx.set_default_navigation_timeout(18000)
        self.ctx.add_init_script(f'({RNG})(123456789)')
        self.p = load(self.ctx, errors)
        self.warm = False

    def act(self, loc):
        if self.mobile: loc.tap(force=True)
        else: loc.click(force=True)

    def button(self, name): self.act(self.p.get_by_role('button', name=name, exact=True))
    def hud(self): return self.p.evaluate(HUD)
    def tick(self, n=1): self.p.evaluate('n=>advanceFrames(n)', n)
    def shot(self, name): take(self.p, self.shots, name)
    def key(self, k): self.p.keyboard.press(k)
    def control(self, k): return self.p.locator(f'[data-control="{k}"]')
    def choice(self, k): return self.p.locator(f'button[data-bow-skill="{k}"]')
    def saved(self, key): return self.p.evaluate('k=>localStorage.getItem("emberward."+k)', key)

    def reload(self):
        self.p.reload(); self.p.get_by_role('button', name='开始远征').wait_for(); self.warm = False

    def fight(self):
        self.p.bring_to_front()
        self.p.locator('dialog[open]').wait_for(state='hidden')
        start=self.p.get_by_role('button', name='开始远征', exact=True)
        if self.mobile: start.tap()
        else: start.click()
        self.p.wait_for_timeout(350)
        field=self.p.locator('.ew-play')
        self.p.wait_for_function("['fight','error','pause'].includes(document.querySelector('.ew-play')?.dataset.screen)", polling=100, timeout=20000)
        assert field.get_attribute('data-screen')=='fight', field.inner_text()

    def start(self, skill=PLUME, kit='cinder', frame='bow', mode='hunt'):
        if not self.warm:
            self.fight(); self.leave(); self.warm = True
        self.p.evaluate(RNG, SEED)
        self.fight()
        self.p.evaluate('() => { const {requestAnimationFrame:r,cancelAnimationFrame:c}=window; window.endTestClock=()=>{window.requestAnimationFrame=r; window.cancelAnimationFrame=c; delete window.endTestClock} }')
        self.p.evaluate(FRAME_CLOCK)
        h = self.hud()
        assert (h['frame'],h['kit'],h['area'],h['wave'],h['clock'],h['kills'],h['q']) == (frame,kit,'雾松哨境','1','00:00',0,'ready'), h
        assert ('梦魇' if mode=='nightmare' else '狩猎') in h['mode'], h
        assert (h['bell'],h['shuttle'],h['trophy']) == ('unseen','unseen',None), h
        assert h['skill']==skill, h
        assert NAMES[skill if frame=='bow' else 'wheel'] in self.control('skill').get_attribute('title'), h
        assert self.p.locator('.ew-world canvas').evaluate("el=>!!el.getContext('webgl2')")

    def leave(self):
        self.button('暂停游戏'); self.button('返回营地')
        self.p.evaluate('()=>window.endTestClock?.()'); self.p.get_by_role('button',name='开始远征').wait_for()

    def forge(self, frame='bow', kit='cinder', skill=None):
        self.button('猎装工坊'); self.act(self.p.locator(f'[data-frame-choice={frame}]'))
        self.act(self.p.locator(f'[data-kit={kit}]'))
        if frame=='wheel': assert not self.p.locator('button[data-bow-skill]').count()
        if skill: self.act(self.choice(skill)); assert self.choice(skill).get_attribute('aria-pressed')=='true'

    def equip(self): self.act(self.p.locator('.ew-forge-equip')); self.p.locator('dialog[open]').wait_for(state='hidden')

    def guide(self, skill):
        self.button('猎人手册')
        row=self.p.locator('.ew-control-list > div').filter(has=self.p.locator('kbd',has_text='Q'))
        assert NAMES[skill] in row.inner_text() and NAMES[skill] in self.p.locator('.ew-touch-note').inner_text(), skill
        self.key('Escape')

    def frame(self, series, number):
        if self.frames and series:
            d=self.frames/series; d.mkdir(parents=True,exist_ok=True)
            self.p.screenshot(path=str(d/f'{number:03}.jpg'),type='jpeg',quality=92)


def collect(g, label, total, expected, inputs, series=None, windows=None, first=None):
    events=[]; samples=[]; saved=0
    for i in range(total):
        inputs(i); g.tick(); h=g.hud(); samples.append(h)
        assert h['screen']=='fight' and h['wave']=='1', (label,i,h)
        if h['cue'] and (len(samples)==1 or samples[-2]['cue']!=h['cue']):
            events.append((i,h['cue'],h['kills']))
            if first: first(i,h)
        if events and series and i==events[-1][0]+3 and h['cue'] in ('sweep','strike','starRain'):
            g.shot(f'{series}-{h["cue"]}-open')
        if windows is None or i in windows: g.frame(series,saved); saved+=1
    assert [e[1] for e in events]==expected, (label,events,h)
    print(f'PASS {label}: cue trace (50ms sample, cue, kills)={events}; final kills={h["kills"]}, {h["clock"]}',flush=True)
    return samples


def opening(g):
    g.key('j'); g.tick(31)
    h=g.hud()
    assert h['kills']==0 and h['q']=='ready' and h['clock']=='00:01' and not h['focus'].endswith(' 0%'), h
    return h


def matched(g, skill):
    g.start(skill); before=opening(g); p=g.p
    fingerprint=hashlib.sha256(p.screenshot(clip={'x':380,'y':245,'width':280,'height':165})).hexdigest()
    old=skill==STAR; name='star' if old else 'hit'
    def inputs(i):
        if i==2: g.key('q')
        if i==20: p.keyboard.down('d')
        if i==33: p.keyboard.up('d')
    def still(i,h): g.shot(f'{name}-{h["cue"]}')
    samples=collect(g,name,46,['starAim','starRain'] if old else ['pin','strike'],inputs,name,first=still)
    assert samples[-1]['kills']==1 and samples[-1]['focus']==before['focus'], (name,before,samples[-1])
    if old:
        assert samples[16]['kills']==1, samples[16]
    else:
        assert all(h['kills']==0 for h in samples[:29])
        assert next(h for h in samples if h['cue']=='strike')['kills']==1, samples
    assert samples[-1]['q']=='cooling'
    g.leave()
    return fingerprint, (before['hp'],before['kills'],before['focus'],before['clock'])


def pair(g):
    assert g.saved('bowSkill') is None and g.saved('log.v1') is None
    g.guide(STAR); baseline=matched(g,STAR)
    g.forge(skill=PLUME)
    plate=g.p.locator('.ew-plume-plate'); plate.locator('img').evaluate('i=>i.decode()'); plate.scroll_into_view_if_needed()
    g.shot('workshop-preview'); g.key('Escape')
    assert g.saved('bowSkill') is None
    g.start(STAR); g.key('q'); g.tick(4); assert g.hud()['cue']=='starAim'; g.leave()
    assert g.saved('bowSkill') is None and g.saved('log.v1') is None
    g.forge(skill=PLUME); g.equip(); assert g.saved('bowSkill')==PLUME
    g.reload(); g.guide(PLUME); comparison=matched(g,PLUME)
    assert baseline==comparison, ('pre-Q battlefield crop or HUD mismatch',baseline,comparison)
    assert g.saved('log.v1') is None
    g.forge(frame='wheel'); g.equip(); g.reload(); g.guide('wheel'); g.start(frame='wheel')
    g.key('j'); g.tick(3); g.key('q'); g.tick(3)
    assert g.hud()['cue']=='recall' and g.hud()['q']=='cooling' and g.saved('bowSkill')==PLUME
    g.shot('wheel-recall'); g.leave(); g.forge()
    assert g.choice(PLUME).get_attribute('aria-pressed')=='true'; g.equip(); g.start()
    g.key('q'); g.tick(4); assert g.hud()['cue']=='pin'; g.leave()
    print(f'PASS fresh save, cancel, equip/reload, manual, wheel recall, return to bow; same pre-Q world crop sha256={baseline[0]}',flush=True)


def field(g):
    g.forge(skill=PLUME); g.equip(); g.start(); before=opening(g)
    def inputs(i):
        if i==0: g.key('q'); g.p.keyboard.down('d')
        if i==13: g.p.keyboard.up('d')
    samples=collect(g,'whiff',25,['pin','sweep'],inputs,'whiff',first=lambda i,h:g.shot(f'whiff-{h["cue"]}'))
    assert all(h['kills']==0 and h['focus']==before['focus'] for h in samples); g.leave()
    g.start(); before=opening(g); g.key('q'); g.tick(4); assert g.hud()['cue']=='pin'
    g.p.evaluate("window.dispatchEvent(new Event('blur'))"); g.p.locator('.ew-play[data-screen=pause]').wait_for()
    frozen=g.hud(); assert NAMES[PLUME] in g.p.locator('.ew-field-tip').inner_text()
    assert not g.p.locator('button[data-bow-skill]').count(); g.shot('pin-paused'); g.tick(90)
    assert g.hud()==frozen; g.button('继续狩猎')
    samples=collect(g,'fold after 4.5s on paused clock',57,['pin','fold'],lambda i:None,'fold',range(36,57),first=lambda i,h:g.shot(f'timeout-{h["cue"]}'))
    fold=next(i for i,h in enumerate(samples) if h['cue']=='fold'); assert 44<=fold<=48, fold
    assert all(h['kills']==0 and h['focus']==before['focus'] for h in samples)
    for _ in range(45):
        if g.hud()['clock']=='00:10': break
        assert g.hud()['screen']=='fight',g.hud()
        g.tick(4)
    assert g.hud()['clock']=='00:10' and g.hud()['q']=='ready',g.hud()
    g.key('q'); g.tick(3); assert g.hud()['cue']=='pin'; g.shot('pin-before-loss')
    for _ in range(23):
        if g.hud()['screen']=='lost': break
        g.tick(2); assert g.hud()['cue'] not in ('fold','sweep','strike'),g.hud()
    assert g.hud()['screen']=='lost',g.hud()
    book=g.saved('log.v1'); assert book; g.button('再次出猎'); g.p.locator('.ew-play[data-screen=fight]').wait_for(); h=g.hud()
    assert (h['skill'],h['q'],h['cue'],h['clock'],h['kills'])==(PLUME,'ready',None,'00:00',0), h
    g.p.keyboard.down('d'); g.tick(18); g.p.keyboard.up('d'); assert g.hud()['cue'] is None
    g.key('q'); g.tick(4); assert g.hud()['cue']=='pin'; g.shot('retry-new-pin'); g.leave(); g.reload()
    assert g.saved('log.v1')==book; g.button('远征记录'); rows=g.p.locator('.ew-log>div'); assert rows.count()==1 and '远征失利' in rows.inner_text()
    print('PASS blur froze active pin and cooldown; manual resume folded on schedule; death/retry, fresh pin and one persisted loss',flush=True)


def layout(g,w,h):
    g.p.set_viewport_size({'width':w,'height':h}); ids=('stick','attack','dash','nova','skill','ultimate')
    boxes={k:g.control(k).bounding_box() for k in ids}
    assert sorted(g.p.locator('[data-control]').evaluate_all('els=>els.map(e=>e.dataset.control)'))==sorted((*ids,'world'))
    for k,b in boxes.items():
        assert b and min(b['width'],b['height'])>=44 and b['x']>=-1 and b['y']>=-1 and b['x']+b['width']<=w+1 and b['y']+b['height']<=h+1,(w,h,k,b)
        assert g.p.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("[data-control]")?.dataset.control',[b['x']+b['width']/2,b['y']+b['height']/2])==k,(w,h,k)
    for a,b in combinations(boxes.values(),2):
        assert a['x']+a['width']<=b['x'] or b['x']+b['width']<=a['x'] or a['y']+a['height']<=b['y'] or b['y']+b['height']<=a['y'],(w,h,a,b)
    return boxes


def touch(g):
    g.button('关闭声音'); g.forge(skill=PLUME); g.equip(); g.start()
    assert g.p.get_by_role('button',name='开启声音').get_attribute('aria-pressed')=='true'
    assert g.p.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
    cdp=g.ctx.new_cdp_session(g.p)
    def send(kind,*pts): cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(pts)})
    def point(b,i,x=.5): return dict(id=i,x=b['x']+x*b['width'],y=b['y']+.5*b['height'])
    boxes=layout(g,390,844); shot=point(boxes['attack'],1); send('touchStart',shot); send('touchEnd'); g.tick(69)
    stick=point(boxes['stick'],1,.90); q=point(boxes['skill'],2)
    send('touchStart',stick); send('touchStart',stick,q)
    samples=collect(g,'two fingers: stick + Q',18,['pin','strike'],lambda i:None,'touch',first=lambda i,h:g.shot(f'touch-{h["cue"]}'))
    assert samples[-1]['kills']==1 and g.p.locator('.ew-play').get_attribute('data-touch')=='true'
    assert float(g.control('stick').evaluate('e=>parseFloat(e.style.getPropertyValue("--sx"))'))>0
    send('touchEnd'); g.leave()
    for w,h,outcome in [(320,700,'sweep'),(844,390,'fold')]:
        g.p.set_viewport_size({'width':w,'height':h}); g.start(); boxes=layout(g,w,h)
        shot=point(boxes['attack'],1); send('touchStart',shot); send('touchEnd'); g.tick(31)
        q=point(boxes['skill'],2)
        if outcome=='sweep':
            stick=point(boxes['stick'],1,.90); send('touchStart',stick); send('touchStart',stick,q)
        else:
            send('touchStart',q); send('touchEnd')
        label=f'touch-{w}x{h}'; observations=collect(g,label,19 if outcome=='sweep' else 57,['pin',outcome],lambda i:None,
            first=lambda i,read:g.shot(f'{label}-{read["cue"]}'))
        assert all(r['kills']==0 for r in observations)
        if outcome=='sweep': send('touchEnd')
        g.leave()
    print('PASS mute/reduced motion: actual 390px strike, 320px sweep/whiff and landscape fold. Six nonoverlapping, on-screen, hit-tested touch targets.',flush=True)


def matrix(g):
    for mode in ('hunt','nightmare'):
        if mode=='nightmare':
            g.button('标准狩猎'); g.act(g.p.get_by_role('button',name='NIGHTMARE 梦魇狩猎',exact=False))
        for kit in ('cinder','rime','arc'):
            g.forge(kit=kit,skill=PLUME); g.equip(); g.start(kit=kit,mode=mode); opening(g)
            g.key('q'); g.tick(4); assert g.hud()['cue']=='pin'; g.tick(30)
            g.p.keyboard.down('d'); g.tick(13); g.p.keyboard.up('d'); h=g.hud()
            assert h['cue']=='strike' and h['q']=='cooling',(mode,kit,h)
            print(f'PASS {mode}/{kit}: {h["cue"]}, kills={h["kills"]}',flush=True); g.leave()


def expedition(g,errors):
    g.forge(skill=PLUME); g.equip(); g.reload(); g.start(); g.leave()
    route,prize,claims=frontier_trip(g.p,errors,'vault',g.shots)
    assert (prize,claims)==('lens',2) and g.saved('bowSkill')==PLUME
    print(f'PASS reversePlume full victory: {route}, {prize}, {claims} rewards',flush=True)


def run(args):
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for name in args.cases:
            print('START',name,flush=True); g=Game(browser,args,errors,mobile=name=='touch')
            try:
                if name=='expedition': expedition(g,errors)
                else: {'pair':pair,'field':field,'touch':touch,'matrix':matrix}[name](g)
                assert not errors,errors
            except Exception:
                print('FAIL',name,'browser:',errors,flush=True); raise
            finally: g.ctx.close()
        browser.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--shots',type=Path); ap.add_argument('--frames',type=Path)
    sections=['pair','field','touch','matrix','expedition']; ap.add_argument('--cases',nargs='+',choices=sections,default=sections)
    run(ap.parse_args())
