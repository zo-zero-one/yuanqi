import * as T from 'three'
import { Brush, type Pt } from './art'
import { boardSeam, boardWidth, deckHalfWidth, deckSurface } from './ferryDeck'
import { lantern, type Lamp } from './environment'

export function raven([body,left,right,leftClaw,rightClaw]:Brush[]) {
  body.solid('rock',[0,1.03,0],[.58,.59,.94],'#344757')
  body.solid('rock',[0,1.65,.53],[.46,.48,.48],'#29394c')
  body.stick([0,1.62,.75],[0,1.58,1.25],.26,.09,'#946c4f',6)
  body.stick([0,1.58,1.24],[0,1.43,1.28],.09,.008,'#d6ab78')
  for (const sign of [-1,1]) {
    body.solid('gem',[sign*.33,1.79,.76],[.08,.08,.09],'#ffd395')
    const wing=sign<0?left:right
    wing.solid('rock',[sign*.77,1.29,-.05],[.78,.20,.58],'#425666',[0,sign*.26,0])
    for (let i=0;i<7;i++) {
      const x=sign*(.63+i*.19), z=.37-i*.12
      const root:Pt=[x,1.34,z],tip:Pt=[x+sign*(.46+i*.075),1.12,z-.92+i*.045]
      const ridge:Pt=[x+sign*.20,1.42,z-.42]
      const edge:Pt=[x-sign*.15,1.26,z-.46]
      wing.tri(root,edge,ridge,'#51697b'); wing.tri(ridge,edge,tip,'#26394b')
      wing.tri(root,ridge,[x+sign*.23,1.26,z-.32],'#637889')
      wing.tri(ridge,tip,[x+sign*.23,1.26,z-.32],sign<0&&i>=4?'#c6bda3':'#39495c')
    }
    // Smaller overlapping coverts lift the shoulder away from the dark flight feathers.
    for (let i=0;i<5;i++) {
      const x=sign*(.45+i*.21),z=.39-i*.13
      const crown:Pt=[x,1.52-i*.03,z], ridge:Pt=[x+sign*.25,1.49-i*.03,z-.19]
      const tip:Pt=[x+sign*.54,1.34-i*.025,z-.45]
      wing.tri(crown,[x-sign*.06,1.39-i*.03,z-.23],tip,'#344957')
      wing.tri(crown,tip,ridge,i%2?'#526976':'#5c7280')
    }
    const claws=sign<0?leftClaw:rightClaw
    const foot=sign*.33
    claws.stick([foot,.78,0],[foot,.20,.13],.085,.056,'#ab7956')
    for (const spread of [-1,0,1]) claws.stick([foot,.20,.13],[foot+spread*.15,.09,.47],.046,.014,'#d9b886')
  }
  for(let i=-2;i<=2;i++)body.solid('gem',[i*.13,.90,-.99],[.13,.10,.71],'#283a4d',[.17,i*.10,0])
}

export function mooringShape(broken: boolean) {
  const b = new Brush()
  const h = broken ? .27 : 1.13
  b.stick([0,0,0],[0,h,0],.32,.29,'#694b37',8)
  b.ring([0,.14,0],.34,.34,.075,'#ab8c63',12)
  if (broken) {
    for (const x of [-.18,.08,.20]) b.stick([x,.23,0],[x+.04,.48-x*.6,.07],.08,.012,'#dfb781',4)
    b.stick([.12,.12,.14],[.9,.07,.46],.065,.05,'#d2ba85',6)
  } else {
    for (const y of [.68,.80,.92]) b.ring([0,y,0],.33,.33,.09,'#dec18e',12)
    b.stick([.28,.74,.08],[.64,.10,.35],.059,.045,'#ddc397',6)
    b.solid('box',[0,1.12,0],[.83,.13,.29],'#a78558')
  }
  return b.bake()
}

export function ferryLandscape() {
  const root=new T.Group(), timber=new Brush()
  const planks=['#938c78','#a39c86','#a59f8b','#938b77']
  // Keep the top below the ground decals and leave the navigable deck clear.
  for(let row=-13;row<=13;row++) {
    const seam=boardSeam(row)
    for(const [a,b] of [[-deckHalfWidth,seam],[seam,deckHalfWidth]]) {
      const z=row*boardWidth
      timber.solid('box',[(a+b)/2,-.19,z],[b-a-.036,.36,boardWidth-.02],planks[Math.abs(row+(a<0?2:0))%4])
      for (const x of [a+.15,b-.15]) timber.ring([x,.003,z+.19],.047,.047,.035,'#615f54',6)
    }
  }
  const lamps:Lamp[]=[]
  for(const [x,z] of [[-11.85,-5.2],[11.85,5.2]]) {
    timber.stick([x,.38,z],[x,2.40,z],.14,.10,'#534a40')
    const hook=x+Math.sign(x)*.54
    timber.stick([x,2.30,z],[hook,2.28,z],.09,.07,'#79694d')
    timber.stick([hook,2.28,z],[hook,1.93,z],.027,.027,'#80755c')
    lantern(timber,lamps,hook,z,1.14,1.05,'#f6bf78')
  }
  for(const side of [-1,1]) {
    for(let i=-2;i<=2;i++) {
      const z=i*5.2,x=side*11.8
      timber.stick([x,-.8,z],[x,.84,z],.22,.18,'#64594d')
      timber.ring([x,.65,z],.225,.225,.062,'#b6936d',10)
      if(i<2) {
        timber.stick([x,.63,z],[x,.34,z+2.6],.045,.045,'#877256')
        timber.stick([x,.34,z+2.6],[x,.63,z+5.2],.045,.045,'#877256')
      }
    }
    for(let i=0;i<40;i++){
      const x=side*(12.4+(i%3)*.33),z=-12+i*.63
      timber.stick([x,-.5,z],[x+side*.32,.3+(i%5)*.14,z+.23],.044,.01,'#a5a289',4)
    }
  }
  // A stranded skiff against the east rail, two rope coils and a split boarding ramp.
  const boat=new Brush(), center=14.4
  for(const sign of [-1,1]){
    const near:Pt=[center+sign*.99,-.20,2.7], far:Pt=[center+sign*1.12,.22,3.0]
    for(const end of [-1,1]){
      const tip:Pt=[center,.65,2.7+end*3.8]
      boat.tri(near,far,tip,'#776153')
      boat.tri(near,tip,[center,-.43,2.7],'#4c4842')
      boat.stick(far,tip,.08,.05,'#ad8e6b')
    }
  }
  for (const z of [1.1,2.7,4.2])boat.solid('box',[center,.07,z],[1.65,.11,.31],'#a18970')
  for(const x of [-11.0,11.1])for(let j=0;j<4;j++)
    boat.ring([x,.025+j*.035,-8.3],.34+j*.10,.23+j*.065,.055,'#75634d',18)
  for(let i=0;i<6;i++)boat.solid('box',[-12.4,.04,5+i*.47],[2.15,.17,.43],'#978970',[0,-.04,.06])
  const debris=new T.Mesh(boat.bake(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  const ripples=new Brush()
  for(let i=0;i<220;i++){
    const side=i%2?1:-1,x=side*(12+((i*79)%171)*.060),z=-18+((i*43)%373)*.10
    const w=.14+((i*11)%17)*.038
    ripples.quad([x-w,-.57,z],[x,-.57,z-.055],[x+w,-.57,z-.038],[x,-.57,z+.010],i%4?'#54757a':'#648387')
  }
  const river=new T.Mesh(ripples.bake(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  const wood=new T.Mesh(timber.bake(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  const water=new T.Mesh(new T.PlaneGeometry(90,90),new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 bank;
      void main(){bank=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 bank; uniform float clock;
      void main(){
        float current=sin(bank.y*.64+sin(bank.x*.87)+clock*.27);
        float shoal=exp(-abs(abs(bank.x)-13.)*.23);
        vec3 color=mix(vec3(.014,.055,.073),vec3(.054,.140,.151),shoal*(.83+current*.12));
        float crest=sin(bank.y*7.+1.4*sin(bank.x*1.15+bank.y*.49)+clock*.6);
        float glint=smoothstep(.68,.98,crest)*smoothstep(.38,.84,current);
        color+=vec3(.047,.084,.090)*glint*shoal;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }))
  const deck=deckSurface()
  water.rotation.x=-Math.PI/2;water.position.y=-.6;root.add(water,river,wood,debris,deck)
  return {root,sky:'#50676e',mist:'#8d9d9a',lamps,
    update(time:number){water.material.uniforms.clock.value=time},
    dispose(){
      deck.material.map?.dispose()
      for(const mesh of [wood,water,river,debris,deck]){mesh.geometry.dispose();mesh.material.dispose()}
    }}
}
