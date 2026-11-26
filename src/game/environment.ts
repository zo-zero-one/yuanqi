import * as T from 'three'
import { Brush, crown, TAU, type Pt } from './art'
import { landmarkFor } from './landmarks'
import { buildLandmark } from './landmarkArt'
import { forkLandscape } from './forkLandscape'
import type { RouteId } from './routes'

const W=60,H=48, S=20, PI=Math.PI
function rng(seed:number) { return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296} }
const palettes=[
  {bed:'#47685b',edge:'#253e42',turf:'#769276',trail:'#9b9273',shale:'#64776e',low:'#344e4e',pines:['#193e42','#24564c','#326a55','#528369'],sky:'#344e57',mist:'#72968c',bloom:'#efae67'},
  {bed:'#56556c',edge:'#302f48',turf:'#82829a',trail:'#92909a',shale:'#79798a',low:'#443f5a',pines:['#2b3147','#38465b','#4d586b','#666880'],sky:'#323045',mist:'#857c9a',bloom:'#f2a5cc'},
  {bed:'#6e9394',edge:'#34515e',turf:'#abc3b8',trail:'#cad0be',shale:'#8ea6a3',low:'#4c717c',pines:['#284755','#345f66','#68908c','#a6c0b5'],sky:'#3a5566',mist:'#8aadae',bloom:'#edce8d'}
]
const river=(z:number)=>-12.55+1.95*Math.cos(z*.18+.8)+.34*Math.sin(z*.53)
function segment(c:CanvasRenderingContext2D, a:number,b:number,x:number,z:number,color:string,w:number) {c.beginPath();c.moveTo(a,b);c.lineTo(x,z);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function paint(stage:number) {
  const p=palettes[stage],r=rng(1683+stage*23562),cn=document.createElement('canvas');cn.width=W*S;cn.height=H*S
  const c=cn.getContext('2d')!;c.scale(S,S);c.translate(W/2,H/2);c.fillStyle=p.bed;c.fillRect(-W/2,-H/2,W,H)
  function daub(x:number,z:number,rx:number,rz:number,col:string,alpha=1,a=0){c.globalAlpha=alpha;c.fillStyle=col;c.beginPath();c.ellipse(x,z,rx,rz,a,0,TAU);c.fill()}
  function wash(x:number,z:number,rad:number,col:string,alpha=1){const g=c.createRadialGradient(x,z,0,x,z,rad);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-rad,z-rad,rad*2,rad*2)}
  wash(0,.5,17,p.turf,.94);for(let i=0;i<180;i++)wash(r()*W-W/2,r()*H-H/2,1+r()*4,r()<.57?p.low:p.turf,.17+r()*.25)
  const pathX=(z:number)=>1+2*Math.sin(z*.19+.25)-z*.093
  for(let z=-22;z<22;z+=.26){const x=pathX(z);wash(x,z,1.5+.38*Math.cos(z*.33)+r()*.65,p.trail,.085);if(stage===0){wash(x-1.5,z,1.4,p.trail,.05);wash(x+z*.7+2,z,1.7,p.trail,.045)}}
  for(let i=0;i<4300;i++){
    const x=(r()-.5)*W,z=(r()-.5)*H,stone=r()>.6;daub(x,z,.06+r()*(stone?.22:.55),.026+r()*(stone?.09:.16),stone?p.trail:(r()>.5?p.low:p.turf),.07+r()*.14,-.5+r())
  }
  for(let i=0;i<800;i++){
    const z=(r()-.5)*H,x=pathX(z)+(r()-.5)*(1+r()*3.9),s=.03+r()*.14
    daub(x,z,s*1.4,s*.43,p.low,.27);daub(x-.015,z-.027,s,s*.4,p.trail,.58)
  }
  if(stage===0){
    const banks=(width:number,tint:string)=>{c.beginPath(); for(let i=0;i<=96;i++){const z=i*.5-24; const x=river(z)+width*(1+.09*Math.sin(z*.74));if(!i)c.moveTo(x,z);else c.lineTo(x,z)}for(let i=96;i>=0;i--){const z=i*.5-24;c.lineTo(river(z)-width*(1+.14*Math.cos(z*.49)),z)}c.closePath();c.fillStyle=tint;c.fill()}
    c.globalAlpha=1;banks(1.88,'#718882');banks(1.61,'#82a8a0');banks(1.41,'#528f95');banks(1.08,'#397a85');banks(.65,'#337282')
    for(let i=0;i<520;i++){const z=(r()-.5)*H;daub(river(z)+(r()-.5)*2.8,z,.028+r()*.21,.013+r()*.032,'#c6d8be',r()*.62,-.21)}
  }else{
    const z0=stage===1?-.9:-.55,stones=stage===1?38:46,rad=stage===1?7.5:9.25;c.save();c.translate(0,z0)
    for(let i=0;i<stones;i++){
      const a=TAU*i/stones+.016,e=TAU*(i+1)/stones-.028,m=(a+e)*.5,b=rad-.56-r()*.28;if(r()<.11)continue
      c.globalAlpha=.25+r()*.19;c.fillStyle=r()<.5?p.shale:p.trail;c.beginPath();c.arc(0,0,rad,a,e);c.lineTo(Math.cos(e)*b,Math.sin(e)*b);c.arc(0,0,b,e,a,true);c.closePath();c.fill();c.lineWidth=.032;c.strokeStyle=p.low;c.stroke();c.globalAlpha=.43;segment(c,Math.cos(m)*(rad-.15),Math.sin(m)*(rad-.15),Math.cos(m)*(rad-.46),Math.sin(m)*(rad-.46),p.turf,.06)
    }
    for(const rr of [2.32,2.53,5.8,rad+.25])for(let i=0;i<6;i++){const a=i*TAU/6;c.globalAlpha=.23;c.beginPath();c.arc(0,0,rr,a+.07,a+.84);c.strokeStyle=stage===1?'#d6b8a5':'#d9dfbf';c.lineWidth=.053;c.stroke()}
    for(let i=0;i<8;i++){c.save();c.rotate(i*PI/4);c.globalAlpha=.32;c.beginPath();c.moveTo(0,-2.27);c.lineTo(.17,-1.43);c.lineTo(0,-.67);c.lineTo(-.17,-1.43);c.closePath();c.strokeStyle=p.trail;c.lineWidth=.064;c.stroke();c.restore()}
    if(stage===2)for(let i=0;i<64;i++){const x=(r()-.5)*32,z=(r()-.5)*29;let a=r()*TAU;let xx=x,zz=z;for(let k=0;k<3;k++){const nx=xx+Math.sin(a)*(.4+r()),nz=zz+Math.cos(a)*(.3+r());c.globalAlpha=.29;segment(c,xx,zz,nx,nz,'#496f7c',.044);segment(c,xx+.045,zz+.035,nx+.045,nz+.035,'#d8e0d7',.043);xx=nx;zz=nz;a+=r()-.5}}
    c.restore()
  }
  for(let i=0;i<1900;i++){
    const x=(r()-.5)*W,z=(r()-.5)*H;if(stage===0&&Math.abs(x-river(z))<1.7)continue
    const grassy=r()>.45, col=grassy?p.turf:p.low;c.globalAlpha=.17+r()*.25
    for(let k=0;k<2+r()*3;k++){let xx=x+r()*.28,zz=z+r()*.2;segment(c,xx,zz,xx+.035+r()*.12,zz-.055-r()*.13,col,.025+r()*.03)}
  }
  function slab(x:number,z:number,w:number,h:number,angle:number,carve=false){
    const chips=Array.from({length:8},(_,i)=>{const a=(i+.35)*TAU/8,j=.86+.16*r();return [w*Math.cos(a)*j,h*Math.sin(a)*j]});c.save();c.translate(x,z);c.rotate(angle);c.lineJoin='round';
    for(let layer=0;layer<2;layer++){c.beginPath();for(let i=0;i<chips.length;i++){const [xx,zz]=chips[i],y=zz+(layer?0:.075);if(i)c.lineTo(xx,y);else c.moveTo(xx,y)}c.closePath();c.globalAlpha=layer?.65:.58;c.fillStyle=layer?(r()<.52?p.shale:p.trail):p.low;c.fill()}
    c.globalAlpha=.52;segment(c,chips[4][0],chips[4][1],chips[5][0],chips[5][1],p.turf,.048);if(carve){c.globalAlpha=.6;segment(c,-w*.35,0,0,-h*.4,p.low,.048);segment(c,0,-h*.4,w*.35,0,p.low,.048);segment(c,0,-h*.25,0,h*.39,p.low,.04)}c.restore()
  }
  if(stage===0){
    for(let i=0;i<42;i++){const z=-12+i*.52+r()*.21;if(i%11===6||r()<.23)continue;slab(pathX(z)+(r()-.5)*1.54,z,.29+r()*.37,.16+r()*.17,(r()-.5)*.74,i%9===0)}
    for(let i=0;i<400;i++){const x=(r()-.5)*26,z=(r()-.5)*25;if(Math.abs(x-river(z))<1.8||Math.sin(x*.81+z*.48)+Math.cos(z*.73)<.55)continue;daub(x,z,.055+r()*.075,.023+r()*.027,r()<.5?'#ce9762':'#bb9b76',.42+r()*.28,r()*PI)}
  }else if(stage===1){
    for(let sector=0;sector<5;sector++){const a=sector*TAU/5+.15,pts=[[0,4],[.63,3.62],[1.26,4.18],[1.41,5.11],[2.13,5.44]];c.save();c.rotate(a);for(let k=0;k<pts.length;k++){const [x,z]=pts[k];if(k){c.globalAlpha=.36;segment(c,pts[k-1][0],pts[k-1][1],x,z,'#c8a7b6',.034)}daub(x,z,.07,.07,'#e1bec5',.67);if(k===2)daub(x,z,.031,.116,'#ecd1cb',.78)}c.restore()}
  }
  for(let i=-9;i<=9;i+=1.55){for(const d of [-1,1]){slab(i,d*10.98,.30,.15,(r()-.5)*.36);if(stage!==0||Math.abs(d*10.98-river(i))>1.72)slab(d*10.98,i,.14,.29,(r()-.5)*.40)}}
  for(const x of [-9.96,9.96])for(const z of [-10,10]){c.save();c.translate(x,z);c.rotate(Math.atan2(z,x)+PI/2);c.globalAlpha=.40;c.strokeStyle=stage===0?'#d1b77e':p.trail;c.lineWidth=.072;c.beginPath();c.moveTo(-.57,.26);c.lineTo(0,-.33);c.lineTo(.57,.26);c.stroke();c.restore()}
  const shade=(x:number,z:number,h:number,side:number)=>{c.save();c.translate(x,z);c.rotate(-.78);c.scale(.66,1);c.globalAlpha=.14;c.fillStyle='#122933';c.beginPath();c.moveTo(-.13,.12);c.lineTo(-.16,-h*.33);for(const d of [-1,1]){if(d>0)c.lineTo(.035,-h*1.13);for(let j=0;j<3;j++){const k=d<0?j:2-j;c.lineTo(d*(.83-k*.2)*side,-h*(.3+.19*k));c.lineTo(d*(.45-k*.14)*side,-h*(.43+.19*k))}}c.lineTo(.09,.12);c.closePath();c.fill();c.restore()}
  const texture=()=>{const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t};return {shade,texture,daub}
}

export interface Lamp {x:number;y:number;z:number;size:number;color:string}
function pine(b:Brush,x:number,z:number,h:number,k:number,stage:number,r:()=>number,ghost:boolean) {
  const p=palettes[stage], ink=ghost?['#3b5259','#456068','#58757a','#688589']:p.pines,rx=h*k,sway=(r()-.5)*h*.09
  b.stick([x,0,z],[x+sway,h*.75,z],h*.052,h*.019,ghost?'#46565a':'#5a544d',5)
  for(let j=0;j<4;j++){
    const rad=rx*(1-j*.182),y=h*(.17+j*.175),t=h*(.43-j*.036),n=7,rot=r()*.55+j*.68
    const skirt:Pt[]=[],mid:Pt[]=[]
    for(let i=0;i<n;i++) {const a=i/n*TAU+rot,sz=rad*(.82+r()*.32);skirt.push([x+sway*j/4+Math.sin(a)*sz,y+h*(r()-.5)*.087,z+Math.cos(a)*sz]);mid.push([x+sway*(j+.5)/4+Math.sin(a)*sz*.60,y+t*.36+h*(r()-.5)*.023,z+Math.cos(a)*sz*.60])}
    const tip:Pt=[x+sway*(j+1)/4,y+t,z-.025*h]
    for(let i=0;i<n;i++){
      const q=(i+1)%n; b.quad(skirt[i],skirt[q],mid[q],mid[i],ink[Math.min(3,Math.floor(j*.5)+(r()>.61?1:0))],.91+r()*.16);b.tri(mid[i],mid[q],tip,ink[Math.min(3,1+Math.floor(j*.5)+(r()>.64?1:0))]);
      if(stage===2 && (j>1||i%3===1)){const a=mid[i],s=skirt[q],m:Pt=[a[0]*.48+s[0]*.52,a[1]*.48+s[1]*.52+.009,a[2]*.48+s[2]*.52];b.tri([tip[0],tip[1]+.018,tip[2]],mid[q],m,'#bbd5c9')}
    }
  }
}
function rock(b:Brush,x:number,z:number,s:number,col:string,r:()=>number,icy=false) {const a=r()*TAU,m=.65+r()*.47;b.solid('rock',[x,.1*s,z],[s,s*m,s*.76],col,[r()*.3,a,r()*.38]);if(icy&&r()>.47)b.solid('rock',[x-.04*s,s*m*.49,z-.05*s],[s*.84,s*m*.56,.72*s],'#b7c9be',[.06,a,.07])}
function plinth(b:Brush,x:number,z:number,r:number,h:number,col:string,n=7,y=0){b.stick([x,y,z],[x,y+h,z],r,r*.94,col,n)}
export function lantern(b:Brush,lamps:Lamp[],x:number,z:number,y:number,s:number,hue:string) {
  const up=(k:number)=>y+k*s
  b.form([[up(0),s*.19,s*.19,x,z],[up(.13),s*.29,s*.29,x,z],[up(.21),s*.23,s*.23,x,z],[up(.54),s*.20,s*.20,x,z],[up(.65),s*.31,s*.31,x,z],[up(.76),s*.13,s*.13,x,z]],['#51464c','#ad865c',hue,'#5b5051','#866650'],6)
  for(let j=0;j<4;j++){const a=(j+.5)*TAU/4;b.stick([x+Math.cos(a)*.21*s,up(.17),z+Math.sin(a)*.21*s],[x+Math.cos(a)*.19*s,up(.56),z+Math.sin(a)*.19*s],.023*s,.025*s,'#66504b',4)}
  lamps.push({x,y:up(.4),z,size:1.45*s,color:hue})
}
function waygate(b:Brush,lamps:Lamp[],x:number,z:number,s:number) {
  const pt=(a:number,y:number,d=0):Pt=>[x+a*s,y*s,z+d*s]
  for(const d of [-1,1]){plinth(b,x+d*1.7*s,z,.38*s,.32*s,'#748079',5);b.stick(pt(d*1.7,.22),pt(d*1.74,3.25),.19*s,.143*s,'#825d4b',7);for(const h of [.4,2.4,2.98])b.stick(pt(d*1.72,h),pt(d*1.72,h+.1),.19*s,.19*s,'#cca370',6);b.stick(pt(d*1.71,2.14),pt(d*.83,2.91),.097*s,.102*s,'#785344',5);b.stick(pt(d*1.43,2.88,.04),pt(d*1.43,2.46,.04),.016*s,.017*s,'#bc9a65',4);lantern(b,lamps,x+d*1.43*s,z+.04*s,1.89*s,.82*s,'#ffd283')}
  b.solid('box',pt(0,2.84),[3.98*s,.22*s,.29*s],'#955f4c');b.solid('box',pt(0,3.19),[4.36*s,.22*s,.42*s],'#474e50');b.solid('box',pt(0,3.33),[4.42*s,.066*s,.43*s],'#c0ab79');
  for(const d of [-1,1]){b.stick(pt(d*2.1,3.18),pt(d*2.55,3.45),.18*s,.078*s,'#54605b',4);b.stick(pt(d*2.17,3.34),pt(d*2.55,3.52),.061*s,.027*s,'#d1b982',4)}
  b.solid('box',pt(0,2.99,.215),[.69*s,.40*s,.079*s],'#514646');b.solid('gem',pt(0,3,.269),[.124*s,.128*s,.035*s],'#e5be7f');
  for(const d of [-1,1]){b.quad(pt(d*.77,2.73,.11),pt(d*1.12,2.73,.11),pt(d*1.08,1.69,.15),pt(d*.82,1.84,.18),'#a24845');b.stick(pt(d*.9,2.43,.137),pt(d*.91,2.06,.166),.029*s,.023*s,'#ebad71',4)}
}
function ruin(b:Brush,x:number,z:number,h:number,s:number,r:()=>number) {
  plinth(b,x,z,.7*s,.22,'#646174',5);plinth(b,x,z,.51*s,.18,'#a09ba7',5,.22);b.form([[.38,.43*s,.43*s,x,z],[h*.72,.38*s,.37*s,x+.07,z],[h,.32*s,.33*s,x+.13,z+.02]],['#777586','#92909b'],5,.24)
  for(const y of [.54,h*.64,h*.70])plinth(b,x+.06,z,s*.44,.072,'#b8a98c',5,y);b.solid('rock',[x+.12,h,z+.02],[.47*s,.22,.43*s],'#b4a8af',[.09,r(),.19]);b.solid('gem',[x+.06,h*.58,z+.36*s],[.058,.145,.038],'#f0bdd2')
}
export function scenery(stage:number,route:RouteId='classic') {
  if(stage===1 && route!=='classic')return forkLandscape(route)
  const p=palettes[stage],r=rng(3319+stage*3997),ground=paint(stage),b=new Brush(),lamps:Lamp[]=[],root=new T.Group()
  for(let i=0;i<210;i++){
    const x=(r()-.5)*54,z=(r()-.5)*42; if((Math.abs(x)<12.5&&z> -12.9&&z<17)||stage===0&&Math.abs(river(z)-x)<1.7||Math.abs(x)<4.9&&z< -9&&z> -15)continue
    const front=z>8; if(front && Math.abs(x)<12.9)continue
    const far=z< -17||Math.abs(x)>21,h=(2.2+r()*4.75)*(front?.78:1);pine(b,x,z,h,.23+r()*.11,stage,r,far&&stage===0);ground.shade(x,z,h,h*.27)
  }
  for(const side of [-1,1])for(let k=0;k<10;k++){const z=-12+k*2.55+r()*.9,x=side*(13.5+r()*2.8);if(stage!==0||Math.abs(x-river(z))>1.8){const h=(2.1+r()*3.7)*(z>8?.78:1);pine(b,x,z,h,.27+r()*.05,stage,r,false);ground.shade(x,z,h,h*.27)}}
  for(let i=0;i<235;i++){
    let x=(r()-.5)*40,z=(r()-.5)*31;if(Math.abs(x)<11.25&&Math.abs(z)<11.45)continue
    const v=.15+r()**2*1.72;if(Math.abs(x)<11.8&&z>8&&v>.66)continue
    rock(b,x,z,v,r()>.36?p.shale:p.low,r,stage===2);ground.daub(x+.16*v,z+.18*v,v*1.16,v*.75,p.low,.33)
  }
  if(stage===0){waygate(b,lamps,.55,-11.9,1.08)
    for(let i=0;i<56;i++){const z=-17+i*.61+(r()-.5)*.5,x=river(z)+(r()>.5?1:-1)*(1.56+r()*.31);rock(b,x,z,.13+r()*.37,r()<.5?'#83958b':'#617e7d',r)}
    const z0=.6
    for(let i=-6;i<=6;i++){const x=river(z0)+i*.32;b.solid('box',[x,.07,z0+.035*Math.cos(i)],[.304,.11,1.12+r()*.13],i%2?'#988474':'#887969',[0,.03*Math.sin(i),0])}
    for(const z of [z0-.49,z0+.51]) b.stick([river(z0)-1.92,.13,z],[river(z0)+1.92,.13,z],.058,.059,'#736457',5)
    for(let i=0;i<5;i++){const x=11.95+i*.28,z=-8.6+i*2.06;b.stick([x,0,z],[x-.08,.78,z],.12,.09,'#7e6956');if(i<4)b.stick([x-.04,.52,z],[x+.25,.58,z+2.06],.069,.08,'#8f785b')}
  }else if(stage===1){
    for(const d of [-1,1]){for(let i=0;i<4;i++)ruin(b,d*(12.2+.28*Math.sin(i*2)),-9.5+i*5.8,1.2+r()*2.3,1+r()*.38,r);ruin(b,d*2.04,-11.9,d<0?3.28:2.50,1.38,r);b.solid('rock',[d*2.2, .21,-10.95],[.67,.38,.47],p.shale,[.25,.46,.13]);}
    b.solid('box',[-1.73,3.47,-11.86],[2.27,.41,.84],'#a09da6',[.08,0,-.12]);b.solid('box',[1.82,2.64,-11.9],[1.19,.34,.8],'#8b8798',[0,.12,.07]);
    for(let i=0;i<12;i++){const a=i*TAU/12+.13,x=3.9*Math.sin(a),z=-13+1.3*Math.cos(a);ruin(b,x,z,.65+r()*.85,.62,r)}
    for(let i=0;i<8;i++){const a=i*TAU/8,n=a+.53;b.stick([Math.cos(a)*1.16,2.3+Math.sin(a)*1.16,-12.6],[Math.cos(n)*1.16,2.3+Math.sin(n)*1.16,-12.6],.063,.061,'#dbba98',5)}
    b.solid('gem',[0,2.3,-12.6],[.29,.53,.21],'#e4a7db');lamps.push({x:0,y:2.3,z:-12.6,size:2,color:'#ec9ced'})
  }else{
    for(let k=0;k<3;k++)plinth(b,0,-12.05,2.75-k*.46,.27,k===1?'#7b8b90':'#b7c4b7',8,k*.27)
    b.form([[.8,1.0,.74,0,-12.05],[1.13,.67,.53,0,-12.05],[2.63,.53,.51,0,-12.19],[2.89,.74,.49,0,-12.15]],['#83948e','#6e8a8c','#c1b99b'],6)
    crown(b,[0,2.15,-12.05],2.32,true);b.solid('gem',[0,3.61,-12.15],[.26,.48,.16],'#fbdd9c');b.solid('gem',[0,1.98,-11.55],[.17,.28,.095],'#f5d59a');lamps.push({x:0,y:3.61,z:-12.12,size:2.2,color:'#8de8cc'})
    for(const side of [-1,1])for(let i=0;i<4;i++){const x=side*(11.85+r()*.5),z=-8+i*4.8;rock(b,x,z,1.16,p.shale,r,true);for(let j=0;j<3;j++){const xx=x+(r()-.5)*.73;b.stick([xx,.18,z+r()*.2],[xx+side*(.10+r()*.33),.7+r()*1.05,z-.1],.12+r()*.09,.006,j%2?'#97c6c5':'#c5d8c5',5)}}
  }
  for(const side of [-1,1])for(const z of [-8.3,5.95]){let x=side*(stage===0&&side<0?13.9:11.72);plinth(b,x,z,.39,.46,p.shale,5);lantern(b,lamps,x,z,.46,.99,stage===1?'#fba9c0':'#ffcc81')}
  for(let i=0;i<410;i++){
    let x=(r()-.5)*31,z=(r()-.5)*27;const edge=Math.max(Math.abs(x),Math.abs(z));if((edge<9.8&&r()>.18)||stage===0&&Math.abs(x-river(z))<1.7)continue
    const big=edge>10.95,m=big?.95:.38, flower=r()<.22
    for(let j=0;j<3+r()*4;j++){const xx=x+(r()-.5)*.48,zz=z+(r()-.5)*.42,h=(.12+r()*.37)*m,w=(.036+r()*.08)*m,tip:Pt=[xx+(r()-.35)*.19,h,zz-.04-r()*.07];b.tri([xx-w,.018,zz],[xx+w,.018,zz+.035],tip,r()<.45?p.turf:p.low);if(flower&&j%2===0)b.solid('gem',tip,[.053*m,.061*m,.045*m],stage===0?'#deb77a':p.bloom)}
  }
  const site=landmarkFor(stage);if(site)buildLandmark(b,site)
  const tex=ground.texture(),gm=new T.MeshBasicMaterial({map:tex}),floor=new T.Mesh(new T.PlaneGeometry(W,H),gm);floor.rotation.x=-PI/2;floor.position.y=-.022;root.add(floor)
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});const objects=new T.Mesh(b.bake(),mat);root.add(objects)
  const backdrop=new T.Mesh(new T.PlaneGeometry(220,180),new T.MeshBasicMaterial({color:p.edge}));backdrop.rotation.x=-PI/2;backdrop.position.y=-.09;root.add(backdrop)
  let water:T.ShaderMaterial|undefined
  if(stage===0){
    const pos:number[]=[],uv:number[]=[],idx:number[]=[];for(let i=0;i<=88;i++){const z=-22+i*.5;for(const d of [-1,1]){pos.push(river(z)+d*(1.38+.09*Math.sin(z*.74)), -.012,z);uv.push(d,z)}if(i){const k=i*2;idx.push(k-2,k,k-1,k-1,k,k+1)}}const strip=new T.BufferGeometry();strip.setAttribute('position',new T.Float32BufferAttribute(pos,3));strip.setAttribute('uv',new T.Float32BufferAttribute(uv,2));strip.setIndex(idx)
    water=new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float clock;void main(){float x=v.x,z=v.y,t=clock*.56;float bend=1.4*sin(x*3.+z*.27+t*.3)+.65*sin(z*1.73-t);float wave=abs(fract(z*1.58+bend*.12-t*.21)-.5);float stroke=1.-smoothstep(.021,.054+fwidth(wave),wave);float mask=smoothstep(.27,.9,sin(x*8.+z*.8)*cos(z*1.22-t*.33));float edge=1.-smoothstep(.86,1.,abs(x));gl_FragColor=vec4(.52,.83,.79,stroke*mask*edge*.55);\n#include <colorspace_fragment>\n}`,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});root.add(new T.Mesh(strip,water))
  }
  let aurora:T.ShaderMaterial|undefined
  if(stage===2){const ar=new T.PlaneGeometry(52,6,48,1),attr=ar.attributes.position;for(let i=0;i<attr.count;i++){const x=attr.getX(i);attr.setXYZ(i,x,attr.getY(i)+4+1.2*Math.sin(x*.24),-18+1.05*Math.cos(x*.27))}ar.computeBoundingSphere();aurora=new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float clock;void main(){float x=v.x*24.;float y=v.y-.18-.10*sin(x+clock*.14);float alpha=smoothstep(-.15,.015,y)*(1.-smoothstep(.02,.73,y))*(.46+.54*pow(.5+.5*sin(x*7.8+.34*sin(x*11.)),2.));gl_FragColor=vec4(mix(vec3(.09,.67,.49),vec3(.33,.26,.66),.5+.5*sin(x*.7)),alpha*.34);\n#include <colorspace_fragment>\n}`,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});root.add(new T.Mesh(ar,aurora))}
  return {root,lamps,sky:p.sky,mist:p.mist,update(t:number){if(aurora)aurora.uniforms.clock.value=t;if(water)water.uniforms.clock.value=t},dispose(){root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}});tex.dispose()}}
}
