import type { Brush, Pt } from './art'

export function moth([body,left,right,bell]:Brush[]) {
  body.solid('rock',[0,1.02,.01],[.23,.24,.48],'#343148');body.solid('rock',[0,1.12,.38],[.24,.22,.23],'#faf0bf')
  for(const d of [-1,1]){
    const w=d<0?left:right,point=(x:number,y:number,z:number):Pt=>[d*x,y,z]
    const root=point(.12,1.07,.02),rim=point(1.54,1.56,.60),notch=point(1.17,1.31,-.14),tail=point(.96,1.05,-1.05),eye=point(.86,1.32,.19)
    w.tri(root,rim,eye,'#ffcf76');w.tri(eye,rim,notch,'#bd4b50');w.tri(root,eye,notch,'#f38453');w.tri(root,notch,tail,'#a44764');w.tri(root,tail,point(.42,1.03,-.49),'#f4b964')
    for(const p of [rim,notch,tail]) w.stick(root,p,.041,.012,'#55344a',4)
    w.solid('gem',eye,[.20,.052,.21],'#432f47');w.solid('gem',point(.86,1.37,.19),[.095,.038,.10],'#fff8ae')
    body.solid('gem',point(.14,1.13,.57),[.064,.056,.047],'#a33e56');body.stick(point(.13,1.28,.44),point(.38,1.55,.68),.034,.009,'#ffc27a',4)
  }
  bell.form([[.45,.07,.06,0,-.22],[.54,.24,.22,0,-.21],[.78,.16,.16,0,-.17],[.88,.06,.06,0,-.15]],['#ffed9e','#b6684f','#f3bb65']);bell.solid('gem',[0,.43,-.22],[.083,.12,.085],'#fff4ab')
}

export function weaver([body,left,right,shuttle]:Brush[]) {
  body.form([[.19,.11,.12,0,-.02],[.41,.48,.30,0,0],[1.09,.32,.24,0,0],[1.42,.46,.29,0,0]],['#51395e','#594563','#a79eae'],4,Math.PI/4)
  body.solid('gem',[0,1.59,.02],[.25,.33,.22],'#3b3856');body.solid('gem',[0,1.59,.23],[.075,.13,.035],'#ffe9ce',[0,0,0],1.7)
  for(const d of [-1,1]){
    const w=d<0?left:right,pt=(x:number,y:number,z=0):Pt=>[x*d,y,z]
    w.stick(pt(.30,.87),pt(.72,1.12),.12,.09,'#997389',5);w.stick(pt(.72,1.12),pt(.84,1.72),.083,.035,'#ecd2a3',5)
    w.stick(pt(.51,1.19,-.11),pt(.82,2.30,-.16),.058,.018,'#c099a7',5);w.stick(pt(.82,2.30,-.16),pt(.39,2.05,-.16),.046,.014,'#f2c488',4)
    for(let j=0;j<3;j++)w.stick(pt(.42+j*.13,2.05+j*.076,-.16),pt(.31+j*.14,1.24,-.11),.014,.012,'#f7b9f1',4)
    body.tri(pt(.32,1.15,.19),pt(.10,1.04,.29),pt(.38,.21,.27),'#c584a3')
  }
  shuttle.solid('gem',[0,1.94,.29],[.34,.115,.14],'#f1a2db');shuttle.solid('gem',[0,1.95,.39],[.13,.065,.07],'#fff0cf')
}
