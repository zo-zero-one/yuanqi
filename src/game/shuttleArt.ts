import { Brush, TAU, type Pt } from './art'
import type { Effect } from './types'
import type { ShuttleState } from './shuttle'

type ShuttleEvent = Readonly<Effect>
type ShuttleDisplay = Readonly<Pick<ShuttleState,'worn'|'floor'|'anchor'> & {line:Pick<NonNullable<ShuttleState['line']>,'a'|'b'|'left'>|null}>
export const shuttleBatches = {
  filament:{cap:96,order:2}, selvedge:{cap:96,order:3}, knot:{cap:40,order:3}, pin:{cap:2,order:3},
  hull:{cap:20,order:4}, aster:{cap:160,order:4},
} as const
export type ShuttleShape = keyof typeof shuttleBatches
export interface ShuttleBrush {
  stamp(id:ShuttleShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,ink:string,alpha:number):void
  glow(x:number,y:number,z:number,size:number,ink:string,alpha:number):void
}
const silver='#dce6ff', indigo='#403c71', ice='#b8c8ff', violet='#ab96f6', ivory='#fff6dd', white='#ffffff', steel='#7987ba'
const H=.18, sat=(n:number)=>Math.max(0,Math.min(1,n))
function hull(b:Brush){
  const stations=[[-1,.018,.03],[-.69,.20,.08],[-.27,.37,.11],[.18,.40,.12],[.60,.26,.09],[1.12,.012,.018]]
  for(const side of [-1,1]){
    const rail=(i:number):Pt[]=>{const [z,w,h]=stations[i],v=side*w;return [[v,-.035,z],[v,h*.60,z],[v*.82,h,z],[v*.62,h*.51,z],[v*.62,-.035,z]]}
    for(let i=1;i<stations.length;i++){
      const p=rail(i-1),q=rail(i),c=[indigo,i%2?silver:'#acbbdf',i%2?'#95a1d2':'#eaf0ff','#595480']
      for(let j=0;j<4;j++)b.quad(p[j],q[j],q[j+1],p[j+1],c[j]);b.quad(p[4],q[4],q[0],p[0],indigo)
    }
    const gems=([[.172,.088,-.69],[.31,.126,-.27],[.335,.136,.18],[.222,.104,.60]] as Pt[]).map(([x,y,z]):Pt=>[side*x,y,z])
    for(let i=0;i<gems.length;i++){
      if(i)b.stick(gems[i-1],gems[i],.011,.008,'#a9bffa',4)
      const r=i===2?.045:.027;b.solid('gem',gems[i],[r,.026,r*1.36],i===2?ivory:'#f2f4ff')
    }
  }
  b.stick([0,.027,-.91],[0,.027,.98],.026,.014,steel,5)
  b.solid('gem',[0,.047,.035],[.116,.103,.53],'#bcc5ff');b.solid('gem',[-.026,.108,.045],[.043,.047,.35],'#edeaff')
  for(let i=-2;i<=2;i++){const z=.034+i*.098,r=.105-Math.abs(i)*.018;b.stick([0,.048,z-.016],[0,.048,z+.016],r,r,i===0?'#8490d4':'#d7d8ff',6)}
  b.solid('gem',[0,.046,.83],[.064,.052,.19],ivory);b.solid('gem',[0,.043,-.79],[.060,.05,.13],steel)
}
export function shuttleShape(id:ShuttleShape){
  const b=new Brush()
  if(id==='hull')hull(b)
  else if(id==='filament'){
    for(const [l,r,c] of [[-.5,-.24,'#6c689d'],[-.24,.24,white],[.24,.5,'#a09dca']] as const)b.quad([l,0,-.5],[r,0,-.5],[r,0,.5],[l,0,.5],c)
  }else if(id==='selvedge'){
    const root:Pt=[-.08,0,-.5],l:Pt=[-.50,.035,-.12],ridge:Pt=[.11,.18,.04],r:Pt=[.50,0,.29],nose:Pt=[.14,.04,.5]
    b.tri(root,l,ridge,'#aa94ef');b.tri(root,ridge,r,'#c8ccff');b.tri(l,ridge,nose,'#e6e2ff');b.tri(ridge,r,nose,white)
  }else if(id==='aster'){
    const center:Pt=[0,.22,0];for(let i=0;i<8;i++){
      const a=i*TAU/8,rad=i%2?.42:i%4?.74:1,p=(ang:number,r:number):Pt=>[Math.sin(ang)*r,0,Math.cos(ang)*r]
      b.tri(p(a-TAU/16,.19),p(a,rad),center,i%2?'#d1c1ff':white);b.tri(center,p(a,rad),p(a+TAU/16,.19),i%2?'#9786d9':'#dce4ff')
    }
  }else if(id==='knot'){
    for(const d of [-1,1]){const pts:Pt[]=[[0,0,d*.69],[-.28,.045,d*.10],[0,.09,-d*.15],[.28,.045,d*.10]];for(let i=0;i<4;i++)b.stick(pts[i],pts[(i+1)%4],.044,.035,i<2?silver:violet,4)}
  }else{
    b.ring([0,.012,0],.23,.23,.035,steel,8);b.stick([0,.016,0],[0,.20,0],.073,.045,indigo,5)
    for(let i=0;i<3;i++){const a=i*TAU/3,p:Pt=[.17*Math.sin(a),.042,.17*Math.cos(a)];b.stick(p,[0,.21,0],.035,.022,steel,5)}
    b.solid('gem',[0,.235,0],[.11,.16,.11],silver);b.solid('gem',[0,.33,0],[.064,.14,.064],ice)
  }
  return b.bake()
}
function stitch(b:ShuttleBrush,id:'filament'|'selvedge',x:number,y:number,z:number,xx:number,yy:number,zz:number,width:number,ink:string,alpha:number){
  const dx=xx-x,dy=yy-y,dz=zz-z,span=Math.hypot(dx,dz),len=Math.hypot(span,dy)
  if(len<.006||alpha<=0)return
  b.stamp(id,(x+xx)/2,(y+yy)/2,(z+zz)/2,width,width,len,Math.atan2(dx,dz),-Math.atan2(dy,span),0,ink,alpha)
}
function aster(b:ShuttleBrush,x:number,y:number,z:number,r:number,a:number,ink:string,alpha:number){b.stamp('aster',x,y,z,r,r,r,a,0,0,ink,alpha)}
export function paintWornShuttle(b:ShuttleBrush,x:number,y:number,z:number,a:number){
  b.stamp('hull',x,y,z,.55,.51,.34,a+.40,-.52,.28,white,1)
}
export function paintShuttleField(b:ShuttleBrush,s:ShuttleDisplay,motion:boolean){
  if(s.floor){
    const {x,z,age}=s.floor,t=motion?age:0,y=.84+.044*Math.sin(t*2),a=-.97+.13*Math.sin(t*1.35)
    b.stamp('hull',x,y,z,1.32,1.35,1.16,a,-.28,.19,white,1);b.glow(x,y,z,1.65,ice,.42)
    b.stamp('knot',x,.045,z,.75,.75,.87,a,0,0,steel,.83)
    for(let i=0;i<3;i++){
      const off=i%2?.11:-.10,yy=1.28+i*.41,xx=x+off
      stitch(b,'filament',x-off,yy-.35,z,xx,yy,z,.035,ice,.70);aster(b,xx,yy,z,i===2?.16:.088,a,ivory,.92)
    }
  }
  if(!s.worn)return
  if(s.line&&s.line.left>0){
    const {a,b:end,left}=s.line,dx=end.x-a.x,dz=end.z-a.z,len=Math.hypot(dx,dz)
    if(len<.006)return
    const yaw=Math.atan2(dx,dz),alpha=.62+.36*sat(left/.55)
    stitch(b,'filament',a.x,H,a.z,end.x,H,end.z,.104,ice,alpha)
    for(const p of [a,end])b.stamp('pin',p.x,.012,p.z,.74,.77,.74,yaw,0,0,white,alpha)
    const n=len<3?1:len<7?2:3
    for(let i=0;i<n;i++){const t=(i+.5)/n;b.stamp('knot',a.x+t*dx,H+.012,a.z+t*dz,.26,.27,.31,yaw,0,0,silver,.78*alpha)}
  }else if(s.anchor&&s.anchor.left>0){
    const {x,z,left}=s.anchor;b.stamp('pin',x,.016,z,1,1,1,0,0,0,white,1);b.glow(x,.33,z,.84,ice,.32+.19*sat(left/.6));aster(b,x,.48,z,.14,.39,ivory,.82)
  }
}
function constellation(b:ShuttleBrush,x:number,y:number,z:number,dx:number,dz:number,reach:number,spread:number,alpha:number){
  const yaw=Math.atan2(dx,dz),px=dz*spread,pz=-dx*spread,xx=x+dx*reach*.40+px*.55,zz=z+dz*reach*.40+pz*.55
  stitch(b,'filament',x,y,z,xx,y+.12,zz,.045,ice,alpha);aster(b,xx,y+.12,zz,.099,yaw,ivory,alpha)
  for(const side of [-1,1]){const u=side<0?.76:1,v=side<0?.12:1,ex=x+dx*reach*u+px*v,ez=z+dz*reach*u+pz*v,ey=y+(side<0?.19:.07)
    stitch(b,'filament',xx,y+.12,zz,ex,ey,ez,.036,silver,alpha);aster(b,ex,ey,ez,side<0?.093:.14,yaw,violet,alpha)
  }
}
function crossing(b:ShuttleBrush,f:ShuttleEvent,motion:boolean,u:number,fade:number){
  const {threadA:a,threadB:end,x,z}=f
  if(!a||!end)return
  const vx=end.x-a.x,vz=end.z-a.z,len=Math.hypot(vx,vz);if(!(len>.006))return
  // Launch at the actual contact. The longer half remains traversable even for an end-cap hit.
  const contact=sat(((x-a.x)*vx+(z-a.z)*vz)/(len*len)),dir=contact<=.5?1:-1,dx=dir*vx/len,dz=dir*vz/len,yaw=Math.atan2(dx,dz)
  const ox=a.x+vx*contact,oz=a.z+vz*contact,dest=dir>0?end:a,reach=(dir>0?1-contact:contact)*len
  if(!motion){
    b.stamp('hull',ox,.51,oz,.86,.72,.63,yaw,0,.12,white,fade);aster(b,ox,.37,oz,.55,yaw,ivory,fade)
    constellation(b,ox,.33,oz,dx,dz,Math.min(.78,reach),.55,fade*.84);aster(b,dest.x,.28,dest.z,.32,yaw,ice,.68*fade);b.glow(ox,.47,oz,1.62,violet,.64*fade);return
  }
  const travel=sat(u/.70),d=reach*travel*travel*(3-2*travel),lift=.39+.15*Math.sin(Math.PI*travel),hx=ox+dx*d,hz=oz+dz*d
  const launch=1-sat(u/.59),endLight=sat((u-.61)/.13)*fade
  if(launch>0){aster(b,ox,.32,oz,.38+.29*(1-launch),yaw,ivory,launch);b.glow(ox,.38,oz,1.7,violet,launch*.68)
    constellation(b,ox,.30,oz,dx,dz,Math.min(reach,.28+.79*(1-launch)),.44+.31*(1-launch),launch)}
  const tail=Math.min(d,2.9,reach*.70)*(1-sat((u-.72)/.28))
  for(let i=0;i<6&&tail>.04;i++){
    const lane=i%2?1:-1,j=Math.floor(i/2),p=.04+j*.33+(lane>0?.06:0),q=p+.23
    const wx=(v:number)=>lane*(.045+.43*Math.sin(v*Math.PI))*(1+.23*Math.cos(travel*TAU+v*6))
    const l=wx(q),r=wx(p)
    stitch(b,'selvedge',hx-dx*q*tail+dz*l,lift+.06*Math.sin(q*5),hz-dz*q*tail-dx*l,hx-dx*p*tail+dz*r,lift+.06*Math.sin(p*5),hz-dz*p*tail-dx*r,(lane>0?.26:.36)*(1-j*.17),lane>0?'#ffedc2':j===1?'#9beaff':'#ca9bff',(1-j*.12)*fade)
  }
  if(tail>.24&&travel<1){const flare=Math.sin(Math.PI*travel)*fade;for(const k of [-1,1]){const t=(k<0?.36:.71)*tail,n=k*(.28+.16*travel);aster(b,hx-dx*t+dz*n,lift+.06,hz-dz*t-dx*n,.14+.12*flare,yaw+k*.4,k<0?ivory:ice,flare)}}
  const head=fade*(1-.67*sat((u-.7)/.20));b.stamp('hull',hx,lift,hz,1.22,1,.76,yaw,0,.22*Math.sin(travel*TAU),white,head)
  b.glow(hx,lift,hz,1.72,ice,.65*head)
  if(endLight>0){const bloom=sat((u-.61)/.22);aster(b,dest.x,.30,dest.z,.38+.48*bloom,yaw,ivory,endLight);b.glow(dest.x,.33,dest.z,2.10,ice,.77*endLight)
    constellation(b,dest.x,.28,dest.z,-dx,-dz,Math.min(reach,.34+.72*bloom),-.73*bloom,endLight*.85)}
}
export function paintShuttleCue(b:ShuttleBrush,f:ShuttleEvent,motion:boolean){
  const k=f.shuttleCue;if(!k||f.kind!=='blast'||!(f.life>0&&f.age>=0&&f.age<f.life))return
  const u=f.age/f.life,fade=sat((1-u)/.30),{x,z}=f,yaw=f.angle??-.88
  if(k==='starCross'){crossing(b,f,motion,u,fade);return}
  const t=motion?1-(1-u)**2:.64,dx=Math.sin(yaw),dz=Math.cos(yaw)
  if(k==='starPin'){
    const y=.35+.68*(1-t);stitch(b,'filament',x,.23,z,x+.05*dz,y+.20,z-.05*dx,.065,ivory,fade);aster(b,x,y,z,.28,yaw,silver,fade);b.glow(x,.33,z,.95,ice,.62*fade)
  }else if(k==='starLink'){
    for(const side of [-1,1]){const d=side*(.18+.65*(1-t));b.stamp('knot',x+dx*d,.34,z+dz*d,.69,.56,.68,yaw,0,0,side>0?ivory:violet,fade)}
    aster(b,x,.35,z,.37,yaw,ice,fade);b.glow(x,.35,z,1.42,ice,.6*fade)
  }else{
    const find=k==='shuttleFind',h=find?.77+.42*t:.47+.31*t,r=find?.29+.62*(1-t):.39+.45*t
    for(const side of [-1,1])constellation(b,x,h,z,side*dx,side*dz,r,side*(find?.34:.52),.90*fade)
    aster(b,x,h+.035,z,find?.41:.28,yaw,ivory,fade);b.glow(x,h,z,find?1.72:1.40,find?ivory:violet,.55*fade)
  }
}
