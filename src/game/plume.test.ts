import { expect, test } from 'bun:test'
import { createRun, step, chooseRelic } from './sim'
import { blankInput, LIMIT, type Input, type State } from './types'

import { touchesFan } from './plume'
import { PLUME, asBowSkill } from './forms'
import { postFor } from './mirrors'

const dt=1/60
function pursuit(){
  const s=createRun('hunt',32,'cinder','bow','unseen','unseen',undefined,'reversePlume');s.player.x=s.player.z=0
  s.enemies.forEach((e,j)=>Object.assign(e,{x:[0,-.6,7,9][j],z:[0,.65,5,-6][j],stun:90,hp:160,maxHp:160}));return s
}
function tick(s:State,n=1,i:Partial<Input>={}){for(let j=0;j<n;j++)step(s,{...blankInput(),...i},dt)}
const cues=(s:State,k:string)=>s.fx.filter(f=>f.plumeCue===k)
test('same bow and wave: strafe three metres and sweep the pursuit at the old position once',()=>{
  const s=pursuit();tick(s,1,{skill:true,mx:1});expect(s.technique.plume?.x).toBe(0);tick(s,30,{mx:1});expect(s.enemies[0].hp).toBe(160)
  tick(s,1,{mx:1,aim:{x:12,z:0}});expect(s.enemies.map(e=>e.hp)).toEqual([114,114,160,160]);expect(cues(s,'sweep')[0].angle).toBeCloseTo(-Math.PI/2);expect(cues(s,'strike')).toHaveLength(2);expect(s.fx.filter(f=>f.contact?.plume).map(f=>f.contact!.target)).toEqual(s.enemies.slice(0,2).map(e=>e.id));expect(s.technique.plume).toBeUndefined();tick(s,35,{mx:-1});expect(s.enemies[0].hp).toBe(114)
})
test('same bow and wave: stay put for 2.5s and the feather folds without any attack',()=>{
  const s=pursuit();tick(s,1,{skill:true});tick(s,148);expect(s.technique.plume).toBeDefined();tick(s);expect(s.technique.plume).toBeUndefined();expect(s.enemies.map(e=>e.hp)).toEqual([160,160,160,160]);expect(cues(s,'fold')).toHaveLength(1);expect(cues(s,'sweep')).toHaveLength(0)
})
test('finite circular sector includes arc, oblique sides, their endpoints and vertex, not the enclosing disk',()=>{
  const p={x:2,z:-3},r=.55,h=PLUME.halfAngle,R=PLUME.radius
  for(const a of [-2.4,0,.57])for(const sign of [-1,1]){
    const edge=a+sign*h,n=edge+sign*Math.PI/2
    const pt=(t:number,u:number,b:number)=>({x:p.x+t*Math.sin(edge)+u*Math.sin(b),z:p.z+t*Math.cos(edge)+u*Math.cos(b)})
    for(const [t,b] of [[2,n],[R,edge+sign*.37]]){expect(touchesFan(p,a,pt(t,r,b),r)).toBe(true);expect(touchesFan(p,a,pt(t,r+.001,b),r)).toBe(false)}
    for(const [d,b] of [[R+r,a],[r,a+Math.PI]]){expect(touchesFan(p,a,pt(0,d,b),r)).toBe(true);expect(touchesFan(p,a,pt(0,d+.001,b),r)).toBe(false)}
    expect(touchesFan(p,a,pt(0,2,a+2.1),r)).toBe(false)
  }
})
test('only actual displacement counts: wall clamp and a long path inside the radius both expire; a dash can cross',()=>{
  for(const wall of [true,false]){const s=pursuit();if(wall)s.player.x=LIMIT;tick(s,1,{skill:true});for(let i=0;i<149;i++)tick(s,1,{mx:wall||i%36<18?1:-1,skill:true});expect(cues(s,'fold')).toHaveLength(1);expect(s.enemies[0].hp).toBe(160)}
  const s=pursuit();s.enemies=s.enemies.slice(2);tick(s,1,{skill:true,dash:true,mx:1});tick(s,9);expect(cues(s,'sweep')).toHaveLength(1);expect(cues(s,'strike')).toHaveLength(0);expect(s.technique.plume).toBeUndefined();expect(s.enemies[0].hp).toBe(160)
})
test('distance wins on the last valid tick; ordinary repeats never refresh the anchor or its cooldown',()=>{
  const s=pursuit();tick(s,1,{skill:true});const a=s.technique.plume!;tick(s,5,{skill:true});expect(s.technique.plume).toBe(a);expect(s.technique.skillCd).toBeLessThan(4.8);s.technique.skillCd=0;tick(s,1,{skill:true});expect(s.technique.skillCd).toBe(0);expect(cues(s,'pin')).toHaveLength(1)
  a.left=dt;s.player.x=3-5.65*dt;tick(s,1,{mx:1});expect(cues(s,'fold')).toHaveLength(0);expect(cues(s,'sweep')).toHaveLength(1)
})
test('Q counter takes priority over simultaneous release, preserves existing anchor, only replants if a foe survived',()=>{
  const s=pursuit();tick(s,1,{skill:true});const a=s.technique.plume!;s.technique.held=.85;s.player.riposte=2;tick(s,1,{released:true,skill:true});expect(s.technique.plume).toBe(a);expect(s.technique.skillCd).toBe(4.8);expect(s.player.riposte).toBe(0);expect(s.enemies[0].hp).toBeCloseTo(160-49-21*1.8);expect(s.fx.some(f=>f.formCue==='release')).toBe(true);expect(s.fx.filter(f=>f.formCue==='reversal')).toHaveLength(1)
  for(const n of [0,30,160]){const t=pursuit();t.enemies=n?t.enemies.slice(0,1):[];if(n)t.enemies[0].hp=n;t.technique.skillCd=2;t.player.riposte=2;tick(t,1,{skill:true});expect(t.technique.plume!==undefined).toBe(n>49);expect(t.player.riposte===0).toBe(n>0);expect(t.technique.skillCd===4.8).toBe(n>0)}
})
test('paused, hurt, cleared, defeated, new run: no late or relayed sweep',()=>{
  const s=pursuit();tick(s,1,{skill:true});const a=s.technique.plume!,left=a.left;step(s,{...blankInput(),mx:1},0);expect(a.left).toBe(left)
  function bullet(t:State,n:number){t.shots.push({id:++t.serial,x:t.player.x,z:t.player.z,vx:0,vz:0,ttl:1,damage:n,radius:.4,touched:[],hostile:true,pierce:0})}
  bullet(s,3);tick(s);expect(s.player.hp).toBe(97);expect(s.technique.plume).toBe(a);s.player.invul=0;bullet(s,999);tick(s);expect(s.phase).toBe('lost');expect(s.technique.plume).toBeUndefined();const retry=pursuit();expect(retry.technique.plume).toBeUndefined()
  tick(retry,1,{skill:true});retry.enemies=[];tick(retry);expect(retry.technique.plume).toBeUndefined();tick(retry,70);expect(retry.wave).toBe(2);expect(cues(retry,'sweep')).toHaveLength(0);retry.enemies=[];tick(retry,45);expect(retry.phase).toBe('reward');chooseRelic(retry,retry.choices[0]);expect(retry.bowSkill).toBe('reversePlume');expect(retry.technique.plume).toBeUndefined()
})
test('a sweep hits by weapon technique only: all elements, no focus, charm, trophy, mirror, invulnerability, projectile clear or interrupt',()=>{
  for(const el of ['cinder','rime','arc'] as const){const s=pursuit();s.element=el;s.kit.active='lens';s.shuttle.worn=true;s.bell.seed={x:0,z:0,left:4,id:1};s.mirror={posts:[{...postFor(1,0),x:0,z:0}],lord:s.enemies[0].id,cast:-1,until:0};const e=s.enemies[0];s.warnings.push({id:++s.serial,owner:e.id,shape:'disc',pattern:'slam',x:0,z:0,dx:0,dz:0,radius:2,length:0,time:8,total:8,damage:1,dodged:false});s.shots.push({id:++s.serial,x:1,z:.85,vx:0,vz:0,ttl:8,damage:1,radius:.1,touched:[],hostile:true,pierce:0});tick(s,1,{skill:true});tick(s,32,{mx:1});expect(e.hp).toBe(114);expect(e.heat+e.chill+s.art.focus+s.kit.procs+s.bell.bursts+s.mastery.procs).toBe(0);expect(s.player.invul).toBe(0);expect(s.shuttle.anchor).toBeNull();expect(s.mirror.posts[0].broken).toBeNull();expect(s.warnings).toHaveLength(1);expect(s.shots).toHaveLength(1)}
})
test('real kills retain ordinary drops; invalid preference defaults, wheel never plants even with plume remembered',()=>{
  const s=pursuit(),e=s.enemies[0];e.kind='moth';e.hp=46;s.enemies=[e];tick(s,1,{skill:true});tick(s,32,{mx:1});expect(s.kills).toBe(1);expect(s.drops.filter(d=>d.kind==='ember')).toHaveLength(1);expect(s.bell.floor).not.toBeNull();expect(asBowSkill('garbage')).toBe('starRain');const w=createRun('hunt',32,'rime','wheel','unseen','unseen',undefined,'reversePlume');tick(w,1,{skill:true});expect(w.technique.plume).toBeUndefined();expect(w.fx.some(f=>f.formCue==='recall')).toBe(true)
})
