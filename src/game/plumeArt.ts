import { Float32BufferAttribute, MeshStandardMaterial } from 'three'
import { Brush, TAU, type Pt } from './art'
import { PLUME } from './forms'
import type { Effect, Technique, V } from './types'

const copper='#ae7450', patina='#604636', brass='#c29b56', gilt='#e5b96b', cap='#eed29a'
const teal='#247e81', lagoon='#43a29b', deep='#145366', blue='#243f62', ink='#162c43'
const bare='#ffffff', sat=(n:number)=>Math.max(0,Math.min(1,n))
const ease=(n:number)=>{const u=sat(n);return u*u*(3-2*u)}
const polar=(a:number,r:number,y:number):Pt=>[Math.sin(a)*r,y,Math.cos(a)*r]

export const plumeBudget={vane:18,rose:3,caseLeaf:6,shoulder:1,foil:84} as const
export type PlumeShape=keyof typeof plumeBudget
export interface PlumeBrush {
  stamp(id:PlumeShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,tint:string,alpha:number):void
  shadow(x:number,z:number,w:number,d:number,yaw:number,alpha:number):void
  dust(x:number,y:number,z:number,w:number,yaw:number):void
}
type Layers={metal:Brush;glaze:Brush;gold:Brush}
const layers=():Layers=>({metal:new Brush(),glaze:new Brush(),gold:new Brush()})

// Riveted openwork from the hinge up to the enamel, then a skewed ridge and a diagonal gold cap.
function feather({metal,glaze,gold}:Layers, bound=false){
  const rows=[
    [.31,-.025,-.001,.025,.016], [.47,-.069,-.019,.063,.034],
    [.67,-.115,-.018,.092,.045], [.82,-.097,.018,.094,.041], [.92,-.046,.039,.071,.023],
  ]
  const pt=(x:number,y:number,z:number):Pt=>[x+(bound?.038*Math.sin(z*Math.PI):0),y+(bound?.072*Math.sin(z*Math.PI):0),z]
  const width=bound?1.35:1
  const sections=rows.map(([z,l,m,r,h],i)=>{
    const high=.006+.012*Math.sin(z*Math.PI),point=(x:number,y:number,dz=0)=>pt(x*width,y,z+dz)
    const dz=i===3?.048:i===4?.025:0
    return {L:point(l,0,-dz),A:point(l*.89,high,-dz),M:point(m,h),B:point(r*.87,high,dz),R:point(r,0,dz),keel:point(m,-.022)}
  })
  const tip=pt(.047*width,.006,.999)
  for(let i=0;i<sections.length-1;i++){
    const p=sections[i],q=sections[i+1];metal.quad(p.L,p.keel,q.keel,q.L,patina);metal.quad(p.keel,p.R,q.R,q.keel,ink)
    gold.quad(p.L,q.L,q.A,p.A,i<2?brass:gilt);metal.quad(p.B,q.B,q.R,p.R,copper)
    const top=i===3?gold:glaze
    top.tri(p.A,q.A,q.M,i===3?gilt:i===1?lagoon:teal);top.tri(p.A,q.M,p.M,i===3?cap:i===1?teal:deep)
    top.tri(p.M,q.M,p.B,i===3?brass:i===1?blue:ink);top.tri(q.M,q.B,p.B,i===3?gilt:i===1?'#315779':blue)
  }
  const q=sections.at(-1)!;gold.tri(q.A,tip,q.M,cap);gold.tri(q.M,tip,q.B,gilt);gold.tri(q.L,tip,q.A,brass);metal.tri(q.B,tip,q.R,copper);metal.tri(q.L,q.keel,tip,patina);metal.tri(q.keel,q.R,tip,patina)
  for(const side of [-1,1]){
    const p=(t:number,x:number,y:number)=>pt(side*x,y,t)
    metal.stick(p(.019,.001,0),p(.28,.029,0),.013,.012,copper,5)
    metal.stick(p(.28,.029,0),p(.49,.053,.010),.012,.004,brass,5)
  }
  for(const z of [.102,.22,.31])metal.stick(pt(-z*.085,.004,z),pt(z*.086,.004,z),.009,.009,brass,4)
  gold.stick(pt(-.001,.017,.312),pt(-.018,.046,.669),.008,.004,brass,4)
  gold.stick(pt(-.018,.046,.669),pt(.019,.042,.819),.004,.001,gilt,4)
}

function rosette({metal,glaze,gold}:Layers){
  metal.form([[.00,.61,.61,0,0],[.14,.86,.86,0,0],[.38,.99,.99,0,0],[.57,.95,.95,0,0],[.67,.79,.79,0,0]], [patina,copper,brass,patina],12,.13)
  metal.ring([0,.68,0],.85,.85,.073,copper,24);gold.ring([0,.691,0],.81,.81,.042,gilt,24)
  for(let i=0;i<9;i++){
    const a=i*TAU/9,root=polar(a,.26,.72),l=polar(a-.20,.54,.72),r=polar(a+.17,.54,.72),tip=polar(a+.14,.766,.72),ridge=polar(a,.56,.85)
    glaze.tri(root,l,ridge,blue);glaze.tri(root,ridge,r,deep);glaze.tri(l,tip,ridge,teal);gold.tri(ridge,tip,r,brass)
  }
  gold.form([[.70,.33,.33,0,0],[.84,.32,.32,0,0],[.88,.27,.27,0,0]],[patina,gilt],10)
  glaze.solid('gem',[0,.90,0],[.25,.17,.25],lagoon)
}

function shoulder(l:Layers){
  const {metal,gold}=l
  metal.form([[-.09,.19,.22,0,.15],[.00,.28,.29,0,.15],[.08,.22,.25,0,.15]], [patina,copper],8)
  const featherLayers=layers();feather(featherLayers)
  for(let i=-1;i<=1;i++){
    const a=i*.16-.055,c=Math.cos(a),s=Math.sin(a),length=1.37-i*i*.22
    for(const k of ['metal','glaze','gold'] as const){const b=featherLayers[k],out=l[k];for(let j=0;j<b.p.length;j+=3){
      const x=b.p[j]*1.45+i*.085,z=b.p[j+2]*length
      out.p.push(c*x+s*z,.055+.064*(1-i*i)+b.p[j+1]*2+.15*z,-s*x+c*z);out.c.push(b.c[j],b.c[j+1],b.c[j+2])
    }}
  }
  gold.stick([-.23,.14,.26],[.23,.14,.26],.046,.046,brass,6);l.glaze.solid('gem',[0,.19,.23],[.11,.07,.14],lagoon)
}

export function plumeShape(id:PlumeShape){
  const l=layers()
  if(id==='vane'||id==='caseLeaf')feather(l,id==='caseLeaf')
  else if(id==='rose')rosette(l)
  else if(id==='shoulder')shoulder(l)
  else {
    const root:Pt=[-.20,-.04,-.46],left:Pt=[-.32,0,.02],tip:Pt=[.24,.06,.61],right:Pt=[.27,-.015,-.16],ridge:Pt=[.03,.15,.09],back:Pt=[0,-.12,.02]
    const rim=[root,left,tip,right];for(let i=0;i<4;i++){const a=rim[i],b=rim[(i+1)%4];l.gold.tri(a,b,ridge,[brass,cap,gilt,copper][i]);l.metal.tri(b,a,back,i%2?copper:patina)}
  }
  const mesh=new Brush(),finish:number[]=[]
  for(const [b,rough,metal] of [[l.metal,.48,.43],[l.glaze,.25,.09],[l.gold,.60,.27]] as const){mesh.p.push(...b.p);mesh.c.push(...b.c);for(let j=0;j<b.p.length;j+=3)finish.push(rough,metal)}
  const g=mesh.bake();g.setAttribute('plumeFinish',new Float32BufferAttribute(finish,2));return g
}

// Three surface finishes in one instanced draw; the fan never writes over ground-warning depth.
export function plumeMaterial(translucent:boolean){
  const m=new MeshStandardMaterial({vertexColors:true,transparent:translucent,depthWrite:!translucent})
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 plumeFinish; attribute vec4 brushFx; varying vec3 vFinish;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish = vec3(plumeFinish,brushFx.x);')
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFinish;').replace('#include <roughnessmap_fragment>','float roughnessFactor = vFinish.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor = vFinish.y;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= vFinish.z;')
  };return m
}

function caseAt(b:PlumeBrush,at:V,y:number,length:number,opening:number,tint:string,weight:number){
  const {x,z}=at
  b.shadow(x+.05,z+.04,.98,.86,0,.58*weight)
  b.stamp('rose',x,y,z,.38,.47,.38,0,0,0,tint,weight)
  for(let j=0;j<4;j++){
    const a=.64+j*TAU/4,run=length*(j===0?1:1-.078*j)
    b.stamp('caseLeaf',x-.19*Math.sin(a),y+.23,z-.19*Math.cos(a),2.17,1.58,run,a,-Math.PI/2+opening,.16,tint,weight)
  }
}
export function paintPlumeAnchor(b:PlumeBrush,anchor:NonNullable<Technique['plume']>,motion:boolean){
  if(anchor.left<=0)return
  const fall=motion?(1-ease((PLUME.life-anchor.left)/.14))*.57:0
  caseAt(b,anchor,fall,2.12,.035,bare,1)
}
export function paintPlumeShoulder(b:PlumeBrush,anchor:V,x:number,y:number,z:number){
  b.stamp('shoulder',x,y,z,1,1,1,Math.atan2(anchor.x-x,anchor.z-z),-.16,0,bare,1)
}
function sweep(b:PlumeBrush,f:Effect,u:number,motion:boolean){
  const a=f.angle!,r=f.size,spread=motion?ease((u+.025)/.43):1,open=motion?ease((u-.07)/.32):1
  const fade=1-ease((u-.51)/.49),half=PLUME.halfAngle-.073,y=1.34
  const ox=.107*r*Math.sin(a)+.031*r*Math.cos(a),oz=.107*r*Math.cos(a)-.031*r*Math.sin(a)
  const x=f.x+ox,z=f.z+oz
  for(let j=0;j<9;j++){
    const t=j/8,short=j%2!==0,heading=a-half+2*half*t*spread
    const along=ox*Math.sin(heading)+oz*Math.cos(heading),across=ox*Math.cos(heading)-oz*Math.sin(heading)
    const reach=Math.sqrt(r*r-across*across)-along
    const d=reach*(short?.78+.024*Math.sin(j):j===4?.998:.977)*(.70+.30*spread)
    const w=r*(short?.63:1.06),h=r*(short?.72:.95),pitch=.094+(1-open)*.085,roll=.09+(1-open)*1.12
    const height=y+.020*j+(short?-.13:0)
    b.stamp('vane',x,height,z,w,h,d,heading,pitch,roll,short?'#a2bec1':bare,fade*(short?.89:.97))
    if(!short){const offset=d*.68;b.shadow(x+Math.sin(heading)*offset,z+Math.cos(heading)*offset,w*.25,d*.65,heading,.19*fade)}
  }
  b.stamp('rose',x,y+.19,z,.43,.37,.43,a,.15,0,bare,fade)
}
export function paintPlumeCue(b:PlumeBrush,f:Effect,motion:boolean){
  if(f.kind!=='blast'||!f.plumeCue||f.age<0||f.age>=f.life||f.size<=0)return
  const u=f.age/f.life,a=f.angle??0
  switch(f.plumeCue){
    case 'pin':{
      if(motion&&u>=.24){const t=(u-.24)/.76;for(let j=0;j<5;j++){const v=j*2.4+.4,r=.24+t*(.25+.036*j);b.dust(f.x+Math.sin(v)*r,.065+Math.sin(t*Math.PI)*.21,f.z+Math.cos(v)*r,.075*(1-t),v)}}return
    }
    case 'fold':{
      const close=motion?ease(u/.5):1,drop=motion?ease((u-.33)/.67):0
      caseAt(b,f,-drop*.35,(motion?2.12:1.48)*(1-.86*drop),.035+.08*close,u>.48?'#8d8371':'#cfc6aa',1-ease((u-.38)/.62));return
    }
    case 'sweep':if(f.angle!==undefined)sweep(b,f,u,motion);return
    case 'strike':{
      const t=motion?u:.45,arc=Math.sin(t*Math.PI),reach=Math.min(1.24,f.size),n=motion?7:4
      for(let j=0;j<n;j++){
        const k=(j+.5)/n,v=a+j*2.4+.52,r=reach*(.31+.55*t)+.12*k,w=(j%3===1?.31:.41)*(1+.3*k)
        b.stamp('foil',f.x+Math.sin(v)*r,.56+1.43*reach+.44*arc+.24*k,f.z+Math.cos(v)*r,w,w,w*(1.03+k*.49),v,-.42-t*.46,.22+j*.38+t*1.8,bare,1-u*u)
      }return
    }
  }
}
