"""Moon kiln black-box regression against the existing dist (never builds or serves externally).

Each case starts with a fresh browser profile. --shots DIR captures live PNGs;
--expedition adds a keyboard-driven classic-route victory. --cases selects individual cases.
"""
import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from playwright.sync_api import sync_playwright
from browser_forge import FRAME_CLOCK
from browser_fork import PILOT
from browser_plume import layout
from browser_shuttle import RNG
from browser_smoke import DIST, load, take

SEED = 938963737
KILN, RECALL = 'moonKiln', 'recall'
PLANT, BEAT, DRAW, CLOSE = 'kilnPlant', 'kilnBeat', 'kilnDraw', 'kilnClose'
HUD = '''() => {
 const field=document.querySelector('.ew-play'), q=s=>field?.querySelector(s),
 text=s=>q(s)?.textContent??null, attr=(s,k)=>q(s)?.getAttribute(k)??null,
 skill='[data-control="skill"]';
 return {screen:field?.dataset.screen,frame:field?.dataset.frame,skill:field?.dataset.wheelSkill,
 area:text('.ew-sector h1'),wave:text('.ew-objective span b'),clock:text('.ew-clock'),
 kills:text('.ew-tally span:last-child b'),hp:attr('[aria-label="猎人生命"]','aria-valuenow'),
 q:attr(skill,'data-state'),label:attr(skill,'aria-label'),form:attr('[data-form-event]','data-form-event'),
 cue:attr('[data-kiln-event]','data-kiln-event'),seals:attr('[data-kiln-seals]','data-kiln-seals')};
}'''


class Game:
    def __init__(self, ctx, errors, shots, mobile):
        self.p, self.ctx, self.shots, self.mobile = load(ctx, errors), ctx, shots, mobile
        assert self.p.evaluate('Object.keys(localStorage).filter(k=>k.startsWith("emberward."))') == []
        self.button('关闭声音')
        assert self.p.evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches')

    def act(self, node):
        if self.mobile:
            node.tap(force=True)
        else:
            node.click(force=True)

    def button(self, name):
        self.act(self.p.get_by_role('button', name=name, exact=True))

    def control(self, key):
        return self.p.locator(f'[data-control="{key}"]')

    def hud(self):
        return self.p.evaluate(HUD)

    def tick(self, count=1):
        self.p.evaluate('n=>advanceFrames(n)', count)

    def shot(self, name):
        take(self.p, self.shots, name)

    def choice(self, skill):
        return self.p.locator(f'button[data-wheel-skill="{skill}"]')

    def workshop(self):
        self.button('猎装工坊')
        self.act(self.p.locator('button[data-frame-choice=wheel]'))
        assert self.choice(KILN).count() == self.choice(RECALL).count() == 1, (
            f'{DIST}: wheel forge lacks recall/moonKiln choices; old or incomplete production bundle')

    def select(self, skill):
        self.act(self.choice(skill))
        assert self.choice(skill).get_attribute('aria-pressed') == 'true'

    def equip(self):
        self.act(self.p.locator('.ew-forge-equip'))
        self.p.locator('dialog[open]').wait_for(state='hidden')

    def equip_kiln(self):
        self.workshop()
        assert self.choice(RECALL).get_attribute('aria-pressed') == 'true'
        self.select(KILN)
        self.equip()

    def fight(self, skill=KILN, clock=FRAME_CLOCK, seed=SEED):
        self.p.bring_to_front()
        self.p.locator('dialog[open]').wait_for(state='hidden')
        self.p.evaluate(RNG, seed)
        start = self.p.get_by_role('button', name='开始远征', exact=True)
        if self.mobile:
            start.tap()
        else:
            start.click()
        self.p.wait_for_function("['fight','error','pause'].includes(document.querySelector('.ew-play')?.dataset.screen)",
                                 polling=100, timeout=15000)
        h = self.hud()
        assert (h['screen'], h['frame'], h['area'], h['clock'], h['kills'], h['q']) == (
            'fight', 'wheel', '雾松哨境', '00:00', '0', 'ready'), h
        if skill == KILN:
            assert h['skill'] == KILN, h
        else:
            assert h['skill'] in (None, RECALL), h
        assert self.p.get_by_role('button', name='开启声音').get_attribute('aria-pressed') == 'true'
        assert self.p.locator('.ew-world canvas').evaluate("el=>!!el.getContext('webgl2')")
        if clock:
            self.p.evaluate(clock)

    def leave(self):
        self.button('暂停游戏')
        self.button('返回营地')
        self.p.get_by_role('button', name='开始远征').wait_for()

    def no_record(self):
        assert self.p.evaluate('localStorage.getItem("emberward.log.v1")') is None


def workshop(g):
    g.workshop()
    assert g.choice(RECALL).get_attribute('aria-pressed') == 'true'
    g.select(KILN)
    g.shot('workshop-preview')
    g.button('取消预览')
    assert '烬纹连弩' in g.p.locator('.ew-forge-trigger').inner_text()
    g.workshop()
    assert g.choice(RECALL).get_attribute('aria-pressed') == 'true'
    g.equip()
    g.workshop()
    g.select(KILN)
    g.p.keyboard.press('Escape')
    g.p.reload()
    g.fight(RECALL)
    g.p.keyboard.press('j'); g.tick(3); g.p.keyboard.press('q'); g.tick(4)
    h = g.hud()
    assert (h['form'], h['q'], h['cue']) == ('recall', 'cooling', None), h
    g.shot('workshop-default-recall'); g.leave(); g.p.reload()
    g.equip_kiln(); g.p.reload(); g.workshop()
    assert g.choice(KILN).get_attribute('aria-pressed') == 'true'
    g.button('取消预览'); g.fight(); g.p.keyboard.press('q'); g.tick(4)
    assert g.hud()['cue'] == PLANT, g.hud()
    g.shot('workshop-confirmed-plant'); g.leave(); g.no_record()


def check_field(h):
    assert (h['screen'], h['frame'], h['skill'], h['area'], h['wave']) == (
        'fight', 'wheel', KILN, '雾松哨境', '1'), h


def check_ending(samples, end):
    cues = {h['cue'] for h in samples}
    assert {PLANT, end} <= cues and ({DRAW, CLOSE} - {end}).isdisjoint(cues), (end, cues)
    phases = []
    for h in samples:
        if h['cue'] and (not phases or h['cue'] != phases[-1]):
            phases.append(h['cue'])
    assert phases == ([PLANT, BEAT, end] if BEAT in cues else [PLANT, end]), (end, phases)
    i = next(i for i,h in enumerate(samples) if h['cue'] == end)
    assert all(h['q'] == 'cooling' for h in samples[i:]), (end, samples[i:])
    assert all(h['cue'] not in (BEAT, PLANT) for h in samples[i:]), (end, samples[i:])
    return i


def duel(g, end):
    g.equip_kiln()
    # Three's first lazy import also uses randomness. Warm it without starting the simulation,
    # then reseed at the next actual departure; both endings face the same untouched first wave.
    g.fight(clock=None); g.leave(); g.fight()
    g.p.keyboard.press('q')
    samples, seen = [], set()
    for step in range(1, 56):
        if step == 4:
            g.p.keyboard.press('q')  # Too early to draw; this must not buffer a recast.
        if end == DRAW and step in (27, 31):
            if step == 27:
                g.p.keyboard.down('d')
            else:
                g.p.keyboard.up('d'); g.p.keyboard.press('q')
        g.tick(); h = g.hud(); check_field(h); samples.append(h)
        k = (h['cue'], h['seals'])
        if k not in seen and h['cue'] in (PLANT, BEAT, end):
            seen.add(k); g.shot(f'{end}-{h["cue"]}-{h["seals"] or "ended"}')
        if end == CLOSE and step == 18:
            assert (h['q'], h['seals']) == ('recast', '1'), h
            g.p.keyboard.press('Escape'); frozen = g.hud()
            assert frozen['screen'] == 'pause' and frozen['seals'] == '1', frozen
            g.shot('close-paused-one-seal'); g.p.keyboard.press('q'); g.tick(124)
            assert g.hud() == frozen, (frozen, g.hud())
            g.button('继续狩猎')
    i = check_ending(samples, end)
    for n, lo, hi in [('0', 1, 4), ('1', 11, 15), ('2', 23, 28)]:
        first = next((j for j,h in enumerate(samples, 1) if h['seals'] == n), None)
        assert first is not None and lo <= first <= hi, (n, first, samples[:30])
        assert samples[first-1]['cue'] == (PLANT if n == '0' else BEAT), samples[first-1]
    assert any(h['q'] == 'recast' for h in samples[4:10]), samples[:10]
    assert (31 <= i+1 <= 34 if end == DRAW else 42 <= i+1 <= 47), (end, i+1)
    assert all(h['kills'] == '0' for h in samples[:i]) and all(h['kills'] == '1' for h in samples[i:]), (
        'Q-only opening: first kill must coincide with finisher, not just a visual cue', end, i+1, samples[i])
    if end == CLOSE:
        g.p.keyboard.press('Escape')
        row = g.p.locator('[data-kiln-book] [data-complete]').filter(has_text='双印合炉')
        assert row.get_attribute('data-complete') == 'true', g.p.get_by_role('dialog').inner_text()
        g.shot('close-earned-full-seal'); g.button('继续狩猎')
    print(f'  {end}: seals 0→1→2; first kill at frame {i+1} ({samples[i]["clock"]}); no other attack', flush=True)
    g.leave(); g.no_record()


def touch(g, w, h, end):
    g.equip_kiln(); g.fight()
    boxes = layout(g, w, h)
    def point(name, finger, fraction=.5):
        b = boxes[name]
        return dict(id=finger, x=b['x']+b['width']*fraction, y=b['y']+b['height']*.5)
    cdp = g.ctx.new_cdp_session(g.p)
    def send(kind, *points):
        cdp.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':list(points)})
    stick, q = point('stick', 1, .82), point('skill', 2)
    def moving():
        return g.control('stick').evaluate('e=>parseFloat(e.style.getPropertyValue("--sx"))>0')
    try:
        send('touchStart', stick); send('touchStart', stick, q); send('touchEnd', q)
        samples, seen = [], set()
        for step in range(1, 54):
            if end == DRAW and step == 9:
                assert samples[-1]['q'] == 'recast' and moving(), samples[-1]
                send('touchStart', stick, q); send('touchEnd', q)
            g.tick(); snap = g.hud(); check_field(snap); samples.append(snap)
            if snap['cue'] and snap['cue'] not in seen:
                assert moving(), (w, h, snap)
                g.shot(f'touch-{w}x{h}-{snap["cue"]}'); seen.add(snap['cue'])
        i = check_ending(samples, end)
        assert (BEAT in seen) == (end == CLOSE), (w,h,seen)
        assert (9 <= i+1 <= 12 if end == DRAW else 42 <= i+1 <= 47), (w,h,i+1)
        assert any(s['q']=='recast' for s in samples) and g.p.locator('.ew-play').get_attribute('data-touch') == 'true'
    finally:
        send('touchEnd'); cdp.detach()
    assert not moving(), (w,h,'stick still engaged after release')
    g.leave(); g.no_record()


def expedition(g):
    g.equip_kiln(); g.fight(clock=None); g.leave(); g.fight(clock=PILOT, seed=1026550180)
    stages = ['雾松哨境', '沉星祭坛', '鹿王庭']
    seen, cues, awards = set(), set(), 0
    for turn in range(650):
        h = g.hud()
        assert (h['frame'], h['skill']) == ('wheel', KILN), h
        if h['screen'] == 'won':
            break
        if h['screen'] == 'reward':
            assert awards < 2 and h['area'] == stages[awards], (awards, h)
            cards = g.p.locator('.ew-field-card'); assert cards.count() == 3
            if awards == 0:
                g.act(g.p.locator('button[data-fork=classic]'))
                assert g.p.locator('[data-fork=classic]').get_attribute('aria-pressed') == 'true'
            preferred = cards.filter(has_text='双生箭羽').or_(cards.filter(has_text='贯星弩芯')).or_(cards.filter(has_text='燧火机簧'))
            g.shot(f'expedition-reward-{awards+1}'); g.p.evaluate('pilot.reset()')
            g.act(preferred.first if preferred.count() else cards.first); awards += 1
            continue
        assert h['screen'] == 'fight' and h['area'] == stages[awards], (awards, h)
        seen.add(h['area']); cues.add(h['cue'])
        g.p.evaluate('n=>pilot.advance(n)', 1 if turn < 14 else 5)
    else:
        raise AssertionError(('expedition frame budget exhausted', g.hud()))
    assert awards == 2 and seen == set(stages) and {PLANT, DRAW} <= cues, (awards, seen, cues)
    g.shot('expedition-kiln-victory'); g.button('返回营地'); g.p.reload(); g.button('远征记录')
    rows = g.p.locator('.ew-log > div'); assert rows.count() == 1
    entry = rows.inner_text()
    assert all(text in entry for text in ('狩猎成功', '焰纹月轮', '沉星祭坛')), entry
    book = g.p.evaluate('JSON.parse(localStorage.getItem("emberward.log.v1"))')
    saved, = book['entries']
    assert book['runs'] == book['wins'] == 1 and saved['won'] and saved['frame'] == 'wheel', saved
    assert saved['hunt']['route'] == 'classic' and len(saved['relics']) == 2, saved
    print(f'  victory: wheel/moonKiln throughout, two rewards; journal: {entry.splitlines()[0]}', flush=True)


def matrix(g):
    for mode in ('狩猎', '梦魇'):
        if mode == '梦魇':
            g.button('标准狩猎'); g.act(g.p.get_by_role('button',name='NIGHTMARE 梦魇狩猎',exact=False))
        for kit in ('cinder','rime','arc'):
            g.workshop(); g.act(g.p.locator(f'button[data-kit={kit}]')); g.select(KILN); g.equip()
            g.fight(clock=None); g.leave(); g.fight()
            assert mode in g.p.locator('.ew-field-eyebrow').inner_text() and g.p.locator('.ew-play').get_attribute('data-element')==kit
            g.p.keyboard.press('q'); g.tick(33)
            assert g.hud()['seals']=='2', (mode,kit,g.hud())
            g.tick(19); assert g.hud()['cue']==CLOSE
            g.p.keyboard.press('Escape'); assert g.p.locator('[data-kiln-book]').get_attribute('data-kiln-book')=='1/2'
            g.button('返回营地'); print(f'  {mode}/{kit}: double-seal core hit', flush=True)


def storage(ctx, errors):
    ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError')}})")
    p=load(ctx,errors)
    def button(label): p.get_by_role('button',name=label,exact=True).click()
    def wheel(): button('猎装工坊'); p.locator('[data-frame-choice=wheel]').click()
    wheel(); assert p.locator('[data-wheel-skill=recall]').get_attribute('aria-pressed')=='true'
    p.locator('[data-wheel-skill=moonKiln]').click(); p.locator('.ew-forge-equip').click(); assert p.get_by_text('本机存储不可用',exact=False).is_visible()
    button('开始远征'); playing='.ew-play[data-screen=fight][data-wheel-skill=moonKiln]'; p.locator(playing).wait_for(); p.evaluate(FRAME_CLOCK); p.keyboard.press('q'); p.evaluate('advanceFrames(7)'); assert p.locator('[data-control=skill]').get_attribute('data-state')=='recast'
    for _ in range(80):
        if p.locator('[data-screen=lost]').count(): break
        p.evaluate('advanceFrames(12)')
    button('再次出猎'); p.locator(playing).wait_for(); assert p.locator('[data-control=skill]').get_attribute('data-state')=='ready'
    button('暂停游戏'); assert p.locator('[data-kiln-book]').get_attribute('data-kiln-book')=='0/2'
    p.reload(); wheel(); assert p.locator('[data-wheel-skill=recall]').get_attribute('aria-pressed')=='true'


CASES = ('workshop', 'draw', 'close', 'touch', 'matrix', 'storage', 'expedition')


def run(args):
    cases = list(dict.fromkeys(args.cases + (['expedition'] if args.expedition else [])))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for name in cases:
            mobile = name == 'touch'
            for w,h,end in ([(390,844,DRAW),(320,700,CLOSE),(844,390,DRAW)] if mobile else [(1040,680,None)]):
                tag = f'{name}-{w}x{h}' if mobile else name
                print('START', tag, flush=True)
                ctx = browser.new_context(viewport={'width':w,'height':h}, has_touch=mobile, is_mobile=mobile,
                                          device_scale_factor=1, locale='zh-CN', reduced_motion='reduce')
                errors = []; ctx.set_default_timeout(5000); ctx.add_init_script(f'({RNG})({SEED})')
                try:
                    if name == 'storage': storage(ctx,errors)
                    else:
                        g = Game(ctx, errors, args.shots, mobile)
                        if mobile: touch(g, w, h, end)
                        elif name in ('draw', 'close'): duel(g, DRAW if name == 'draw' else CLOSE)
                        elif name == 'workshop': workshop(g)
                        elif name == 'matrix': matrix(g)
                        else: expedition(g)
                    assert not errors, errors
                except Exception:
                    print('FAIL', tag, 'browser errors:', errors, flush=True)
                    raise
                finally:
                    ctx.close()
                print('PASS', tag, flush=True)
        browser.close()


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--cases', nargs='+', choices=CASES, default=list(CASES[:-1]))
    ap.add_argument('--shots', type=lambda p: Path(p).expanduser().resolve(), metavar='DIR')
    ap.add_argument('--expedition', action='store_true', help='also win the classic route with the equipped kiln')
    args = ap.parse_args()
    if not (DIST / 'index.html').is_file(): ap.error(f'no production bundle at {DIST}')
    if args.shots and args.shots.is_relative_to(DIST): ap.error('--shots must be outside dist')
    run(args)
