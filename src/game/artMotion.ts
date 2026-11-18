import type { ArtCast, V } from './types'
import { ARTS, ART_TAIL, ARC_BEAT, RIME_LENGTH } from './skills'

const tau = Math.PI*2, sat = (v:number) => Math.max(0, Math.min(1, v))
export interface ArtBrush {
  shard(x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,color:string):void
  ring(x:number,z:number,r:number,color:string,alpha:number,width?:number):void
  glow(x:number,y:number,z:number,r:number,color:string,alpha:number):void
}
function stroke(b:ArtBrush,x:number,y:number,z:number,xx:number,yy:number,zz:number,w:number,color:string) {
  const dx=xx-x,dy=yy-y,dz=zz-z,l=Math.hypot(dx,dy,dz)
  if(l>.005 && w>.001)b.shard((x+xx)/2,(y+yy)/2,(z+zz)/2,w,w,l*.54,Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)),0,color)
}
const hot='#ffac48',sun='#ffeac0', deep='#dc6240', mist='#91e3ff', ice='#d6ffff', violet='#be94ff'
function corona(b:ArtBrush,p:V,r:number,a:number,fade:number) {
  for(let i=0;i<10;i++) {
    const v=a+i*tau/10,dx=Math.sin(v),dz=Math.cos(v),tip=r*(i%2?.94:1.08)
    stroke(b,p.x+dx*r*.79,.14,p.z+dz*r*.79,p.x+dx*tip,.2,p.z+dz*tip,.044*fade,i%2?hot:sun)
  }
}
function sunfall(b:ArtBrush,c:ArtCast,motion:boolean) {
  const s=c.strokes[0],p=s.at,r=ARTS.cinder.radius,phase=c.age-s.due
  if(phase<0){
    const t=sat(c.age/s.due),fall=motion?1-t*t:.3,x=p.x-fall*1.6,z=p.z-fall*.65,y=.48+fall*5
    b.ring(p.x,p.z,r,hot,.79,.017); b.ring(p.x,p.z,r*(.29+.49*(1-t)),sun,.69,.025);corona(b,p,r,motion?t*.34:0,1)
    b.shard(x,y,z,.48,.68,.49,.3,-.19,-.27,hot);b.glow(x,y,z,2.55,sun,.83)
    for(let i=0;i<5;i++){const a=i*tau/5+c.angle,dx=Math.sin(a)*.25,dz=Math.cos(a)*.25;stroke(b,x+dx,y,z+dz,x-.86+dx*1.8,y+1.7+i%2*.55,z-.38+dz*1.8,.12,i%2?deep:sun)}
    return
  }
  const t=sat(phase/ART_TAIL),fade=1-t,spread=motion?1-(1-t)**3:.95
  b.ring(p.x,p.z,r*(.24+.76*spread),hot,fade,.045);b.ring(p.x,p.z,r*(.15+.65*spread),sun,fade*.66,.018);corona(b,p,r*spread,c.angle,fade)
  b.glow(p.x,.82,p.z,3.5*(.45+fade),hot,.83*fade)
  for(let i=0;i<(motion?16:7);i++){const a=i*2.3999+c.angle,rad=(.36+.57*(i%4)/3)*r*spread,x=p.x+Math.sin(a)*rad,z=p.z+Math.cos(a)*rad,h=(i%3===0?2.25:1.1)*fade
    b.shard(x,.12+h*.6,z,.13*fade,h*.62,.14*fade,a,.51,0,i%3===0?sun:hot)
  }
}
function spine(b:ArtBrush,c:ArtCast,motion:boolean) {
  const dx=Math.sin(c.angle),dz=Math.cos(c.angle),p=c.origin,s=c.strokes[0],phase=c.age-s.due,width=ARTS.rime.radius
  const xx=(f:number,side:number)=>p.x+f*dx+side*dz, zz=(f:number,side:number)=>p.z+f*dz-side*dx
  const t=phase<0?sat(c.age/s.due):sat(phase/ART_TAIL),fade=phase<0?1:1-t
  for(const side of [-width,width])for(let j=0;j<6;j++){const a=(j+.1)*RIME_LENGTH/6,e=(j+.72)*RIME_LENGTH/6;stroke(b,xx(a,side),.10,zz(a,side),xx(e,side),.10,zz(e,side),.035*fade,mist)}
  if(phase<0){for(let j=0;j<6;j++){const f=(j+.5)*RIME_LENGTH/6,wing=.58;for(const d of [-1,1])stroke(b,xx(f-.32,d*wing),.13,zz(f-.32,d*wing),xx(f+.25,0),.16,zz(f+.25,0),.048,ice)}return}
  for(let j=0;j<10;j++){
    const f=(j+.45)*RIME_LENGTH/10,side=j%2?.52:-.55,x=xx(f,side),z=zz(f,side),h=(1.5+.9*(1+Math.cos(j*2.4)))*fade*(motion?.76+.24*Math.sin(Math.PI*t):.82)
    b.shard(x,h*.54,z,.32*fade,h*.68,.42*fade,c.angle,.29,j%2?.2:-.2,mist)
    b.shard(x+dz*.16,h*.73,z-dx*.16,.07*fade,h*.49,.10*fade,c.angle,.3,j%2?.2:-.2,ice)
    if(j%2===0)b.glow(x,.38,z,1.82,mist,fade*.53)
  }
}
function relay(b:ArtBrush,c:ArtCast,motion:boolean) {
  c.strokes.forEach((s,i)=>{
    if(s.missed)return
    const p=s.at,phase=c.age-s.due,prev=i?c.strokes[i-1].at:c.origin
    if(phase<0){const t=sat(1+phase/(ARTS.arc.wind+i*ARC_BEAT));b.ring(p.x,p.z,.66+.32*(1-t),violet,.72,.045)
      for(let j=0;j<3;j++){const a=j*tau/3+(motion?t*.64:0);b.shard(p.x+Math.sin(a)*.77,.7,p.z+Math.cos(a)*.77,.07,.24,.07,a,0,0,ice)}return}
    const fade=1-sat(phase/.38);if(!fade)return
    const x=p.x,z=p.z,sign=i%2===0?1:-1,wide=c.strokes.length===1?1.4:1
    const nodes=[[x+.48*sign,4.7,z-.4],[x-.31*sign,3.34,z],[x+.21*sign,3.5,z+.08],[x-.38*sign,1.78,z+.12],[x+.14*sign,2.02,z],[x,.26,z]]
    for(let j=1;j<nodes.length;j++){const a=nodes[j-1],v=nodes[j];stroke(b,a[0],a[1],a[2],v[0],v[1],v[2],.13*wide*fade,j%2?ice:violet)}
    stroke(b,x-.38*sign,1.78,z+.12,x-.83*sign,2.26,z+.34,.077*fade,violet);stroke(b,x-.83*sign,2.26,z+.34,x-1.24*sign,1.28,z+.23,.065*fade,ice)
    if(!i||!c.strokes[i-1].missed){const mx=(x+prev.x)*.5+.22,mz=(z+prev.z)*.5-.23;stroke(b,prev.x,.98,prev.z,mx,1.46,mz,.073*fade,violet);stroke(b,mx,1.46,mz,x,.76,z,.081*fade,ice)}
    b.glow(x,.9,z,2.55,violet,.78*fade);b.ring(x,z,(1.4-.5*fade)*wide,violet,fade*.85,.045)
  })
}
export function paintArt(b:ArtBrush,c:ArtCast,motion:boolean) {
  if(c.element==='cinder')sunfall(b,c,motion)
  else if(c.element==='rime')spine(b,c,motion)
  else relay(b,c,motion)
}
