import { Brush, TAU, type Pt } from './art'
import type { BellState } from './bell'
import type { Effect } from './types'

export type BellShape = 'ray' | 'leftWing' | 'rightWing' | 'pendant' | 'seedPod' | 'scale'
export interface BellBrush {
  stamp(id:BellShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,ink:string,alpha:number):void
  glow(x:number,y:number,z:number,size:number,ink:string,alpha:number):void
}
const brass='#95582b', amber='#efad43', honey='#ffdc80', pearl='#fff5c9', teal='#68d4b9', patina='#345f59', white='#ffffff'
const sat=(v:number)=>Math.min(1,Math.max(0,v))
const mixPt=(a:Pt,b:Pt,t:number):Pt=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]

function enamelWing(b:Brush,side:number){
  const p=(x:number,y:number,z:number):Pt=>[side*x,y,z]
  const fan=(root:Pt,jewel:Pt,edge:Pt[])=>{
    const outline=[root,...edge],inks=['#246f68',amber,'#85e1c5','#d99a4d','#f4e5a5','#3c9180']
    for(let i=0;i<outline.length;i++){
      const a=outline[i],c=outline[(i+1)%outline.length],lo=mixPt(a,jewel,.12),hi=mixPt(c,jewel,.12)
      b.quad(a,c,hi,lo,i%2?pearl:honey)
      if(i!==1)b.tri(lo,hi,jewel,inks[i%inks.length])
    }
    for(const i of [0,1,edge.length-1])b.stick(root,edge[i],.020,.009,honey,4)
  }
  const root=p(.05,.03,0),eye=p(.59,.16,-.18)
  fan(root,eye,[p(.31,.14,-.34),p(.97,.22,-.61),p(.90,.14,-.19),p(.76,.10,-.015),p(.45,.065,.09)])
  fan(p(.055,.015,.09),p(.36,.10,.29),[p(.55,.07,.12),p(.73,.12,.20),p(.56,.11,.47),p(.48,.13,.79),p(.24,.035,.49)])
  b.solid('gem',eye,[.134,.045,.11],honey);b.solid('gem',p(.59,.189,-.18),[.097,.035,.08],patina);b.solid('gem',p(.59,.214,-.18),[.043,.023,.038],pearl)
  b.stick(p(.48,.13,.79),p(.48,.085,.89),.016,.008,brass,4);b.solid('gem',p(.48,.073,.90),[.038,.052,.043],honey)
}
export function bellShape(id:BellShape){
  const b=new Brush()
  if(id==='leftWing'||id==='rightWing')enamelWing(b,id==='leftWing'?-1:1)
  else if(id==='pendant'){
    b.form([[-.18,.208,.16,0,.16],[-.135,.22,.18,0,.13],[-.08,.166,.129,0,.08],[.12,.127,.10,0,-.04],[.20,.063,.059,0,-.10]],[pearl,brass,amber,honey],8,Math.PI/8)
    const bail=(i:number):Pt=>{const a=i*TAU/8,h=(1-Math.cos(a))*.5;return [.115*Math.sin(a)*(.72+.28*h),.19+.33*h,-.10-.15*h]}
    for(let i=0;i<8;i++)b.stick(bail(i),bail(i+1),.021,.021,i<4?pearl:brass,4)
    b.solid('gem',[0,-.225,.245],[.078,.116,.087],teal);b.solid('gem',[0,.14,-.025],[.07,.074,.08],pearl)
    for(const d of [-1,1]){
      const knee:Pt=[d*.125,.27,-.16],tip:Pt=[d*.17,.29,-.31]
      b.stick([0,.185,-.08],knee,.024,.019,brass,5);b.stick(knee,tip,.019,.010,honey,5);b.solid('gem',tip,[.029,.030,.041],pearl)
    }
  }else if(id==='seedPod'){
    b.stick([0,.025,0],[0,.27,0],.057,.033,patina,5)
    for(let i=0;i<3;i++){
      const a=i*TAU/3+.31,pt=(v:number,r:number,y:number):Pt=>[Math.sin(v)*r,y,Math.cos(v)*r]
      const root:Pt=[0,.22,0],knee=pt(a,.27,.28),tip=pt(a+.23,.43,.48)
      b.quad(root,pt(a-.40,.23,.24),tip,knee,patina);b.quad(root,knee,tip,pt(a+.42,.25,.25),teal);b.stick(knee,tip,.021,.006,'#a7eed0',4)
    }
    b.form([[.25,.061,.061,0,0],[.36,.18,.16,0,0],[.43,.19,.17,0,-.012],[.60,.102,.10,0,-.048],[.71,.015,.016,0,-.091]],[brass,amber,honey,pearl],7)
  }else if(id==='ray'){
    const lo:Pt=[0,0,0],hi:Pt=[0,1,0];b.quad(lo,[-1,.22,0],[-.38,.81,0],hi,honey);b.quad(lo,hi,[.44,.69,0],[1,.25,0],amber)
  }else{
    const tip:Pt=[0,0,-1],l:Pt=[-.66,0,.35],r:Pt=[.66,0,.35],end:Pt=[0,0,.86],ridge:Pt=[0,.48,.13]
    b.tri(tip,l,ridge,white);b.tri(tip,ridge,r,'#d8be92');b.tri(l,end,ridge,'#fff0c2');b.tri(ridge,end,r,white)
  }
  return b.bake()
}

function wings(b:BellBrush,x:number,y:number,z:number,span:number,height:number,depth:number,yaw:number,fold:number,alpha:number){
  b.stamp('leftWing',x,y,z,span,height,depth,yaw,0,-fold,white,alpha)
  b.stamp('rightWing',x,y,z,span,height,depth,yaw,0,fold,white,alpha)
}
export function paintWornBell(b:BellBrush,x:number,y:number,z:number,yaw:number){
  wings(b,x,y,z,.30,.28,.31,yaw,.37,1)
  b.stamp('pendant',x,y,z,.43,.48,.42,yaw,0,0,white,1)
}
export function paintBellFloor(b:BellBrush,{x,z,age}:NonNullable<BellState['floor']>,motion:boolean){
  const t=motion?Math.max(0,age):0,open=motion?1-(1-sat(t/.48))**3:1
  const yaw=-.12+.13*Math.sin(t*1.7),y=.78+.07*Math.sin(t*2.3),fold=.23+(1-open)*1.02+.095*Math.sin(t*2.6)
  b.stamp('ray',x,.05,z-.18,.21,3.15,.1,0,0,0,white,.25)
  b.stamp('ray',x,.05,z-.17,.055,2.86,.1,0,0,0,pearl,.82)
  wings(b,x,y,z,1.08,1.08,1.08,yaw,fold,1)
  b.stamp('pendant',x,y,z,1.16,1.16,1.16,yaw,0,0,white,1)
  b.glow(x,y,z,1.68,honey,.43)
  const n=motion?5:2
  for(let i=0;i<n;i++){
    const h=(i/n+t*.32)%1,v=i*2.40+t*.9,r=.24+.13*Math.sin(i*1.8+h*2.4)
    b.stamp('scale',x+r*Math.cos(v),.47+2.25*h,z-.10+r*Math.sin(v),.051,.055,.104,v,-.48,.20,pearl,.45+.47*Math.sin(h*Math.PI))
  }
}
export function paintBellSeed(b:BellBrush,{x,z,left}:Pick<NonNullable<BellState['seed']>,'x'|'z'|'left'>,motion:boolean){
  const t=motion?left:0,lift=.028*Math.sin(t*2.8)
  b.stamp('seedPod',x,lift+.03,z,1,1,1,-.24,0,0,white,1)
  b.glow(x,.46+lift,z,1.26,honey,.52)
  for(let i=0;i<(motion?3:2);i++){
    const v=i*2.40-t*1.9,r=.36+.08*Math.cos(v*2),xx=x+Math.cos(v)*r,zz=z+Math.sin(v)*r,y=.55+.15*Math.sin(v+i)
    b.stamp('scale',xx,y,zz,.064,.073,.105,v,-.27,.30,i===1?teal:pearl,.94);b.glow(xx,y,zz,.41,i===1?teal:honey,.52)
  }
}
export function paintBellCue(b:BellBrush,f:Effect,motion:boolean){
  if(f.kind!=='blast'||!f.bellCue||!(f.life>0&&f.age>=0&&f.age<f.life&&f.size>0))return
  const {x,z,size:r,bellCue:k}=f,u=sat(f.age/f.life),fade=1-u,ease=1-fade**3
  const alpha=sat(fade/.68),v=motion?ease:.84
  if(k==='burst'){
    const wing=r*(.33+.47*v),fold=motion?.18+1.02*(1-ease)**2:.18,y=.52+(motion?.44*Math.sin(u*Math.PI):.28)
    wings(b,x,y,z,wing,wing*.70,wing*.83,-.14,fold,.90*alpha)
    b.stamp('pendant',x,y+.036,z,.97,1.50,1.26,-.14,0,0,white,alpha)
    b.glow(x,y,z,2.12,honey,.48*alpha)
    const n=motion?22:8
    for(let i=0;i<n;i++){
      const band=(i*7%11)/10,a=i*TAU/n+.17+(motion?u*(.26+.16*band):0),rr=r*(.13+(.56+.26*band)*v),rise=motion?Math.sin(u*Math.PI):.62
      const xx=x+Math.cos(a)*rr,zz=z+Math.sin(a)*rr,yy=.18+rise*(.38+.82*band),twist=motion?u*(2.1+band):.63
      b.stamp('scale',xx,yy,zz,.060+.034*band,.074,.11+.063*band,Math.PI/2-a+twist,-.34,twist,i%5===1?teal:i%3?honey:pearl,alpha)
    }
    return
  }
  const n=motion?(k==='plant'?6:8):3
  for(let i=0;i<n;i++){
    const phase=i*TAU/n,dist=r*(k==='drop'?.24+.38*v:k==='equip'?.12+.73*(1-v):.17+.40*(1-v)),a=phase+(motion?v*.58:0)
    const y=k==='drop'?.41+(1.05+.35*Math.cos(phase))*v:k==='equip'?.56+.96*v:.31+.55*(1-v)
    b.stamp('scale',x+Math.cos(a)*dist,y,z+Math.sin(a)*dist,.081,.081,.16,a,-.45,k==='equip'?.56:0,k==='plant'&&i%2?teal:i%3?honey:pearl,alpha)
  }
  b.glow(x,k==='equip'?1.35:.54,z,k==='equip'?1.84:1.35,k==='plant'?teal:honey,alpha*.46)
}
