import {expect,test} from 'bun:test'
import {createRun,step,chooseRelic} from './sim'
import {frostAim, strikeFrostLine} from './antler'
import {wearSpoil} from './spoils'
import {SHUTTLE, tickShuttle, wearCharm, threadEntry, pinContact, collectShuttle, dropShuttle} from './shuttle'
import {collectBell} from './bell'
import {blankInput,type State,type FrameId,type Input,type Shot,type V} from './types'
const dt=1/60
function room(frame:FrameId='bow'){const s=createRun('hunt',993,'cinder',frame,'stored','worn');s.player.x=s.player.z=0;s.beacon=s.landmark=null;for(const [n,e] of s.enemies.entries())Object.assign(e,{x:-9,z:7+n*.8,stun:90,hp:1200,maxHp:1200});return s}
function ticks(s:State,n:number,i:Partial<Input>={}){for(let j=0;j<n;j++)step(s,{...blankInput(),...i},dt)}
function release(s:State,aim:V){ticks(s,55,{aim,fire:true});ticks(s,1,{aim,released:true});ticks(s,24)}
function bolt(s:State,extra:Partial<Shot>={}):Shot{return {x:0,z:0,vx:62,vz:0,id:++s.serial,touched:[],ttl:1,damage:21,radius:.14,pierce:3,hostile:false,primary:true,flourish:'release',shuttleStamp:s.shuttle.revision,...extra}}
function line(s:State){pinContact(s,bolt(s),{x:-3,z:0});pinContact(s,bolt(s),{x:3,z:0});return s.shuttle.line!}
test('first real weaver kill drops exactly one shuttle in Starfall, collecting near preserves a worn bell; duplicate kills never duplicate',()=>{
 const s=createRun('hunt',42,'cinder','bow','worn');s.phase='reward';s.choices=['root'];chooseRelic(s,'root');const w=s.enemies.find(e=>e.kind==='weaver')!;expect(s.stage).toBe(1);for(const e of s.enemies)e.stun=80;Object.assign(w,{x:6,z:2,hp:1});const sh=bolt(s,{x:5.2,z:2,flourish:undefined,shuttleStamp:undefined});s.shots=[sh];ticks(s,1);expect(s.shuttle.floor).toMatchObject({x:6,z:2});const first=s.shuttle.floor;dropShuttle(s,{...w,x:-4});expect(s.shuttle.floor).toBe(first);s.player.x=6;ticks(s,19);expect(s.shuttle).toMatchObject({owned:true,worn:false,floor:null});expect(s.bell.worn).toBe(true);dropShuttle(s,w);expect(s.shuttle.floor).toBeNull();expect(s.fx.filter(f=>f.shuttleCue==='shuttleFind')).toHaveLength(1)
 const f=createRun();dropShuttle(f,{...w,hp:0});expect(f.shuttle.floor).toBeNull();f.stage=1;dropShuttle(f,{...w,kind:'hex'});expect(f.shuttle.floor).toBeNull();dropShuttle(f,w);collectShuttle(f);expect(f.shuttle.worn).toBe(true)
})
test('one slot in both directions, no unearned gear, clean swap invalidates pre-swap shots; clear awards a distant drop without stealing a relic',()=>{
 const s=room();s.bell.owned=false;s.bell.floor={x:1,z:1,age:2};collectBell(s);expect(s.bell.owned).toBe(true);expect(s.bell.worn).toBe(false);const pending=bolt(s),g=line(s);expect(g).toBeTruthy();expect(wearCharm(s,'bell')).toBe(true);expect(s.shuttle.line).toBeNull();s.bell.seed={x:0,z:0,id:3,left:3};wearCharm(s,'shuttle');expect(s.bell.seed).toBeNull();pinContact(s,pending,{x:3,z:3});expect(s.shuttle.anchor).toBeNull();expect(createRun('hunt',1,'cinder','bow','worn','worn').shuttle.worn).toBe(false);const t=createRun('hunt',4,'rime','wheel','worn');expect(wearCharm(t,'shuttle')).toBe(false);t.stage=1;t.wave=t.waves;t.enemies=[];t.shuttle.floor={x:10,z:10,age:0};ticks(t,40);expect(t.phase).toBe('reward');expect(t.choices).toHaveLength(3);expect(t.shuttle).toMatchObject({owned:true,worn:false});expect(wearCharm(t,'shuttle')).toBe(true);chooseRelic(t,t.choices[0]);expect(t.shuttle.worn).toBe(true);expect(t.relics).toHaveLength(1);t.phase='won';expect(wearCharm(t,'bell')).toBe(false)
})
test('two real full releases, even on the same moving boss, form fixed world anchors for bow or outward wheel; holding never places a pin',()=>{
 for(const frame of ['bow','wheel'] as const){const s=room(frame),e=s.enemies[0];Object.assign(e,{x:3.6,z:0,kind:'stag'});ticks(s,90,{fire:true,aim:{x:5,z:0}});expect(s.shuttle.anchor).toBeNull();ticks(s,1,{released:true,aim:{x:5,z:0}});ticks(s,18);const p=s.shuttle.anchor!;expect(p).not.toBeNull();expect(p.x).toBeLessThan(e.x);expect(p.z).toBeCloseTo(0);Object.assign(e,{x:.1,z:4.6});s.player.x=-2;release(s,{x:e.x,z:e.z});const l=s.shuttle.line!;expect(l).not.toBeNull();expect(l.a).toEqual({x:p.x,z:p.z});expect(l.b.z).toBeGreaterThan(3);e.x=8;e.z=8;const ends=JSON.stringify([l.a,l.b]);ticks(s,25);expect(JSON.stringify([l.a,l.b])).toBe(ends);expect(s.fx.filter(f=>f.shuttleCue==='starCross').length).toBeLessThanOrEqual(1)}
})
test('one piercing release chooses first contact in distance order only; rejects shield-front, near-repeat, side bolts, miss, ordinary riposte and return',()=>{
 const s=room(),[far,near]=s.enemies;Object.assign(far,{x:2.1,z:0});Object.assign(near,{x:1.2,z:0});const shot=bolt(s,{vx:300});s.shots.push(shot);ticks(s,1);const a=s.shuttle.anchor!;expect(a.x).toBeLessThan(1);expect(shot.touched).toEqual([near.id,far.id]);expect(s.shuttle.line).toBeNull();pinContact(s,shot,{x:9,z:0});pinContact(s,bolt(s),{x:a.x+.4,z:0});expect(s.shuttle.anchor).toBe(a);for(const mod of [{primary:false},{hostile:true},{wheel:'back' as const},{flourish:undefined,charged:true},{flourish:'finisher' as const},{shuttleStamp:undefined}])pinContact(s,bolt(s,mod),{x:5,z:1});expect(s.shuttle.line).toBeNull();const t=room(),guard=t.enemies[0];Object.assign(guard,{x:1,z:0,elite:true,guardAngle:-Math.PI/2});t.shots=[bolt(t)];ticks(t,2);expect(t.shuttle.anchor).toBeNull();release(t,{x:0,z:-8});expect(t.shuttle.anchor).toBeNull()
})
test('finite capsule: running parallel or beyond the tip is safe; a fast dash traverses it in one frame from either side; no birth damage',()=>{
 const a={x:-2,z:0},b={x:2,z:0},r=.5;for(const [from,to] of [[{x:0,z:0},{x:1,z:0}],[{x:2.51,z:3},{x:2.51,z:-3}],[{x:-4,z:1},{x:4,z:1}],[{x:3,z:0},{x:3,z:0}]] as const)expect(threadEntry(from,to,a,b,r)).toBeNull();for(const dir of [1,-1])expect(threadEntry({x:1,z:3*dir},{x:1,z:-3*dir},a,b,r)).toEqual({x:1,z:0});expect(threadEntry({x:3,z:0},{x:1,z:0},a,b,r)).toEqual(b);expect(threadEntry({x:2.49,z:3},{x:2.49,z:-3},a,b,r)).toEqual(b)
})
test('each enemy pays only on its first outside entry, not line birth or lingering; crossing is real secondary damage with no collateral, focus, elements or interrupt',()=>{
 const s=room(),[on,fast,off]=s.enemies;Object.assign(on,{x:0,z:0});Object.assign(fast,{x:1,z:4});Object.assign(off,{x:3.9,z:3});const l=line(s),hp=s.player.hp;const newcomer={...fast,id:++s.serial,x:0,z:0};s.enemies.push(newcomer);ticks(s,1);expect(s.shuttle.crossings).toBe(0);on.z=3;fast.z=-4;off.z=-3;newcomer.z=3;ticks(s,1);expect(fast.hp).toBe(1200-SHUTTLE.damage);expect(off.hp).toBe(1200);on.z=newcomer.z=-4;fast.z=4;ticks(s,1);expect(s.shuttle.crossings).toBe(3);expect(on.hp).toBe(1200-SHUTTLE.damage);expect(s.art.focus).toBe(0);expect(s.mastery.procs).toBe(0);expect(s.player.hp).toBe(hp);expect(fast.wind).toBe(0);expect(fast.stun).toBeGreaterThan(80);const c=s.fx.find(f=>f.shuttleCue==='starCross')!;expect(c).toMatchObject({x:1,z:0,threadA:l.a,threadB:l.b});expect(c.threadA).not.toBe(l.a);pinContact(s,bolt(s),{x:10,z:-2});expect(s.shuttle.line).toBe(l);expect(s.shuttle.anchor).toBeNull()
})
test('timeout and paused simulation never hit; region/terminal cleanup; new lines can trip a boss again',()=>{
 const s=room(),boss=s.enemies[0];Object.assign(boss,{kind:'stag',x:0,z:4});pinContact(s,bolt(s),{x:1,z:1});step(s,blankInput(),0);expect(s.shuttle.anchor?.left).toBe(7);ticks(s,421);expect(s.shuttle.anchor).toBeNull();line(s);boss.z=-4;ticks(s,1);const left=s.shuttle.line!.left;step(s,blankInput(),0);expect(s.shuttle.line?.left).toEqual(left);ticks(s,365);expect(s.shuttle.line).toBeNull();line(s);boss.z=4;ticks(s,1);expect(s.shuttle.crossings).toBe(2);s.phase='reward';s.choices=['fox'];chooseRelic(s,'fox');expect(s.shuttle.line).toBeNull();s.shuttle.anchor={x:0,z:0,left:3};s.player.hp=1;s.player.invul=0;s.shots=[bolt(s,{hostile:true,primary:false,x:s.player.x,z:s.player.z,vx:0,vz:0})];ticks(s,1);expect(String(s.phase)).toBe('lost');expect(s.shuttle.anchor).toBeNull();expect(s.shuttle.worn).toBe(true)
})

test('standing hold or uncharged shots cannot build a trap after equipping, even in nightmare and with elemental side effects',()=>{
 for(const element of ['cinder','rime','arc'] as const){const s=createRun('nightmare',17,element,'bow','stored','worn'),e=s.enemies[0];s.enemies=[e];Object.assign(e,{x:0,z:5,stun:80,hp:20000,maxHp:20000});s.relics=['thread','twin'];ticks(s,178,{fire:true});expect(s.shuttle.anchor).toBeNull();expect(s.shuttle.crossings).toBe(0);ticks(s,1,{skill:true,nova:true});ticks(s,30);expect(s.shuttle.line).toBeNull();expect(s.shuttle.anchor).toBeNull();expect(s.player.hp).toBe(100);expect(s.art.focus).toBeGreaterThan(0)}
})

test('星角回步在两种武器的真实越线后只刷新一次，独立于普通角扣命中', () => {
  for (const frame of ['bow','wheel'] as const) {
    const s = room(frame)
    s.kit.owned.push('antler'); wearSpoil(s,'antler')
    const [crossed, other] = s.enemies
    Object.assign(crossed,{x:2,z:-2}); Object.assign(other,{x:-1,z:0})
    const thread = line(s)
    crossed.z=2; ticks(s,1)
    expect(s.shuttle.crossings).toBe(1)
    expect(frostAim(s)?.id).toBe(crossed.id)
    const fire=(aim?:V)=>{
      s.player.cd=0; s.player.dashCd=1.6; s.kit.antler={phase:'loaded',tap:false}
      ticks(s,1,{pressed:true,fire:true,aim}); ticks(s,13)
    }
    fire(other)
    expect(s.player.dashCd).toBeGreaterThan(1)
    expect(thread.frost?.spent).toBe(false)
    fire()
    expect(s.player.dashCd).toBe(0)
    expect(s.kit.frostWeaves).toBe(1)
    expect(s.fx.filter(f=>f.antlerCue==='frostWeave')).toHaveLength(1)
    fire(crossed)
    expect(s.kit.frostWeaves).toBe(1); expect(s.player.dashCd).toBeGreaterThan(1)
    expect(s.kit.uses.antler).toBe(3)
  }
})

test('到期、换装与在途角扣均不能借用另一条星线，普通蓄满不领奖', () => {
  for (const kind of ['expiry','swap','new-line','wrong-shot','no-pair'] as const) {
    const s=room(), e=s.enemies[0]
    s.kit.owned.push('antler')
    if(kind!=='no-pair')wearSpoil(s,'antler')
    const first=line(s)
    first.tripped.add(e.id)
    const shot=bolt(s,{antlerShot:true,frostLine:first.frost?.id,flourish:undefined})
    s.player.dashCd=1
    if(kind==='expiry')tickShuttle(s,6.1)
    if(kind==='swap'){wearSpoil(s,null);wearSpoil(s,'antler')}
    if(kind==='new-line'){tickShuttle(s,6.1);line(s).tripped.add(e.id)}
    if(kind==='wrong-shot'){delete shot.antlerShot;shot.flourish='release'}
    if(kind==='no-pair')wearSpoil(s,'antler')
    expect(strikeFrostLine(s,shot,e)).toBe(false)
    expect(s.player.dashCd).toBe(1);expect(s.kit.frostWeaves).toBeUndefined()
  }
})
