import { Brush, type Pt } from './art'
import type { SpoilId } from './spoils'

export const trophyIds: SpoilId[] = ['plume','shell','lens','facetguard','antler','whistle','tidehook']
export const trophyMount:Record<SpoilId,[number,number,number,number]>={tidehook:[-.36,.86,.15,.73],whistle:[.34,.85,.18,.61],plume:[-.31,1.07,-.15,.46],shell:[0,.88,.23,.62],lens:[.13,1.49,.28,.36],facetguard:[.34,1.05,.01,.59],antler:[.39,.96,.44,.52]}
const brass='#b2834d',rim='#f5cd79',jade='#579a85',dark='#31474a',silver='#b6cbd9',indigo='#49445e',amethyst='#9f8ed3',ice='#c6eff5'
function antlerBranch(b: Brush) {
  const root: Pt = [-.1,-.10,.10], joint: Pt = [.02,.22,.06], bend: Pt = [.28,.45,.02]
  b.stick(root,joint,.14,.11,'#dfc29b',8)
  b.stick(joint,bend,.11,.09,'#ead8b9',7)
  b.stick(bend,[.41,.78,-.03],.09,.015,'#e0f6ed',7)
  b.stick(joint,[-.26,.37,.08],.085,.061,'#c9dfce',6)
  b.stick([-.26,.37,.08],[-.38,.62,.07],.061,.008,'#f5ebcc',6)
  b.stick(bend,[.17,.66,.15],.055,.008,'#b3e7ea',6)
  b.solid('gem',[-.03,.12,.17],[.07,.14,.035],'#8ad8d9',[0,0,.30])
}
export function antlerShardShape() {
  const b = new Brush()
  antlerBranch(b)
  b.solid('rock',[-.10,-.09,.10],[.14,.06,.13],'#aa7956')
  return b.bake()
}
export function trophyShape(id:SpoilId){const b=new Brush(),gem=(p:Pt,s:Pt,c:string,rot:Pt=[0,0,0])=>b.solid('gem',p,s,c,rot)
  if (id === 'tidehook') {
    const curve: Pt[] = [[-.13,.54,0],[-.20,.20,0],[-.28,-.19,.02],[-.17,-.46,.06],[.10,-.53,.08],[.34,-.36,.12],[.32,-.12,.18],[.20,.03,.20]]
    for (let i=1;i<curve.length;i++)
      b.stick(curve[i-1],curve[i],i===1?.10:.09,i===curve.length-1?.012:.09,i%2?'#89b8b0':silver,8)
    const eye=(a:number):Pt=>[-.10+.17*Math.cos(a),.65+.13*Math.sin(a),.03]
    for(let i=0;i<12;i++) b.stick(eye(i*Math.PI/6),eye((i+1)*Math.PI/6),.038,.038,brass,7)
    for(let i=0;i<4;i++) b.stick([-.22+i*.008,.23+i*.06,.06],[-.07+i*.008,.27+i*.06,.09],.038,.031,rim,6)
    b.stick([-.23,.31,.05],[-.43,-.05,.10],.036,.022,'#b98954',6)
    gem([-.44,-.10,.12],[.08,.11,.055],jade)
  } else if (id === 'whistle') {
    b.stick([-.22,-.44,0],[.22,.48,.04],.15,.10,'#ddbe98',9)
    b.stick([-.16,-.30,0],[-.12,-.21,0],.173,.17,brass,9)
    for(let j=0;j<2;j++) gem([-.09+.08*j,-.15+.17*j,.13],[.053,.061,.019],dark)
    b.solid('box',[.085,.24,.135],[.115,.11,.019],'#534335',[0,0,-.43])
    const ring=(angle:number):Pt=>[.25+.082*Math.cos(angle),.3+.082*Math.sin(angle),.08]
    for(let j=0;j<10;j++) b.stick(ring(j*Math.PI/5),ring((j+1)*Math.PI/5),.022,.022,brass,5)
    b.stick([.30,.25,.08],[.43,.12,.06],.032,.033,'#8a6c4c')
    const root:Pt=[.43,.13,.06],spine:Pt=[.46,-.13,.105],edge:Pt=[.55,-.12,.07],notch:Pt=[.43,-.28,.08]
    b.tri(root,spine,edge,'#677079'); b.tri(root,[.36,-.10,.06],spine,'#39444d')
    b.tri(spine,notch,edge,'#56616a');b.tri(spine,[.36,-.10,.06],notch,'#414a53')
    b.tri(notch,[.52,-.21,.07],[.40,-.40,.07],'#c4c0af')
  } else if (id === 'antler') {
    const loop = (n: number): Pt => {
      const a = n * Math.PI / 8
      return [.30 * Math.cos(a), -.35 + .26 * Math.sin(a), .04]
    }
    for (let n = 0; n < 16; n++) b.stick(loop(n),loop(n+1),.066,.066,n%4===0?rim:brass,6)
    b.solid('rock',[0,-.16,.07],[.27,.15,.13],'#683e2f')
    b.stick([-.20,-.19,.21],[.16,-.16,.20],.045,.05,rim)
    for (const x of [-.14,.14]) gem([x,-.12,.20],[.04,.05,.03],rim)
    antlerBranch(b)
  } else if(id==='plume'){
    for(let j=-1;j<=1;j++){const o=j*.29,tip:Pt=[j*.53,.81-Math.abs(j)*.18,.02],root:Pt=[o*.14,-.45,.08],rib:Pt=[o,.12,.21];b.tri(root,[o-.16,.14,.08],tip,jade);b.tri(root,tip,[o+.16,.20,.09],j===0?'#ca9860':brass);b.tri(root,rib,tip,rim);b.stick(root,tip,.021,.006,dark,5);for(let k=0;k<3;k++)gem([o*.75,.15+k*.1,.18],[.057,.10,.019],k===1?rim:jade,[0,0,-j*.22])}
    gem([0,-.27,.18],[.28,.24,.14],brass);gem([0,-.26,.28],[.16,.14,.07],jade);b.stick([-.24,-.27,.06],[.25,-.26,.07],.055,.055,rim)
  }else if(id==='shell'){
    b.form([[-.61,.15,.08,0,0],[-.30,.40,.17,0,0],[.20,.53,.23,0,0],[.53,.29,.15,0,0]],['#666247',jade,dark],7);for(let k=0;k<7;k++){const a=k*Math.PI/3,r=k===6?0:.32,x=Math.sin(a)*r,y=Math.cos(a)*r,pt=(rad:number,j:number,z:number):Pt=>[x+Math.sin(j*Math.PI/3)*rad,y+Math.cos(j*Math.PI/3)*rad,z];for(let j=0;j<6;j++){b.quad(pt(.205,j,.185),pt(.205,j+1,.185),pt(.145,j+1,.258),pt(.145,j,.258),j%2?rim:brass);b.tri(pt(.145,j,.258),pt(.145,j+1,.258),[x,y,.31],k===6?'#e9b45c':j%2?jade:'#73b4a1')}}
  }else if(id==='lens'){
    for(const d of [-1,1]){const x=d*.31;for(let i=0;i<12;i++){const p=(j:number):Pt=>[x+Math.cos(j*Math.PI/6)*.31,.06+Math.sin(j*Math.PI/6)*.27,.12];b.stick(p(i),p(i+1),.066,.061,i%3?brass:silver,6)}gem([x,.06,.13],[.254,.242,.092],d<0?ice:amethyst);b.stick([x+d*.28,.08,.08],[x+d*.18,-.08,-.48],.042,.032,indigo,5)}b.stick([-.12,.12,.17],[.12,.12,.17],.047,.047,silver,6);gem([.40,.17,.21],[.077,.09,.042],'#e9f6fc')
  }else{
    b.solid('rock',[0,-.04,0],[.50,.34,.35],indigo);for(let i=0;i<5;i++){const a=(i-2)*.48,x=Math.sin(a)*.38,h=.54-Math.abs(i-2)*.074;gem([x,.17+Math.cos(a)*.13,.16],[.17,h,.16],i%2?amethyst:silver,[.25,0,-a*.46]);gem([x,.18,.27],[.12,.18,.08],i%2?'#7f70ad':ice)}b.stick([-.36,-.15,.22],[.33,-.18,.22],.07,.09,brass,5)
  }return b.bake()
}
