import { Brush, type Pt } from './art'
import type { SpoilId } from './spoils'

export const trophyIds: SpoilId[] = ['plume','shell','lens','facetguard']
export const trophyMount:Record<SpoilId,[number,number,number,number]>={plume:[-.31,1.07,-.15,.46],shell:[0,.88,.23,.62],lens:[.13,1.49,.28,.36],facetguard:[.34,1.05,.01,.59]}
const brass='#b2834d',rim='#f5cd79',jade='#579a85',dark='#31474a',silver='#b6cbd9',indigo='#49445e',amethyst='#9f8ed3',ice='#c6eff5'
export function trophyShape(id:SpoilId){const b=new Brush(),gem=(p:Pt,s:Pt,c:string,rot:Pt=[0,0,0])=>b.solid('gem',p,s,c,rot)
  if(id==='plume'){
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
