import type { ArtBrush } from './artMotion'
import { KIT_INK, WHEEL_MESH, type SilkMesh, type BladeMesh } from './fieldArt'
import { FORM_RULES } from './forms'
import type { Effect, ElementId, Shot } from './types'

export interface FormBrush extends ArtBrush {
  mesh(id:SilkMesh|BladeMesh,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,ink:string,alpha:number):void
}
type Mark = { [K in keyof FormBrush]: { op:K; args:Parameters<FormBrush[K]> } }[keyof FormBrush]
const mesh=(id:SilkMesh|BladeMesh,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,ink:string,alpha=1,pitch=0,roll=0):Mark=>({op:'mesh',args:[id,x,y,z,w,h,d,yaw,pitch,roll,ink,alpha]})
const ring=(...args:Parameters<ArtBrush['ring']>):Mark=>({op:'ring',args})
const glow=(...args:Parameters<ArtBrush['glow']>):Mark=>({op:'glow',args})
const shard=(...args:Parameters<ArtBrush['shard']>):Mark=>({op:'shard',args})
const tau=Math.PI*2,sat=(x:number)=>Math.max(0,Math.min(1,x)),pearl='#fff3d1',moon='#b3ffea',astral='#b9caff'

export function paintForm(b:FormBrush,marks:Iterable<Mark>){
  for(const m of marks)switch(m.op){
    case 'mesh':b.mesh(...m.args);break
    case 'shard':b.shard(...m.args);break
    case 'glow':b.glow(...m.args);break
    case 'ring':b.ring(...m.args);break
  }
}

export function* chargeMarks(x:number,y:number,z:number,a:number,held:number,element:ElementId,motion:boolean):Generator<Mark>{
  const q=sat(held/FORM_RULES.charge)
  if(q<=.05)return
  const ink=KIT_INK[element],locked=q===1,r=motion?.79-.27*q:.57,weight=.25+.58*q
  for(let i=0;i<3;i++){
    const v=a+i*tau/3+(motion?q*.85:0),xx=x+Math.sin(v)*r,zz=z+Math.cos(v)*r
    yield mesh('star',xx,y+.10,zz,.055+.09*q,.13,.055+.09*q,v,locked?pearl:ink,weight)
    if(q>(i+1)*.24)yield mesh('crescent',x,y,z,r,.4,r,v,ink,weight*.80)
  }
  if(locked){yield mesh('star',x,y+.22,z,.25,.31,.25,a,pearl,.93);yield glow(x,y+.15,z,1.08,ink,.44)}
}

export function* flightMarks(sh:Shot,element:ElementId,time:number,motion:boolean):Generator<Mark>{
  if(sh.hostile||(!sh.wheel&&!sh.flourish))return
  const {x,z,flourish}=sh,a=Math.atan2(sh.vx,sh.vz),back=sh.wheel==='back',ink=KIT_INK[element],y=.90
  const size=flourish==='release'?1.38:flourish==='finisher'?1.20:sh.charged?1.35:1
  if(sh.wheel){
    const spin=a+(motion?time*(back?-12:12):.25),trail=size*(back?1.12:1)*(motion?1:.65)
    yield mesh(WHEEL_MESH[element],x,y,z,size,size,size,spin,'#ffffff',1,.11,back?-.14:.14)
    yield mesh('wake',x,y-.025,z,size,size,trail,a,back?moon:ink,.84,0,back?Math.PI:0)
    if(back||flourish==='release'||sh.charged)yield mesh('wake',x,y+.018,z,size*.89,size*.84,trail*.72,a,sh.charged?moon:back?ink:pearl,.68,0,back?0:Math.PI)
    if(flourish==='finisher'){
      for(let i=0;i<3;i++){
        const v=spin+i*tau/3,r=.65*size
        yield mesh('star',x+Math.sin(v)*r,y+.075,z+Math.cos(v)*r,.095,.12,.15,v,pearl,.89)
      }
    }
    yield glow(x,y,z,size*1.24,back?moon:ink,.31)
  }else{
    const dx=Math.sin(a),dz=Math.cos(a)
    if(flourish==='release'){
      for(const side of [-1,1])yield mesh('wake',x,y,z,.47,.6,motion?.89:.52,a,side<0?ink:pearl,.77,0,side<0?0:Math.PI)
    }else{
      for(let i=1;i<=3;i++)yield mesh('star',x-dx*i*.34,y,z-dz*i*.34,.19-.027*i,.13,.25-.033*i,a,i===2?pearl:ink,.93-i*.13)
    }
  }
}

export function* formMarks(f:Effect,element:ElementId,motion:boolean):Generator<Mark>{
  if(!f.formCue||f.life<=0||f.age>=f.life||f.size<=0)return
  const {x,z,size:r}=f,a=f.angle??0,u=sat(f.age/f.life),fade=1-u,opacity=Math.min(1,fade*2.3),e=1-fade**3,ink=KIT_INK[element]
  const dx=Math.sin(a),dz=Math.cos(a)
  switch(f.formCue){
    case 'finisher':{
      for(let i=0;i<3;i++){
        const v=a+.87+i*.23+(motion?e*.48:0),rr=r*(.59+i*.18)*(motion?.88+.12*e:1)
        yield mesh('crescent',x,.84+i*.10,z,rr,.7,rr,v,i===1?pearl:ink,opacity*(.65+.11*i),-.15)
      }
      yield mesh('star',x+dx*r,.99,z+dz*r,.25,.33,.40,a,pearl,opacity)
      return
    }
    case 'release':{
      for(let i=0;i<2;i++){
        const reach=r*(.24+.47*i+(motion?.23*e:0)),rr=r*(.49-i*.15)
        yield mesh('gate',x+dx*reach,1.03,z+dz*reach,rr,rr*.85,1,a,i?pearl:ink,opacity*(i?.94:.75),-.40)
      }
      for(const side of [-1,1]){
        const reach=r*.65,xx=x+dx*reach+dz*side*r*.19,zz=z+dz*reach-dx*side*r*.19
        yield shard(xx,.99,zz,.045*fade,.046*fade,r*.43*fade,a,0,0,pearl)
      }
      yield glow(x+dx*r*.86,1,z+dz*r*.86,1.5,ink,.53*fade)
      return
    }
    case 'starAim':{
      yield ring(x,z,r,astral,.83*opacity,.018)
      const inner=r*(motion?.60-.33*u:.39)
      for(let i=0;i<4;i++){
        const v=a+tau*i/4,rr=.87*r
        yield mesh('star',x+Math.sin(v)*rr,.12,z+Math.cos(v)*rr,r*.059,.22,r*.14,v,i%2?pearl:ink,opacity)
      }
      yield mesh('gate',x,.14,z,inner,inner,1,a,astral,.87*opacity,-Math.PI/2)
      yield mesh('star',x,.18,z,inner*.53,.23,inner*.53,a+tau/8,pearl,.87*opacity)
      return
    }
    case 'starRain':{
      yield ring(x,z,r*(motion?.76+.24*e:1),astral,.65*fade,.023)
      for(const side of [-1,1]){
        const v=a+side*.62+.61,hh=motion?.09+.98*(1-sat(u/.34))**2:.11
        const ox=x+dz*r*.24*side+dx*r*.12*side,oz=z-dx*r*.24*side+dz*r*.12*side
        const run=.45,xx=(h:number)=>ox+Math.sin(v)*h*run,zz=(h:number)=>oz+Math.cos(v)*h*run
        const length=2.65*(motion?.42+.58*fade:.76),tilt=Math.atan2(1,run),width=.10*opacity,scale=Math.hypot(1,run)
        yield shard(xx(hh+length*.58),hh+length*.58,zz(hh+length*.58),width*.61,width*.61,length*.52*scale,v,-tilt,0,side<0?astral:ink)
        yield shard(xx(hh+length*.16),hh+length*.16,zz(hh+length*.16),width*1.35,width*1.35,length*.19*scale,v,-tilt,0,pearl)
        const guard=hh+length*.31
        yield mesh('star',xx(guard),guard,zz(guard),.27,.40,.27,v,pearl,opacity)
        yield mesh('star',ox,.12,oz,r*.17,.22,r*.17,a+side*.3,astral,opacity*.79)
        yield glow(ox,.29,oz,1.23,ink,.54*fade)
      }
      return
    }
    case 'recall':{
      const v=a+(motion?-.78+2.42*e:.82)
      for(let i=0;i<2;i++){
        const yaw=v+i*Math.PI
        yield mesh('crescent',x,.36,z,r,1.7,r,yaw,moon,.96*opacity)
        yield mesh('crescent',x,.43,z,.84*r,.68,.84*r,yaw-.12,ink,.64*opacity)
        yield mesh('star',x+Math.sin(yaw)*r*.96,.39,z+Math.cos(yaw)*r*.96,.17,.21,.30,yaw+1.4,pearl,opacity)
      }
      return
    }
    case 'reversal':{
      const rr=r*(motion?.47+.53*e:1)
      yield ring(x,z,rr,moon,.87*opacity,.024);yield glow(x,1.05,z,1.8,moon,.42*fade)
      for(let i=0;i<8;i++){
        const yaw=a+i*tau/8,rrr=rr*(i%2?.83:1)
        yield mesh('petal',x,.19,z,rrr,2,rrr,yaw,i%2?moon:pearl,(i%2?.68:.91)*opacity)
        if(i%2===0)yield mesh('star',x+Math.sin(yaw)*rr*.98,.24,z+Math.cos(yaw)*rr*.98,.14,.2,.28,yaw,ink,opacity)
      }
      return
    }
  }
}
