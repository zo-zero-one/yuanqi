import * as T from 'three'
import { Brush, type Pt } from './art'

export function raven([body,left,right,claws]:Brush[]) {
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
    const foot=sign*.33
    claws.stick([foot,.78,0],[foot,.20,.13],.085,.056,'#ab7956')
    for (const spread of [-1,0,1]) claws.stick([foot,.20,.13],[foot+spread*.15,.09,.47],.046,.014,'#d9b886')
  }
  for(let i=-2;i<=2;i++)body.solid('gem',[i*.13,.90,-.99],[.13,.10,.71],'#283a4d',[.17,i*.10,0])
}

export function ferryLandscape() {
  const root=new T.Group(), timber=new Brush()
  const planks=['#aaa38a','#b4ad94','#b9af94','#a89e88']
  // Keep the top below the ground decals and leave the navigable deck clear.
  for(let row=-13;row<=13;row++) {
    const seam=(row%3)*2.2
    for(const [a,b] of [[-11.6,seam],[seam,11.6]]) {
      timber.solid('box',[(a+b)/2,-.19,row*.86],[b-a-.036,.36,.84],planks[Math.abs(row+(a<0?2:0))%4])
    }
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
  const wood=new T.Mesh(timber.bake(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  const water=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshBasicMaterial({color:'#365e64'}))
  water.rotation.x=-Math.PI/2;water.position.y=-.6;root.add(water,wood)
  return {root,sky:'#50676e',mist:'#8d9d9a',lamps:[],update(_time:number){},
    dispose(){for(const mesh of [wood,water]){mesh.geometry.dispose();mesh.material.dispose()}}}
}
