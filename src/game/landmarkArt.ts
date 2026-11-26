import { LANDMARKS, type Landmark } from './landmarks'
import type { FormBrush } from './formMotion'
import type { Brush, Pt } from './art'
import { plateRadius, prismRails, rails, type PrismOrder } from './prismOrder'
import type { Effect } from './types'

const tau=Math.PI*2, jade='#a6ffe2', azure='#a0e4ff', gold='#ffe791'
export function buildLandmark(b:Brush,m:Landmark){
  const {x,z,angle:a}=m,point=(v:number,r:number,y:number):Pt=>[x+Math.sin(v)*r,y,z+Math.cos(v)*r]
  if(m.kind==='bloom'){
    for(let i=0;i<8;i++){
      const v=i*tau/8,base=point(v,.14,.12),mid=point(v,.53,.20),tip=point(v,.89,.31+(i%2)*.11),l=point(v+.42,.49,.10),r=point(v-.42,.49,.10)
      b.quad(base,l,tip,mid,'#528d78');b.quad(base,mid,tip,r,'#316459');b.stick(mid,tip,.027,.008,'#b0c58d',4)
    }
    b.stick([x,.05,z],[x,.52,z],.15,.09,'#647e52',6)
  }else{
    b.form([[.02,.81,.81,x,z],[.14,.70,.70,x,z],[.24,.48,.48,x,z]],['#5b677a','#ac987e'],6,a)
    for(const d of [-1,1])for(let j=1;j<=8;j++){
      const t=LANDMARKS.prism.reach*j/8,xx=x+d*Math.sin(a)*t,zz=z+d*Math.cos(a)*t
      b.solid('gem',[xx,.035,zz],[.09,.038,.25],j===8?'#d6c9a7':'#a2a6aa',[0,a,0]);if(j%2===0)for(const side of [-1,1])b.solid('gem',[xx+side*Math.cos(a)*LANDMARKS.prism.width,.028,zz-side*Math.sin(a)*LANDMARKS.prism.width],[.054,.029,.15],'#90afa9',[0,a,0])
    }
  }
}
export function paintLandmark(b:FormBrush,m:Landmark,t:number,motion:boolean){
  const {x,z,kind,phase,angle:a}=m,c=LANDMARKS[kind],spent=phase==='spent',p=phase==='primed'?1-m.left/c.delay:0,beat=motion?.5+.5*Math.sin(t*2.5):.5
  if(kind==='bloom'){
    for(let i=0;i<6;i++){
      const v=i*tau/6,bend=spent?.02:.38+.72*p,rad=spent?.29:.36
      b.shard(x+Math.sin(v)*rad,spent?.18:.51,z+Math.cos(v)*rad,.17,spent?.12:.36,.25,v,bend,0,spent?'#6c8264':i%2?'#e6b869':'#f4d98a')
    }
    if(!spent){b.shard(x,.68+.13*p,z,.22,.29+.14*p,.22,0,0,0,gold);b.glow(x,.70,z,1.2+.24*beat+1.4*p,gold,.55+.15*p);b.ring(x,z,phase==='primed'?c.reach:c.touch,jade,.57,.028)}
  }else{
    const y=spent?.43:1+.075*beat; b.shard(x,y,z,.35,spent?.25:.67,.35,a,0,.12,spent?'#788695':'#68b9d1')
    if(!spent){b.shard(x,y+.04,z,.20,.52,.20,a,0,-.13,'#def5ea');b.glow(x,y,z,1.48+.84*p,azure,.60);for(const side of [-1,1])b.mesh('gate',x+Math.sin(a)*side*.29,y,z+Math.cos(a)*side*.29,.49,.62,.49,a,0,.33,azure,.78)}
    if(phase==='primed')for(const side of [-1,1]){
      const xx=x+Math.cos(a)*side*c.width,zz=z-Math.sin(a)*side*c.width
      b.shard(xx,.11,zz,.04,.03,c.reach,a,0,0,azure)
    }
  }
}
export function paintPrismRails(b:FormBrush,m:Landmark,order:PrismOrder) {
  if (order.phase!=='aim') return
  const {reach,width}=LANDMARKS.prism
  for (const rail of rails) {
    const {offset,angle}=prismRails[rail]
    const chosen=order.rail===rail, tint=chosen?'#e3ffed':'#91aeb9'
    const x=m.x+offset, dx=Math.sin(angle), dz=Math.cos(angle)
    b.ring(x,m.z,plateRadius,tint,chosen?.88:.53,.055)
    b.shard(x,.10,m.z,.13,.06,.75,angle,0,0,tint)
    // Paired ticks leave the centre clear for the red enemy tell.
    for (let i=-4;i<=4;i++) {
      if (i===0) continue
      const t=reach*i/4
      for (const edge of [-1,1])
        b.shard(m.x+dx*t+dz*width*edge,.045,m.z+dz*t-dx*width*edge,.065,.024,chosen?.37:.18,angle,0,0,tint)
    }
  }
}

export function paintDischarge(b:FormBrush,f:Effect,motion:boolean){
  const {x,z,size:r}=f,u=Math.min(1,f.age/f.life),fade=1-u,a=f.angle??0
  if(f.frontierCue==='bloom'){
    const travel=motion?(1-fade**3):1;b.ring(x,z,r*travel,jade,fade,.045)
    b.glow(x,.46,z,2.5+1.6*fade,gold,fade*.75)
    for(let q=0;q<3;q++)b.mesh('crescent',x,.18,z,r*travel*.85,.7,r*travel*.85,q*tau/3+(motion?u*.9:0),0,0,q===1?gold:jade,.78*fade)
    for(let i=0;i<14;i++){
      const v=i*tau/14,dist=(i%2?.70:.98)*r*travel,xx=x+Math.sin(v)*dist,zz=z+Math.cos(v)*dist,y=.28+(motion?Math.sin(u*Math.PI)*(i%2?1.60:.83):.40)
      b.mesh('petal',xx,y,zz,.58,.53,.84,v,-.28,0,i%2?gold:jade,fade);b.glow(xx,y,zz,.92,i%2?gold:jade,fade*.70)
      if(i%2===0)b.shard(xx,y+.12,zz,.095*fade,.17*fade,.36*fade,v,-.54,0,'#fff6b0')
    }
  }else{
    b.glow(x,.80,z,2.8,'#d3f7ff',fade*.82)
    for(const side of [-1,1]){
      const d=(motion?.48+.51*Math.min(1,u*3):.86)*r,xx=x+side*Math.sin(a)*d,zz=z+side*Math.cos(a)*d
      b.mesh('star',xx,.55,zz,.48,.55,.65,a,0,.20,'#fff0bc',fade);b.glow(xx,.52,zz,1.7,azure,fade*.75)
    }
    for(const offset of [-.63,0,.63]){const xx=x+Math.cos(a)*offset,zz=z-Math.sin(a)*offset;b.shard(xx,.40,zz,.08*fade,.13*fade,r,a,0,0,offset?azure:'#f6ffef')}
    for(const side of [-1,1])for(let i=1;i<=4;i++){
      const d=side*i*r/4*(motion?.72+.28*Math.min(1,u*3):1),xx=x+Math.sin(a)*d,zz=z+Math.cos(a)*d
      b.mesh('gate',xx,.58,zz,.63,.56,.63,a,0,Math.PI/4,azure,fade);b.glow(xx,.53,zz,1.13,azure,fade*.68)
    }
  }
}
