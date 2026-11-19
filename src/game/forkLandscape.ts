import * as T from 'three'
import { Brush, TAU, type Pt } from './art'
import { buildLandmark } from './landmarkArt'
import { landmarkFor } from './landmarks'
import { GROUND_PATCHES, type RouteId } from './routes'
import { LIMIT } from './types'
import type { Lamp } from './environment'

type Fork = Exclude<RouteId,'classic'>
type Ctx = CanvasRenderingContext2D
type XY = [number,number]
type Rand = () => number
const W=64,H=48,S=16,PI=Math.PI
const atmosphere={nest:{sky:'#293e37',mist:'#688573'},vault:{sky:'#171b2b',mist:'#48465e'}}
function seed(n:number):Rand {return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}}
function fill(c:Ctx,pts:XY[],color:string){
  c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();c.fillStyle=color;c.fill()
}
function dot(c:Ctx,x:number,z:number,rx:number,rz:number,color:string,tilt=0){
  c.beginPath();c.ellipse(x,z,rx,rz,tilt,0,TAU);c.fillStyle=color;c.fill()
}
function stroke(c:Ctx,color:string,width:number){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
function wash(c:Ctx,x:number,z:number,r:number,ink:string){
  const g=c.createRadialGradient(x,z,0,x,z,r);g.addColorStop(0,ink);g.addColorStop(1,ink.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,z-r,r*2,r*2)
}

function orchardSoil(c:Ctx,r:Rand){
  c.fillStyle='#32453b';c.fillRect(-W/2,-H/2,W,H)
  wash(c,-1,1,18,'#a99463');wash(c,6,-5,10,'#69856daa')
  for(let i=0;i<82;i++)wash(c,r()*W-W/2,r()*H-H/2,1.4+r()*3.8,i%3?'#2e554640':'#b3955e49')
  c.save();c.beginPath();c.rect(-LIMIT,-LIMIT,2*LIMIT,2*LIMIT);c.clip()
  c.translate(-.45,.55)
  for(let k=0;k<7;k++){
    c.save();c.rotate(k*TAU/7+.18)
    c.lineCap='round';c.beginPath();c.moveTo(.1,1.6);c.bezierCurveTo(1.9,4.6,-1.5,8.1,.15,16)
    for(const [w,col] of [[3.1,'#a3a07322'],[2.55,'#bdad7c28'],[1.8,'#c6aa7129']] as const)stroke(c,col,w)
    // Between the paths the orchard floor is a single branching root, splitting into progressively finer veins.
    c.save();c.rotate(.42);c.beginPath();c.moveTo(-.2,1.7);c.bezierCurveTo(1.21,5.8,-1.36,8.6,.4,14)
    stroke(c,'#546d573b',1.18);stroke(c,'#5364496e',.23);stroke(c,'#a49c665c',.083)
    for(let j=0;j<9;j++){
      const z=3.8+j*.83,d=j%2?1:-1,x=.22*Math.sin(z*.54),span=.40+.07*j
      c.beginPath();c.moveTo(x,z);c.bezierCurveTo(x+d*.48,z+.34,x+d*span,z+.64,x+d*(span+.18),z+1.34);stroke(c,'#4e644d68',.071)
      dot(c,x+d*(span+.18),z+1.26,.14,.32,j%3?'#4f765e69':'#b3a96b62',d*.46)
    }c.restore()
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(side*.50,2.2);c.bezierCurveTo(side*2.4,4.4,side*.55,8.2,side*2.7,13);stroke(c,'#53634866',.16);stroke(c,'#bbab702f',.06)
      for(let i=0;i<12;i++){
        const z=3+i*.78+r()*.24,x=side*(1.8+.47*Math.sin(z*.65)+r()*.48),len=.36+r()*.66
        c.beginPath();c.moveTo(x,z);c.quadraticCurveTo(x+side*.35,z-.12,x+side*len,z+.43);c.quadraticCurveTo(x+side*.16,z+.39,x,z);c.fillStyle=i%3?'#536b4a6b':'#acaa6b77';c.fill()
      }
    }
    c.restore()
  }
  c.restore()
  for(let i=0;i<2200;i++){
    const x=(r()-.5)*W,z=(r()-.5)*H,a=Math.atan2(z,x)+r()*.85
    dot(c,x,z,.06+r()*.22,.025+r()*.052,i%4?'#c1b77c22':'#293e3535',a)
  }
  for(const side of [-1,1])for(const z of [-8.8,-3,3.1,8.8]){
    dot(c,side*13.14+.44,z+.34,1.56,.66,'#25362e67',side*.26);dot(c,side*13.14,z+.12,.91,.44,'#28382f67')
  }
  for(const x of [-4.05,4.05])dot(c,x+.31,-12.29,2.30,.61,'#2e3a2d67',x*.055)
  // Braided root sill follows the movement clamp; the front edge is paint, not a wall in front of the hunter.
  for(let k=0;k<4;k++){
    c.save();c.rotate(k*PI/2)
    for(const d of [-1,1]){c.beginPath();for(let i=0;i<=64;i++){
      const x=-LIMIT+2*LIMIT*i/64,z=LIMIT+.12+d*.09*Math.sin(x*2.1)+.03*Math.cos(x*3)
      if(i)c.lineTo(x,z);else c.moveTo(x,z)
    }stroke(c,d===1?'#4a4839':'#91835a',.11)}
    c.restore()
  }
}

function hewnFloor(c:Ctx,r:Rand){
  c.fillStyle='#222736';c.fillRect(-W/2,-H/2,W,H)
  const shades=['#414758','#454b5c','#494d60','#464859','#414656','#45485a']
  for(let row=-12;row<=12;row++){
    const z=row*1.57
    for(let col=-8;col<=8;col++){
      const x=col*3.14+(row%2)*1.57,w=3.11,h=1.53,cut=.10+r()*.26
      fill(c,[[x+cut,z],[x+w-.11,z],[x+w,z+.14],[x+w,z+h-.19],[x+w-.27,z+h],[x+.1,z+h],[x,z+h-.12],[x,z+cut]],shades[Math.floor(r()*shades.length)])
      c.beginPath();c.moveTo(x+.045,z+cut);c.lineTo(x+cut,z+.045);c.lineTo(x+w*.81,z+.045);stroke(c,'#8c93a447',.045)
      if(r()<.31){c.beginPath();c.moveTo(x+w*.45,z);c.lineTo(x+w*.49,z+.31);c.lineTo(x+w*.36,z+.42);c.lineTo(x+w*.33,z+.72);stroke(c,'#2b304184',.048)}
    }
  }
  // Two offset processional aisles, with clipped corners rather than the shrine's circular paving.
  for(const d of [-1,1]){
    c.save();c.scale(d,d);const pts:XY[]=[[-5.8,10.8],[-5.8,4.1],[-2,0.3],[-2,-4.8],[-6.5,-9.3],[-6.5,-10.8]]
    c.lineJoin='bevel';c.beginPath();c.moveTo(...pts[0]);for(const pt of pts.slice(1))c.lineTo(...pt)
    stroke(c,'#141b2d59',2.54);stroke(c,'#9296a848',2.40);stroke(c,'#565d725e',2.16)
    for(let i=0;i<11;i++){const z=4.4+i*.59;c.fillStyle=i%4?'#acacbd5a':'#c6c6ce88';c.fillRect(-6.82,z,.22,.05)}c.restore()
  }
  for(let i=0;i<1350;i++){
    const x=(r()-.5)*43,z=(r()-.5)*33;c.fillStyle=i%2?'#a8b2c51d':'#171c302e';c.fillRect(x,z,.07+r()*.30,.026+r()*.04)
  }
  wash(c,1,-3,12,'#77718b48')
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    const shade=c.createLinearGradient(9.7,0,11.4,0);shade.addColorStop(0,'#18233400');shade.addColorStop(1,'#18243799');c.fillStyle=shade;c.fillRect(9.7,-11.4,4.4,23)
    for(let j=0;j<6;j++){
      const z=-12.5+j*4.7;fill(c,[[11.59,z-.96],[14.46,z-.91],[13.48,z+1.32],[11.04,z+.76]],'#1b22384d')
    }c.restore()
  }
  const back=c.createLinearGradient(0,-17,0,-9.7);back.addColorStop(0,'#10182bf0');back.addColorStop(.8,'#202a3f82');back.addColorStop(1,'#25283e00');c.fillStyle=back;c.fillRect(-28,-19,56,9.3)
  c.lineJoin='miter';for(let i=0;i<3;i++){
    const edge=LIMIT+.11+.20*i;c.strokeStyle=['#98a1af','#272e41','#62677e'][i];c.lineWidth=[.065,.16,.09][i];c.strokeRect(-edge,-edge,2*edge,2*edge)
  }
}

function terrainBed(c:Ctx,route:Fork,x:number,z:number,r:number){
  c.save();c.translate(x,z);c.scale(r,r);c.beginPath();c.arc(0,0,1,0,TAU);c.clip()
  if(route==='nest'){
    const g=c.createLinearGradient(-1,-.8,.9,.95);g.addColorStop(0,'#af8650');g.addColorStop(.24,'#be9255');g.addColorStop(.62,'#977243');g.addColorStop(1,'#81603c');c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.beginPath();c.moveTo(-1,.56);c.bezierCurveTo(-.53,.34,-.72,-.67,-.16,-.33);c.bezierCurveTo(.38,.01,.03,-.79,1,-.72);c.lineTo(1,-.99);c.lineTo(-1,-1);c.closePath();c.fillStyle='#e5b87339';c.fill()
    for(let i=0;i<4;i++){
      const a=-.94+i*.38;c.beginPath();c.moveTo(-1,a);c.bezierCurveTo(-.56,a-.31,-.41,a+.26,-.13,a+.24);c.bezierCurveTo(.28,a+.16,.33,a-.34,.81,a-.15);stroke(c,i%2?'#dfb67980':'#76572f5e',i===3?.034:.022)
    }
    c.beginPath();c.ellipse(.22,.31,.58,.41,-.51,.22,1.69);stroke(c,'#eed5a682',.035)
    fill(c,[[-.24,.55],[-.06,.62],[.03,.72],[-.15,.68]],'#88743f');fill(c,[[-.24,.55],[-.05,.64],[.03,.72],[-.11,.62]],'#b09c61')
    for(const [dx,dz,k] of [[-.61,-.30,.13],[-.45,-.48,.06],[.59,.26,.09],[.72,.13,.046]]){
      dot(c,dx,dz,k,k*.75,'#775c39');dot(c,dx-.015,dz-.025,k*.78,k*.48,'#ddbb78')
    }
    c.beginPath();c.arc(0,0,.972,0,TAU);stroke(c,'#dbc087',.056)
  }else{
    c.fillStyle='#708296';c.fillRect(-1,-1,2,2)
    fill(c,[[-1,-1],[.74,-1],[.41,-.44],[-.21,.32],[-1,.57]],'#8597a7')
    fill(c,[[1,-1],[1,.47],[.41,.70],[-.21,.32],[.41,-.44]],'#727e9b')
    fill(c,[[-1,.59],[-.21,.34],[.41,.72],[.19,1],[-1,1]],'#64798e')
    fill(c,[[-.21,.32],[.41,-.44],[.58,-.63],[.18,-.06]],'#a4b6c5');fill(c,[[.41,.70],[.77,.52],[1,.47],[.70,.62]],'#96a2bc')
    for(let j=0;j<4;j++){
      const d=j*.085;c.beginPath();c.moveTo(-1,-.14-d);c.lineTo(-.8,-.22-d);c.lineTo(-.65,-.44-d);c.lineTo(-.29,-.63-d);stroke(c,'#c1ced34f',.011)
    }
    for(const d of [-1,1]){c.beginPath();c.moveTo(d*.72,0);c.lineTo(d*.28,-.42);c.lineTo(d*.09,-.42);stroke(c,'#c3cfda9c',.025)}
    c.beginPath();c.arc(0,0,.965,0,TAU);stroke(c,'#b9c5d2',.07)
    for(let i=0;i<12;i++){c.save();c.rotate(i*TAU/12);c.fillStyle='#515d76';c.fillRect(-.029,.82,.058,.13);c.restore()}
  }
  c.restore()
}

function floorTexture(route:Fork){
  const canvas=document.createElement('canvas');canvas.width=W*S;canvas.height=H*S
  const c=canvas.getContext('2d',{alpha:false})!;c.scale(S,S);c.translate(W/2,H/2)
  if(route==='nest')orchardSoil(c,seed(8249));else hewnFloor(c,seed(10973))
  for(const {x,z,r} of GROUND_PATCHES[route])terrainBed(c,route,x,z,r)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex
}

function leaf(b:Brush,base:Pt,a:number,len:number,w:number,lift:number,ink:string,fold:string){
  const pt=(d:number,s:number,h:number):Pt=>[base[0]+Math.cos(a)*d-Math.sin(a)*s,base[1]+h,base[2]+Math.sin(a)*d+Math.cos(a)*s]
  const mid=pt(.49*len,0,lift*.83+w*.32),left=pt(len*.53,w,lift*.66),right=pt(len*.44,-w,lift*.55),tip=pt(len,0,lift)
  b.tri(base,mid,left,ink);b.tri(mid,tip,left,ink,.89);b.tri(base,right,mid,fold);b.tri(right,tip,mid,fold,1.08)
}
function cocoon(b:Brush,x:number,y:number,z:number,s:number){
  b.form([[y,.035*s,.035*s,x,z],[y+.27*s,.27*s,.24*s,x,z],[y+.72*s,.33*s,.28*s,x,z],[y+1.05*s,.17*s,.17*s,x,z],[y+1.17*s,.043*s,.04*s,x,z]],['#9f6534','#c9984f','#e0b86c','#71623d'],8)
  for(let i=0;i<5;i++){
    const a=i*TAU/5,pt=(h:number,r:number,shift:number):Pt=>[x+r*s*Math.cos(a+shift),y+h*s,z+r*s*Math.sin(a+shift)]
    b.stick(pt(.08,.13,0),pt(.57,.34,.41),.030*s,.044*s,'#797442',4);b.stick(pt(.57,.34,.41),pt(1.08,.14,.76),.044*s,.025*s,'#a59b58',4)
  }
}
function comb(b:Brush,x:number,y:number,z:number,s:number,a:number){
  const pt=(i:number,rad:number,deep:number):Pt=>{const u=Math.cos(i*TAU/6)*rad;return [x+u*Math.cos(a)+deep*Math.sin(a),y+Math.sin(i*TAU/6)*rad,z-u*Math.sin(a)+deep*Math.cos(a)]}
  for(let i=0;i<6;i++){
    const j=i+1;b.quad(pt(i,s,0),pt(j,s,0),pt(j,s*.77,.065),pt(i,s*.77,.065),i<3?'#d5ad69':'#997942');b.quad(pt(i,s*.77,.065),pt(j,s*.77,.065),pt(j,s*.62,-s*.52),pt(i,s*.62,-s*.52),'#80633a');b.tri([x-s*.54*Math.sin(a),y,z-s*.54*Math.cos(a)],pt(i,s*.62,-s*.52),pt(j,s*.62,-s*.52),'#584b34')
  }
}
function roost(b:Brush,x:number,z:number,s:number,a:number){
  const pt=(u:number,h:number,v:number):Pt=>[x+s*(u*Math.cos(a)+v*Math.sin(a)),h*s,z+s*(v*Math.cos(a)-u*Math.sin(a))]
  for(const side of [-1,1]){
    const base=pt(.69*side,.04,-.48),elbow=pt(.85*side,1.4,-.19),hook=pt(.54*side,2.18,.11)
    b.stick(base,elbow,.33*s,.21*s,'#5b6041',6);b.stick(elbow,hook,.23*s,.09*s,'#83814c',6);b.stick(hook,pt(.33*side,2.46,-.15),.09*s,.01,'#b59e60',5)
    for(let i=0;i<3;i++)leaf(b,i===2?elbow:base,a+side*(.32+i*1.11),s*(1.1+i*.16),s*.34,s*(.21+i*.24),i%2?'#709e79':'#4d836d','#37685d')
  }
  for(const [u,h,v,k] of [[-.36,1.13,.09,.52],[.40,1.54,-.05,.53],[.4,.68,.16,.42]]){const p=pt(u,h,v);comb(b,p[0],p[1],p[2],k*s,a)}
  const p=pt(-.58,1.45,.08);cocoon(b,p[0],p[1],p[2],s*.62)
}
function nestArchitecture(b:Brush,lamps:Lamp[]){
  const rand=seed(6431)
  for(let i=0;i<30;i++){
    const flank=i<18,side=i%2?1:-1,x=flank?side*(15.5+rand()*8):(rand()-.5)*45,z=flank?-18+rand()*34:-16-rand()*6,s=(z>9?.69:1)*(.92+rand()*.80)
    const base:Pt=[x,0,z],fork:Pt=[x+.39,s*1.39,z-.3],top:Pt=[x-.24,s*2.52,z-.68]
    b.stick(base,fork,s*.34,s*.21,'#4d543b',6);b.stick(fork,top,s*.22,s*.10,'#656343',5)
    for(let j=0;j<8;j++)leaf(b,j%2?fork:top,j*TAU/8+i,s*(1.3+rand()*.82),s*(.31+rand()*.33),s*(rand()*1.15-.3),'#54856e',j%3?'#396859':'#889659')
    if(i%3===0)cocoon(b,x-.41,.93*s,z-.33,s*.8)
  }
  for(const side of [-1,1]){
    for(const [z,s] of [[-8.8,1.14],[-3,.92],[3.1,1.16],[8.8,.81]])roost(b,side*13.1,z,s,-side*.84)
    const z=-12.65,pt=(u:number,h:number,v=0):Pt=>[side*u,h,z+v]
    const joints=[pt(5.5,.08,-.18),pt(3.74,1.0,.42),pt(3.03,2.75,-.03),pt(2.09,3.76,-.44),pt(.7,4.04,-.21),pt(.05,3.73,.01)]
    const girth=[.88,.69,.55,.38,.22,.071];for(let i=1;i<joints.length;i++)b.stick(joints[i-1],joints[i],girth[i-1],girth[i],'#786d48',7)
    for(let i=0;i<4;i++){
      const [x,h,zz]=joints[i+1];const angle=(side>0?0:PI)+(i%2?.87:-.66)
      leaf(b,[x,h,zz],angle,1.9,.48,.62,'#79a779','#3d7664');leaf(b,[x,h,zz],angle+.88,1.47,.40,.85,'#516e50','#999454')
    }
    for(const [u,h,sz] of [[2.18,2.72,.63],[1.23,3.28,.54],[2.12,3.70,.51],[3.13,3.23,.48]])comb(b,side*u,h,z+.20,sz,side*.17)
    cocoon(b,side*2.53,.64,z+.33,1.52);b.stick(pt(2.53,2.39,.33),pt(2.54,2.99,.12),.032,.048,'#b5a269',4)
    lamps.push({x:side*2.53,y:1.48,z:z+.4,size:1.14,color:'#ffd389'})
    for(let i=0;i<5;i++){
      const z0=-9.7+i*4.7;b.stick([side*11.44,.09,z0],[side*11.63,.22,z0+2.22],.17,.13,'#746543',6);b.stick([side*11.63,.22,z0+2.22],[side*11.44,.09,z0+4.7],.13,.054,'#938057',5)
    }
  }
  for(let i=0;i<20;i++){
    const x=-12.7+i*1.33,z=11.68+.42*rand();leaf(b,[x,.025,z],.30+rand()*2.85,.7+rand()*.78,.24,.14+rand()*.2,'#597c5e','#a39762')
  }
}

function vaultArchitecture(b:Brush,lamps:Lamp[]){
  const rand=seed(9763),stone=['#454b61','#55566c','#4d5066','#66657a'],steel='#aeb5c7',nickel='#858b9f'
  for(const side of [-1,1]){
    for(let i=0;i<11;i++){
      const z=-14.8+i*2.86,low=z>9
      for(let tier=0;tier<3;tier++){
        const x=side*(11.82+tier*1.22),h=(.34+tier*.59)*(low?.60:1)+rand()*.11
        b.solid('box',[x,h/2-.04,z+rand()*.14],[1.34,h,2.76],stone[(tier+i)%4],[0,(rand()-.5)*.029,0])
        if(tier>0&&i%3!==1)b.solid('box',[x,h-.02,z],[1.42,.09,2.69],tier===1?'#727286':'#565566')
      }
    }
    for(let j=0;j<6;j++){
      const z=-12.5+j*4.7,x=side*(13.4+(j%2)*.47),h=(z>9?1.24:3.7)+rand()*.9
      b.solid('box',[x,.55,z],[2.0,1.1,1.65],stone[j%4]);b.solid('box',[x,1.12,z],[1.82,.25,1.45],nickel)
      b.solid('box',[x,h*.53,z],[1.22,h,1.09],'#3b4055');b.solid('box',[x-side*.65,h*.66,z],[.23,h*.68,.76],'#60677f')
      if(j!==3){b.solid('box',[x,h+.15,z],[1.70,.36,1.48],stone[(j+1)%4]);b.solid('box',[x,h+.39,z],[1.48,.14,1.23],nickel)}
      for(let k=0;k<3;k++)b.solid('box',[x,h*(.33+k*.055),z+.56],[.9,.056,.10],k===0?nickel:'#686b86')
      if(z<8)b.solid('gem',[x,h*.72,z+.59],[.17,.35,.12],'#929fc6')
      if(j===3||j===1){
        const foot:Pt=[x-side*.7,.35,z+1.08],top:Pt=[x-side*1.04,1.92,z+.78],cut:Pt=[x-side*.47,1.13,z+.68]
        b.tri(foot,cut,top,'#77788e');b.tri(top,cut,[x-side*.6,.42,z+.45],'#51556d');b.stick([x+.18,h+.2,z],[x+side*.44,h+.7,z-.25],.24,.032,'#89899d',5)
      }
    }
  }
  for(let i=-6;i<=6;i++){
    const x=i*2.68,z=-12.48-(Math.abs(i)<3?1.23:0)
    for(let k=0;k<3;k++){
      const h=.38+k*.92+.35*rand();b.solid('box',[x+.09*(k%2),h/2,z-1.16*k],[2.61,h,1.37],stone[(i+k+8)%4]);b.solid('box',[x,h,z-1.16*k],[2.64,.095,1.46],k===1?nickel:'#707389')
    }
  }
  for(const side of [-1,1]){
    const x=side*3.43,z=-13.52;b.solid('box',[x,.47,z],[1.62,.94,1.57],'#585b6e');b.solid('box',[x,1.65,z],[1.16,2.32,1.12],'#373d54');b.solid('box',[x,2.79,z],[1.54,.23,1.36],nickel)
    b.stick([x,2.9,z],[side*2.31,4.05,z-.27],.47,.37,'#5c627b',4);b.stick([side*2.31,4.05,z-.27],[side*1.15,4.53,z-.27],.37,.21,'#71758c',4)
    b.solid('gem',[x,2.15,z+.72],[.17,.37,.13],'#a797dc');lamps.push({x,y:2.15,z:z+.76,size:1.18,color:'#b4acfc'})
  }
  // The three instrument circles lie in different planes and have a common spindle.
  const ori:Pt=[0,2.04,-12.58]
  for(const [r,tilt,yaw,color] of [[1.81,.30,.08,'#adb6cb'],[1.52,-.53,1.09,'#9696b7'],[1.33,1.09,-.42,'#8f9fb7']] as const){
    const pt=(a:number):Pt=>{const x=Math.cos(a)*r,y=Math.sin(a)*r;return [ori[0]+x*Math.cos(yaw)+y*Math.sin(tilt)*Math.sin(yaw),ori[1]+y*Math.cos(tilt),ori[2]-x*Math.sin(yaw)+y*Math.sin(tilt)*Math.cos(yaw)]}
    for(let i=0;i<24;i++){
      const a=i*TAU/24;b.stick(pt(a),pt(a+TAU/24),.049,.049,color,4);if(i%6===0)b.solid('gem',pt(a),[.115,.11,.13],steel)
    }
  }
  b.stick([-.72,.17,-12.74],[.85,4.08,-12.44],.065,.05,steel,5);b.solid('gem',ori,[.39,.61,.37],'#aaa4df',[0,0,-.38]);lamps.push({x:0,y:ori[1],z:ori[2],color:'#b3caff',size:1.92})
  for(let i=-7;i<=7;i++){
    const x=i*1.64;b.solid('box',[x,.09,11.66+(i%2)*.12],[1.59,.25,.91],stone[(i+8)%4],[0,(rand()-.5)*.05,0]);b.solid('box',[x,.02,12.45],[1.59,.15,.64],'#52596e')
  }
}

export function forkArchitecture(route:Fork){
  const b=new Brush(),lamps:Lamp[]=[]
  if(route==='nest')nestArchitecture(b,lamps);else vaultArchitecture(b,lamps)
  buildLandmark(b,landmarkFor(route==='nest'?0:1)!)
  return {geometry:b.bake(),lamps}
}
export function forkLandscape(route:Fork){
  const {geometry,lamps}=forkArchitecture(route),tex=floorTexture(route),root=new T.Group()
  const floor=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:tex}));floor.rotation.x=-PI/2;floor.position.y=-.022
  const props=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  root.name=`fork:${route}`;root.add(floor,props)
  return {root,lamps,...atmosphere[route],update(_t:number){},dispose(){floor.geometry.dispose();floor.material.dispose();tex.dispose();geometry.dispose();props.material.dispose()}}
}
