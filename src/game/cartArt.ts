import { Brush, type Pt, TAU } from './art'
import { CART_LENGTH, CART_RADIUS, FIREFLIES, cartPosition, type Cart, type RoostSwarm } from './cart'
import type { Effect, State } from './types'

const bark='#503a38', jade='#517b68', celadon='#90af82'
const brass='#ac783f', gild='#edbf73', amber='#d99646', pollen='#fff1a8'
export const cartBudget={hull:1, panel:6, wheel:4, eggs:1, trail:1, moth:8, wax:32} as const
export type CartPart=keyof typeof cartBudget
export interface CartBrush {
  stamp:(part:CartPart,x:number,y:number,z:number,yaw:number,pitch?:number,roll?:number,size?:number)=>void
  ring:(x:number,z:number,r:number,color:string,opacity:number,width:number)=>void
  glow:(x:number,y:number,z:number,r:number,color:string,opacity:number)=>void
}

function hull(b:Brush) {
  b.form([[.33,.48,.71,0,0],[.53,.70,.95,0,0],[.68,.78,.97,0,0],[.72,.69,.88,0,0]], [bark,'#836044',brass],8)
  for (const z of [-.53,.53]) b.stick([-.9,.35,z],[.9,.35,z],.09,.09,bark)
  for (const side of [-1,1]) {
    b.stick([side*.53,.61,.64],[side*.28,.43,1.27],.088,.046,bark)
    b.stick([side*.72,.63,-.70],[side*.62,1.23,-.88],.09,.047,brass)
    b.solid('gem',[side*.62,1.25,-.88],[.08,.12,.08],gild)
  }
  // Two ribbed, curled bracts frame the clutch like a nest.
  for (const side of [-1,1]) {
    const tip:Pt=[side*.78,1.54,-.98], root:Pt=[side*.49,.62,-.53]
    const spine:Pt=[side*.72,1.05,-.72]
    b.tri(root,[side*.28,1.03,-.86],spine,jade)
    b.tri(spine,[side*.28,1.03,-.86],tip,celadon)
    b.tri(root,spine,[side*.89,.86,-.60],'#365949')
    b.tri(spine,tip,[side*.89,.86,-.60],jade)
    b.stick(root,spine,.036,.032,gild);b.stick(spine,tip,.032,.007,gild)
  }
}

function panel(b:Brush) {
  // Cast wax scales with a raised enamel rib and a pale bevel.
  const rim:Pt[]=[[0,-.18,-.30],[0,.13,-.36],[.02,.32,-.06],[0,.22,.25],[0,-.30,.23]]
  const ridge:Pt=[.14,.10,-.02]
  for(let i=0;i<rim.length;i++){
    const a=rim[i],next=rim[(i+1)%rim.length]
    b.tri(a,next,ridge,[brass,celadon,'#d6ac69',amber,'#ae763e'][i])
    b.stick(a,next,.027,.027,gild,5)
  }
  b.solid('gem',[.155,.12,-.035],[.046,.092,.073],'#80552f')
  b.solid('gem',[.18,.14,-.035],[.033,.05,.047],pollen)
}

function wheel(b:Brush) {
  const n=10
  for(let i=0;i<n;i++){
    const point=(a:number,r:number,x=0):Pt=>[x,Math.sin(a)*r,Math.cos(a)*r]
    const a=i*TAU/n, next=(i+1)*TAU/n
    b.stick(point(a,.35),point(next,.35),.069,.069,bark)
    b.stick(point(a,.36,.024),point(next,.36,.024),.028,.028,brass)
    if(i%2===0)b.stick([0,0,0],point(a,.32),.043,.033,gild)
  }
  b.stick([-.14,0,0],[.12,0,0],.09,.12,brass)
}

function eggs(b:Brush) {
  for (const [x,z,h] of [[-.30,-.30,1],[.29,-.14,.86],[-.07,.37,.78]]) {
    b.form([[.65,.13,.14,x,z],[.78,.32,.27,x,z],[1.03,.34,.31,x,z],
      [1.05+h*.26,.26,.24,x,z],[1.05+h*.46,.10,.10,x-.04,z],[1.08+h*.46,.025,.026,x-.05,z]],
      ['#95733e','#bd913f','#ebc86b','#faefa6','#ffffd0'],11,.32)
    // A smoky seed and two pale, asymmetric wings show through each amber face.
    for(const side of [-1,1]){
      const face=x+side*.30
      b.solid('rock',[face,1.04,z],[.044,.10,.075],'#856b45',[0,0,.22])
      b.solid('gem',[face+side*.018,1.11,z-.072],[.037,.14,.057],'#f8ecad',[.55,0,.20])
      b.solid('gem',[face+side*.018,1.09,z+.061],[.036,.092,.048],'#f6dc79',[-.34,0,.15])
    }
    for(let j=0;j<6;j++){
      const a=j*TAU/6+.4
      b.solid('gem',[x+.28*Math.sin(a),1.16+.045*Math.cos(j*2),z+.25*Math.cos(a)],
        [.032,.064,.029],j%2?'#b8974d':'#fff9be',[.21,a,.13])
    }
  }
}

function trail(b:Brush) {
  for(let i=0;i<16;i++){
    const q=(i+.5)*CART_LENGTH/16, at=cartPosition(q), horizontal=q<CART_LENGTH/2
    for(const side of [-1,1]) {
      const x=at.x+(horizontal?0:side*.63), z=at.z+(horizontal?side*.63:0)
      b.solid('rock',[x,.028,z],[.073,.026,.19],i%3===0?'#b2a382':'#82775d',[0,horizontal?Math.PI/2:0,0])
    }
  }
  const end=cartPosition(CART_LENGTH)
  // A stone brood cradle marks the destination even while the cart is away.
  for(let i=0;i<9;i++){
    const a=i*TAU/9
    b.solid('rock',[end.x+Math.sin(a)*1.18,.12,end.z+Math.cos(a)*1.18],
      [.27,.13,.22],i%2?'#8d8563':'#aba27c',[0,a,0])
  }
  for(const side of [-1,1]){
    const x=end.x+side*1.1,z=end.z-.65
    b.stick([x,.12,z],[x,.84,z],.12,.07,bark)
    b.solid('gem',[x,.92,z],[.15,.29,.14],gild)
    b.solid('gem',[x,1.02,z],[.10,.19,.11],pollen)
  }
}

export function cartShape(id:CartPart) {
  const b=new Brush()
  switch(id) {
    case 'hull':hull(b);break
    case 'panel':panel(b);break
    case 'eggs':eggs(b);break
    case 'wheel':wheel(b);break
    case 'trail':trail(b);break
    case 'wax':
      b.form([[-.12,.05,.10,0,0],[-.03,.17,.19,0,0],[.065,.14,.15,.026,0],[.10,.051,.053,.049,0]],
        ['#92522b','#dd9439','#ffdc7c'],5,.35)
      break
    case 'moth':
      b.solid('gem',[0,0,0],[.08,.08,.22],pollen)
      for(const side of [-1,1]){
        b.tri([0,.03,.12],[side*.42,.17,.19],[side*.33,.10,-.05],celadon)
        b.tri([0,.03,.12],[side*.33,.10,-.05],[side*.10,.012,-.12],'#fff2af')
        b.tri([0,0,-.06],[side*.23,.07,-.12],[side*.17,.06,-.26],gild)
      }
  }
  return b.bake()
}

export function paintCart(b:CartBrush,c:Cart,status:State['cartOrder'],elapsed:number,motion:boolean) {
  b.stamp('trail',0,0,0,0)
  const yaw=c.distance<CART_LENGTH/2?Math.PI/2:Math.PI
  const rock=motion&&c.moving?.029*Math.sin(c.distance*12):0
  function local(part:CartPart,x:number,y:number,z:number,a=0,pitch=0,roll=0,size=1){
    b.stamp(part,c.x+x*Math.cos(yaw)+z*Math.sin(yaw),y,c.z+z*Math.cos(yaw)-x*Math.sin(yaw),yaw+a,pitch,roll,size)
  }
  local('hull',0,rock,0)
  for(const side of [-1,1]){
    for(const z of [-.53,.53])local('wheel',side*.79,.36,z,0,c.distance/.35)
    for(const [i,z] of [-.55,.03,.61].entries()){
      if((c.shell===0 && i!==0) || (c.shell===1 && side===1 && i===1))continue
      local('panel',side*.72,.82+rock,z,side===1?0:Math.PI,0,side*-.17)
    }
  }
  if(c.shell>0){
    local('eggs',0,rock,0,0,0,rock*.7)
    b.glow(c.x,1.23,c.z,.99,pollen,.42)
  }else{
    for(let i=0;i<5;i++)local('wax',Math.sin(i*2.4)*.9,.12,Math.cos(i*2.4)*1.05,i,.25,i,1.25)
  }
  if(status==='active') b.ring(c.x,c.z,CART_RADIUS,'#dfc381',c.moving?.45:.65,.015)
  if(status==='delivered') for(let i=0;i<2;i++) {
    const a=i*Math.PI+(motion?elapsed*1.7:0)
    local('moth',Math.sin(a)*.55,1.6+i*.17,Math.cos(a)*.51,a)
  }
}

export function paintRoostSwarm(b:CartBrush,swarm:RoostSwarm,elapsed:number,motion:boolean) {
  if(swarm.phase==='spent')return
  const {x,z}=swarm.at, onGuard=swarm.phase==='staggered', lined=swarm.phase==='lined'
  if(!onGuard)b.ring(x,z,FIREFLIES.radius,gild,lined?.85:.57,.023)
  for(let i=0;i<3;i++){
    const a=i*TAU/3+(motion?elapsed*1.6:0)
    const r=onGuard?.43:lined?.31:.67
    const y=(onGuard?1.28:lined?1.02:.66)+i*.12
    const px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r
    b.stamp('moth',px,y,pz,a+Math.PI/2,0,motion?.16*Math.sin(a*3+i):0,.86)
    b.glow(px,y,pz,.64,pollen,.44)
  }
}

export function paintCartCue(b:CartBrush,f:Effect,motion:boolean) {
  const u=f.age/f.life
  if(!f.cartCue||u<0||u>=1)return
  const hatch=f.cartCue==='fireflyHatch' || f.cartCue==='fireflyScatter',broken=f.cartCue==='waxBreak'
  const count=hatch?5:broken?12:7, phase=motion?u:.43
  for(let i=0;i<count;i++){
    const a=i*2.4+(f.angle??0), spread=.32+phase*(.85+.22*(i%4))
    const x=f.x+Math.sin(a)*spread,z=f.z+Math.cos(a)*spread
    const y=hatch?1+phase*(1.1+i*.14):.17+(1-phase)*.57+Math.sin(phase*Math.PI)*(.48+i%3*.25)
    const scale=(1-u*u)*(hatch?1:1.2+i%3*.23)
    b.stamp(hatch?'moth':'wax',x,y,z,a+phase,phase*(hatch?.28:3),Math.sin(a+phase*7)*.45,scale)
    if(hatch)b.glow(x,y,z,.73,pollen,.58*(1-u))
  }
}
