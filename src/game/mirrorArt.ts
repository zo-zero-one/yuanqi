import { Brush, type Pt } from './art'
import { MIRROR, inWatch, type MirrorPost } from './mirrors'
import type { Effect, V } from './types'

export type MirrorShape='lookingGlass'|'brokenArch'|'silverShard'|'glassGrit'
export const mirrorBudget={lookingGlass:2,brokenArch:2,silverShard:42,glassGrit:40} as const
export interface MirrorBrush {
  stamp:(id:MirrorShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,color:string,alpha:number)=>void
  glow:(x:number,y:number,z:number,r:number,ink:string,alpha:number)=>void
  ring:(x:number,z:number,r:number,color:string,opacity:number,width?:number)=>void
}
const pearl='#eff8e8', gun='#404859',silver='#b6c0c4', brass='#c3a46c', glass=['#284957','#45758a','#91c5c8','#538490','#365d73','#7c9aac','#d4f0de','#688eaa']
const outline:Pt[]=[[-.37,.59,.12],[-.50,.81,.09],[-.50,1.66,-.08],[-.43,1.98,-.14],[0,2.37,-.22],[.43,1.98,-.14],[.50,1.66,-.08],[.50,.81,.09],[.37,.59,.12]]
function chip(b:Brush){const a:Pt=[-.34,-.40,.02],v:Pt=[-.17,.47,-.03],c:Pt=[.30,.29,.01],d:Pt=[.16,-.27,.01],center:Pt=[-.045,.055,.096];const rim=[a,v,c,d];rim.forEach((p,i)=>{const q=rim[(i+1)%4],back=(o:Pt):Pt=>[o[0]+.02,o[1]-.015,o[2]-.085];b.tri(p,q,center,glass[[2,6,3,1][i]]);b.quad(p,back(p),back(q),q,i%2?silver:gun);b.tri(back(q),back(p),[0,0,-.10],i%2?'#657496':'#435669')});b.tri([-.245,-.09,.063],[-.187,.39,.006],[.05,.323,.052],pearl)}
export function mirrorShape(id:MirrorShape){const b=new Brush()
  if(id==='silverShard'){chip(b);return b.bake()}
  if(id==='glassGrit'){b.solid('gem',[0,0,0],[.12,.20,.095],'#d2e5e0',[.1,.19,.48]);return b.bake()}
  const broken=id==='brokenArch'
  b.form([[.01,MIRROR.radius,.58,0,0],[.11,.70,.58,0,0],[.18,.54,.43,0,0],[.30,.47,.36,0,0],[.35,.48,.37,0,0]],['#393849','#a7a2a3','#545565','#d0b98b'],8,Math.PI/8)
  b.form([[.32,.22,.18,0,0],[.56,.15,.14,0,0],[.68,.39,.19,0,0]],['#766b72','#b5aba3'],6)
  for(const d of [-1,1]){b.stick([d*.43,.18,.04],[d*.56,.62,.08],.095,.055,gun);b.solid('gem',[d*.51,.68,.10],[.105,.16,.095],brass)}
  for(let i=0;i<outline.length;i++){const a=outline[i],v=outline[(i+1)%outline.length];if(broken&&i>0&&i<7)continue
    b.stick(a,v,.087,.087,gun,7);b.stick([a[0],a[1],a[2]+.064],[v[0],v[1],v[2]+.064],.033,.031,silver,6)
    b.stick([a[0]*.90,a[1]*.956+.066,a[2]+.04],[v[0]*.90,v[1]*.956+.066,v[2]+.04],.023,.020,brass,5)
  }
  if(broken){b.stick(outline[1],[-.49,1.21,.02],.075,.032,silver);b.stick(outline[7],[.50,.96,.04],.078,.015,'#8f9cb3');b.tri([-.39,.62,.15],[-.44,1.15,.08],[-.14,.68,.14],glass[1]);b.tri([.07,.60,.15],[.31,.84,.12],[.41,.64,.15],glass[3]);return b.bake()}
  const heart:Pt=[-.08,1.34,.155];for(let i=0;i<outline.length;i++){const a=outline[i],v=outline[(i+1)%outline.length];b.tri(a,v,heart,glass[i%glass.length]);const q:Pt=[a[0]*.83+heart[0]*.17,a[1]*.83+heart[1]*.17,a[2]*.83+heart[2]*.17+.009];b.tri(a,q,v,glass[(i+2)%glass.length])}
  b.tri([-.425,1.14,.098],[.30,1.97,-.065],[.40,1.89,-.061],'#cfebe4');b.tri([-.44,1.07,.106],[.20,1.79,-.007],[.25,1.76,.0001],'#9db9cd')
  b.solid('gem',[0,2.38,-.18],[.135,.17,.093],brass);b.solid('gem',[0,2.40,-.10],[.061,.092,.047],pearl);return b.bake()
}
export function paintPost(b:MirrorBrush,p:MirrorPost,player:V,guarding:boolean){const yaw=-p.side*.28
  b.stamp(p.broken?'brokenArch':'lookingGlass',p.x,0,p.z,1,1,1,yaw,-.09,0,'#ffffff',1)
  b.ring(p.x,p.z,MIRROR.radius,p.broken?'#77929c':'#d2e5db',p.broken?.32:.66,.047)
  if(p.broken){for(let i=0;i<3;i++){const a=2.4*i+p.side,r=.46+i*.22;b.stamp('silverShard',p.x+Math.sin(a)*r,.078,p.z+Math.cos(a)*r,.50,.52,.48,a,Math.PI/2,.12,'#92afb8',.85)}return}
  if(guarding)b.ring(p.x,p.z,MIRROR.alert,'#91cfc8',inWatch(p,player)?.76:.40,.014)
  b.glow(p.x,.58,p.z,.87,'#9bddd6',.32)
}
export function paintBreak(b:MirrorBrush,f:Effect,motion:boolean){const cue=f.mirrorCue;if(!cue||cue==='offAxis'||f.age<0||f.age>=f.life)return
  const u=f.age/f.life,a=f.angle??0,press=cue==='refract',fade=1-u*u,phase=motion?u:.5,roll=Math.sin(Math.PI*phase),count=press?11:7
  if(!motion){b.glow(f.x,.36,f.z,press?1.75:.9,press?'#ded5ff':'#b6eee2',fade*.36);return}
  for(let j=0;j<count;j++){const k=(j+.5)/count,spin=j*2.39996+f.id*.087,s=Math.sin(spin),c=Math.cos(spin),wide=press?(.25+roll*(.66+.48*k)):.56*(1-phase),reach=press?phase*(1.1+1.32*k):.23*(1-phase),dx=s*wide+Math.sin(a)*reach,dz=c*wide+Math.cos(a)*reach,y=press?.08+(1-phase)*(.6+1.3*k)+roll*(1.12+1.65*k):.07+(1-phase*phase)*(.6+1.5*k),size=(press?(j%3===0?1.22:.77):.66)+.37*k
    b.stamp('silverShard',f.x+dx,y,f.z+dz,size,size*(press?1.45:1.12),size,spin+phase*(press?3.8:1.1),phase*(press?3.1:1.5),s*roll, j%4===0?'#feedff':'#f0ffff',fade)
    if(j%3===0)b.glow(f.x+dx,y+.08,f.z+dz,press?.85:.47,'#c5feff',fade*(.22+.48*Math.abs(Math.cos(spin+phase*6))))
    if(press||j%2===0)b.stamp('glassGrit',f.x+dx*1.2,.12+roll*(.2+.32*k),f.z+dz*1.25,.48,.72,.58,spin,phase,s,'#cbdedb',fade*.85)
  }
  b.glow(f.x,.65,f.z,(press?1.9:1.05)*(1-.36*u),press?'#d3d4ff':'#b4eddf',fade*.62)
}
