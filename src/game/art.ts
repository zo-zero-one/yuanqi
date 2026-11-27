import * as T from 'three'
import type { Foe } from './types'
import { skate,matron,cantor,orrery } from './forkSculpt'
import { raven } from './ferryArt'
import { moth, weaver } from './broodArt'

export type Pt = [number, number, number]
export type Model = Foe | 'ranger'
export const TAU = Math.PI * 2
const colorCache = new Map<string, T.Color>()
function pigment(hex: string) {
  let c = colorCache.get(hex)
  if (!c) { c = new T.Color(hex); colorCache.set(hex, c) }
  return c
}
const vec = new T.Vector3(), pos = new T.Vector3(), scale = new T.Vector3(), quat = new T.Quaternion(), eul = new T.Euler(), matrix = new T.Matrix4()
const unit = new Map<string, Float32Array>()
function shape(name: 'rock' | 'box' | 'gem') {
  let p = unit.get(name)
  if (!p) {
    const original = name === 'box' ? new T.BoxGeometry() : name === 'gem' ? new T.OctahedronGeometry(1) : new T.IcosahedronGeometry(1)
    const g = original.index ? original.toNonIndexed() : original
    p = g.getAttribute('position').array as Float32Array; unit.set(name, p); original.dispose(); g.dispose()
  }
  return p
}

export class Brush {
  p: number[] = []; c: number[] = []
  tri(a: Pt, b: Pt, c: Pt, ink: string, light = 1) {
    this.p.push(...a, ...b, ...c); const col = pigment(ink)
    for (let i = 0; i < 3; i++) this.c.push(col.r * light, col.g * light, col.b * light)
  }
  quad(a: Pt, b: Pt, c: Pt, d: Pt, ink: string, light = 1) { this.tri(a,b,c,ink,light); this.tri(a,c,d,ink,light) }
  solid(name: 'rock' | 'box' | 'gem', at: Pt, size: Pt, ink: string, rot: Pt = [0,0,0], gain = 1) {
    const pts = shape(name), col = pigment(ink)
    matrix.compose(pos.set(...at), quat.setFromEuler(eul.set(...rot)), scale.set(...size))
    for (let i=0; i<pts.length; i+=9) {
      const k = gain * (.94 + .08 * Math.sin(i * .36 + size[1]*7))
      for (let j=i;j<i+9;j+=3) {
        vec.set(pts[j],pts[j+1],pts[j+2]).applyMatrix4(matrix); this.p.push(vec.x,vec.y,vec.z); this.c.push(col.r*k,col.g*k,col.b*k)
      }
    }
  }
  ring(at: Pt, rx: number, rz: number, thickness: number, ink: string, n=24, start=0, end=TAU) {
    const [x,y,z]=at
    for (let i=0;i<n;i++) {
      const a=start+(end-start)*i/n, b=start+(end-start)*(i+1)/n
      this.quad([x+Math.sin(a)*rx,y,z+Math.cos(a)*rz],[x+Math.sin(b)*rx,y,z+Math.cos(b)*rz],[x+Math.sin(b)*(rx-thickness),y,z+Math.cos(b)*(rz-thickness)],[x+Math.sin(a)*(rx-thickness),y,z+Math.cos(a)*(rz-thickness)],ink)
    }
  }
  stick(a: Pt,b: Pt,r: number,t: number,ink: string,n=6,gain=1) {
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]); if (d.lengthSq()<.000001) return
    d.normalize(); const u = new T.Vector3(0,0,1); if(Math.abs(d.z)>.92)u.set(1,0,0)
    u.cross(d).normalize(); const v=d.clone().cross(u)
    const cap=(p:Pt,s:number,i:number):Pt=>{const cs=s*Math.cos(i*TAU/n),sn=s*Math.sin(i*TAU/n);return [p[0]+u.x*cs+v.x*sn,p[1]+u.y*cs+v.y*sn,p[2]+u.z*cs+v.z*sn]}
    for(let i=0;i<n;i++) {
      const lo=cap(a,r,i),lo2=cap(a,r,i+1),hi=cap(b,t,i),hi2=cap(b,t,i+1)
      this.quad(lo,lo2,hi2,hi,ink,gain*(.95+.05*Math.cos(i*2))); if(t>.001)this.tri(b,hi,hi2,ink,gain); if(r>.001)this.tri(a,lo2,lo,ink,gain)
    }
  }
  form(rows: [number,number,number,number,number][], ink: string | string[], n=7, twist=0) {
    const pt=(j:number,i:number):Pt=>{const [y,rx,rz,x,z]=rows[j],a=twist+i*TAU/n; return [x+rx*Math.sin(a),y,z+rz*Math.cos(a)]}
    for(let j=0;j<rows.length-1;j++) for(let i=0;i<n;i++) this.quad(pt(j,i),pt(j,i+1),pt(j+1,i+1),pt(j+1,i),typeof ink==='string'?ink:ink[j%ink.length],.96+.06*Math.cos(i*2.4+j))
    const last=rows.length-1
    for(let i=0;i<n;i++){
      this.tri([rows[last][3],rows[last][0],rows[last][4]],pt(last,i),pt(last,i+1),typeof ink==='string'?ink:ink[ink.length-1]);this.tri([rows[0][3],rows[0][0],rows[0][4]],pt(0,i+1),pt(0,i),typeof ink==='string'?ink:ink[0])
    }
  }
  bake() {
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();return g
  }
}

const leather='#503144', iron='#303a4b', gilt='#e6a34e', hot='#ffdc76', red='#d74439', wine='#80263c', coal='#272637'
function ranger([b,l,r,arm,cape]:Brush[]) {
  b.form([[.34,.25,.22,0,-.02],[.65,.27,.21,0,0],[1.03,.32,.24,0,.04],[1.14,.21,.18,0,.04]],['#3e4754','#546369','#ddab75'])
  b.form([[.57,.28,.23,0,0],[.66,.29,.23,0,0]],leather,8);b.solid('box',[.03,.62,.23],[.12,.09,.045],gilt)
  for (const d of [-1,1]) {
    const foot=d<0?l:r, x=.145*d
    foot.stick([x,.57,0],[x*1.2,.23,.015],.13,.096,iron);foot.solid('rock',[x*1.2,.12,.055],[.135,.15,.225],leather);foot.stick([x*1.2,.21,.012],[x*1.17,.31,.006],.108,.119,'#a66844')
    b.solid('rock',[d*.25,1.06,.03],[.196,.18,.21],d<0?'#bd4a38':'#e7a14c')
    b.stick([d*.27,1.02,.06],[d*.34,.83,.21],.122,.089,leather)
  }
  b.stick([-.22,.67,-.26],[.29,1.23,-.31],.091,.11,'#68403d');for(let i=0;i<3;i++){ const x=.19+i*.077; b.stick([x,1.12,-.3],[x+.17,1.43,-.37],.015,.014,'#e6c282');b.solid('gem',[x+.15,1.40,-.36],[.041,.105,.03],'#d1d4ad',[0,0,-.42]) }
  b.form([[1.04,.34,.27,0,0],[1.18,.38,.285,0,.02],[1.27,.285,.24,0,.06]],['#b63e36',red],8,.18)
  const outer:Pt[]=[], lips:Pt[]=[], inner:Pt[]=[]
  for(let i=0;i<10;i++) {
    const a=i*TAU/10, sx=Math.sin(a), cy=Math.cos(a)
    outer.push([sx*.349,1.47+cy*.35,.005-.065*cy]);lips.push([sx*.275,1.445+cy*.255,.24+.058*cy]);inner.push([sx*.216,1.443+cy*.2,.195+.04*cy])
  }
  for(let i=0;i<10;i++){const j=(i+1)%10; b.tri([0,1.74,-.31],outer[j],outer[i],i<5?'#b33636':'#922c39');b.quad(outer[i],outer[j],lips[j],lips[i],i<5?red:'#eb5840');b.quad(lips[i],lips[j],inner[j],inner[i],i===9||i===0?'#ffae65':'#93373c');b.tri([0,1.45,.207],inner[i],inner[j],coal)}
  for(const d of [-1,1]) b.solid('gem',[d*.088,1.46,.223],[.067,.024,.029],hot,[0,0,d*.11],1.8)
  b.solid('gem',[0,1.175,.29],[.065,.095,.043],hot);b.stick([-.19,1.08,.2],[.18,.69,.206],.035,.039,'#a66644')
  for(let i=0;i<6;i++) {
    const f=(i-3)/3,h=(i-2)/3,pt=(t:number,row:number):Pt=>row===0?[t*.28,1.17,-.17-.085*(1-t*t)]:row===1?[t*.385,.83,-.32-.065*(1-t*t)]:[t*.46,.31+.1*Math.abs(t)+.065*Math.cos(t*7),-.49-.08*Math.cos(t*9)]
    cape.quad(pt(f,0),pt(h,0),pt(h,1),pt(f,1),i%2?'#ca4039':'#df4939');cape.quad(pt(f,1),pt(h,1),pt(h,2),pt(f,2),i%2?'#a92c39':'#c73538');cape.stick(pt(f,2),pt(h,2),.013,.013,'#ec9c52',4)
  }
  cape.quad([0,.91,-.405],[.083,.76,-.423],[0,.64,-.45],[-.083,.76,-.423],'#f2ab61')
  arm.stick([-.33,.83,.2],[-.16,.94,.48],.095,.071,'#b78163');arm.stick([.32,.84,.17],[.17,.90,.35],.095,.075,'#d49a69')
  arm.stick([.11,.91,.23],[.09,.99,.93],.067,.043,'#73463c');arm.solid('box',[.09,1.015,.68],[.055,.036,.56],gilt)
  for(const d of [-1,1]){const a:Pt=[.09,1,.71],k:Pt=[.09+d*.26,1.018,.67],e:Pt=[.09+d*.41,1.055,.52];arm.stick(a,k,.049,.042,gilt);arm.stick(k,e,.042,.018,hot,5,1.4);arm.stick(e,[.09,1.016,.36],.011,.01,'#ffedb0',4)}
  arm.solid('gem',[.09,1.026,.95],[.047,.043,.13],hot,[0,0,0],2)
}
function hound([b,l,r,tail]:Brush[]) {
  const fur='#343750', mid='#4b4b69', bone='#bac2c3', rune='#ff8369'
  b.solid('rock',[0,.53,-.06],[.32,.36,.65],fur);b.solid('rock',[0,.66,.31],[.36,.45,.41],mid,[.24,0,0]);b.solid('rock',[0,.8,.56],[.26,.29,.34],fur)
  b.solid('rock',[0,.71,.805],[.197,.15,.246],'#81808c');b.solid('gem',[0,.74,1.0],[.13,.083,.099],coal)
  for(const d of [-1,1]){
    b.stick([d*.185,.91,.46],[d*.263,1.23,.34],.145,.008,fur,3);b.tri([d*.204,1.14,.405],[d*.142,.937,.54],[d*.247,.95,.47],'#bc6b77')
    b.solid('gem',[d*.18,.858,.748],[.083,.043,.13],rune,[0,d*.46,d*.24],2)
    for(let k=0;k<3;k++) b.stick([d*(.19+k*.007),.8-k*.071,.39-k*.1],[d*(.37+k*.015),.73-k*.083,.125-k*.13],.099-.008*k,.005,k===0?bone:mid,3)
    for(const front of [true,false]){const leg=(d===-1)===front?l:r,z=front?.36:-.41; const top:Pt=[d*.20,.52,z], knee:Pt=[d*.255,.28,z+(front?-.08:.14)],hock:Pt=[d*.28,.12,z+(front?-.05:-.05)];leg.stick(top,knee,.139,.092,mid,5);leg.stick(knee,hock,.091,.057,fur,5);leg.solid('rock',[hock[0],.085,hock[2]+.07],[.1,.078,.154],coal)}
  }
  for(let k=0;k<4;k++)b.stick([0,.83-k*.048,.17-k*.16],[0,1-k*.06,-.01-k*.16],.101,.008,k===0?rune:'#70657e',3)
  tail.stick([0,.53,-.44],[.10,.71,-.86],.136,.102,fur);tail.stick([.10,.71,-.86],[.135,1.00,-1.04],.103,.006,'#78718a')
}
function hex([b,l,r,halo]:Brush[]) {
  b.form([[.34,.08,.08,0,0],[.65,.29,.23,0,0],[1.03,.40,.31,0,0],[1.22,.26,.22,0,0]],['#503e6b','#603e77','#9674a4'])
  for(let i=0;i<8;i++) {const a=i*TAU/8,x=Math.sin(a),z=Math.cos(a),nx=Math.sin(a+.54),nz=Math.cos(a+.54);b.tri([x*.35,.93,z*.29],[nx*.36,.93,nz*.31],[(x+nx)*.25,.16+.12*Math.cos(i*3),(z+nz)*.26],i%2?'#7f638f':'#b394ae');}
  b.solid('gem',[0,1.42,.01],[.235,.288,.212],'#d1aa9e');b.form([[1.40,.31,.27,0,0],[1.52,.34,.28,0,-.01],[1.88,.045,.045,0,-.16]],['#613d71','#956a92'],5)
  b.solid('gem',[0,1.41,.208],[.169,.068,.066],'#542e61');b.solid('gem',[0,1.43,.263],[.036,.068,.03],'#ffb1b3',[0,0,0],2)
  for(const d of [-1,1]){const arm=d<0?l:r; arm.stick([d*.26,1.11,.02],[d*.51,.80,.09],.124,.134,'#744e82');arm.stick([d*.51,.80,.09],[d*.57,1.036,.24],.105,.051,'#c99eab');arm.solid('gem',[d*.57,1.17,.25],[.075,.12,.075],'#ff8eb0',[0,0,.2],2)}
  for(let i=0;i<6;i++) {const a=i*TAU/6, n=a+.72;halo.stick([Math.cos(a)*.55,1.57+Math.sin(a)*.44,-.17],[Math.cos(n)*.55,1.57+Math.sin(n)*.44,-.17],.024,.014,'#e8b774',4);halo.solid('gem',[Math.cos(a)*.55,1.57+Math.sin(a)*.44,-.17],[.051,.076,.036],'#ffe6b2')}
}
function brute([b,l,r,arms]:Brush[]) {
  const slate='#52566b', rim='#8a8790', lava='#ff925f'
  b.solid('rock',[0,.83,0],[.59,.45,.40],slate);b.solid('rock',[0,1.39,.035],[.72,.70,.49],rim);b.solid('rock',[0,1.41,.17],[.61,.58,.39],'#646377',[.08,.25,.09]);b.solid('gem',[0,1.39,.53],[.16,.235,.082],lava,[0,0,0],1.8)
  b.solid('rock',[0,1.98,.08],[.379,.335,.332],'#959397');b.solid('box',[0,2.00,.37],[.49,.099,.08],coal);b.solid('box',[0,2.01,.417],[.328,.042,.018],hot,[0,0,0],1.8)
  for(const d of [-1,1]) { const foot=d<0?l:r;foot.solid('rock',[d*.32,.49,0],[.306,.38,.32],slate);foot.solid('rock',[d*.37,.21,.055],[.32,.227,.408],'#666579');arms.solid('rock',[d*.62,1.63,.025],[.45,.42,.47],rim,[.13,.17,d*.29]);arms.solid('rock',[d*.79,1.23,.08],[.29,.37,.31],slate);arms.solid('rock',[d*.82,.88,.165],[.36,.386,.41],'#6c6373');arms.stick([d*.70,1.48,.37],[d*.87,1.17,.31],.036,.021,lava,4,1.4);
    for(let i=0;i<3;i++)arms.stick([d*(.43+i*.14),1.84-i*.044,-.04],[d*(.55+i*.19),2.18-i*.08,-.16-i*.03],.101,.008,i===0?'#eaa984':'#b59499',4)
  }
}
export function crown(b:Brush, origin:Pt, size:number,ice:boolean) {
  for(const d of [-1,1]) {
    const polar=(x:number,y:number,z:number):Pt=>[origin[0]+d*x*size,origin[1]+y*size,origin[2]+z*size]
    const path=(coords:Pt[],rs:number[],cols:string[])=>{for(let i=1;i<coords.length;i++)b.stick(polar(...coords[i-1]),polar(...coords[i]),rs[i-1]*size,rs[i]*size,cols[i-1],6,i===coords.length-1?1.65:1.08)}
    const bark=ice?'#8f8688':'#655151', amber=ice?'#f1bc7b':'#b18661',tip=ice?'#fff1b4':'#e4bb85'
    path([[.15,0,0],[.30,.29,-.14],[.63,.47,-.32],[.91,.77,-.51],[1.12,1.13,-.66]],[.105,.095,.083,.047,.006],[bark,amber,amber,tip]);path([[.36,.32,-.16],[.42,.64,.036],[.39,.87,.12]],[.076,.043,.004],[amber,tip]);path([[.61,.46,-.30],[.79,.65,.025],[.83,.93,.13]],[.071,.042,.006],[amber,tip]);path([[.90,.76,-.50],[1.22,.86,-.46],[1.39,1.06,-.52]],[.056,.035,.002],[amber,tip]);path([[1.01,.94,-.59],[.96,1.25,-.72]],[.042,.003],[tip]);
  }
}
function stag([b,l,r,mane]:Brush[]) {
  b.solid('rock',[0,1.12,-.09],[.52,.57,.99],'#46666e',[-.08,0,.02]);b.solid('rock',[0,1.41,.47],[.47,.68,.48],'#8b9995',[-.29,.12,0]);b.stick([0,1.43,.42],[0,2.08,.91],.393,.216,'#c0b6a4',7)
  b.solid('rock',[0,2.08,.96],[.306,.334,.446],'#ddd1b4',[.105,0,0]);b.solid('rock',[0,1.98,1.275],[.23,.199,.262],'#ccc3aa');b.solid('rock',[0,1.98,1.484],[.164,.093,.099],'#473f50')
  for(const d of [-1,1]){ b.stick([d*.16,2.19,.86],[d*.53,2.39,.73],.129,.006,'#b7b6b6',4); b.solid('gem',[d*.236,2.14,1.18],[.075,.052,.10],'#ffb96e',[0,d*.45,0],2);b.stick([d*.16,2.28,1.19],[d*.28,2.27,.98],.028,.034,'#a67b53',5)
    for(const front of [true,false]){const leg=(d<0)===front?l:r,z=front?.44:-.65;const top:Pt=[d*.29,1.06,z],knee:Pt=[d*.34,.59,z+(front?.1:.25)],ankle:Pt=[d*.37,.19,z+(front?.03:-.11)];leg.stick(top,knee,front?.15:.201,.089,'#80948e');leg.stick(knee,ankle,.09,.059,'#454956');leg.stick(ankle,[d*.37,.061,ankle[2]+.064],.067,.106,'#d5af77',5)}
    for(let i=0;i<4;i++)mane.stick([d*(.20+.03*i),1.8-i*.13,.64-i*.077],[d*(.34+.025*i),1.33-i*.14,.59-i*.11],.106,.008,i%2?'#c8beaa':'#dee3d4',4)
    b.stick([d*.45,1.41,.17],[d*.47,1.22,-.43],.026,.018,'#e7bc74',4);for(let j=0;j<5;j++)b.solid('gem',[d*(.387+.04*Math.sin(j)),1.39-.05*(j%2),-.13-j*.12],[.054,.043,.061],'#d4d8bc')
  }
  for(const d of [-1,1]){
    b.quad([d*.09,1.61,.12],[d*.38,1.48,.10],[d*.48,1.27,-.32],[d*.19,1.49,-.40],'#8c5860');b.tri([d*.38,1.48,.10],[d*.48,1.27,-.32],[d*.50,1.06,-.14],'#93616a');b.stick([d*.48,1.27,-.32],[d*.50,1.06,-.14],.02,.016,'#e6c28a',4)
    b.stick([d*1.26,3.16,.36],[d*1.26,2.88,.36],.013,.012,'#d9ab7d',4);b.solid('gem',[d*1.26,2.84,.36],[.041,.089,.043],'#ffd492',[0,0,0],1.7)
  }
  b.stick([0,1.31,-.86],[0,1.66,-1.14],.186,.018,'#d2d7c7',5);crown(b,[0,2.28,.86],1.08,true);b.solid('gem',[0,2.27,1.19],[.098,.145,.048],'#ffcc74',[0,0,0],1.7);mane.solid('gem',[0,1.56,.89],[.117,.169,.085],'#ffba61')
}
// The shed crown is a floating mask with two detached tines and a trailing shard.
function frostShade([mask,left,right,trail]:Brush[]) {
  const ice='#9bdce6',edge='#e1f6fa',deep='#527c9d'
  mask.solid('gem',[0,1.05,.04],[.37,.58,.42],ice,[-.27,0,0])
  mask.solid('gem',[0,.92,.39],[.22,.21,.34],deep,[-.21,0,0])
  for(const side of [-1,1]){
    const tine=side<0?left:right
    mask.solid('gem',[side*.24,1.18,.29],[.075,.07,.12],edge)
    tine.stick([side*.19,1.43,0],[side*.57,1.77,-.18],.095,.07,ice,5)
    tine.stick([side*.57,1.77,-.18],[side*.92,2.16,-.27],.07,.008,edge,4)
    tine.stick([side*.48,1.70,-.12],[side*.44,2.03,.10],.057,.006,edge,4)
    trail.solid('gem',[side*.20,.55,-.23],[.09,.32,.11],deep,[.38,0,side*.22])
  }
  trail.solid('gem',[0,.36,-.16],[.15,.30,.14],ice)
}
export function sculpt(kind:Model) {
  const brushes=Array.from({length:kind==='ranger'||kind==='raven'?5:4},()=>new Brush());({ranger,hound,hex,brute,stag,frostShade,raven,moth,weaver,skate,matron,cantor,orrery})[kind](brushes);return brushes.map(b=>b.bake())
}
export function itemArt(kind:'arrow'|'curse'|'ember'|'heart'|'spark') {
  const b=new Brush()
  if(kind==='arrow') { b.solid('gem',[0,0,-.22],[.069,.058,.61],'#ed9f47');b.solid('gem',[0,0,.18],[.073,.065,.29],'#fff6b2',[0,0,0],1.65); for(const d of [-1,1]) b.tri([0,0,-.3],[d*.128,0,-.56],[0,0,-.48],'#ffcc76') }
  if(kind==='curse'){b.solid('rock',[0,0,0],[.164,.16,.225],'#f75278');b.solid('gem',[0,.04,.075],[.111,.122,.155],'#ffd2ad',[0,0,.28],1.65);b.solid('gem',[0,0,-.245],[.094,.087,.335],'#c44485')}
  if(kind==='ember'){b.form([[-.193,.003,.003,0,0],[-.015,.15,.131,0,0],[.092,.095,.09,.019,0],[.225,.002,.002,.042,0]],['#c37139','#ffba58','#fff0a3'],5,.5);b.stick([-.07,.02,-.024],[-.125,.144,-.028],.045,.002,'#ffdc80',4)}
  if(kind==='heart'){b.solid('rock',[-.072,.05,0],[.138,.134,.104],'#ff7390');b.solid('rock',[.073,.05,0],[.138,.134,.104],'#ff9aa2');b.stick([0,.045,0],[0,-.195,0],.157,.005,'#fc5b74',5)}
  if(kind==='spark')b.solid('gem',[0,0,0],[1,1,1],'#ffffff');return b.bake()
}
