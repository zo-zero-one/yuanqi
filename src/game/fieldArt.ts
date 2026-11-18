import { Brush, TAU, type Pt } from './art'
import { FIELD } from './field'
import type { ElementId } from './types'

export const KIT_INK: Record<ElementId,string>={cinder:'#ffae64',rime:'#80e8fa',arc:'#d8acff'}
const bronze='#aa805b',metal='#3c5259',pale='#d9e6d7',ice='#66cbdc',blue='#d5fcff',volt='#b884eb'
export const WHEEL_MESH={cinder:'cinderWheel',rime:'rimeWheel',arc:'arcWheel'} as const
export type BladeMesh=typeof WHEEL_MESH[ElementId]
export type SilkMesh='wake'|'crescent'|'petal'|'gate'|'star'
export type FieldShape='rimeArm'|'arcArm'|'rimeShot'|'arcShot'|'lamp'|'flame'|'guard'|'shard'|'wheelArm'|BladeMesh|SilkMesh
const polar=(a:number,r:number,y:number):Pt=>[Math.sin(a)*r,y,Math.cos(a)*r]

function moonwheel(b:Brush,element:ElementId){
  const fire=element==='cinder',frost=element==='rime',n=fire?3:frost?6:4
  const ink=KIT_INK[element],edge=fire?'#fff0b3':frost?'#efffff':'#f8edff',enamel=fire?'#be6437':frost?'#438ea6':'#8762b3'
  for(let i=0;i<36;i++){
    const a=i*TAU/36,h=(i+1)*TAU/36
    b.quad(polar(a,.30,.038),polar(h,.30,.038),polar(h,.385,.063),polar(a,.385,.063),i%3===0?edge:bronze)
    b.quad(polar(a,.385,.063),polar(h,.385,.063),polar(h,.458,0),polar(a,.458,0),i%3?enamel:ink)
    b.quad(polar(a,.458,0),polar(h,.458,0),polar(h,.30,-.038),polar(a,.30,-.038),metal)
    b.quad(polar(a,.30,-.038),polar(h,.30,-.038),polar(h,.30,.038),polar(a,.30,.038),pale)
  }
  for(let i=0;i<n;i++){
    const a=i*TAU/n,p=polar(a-.19,.392,.052),root=polar(a+.27,.41,.049),knee=polar(a+.16,.559,.073),tip=polar(a+(fire?.98:frost?.20:.69),fire?.625:frost?.645:.61,.016)
    b.tri(p,knee,tip,ink);b.tri(knee,root,tip,edge);b.tri(p,root,knee,enamel)
    if(!fire&&!frost)b.tri(polar(a+.29,.478,.051),polar(a+.45,.595,.048),polar(a+.64,.49,.051),ink)
    b.solid('gem',polar(a,.357,.07),[.043,.033,.062],edge,[0,a,0])
  }
}

function silk(b:Brush,id:SilkMesh){
  if(id==='star'){
    for(let i=0;i<8;i++){
      const a=i*TAU/8,r=i%2?.25:1,v=polar(a,r,0),u=polar(a+TAU/8,i%2?1:.25,0)
      b.tri(v,u,[0,.17,0],i%2?'#ccdae7':'#ffffff')
    }
    return
  }
  if(id==='gate'){
    const pt=(i:number,r:number):Pt=>[r*Math.cos(i*TAU/4),r*Math.sin(i*TAU/4),0]
    for(let i=0;i<4;i++)b.quad(pt(i,1),pt(i+1,1),pt(i+1,.87),pt(i,.87),i%2?'#cbdfe8':'#ffffff')
    return
  }
  const n=20
  const line=(t:number,edge:number):Pt=>{
    const bell=Math.sin(Math.PI*t)
    if(id==='wake')return [.35+.53*Math.sin(t*Math.PI*1.28)-.22*t+(.038+.22*bell)*(1-t)*edge,.055*bell,-.13-1.95*t]
    if(id==='crescent')return polar(-2.38*(1-t),.97-.19*(1-t)**2-edge*.135*bell**.8,.075*bell)
    const a=t*TAU,s=Math.sin(a*.5),width=.29*Math.sin(a)*s
    return [width*(1-.18*edge),.13*s*s,.12+(.87-.07*edge)*s*s+.035*edge]
  }
  for(let i=0;i<n;i++){
    const t=i/n,h=(i+1)/n
    for(const [lo,hi,col] of [[0,.29,'#ffffff'],[.29,1,'#a4bfd1']] as const)b.quad(line(t,lo),line(h,lo),line(h,hi),line(t,hi),col)
  }
}
export function fieldShape(id:FieldShape){
  const b=new Brush()
  if(id==='cinderWheel'||id==='rimeWheel'||id==='arcWheel')moonwheel(b,id==='cinderWheel'?'cinder':id==='rimeWheel'?'rime':'arc')
  else if(id==='wake'||id==='crescent'||id==='petal'||id==='gate'||id==='star')silk(b,id)
  else if(id==='wheelArm'){
    b.stick([-.33,.83,.2],[-.42,.91,.40],.095,.07,'#b78163');b.stick([.32,.84,.17],[.49,.97,.33],.10,.075,'#d49a69')
    b.solid('rock',[.50,.98,.36],[.093,.083,.105],metal);b.stick([.44,.94,.29],[.50,.98,.35],.091,.086,bronze,6)
  }else if(id==='rimeArm'||id==='arcArm'){
    const frost=id==='rimeArm',col=frost?ice:volt
    b.stick([-.33,.83,.2],[-.16,.94,.48],.095,.071,'#b78163');b.stick([.32,.84,.17],[.17,.90,.35],.095,.075,'#d49a69')
    b.stick([.09,.91,.14],[.09,.99,1.12],.09,.047,metal,6);b.solid('gem',[.09,1.03,.7],[.11,.09,.17],col)
    for(const d of [-1,1]){const at=(x:number,y:number,z:number):Pt=>[.09+d*x,y,z];const tip=at(frost?.56:.48,1.14,frost?.42:.51)
      b.stick(at(.03,1.02,.72),at(.31,1.04,.69),.074,.055,frost?pale:bronze);b.stick(at(.31,1.04,.69),tip,.063,.013,col);b.stick(tip,[.09,1.01,.29],.01,.01,blue,4)
      if(frost){for(let i=0;i<3;i++)b.stick(at(.21+i*.09,1.06,.69-i*.048),at(.28+i*.10,1.22+i*.045,.61-i*.065),.048,.002,blue,4)}else{b.stick(at(.09,.97,.59),at(.38,1.01,.36),.047,.032,bronze);b.stick(at(.38,1.01,.36),at(.54,1.11,.26),.035,.003,volt,4)}
    }
  }else if(id==='rimeShot'){
    b.solid('gem',[0,0,.04],[.14,.115,.57],ice);for(const d of [-1,1])b.stick([0,0,.08],[d*.14,.018,-.32],.055,.004,blue,4)
  }else if(id==='arcShot'){
    for(const d of [-1,1]){b.stick([0,0,-.5],[d*.105,.01,-.14],.027,.057,volt,4);b.stick([d*.105,.01,-.14],[0,0,.15],.055,.033,pale,4)}b.stick([0,0,.15],[0,0,.42],.055,.003,volt,4)
  }else if(id==='lamp'){
    b.form([[.02,.56,.56,0,0],[.15,.5,.5,0,0],[.22,.32,.32,0,0],[.32,.29,.29,0,0]],['#495859','#829a91','#525f5a'],8,Math.PI/8);b.stick([0,.25,0],[0,.87,0],.18,.13,metal);b.form([[.70,.16,.16,0,0],[.87,.36,.36,0,0],[.95,.32,.32,0,0]],[bronze,'#dbb47c'],8)
    for(let i=0;i<4;i++){const a=i*TAU/4; b.stick([Math.sin(a)*.25,.89,Math.cos(a)*.25],[Math.sin(a)*.27,1.33,Math.cos(a)*.27],.048,.009,bronze,4)}
  }else if(id==='flame'){
    b.form([[-.3,.02,.02,0,0],[-.10,.19,.18,0,0],[.08,.125,.13,.045,0],[.29,.068,.08,-.015,0],[.43,.001,.001,.07,0]],['#4caab0','#63e4d2','#bbffde','#f2fce4'],6)
  }else if(id==='guard'){
    const a=FIELD.guardHalfAngle;const pt=(ang:number,y:number,r:number):Pt=>[Math.sin(ang)*r,y,Math.cos(ang)*r];const n=11
    for(let i=0;i<n;i++){const x=-a+2*a*i/n,z=-a+2*a*(i+1)/n,h=1.34+.22*Math.cos((x+z)*.9);b.quad(pt(x,.39,.94),pt(z,.39,.94),pt(z,h,.98),pt(x,h,.98),i%2?'#674e43':'#927050');b.stick(pt(x,h,.98),pt(z,h,.98),.033,.033,'#ffc980',4);b.stick(pt(x,.4,.94),pt(z,.4,.94),.025,.025,bronze,4);if(i%2===1)b.stick(pt(x,.44,.97),pt(x,h,1.0),.021,.02,'#e8ab6c',4)}
    b.solid('gem',[0,.98,1.02],[.16,.30,.055],'#f9c168')
  }else b.solid('gem',[0,0,0],[1,1,1],'#ffffff')
  return b.bake()
}
