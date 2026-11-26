"""Black-box, keyboard-only completion check with a test-controlled frame clock."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_smoke import load, take

DRIVER = '''() => {
 const jobs=new Map(), held=new Set(); let id=1, now=performance.now(), t=0, x=0, z=2;
 window.requestAnimationFrame=f=>{jobs.set(++id,f);return id}; window.cancelAnimationFrame=i=>jobs.delete(i);
 const send=(code,down)=>{const key=code.slice(3).toLowerCase();window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key,bubbles:true,cancelable:true})); if(down)held.add(code);else held.delete(code)};
 return window.pilot={reset(){for(const k of held)send(k,false);t=0;x=0;z=2}, advance(n){
  for(let j=0;j<n;j++){
   const tx=6.6*Math.sin(t*.64),tz=6.6*Math.cos(t*.64),sx=Math.abs(tx-x)>.27?Math.sign(tx-x):0,sz=Math.abs(tz-z)>.27?Math.sign(tz-z):0;
   for(const [k,want] of [['KeyD',sx>0],['KeyA',sx<0],['KeyS',sz>0],['KeyW',sz<0],['KeyJ',true]])if(held.has(k)!==want)send(k,want);
   send('KeyE',true);send('KeyE',false);const r=Math.hypot(sx,sz)||1;x+=sx*.565/r;z+=sz*.565/r;t+=.1;
   now+=100;const f=[...jobs.values()];jobs.clear();for(const cb of f)cb(now);
  }
 }};
}'''


def run(shots, session_only=False):
    errors = []
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--enable-unsafe-swiftshader']); context=b.new_context(viewport={'width':960,'height':620},locale='zh-CN')
        if session_only:
            context.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})")
        page=load(context,errors); page.get_by_role('button',name='开始远征').click(); arena=page.locator('.ew-play'); page.locator('[data-screen="fight"]').wait_for()
        page.evaluate(DRIVER); awards=0; seen=set()
        for turn in range(300):
            phase=arena.get_attribute('data-screen')
            if phase in ['won','lost','error']: break
            if phase=='reward':
                assert page.locator('.ew-field-card').count()==3
                take(page,shots,'relics'); choices=page.locator('.ew-field-card'); preferred=choices.filter(has_text='双生箭羽').or_(choices.filter(has_text='贯星弩芯')).or_(choices.filter(has_text='燧火机簧'))
                page.evaluate('window.pilot.reset()'); (preferred.first if preferred.count() else choices.first).click(force=True); awards+=1; continue
            page.evaluate('window.pilot.advance(5)'); page.wait_for_timeout(10)
            area=page.locator('.ew-sector h1').inner_text(); clock=page.locator('.ew-clock').inner_text()
            if area not in seen and (area!='雾松哨境' or clock>='00:04') and not page.locator('.ew-intro').count() and arena.get_attribute('data-screen')=='fight':
                take(page,shots,['mistpine','starfall','frostcrown'][awards]); seen.add(area)
        assert arena.get_attribute('data-screen')=='won',arena.inner_text()
        assert awards==2 and not errors,(awards,errors)
        take(page,shots,'victory'); print(page.locator('.ew-field-dialog').inner_text())
        if session_only:
            card=page.locator('[data-stag-prize]')
            assert '仅本次会话' in card.inner_text()
            card.get_by_role('button',name='装备霜角扣并再出猎').click(force=True)
            page.locator('[data-worn-trophy=antler]').wait_for()
            page.get_by_role('button',name='暂停游戏').click(force=True)
            page.get_by_role('button',name='返回营地').click(force=True)
            page.get_by_role('button',name='远征记录').click()
            assert '狩猎成功' in page.locator('.ew-log').inner_text() and not errors
            print('PASS: storage blocked, real victory and equipped clasp survive retry within the session.')
            context.close(); b.close()
            return
        page.get_by_role('button',name='返回营地').click(force=True)
        page.reload(); page.get_by_role('button',name='远征记录').click(); assert '狩猎成功' in page.locator('.ew-log').inner_text()
        context.close(); b.close()
    print('PASS: keyboard inputs cleared all three regions, picked two relics, defeated the boss and persisted a victory. No internal state edits.')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--shots',type=Path);parser.add_argument('--session-only',action='store_true');args=parser.parse_args();run(args.shots,args.session_only)
