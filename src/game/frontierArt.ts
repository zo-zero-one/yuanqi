import type { FormBrush } from './formMotion'
import type { Effect } from './types'
import { BROODS } from './frontier'

const tau=Math.PI*2
export function paintFrontier(b:FormBrush,f:Effect,motion:boolean){
  const {x,z,size:r,frontierCue:k}=f,u=Math.min(1,f.age/f.life),fade=1-u,a=f.angle??0
  if(k==='pollen'){
    const inner=BROODS.moth.inner,rad=motion?inner+(r-inner)*Math.sqrt(u):r-.24
    b.ring(x,z,inner,'#ffd79c',fade,.025);b.ring(x,z,r,'#ff9874',fade,.035)
    for(let i=0;i<16;i++){
      const v=i*tau/16,xx=x+Math.sin(v)*rad,zz=z+Math.cos(v)*rad,y=.14+(motion?Math.sin(u*Math.PI)*(.4+(i%3)*.19):.32)
      b.mesh('petal',xx,y,zz,.32,.38,.52,v,0,.26,i%2?'#f58c83':'#ffd18c',fade);if(i%2===0)b.glow(xx,y,zz,.68,'#ffac72',fade*.48)
    }
  }else if(k==='lattice'){
    for(let i=0;i<4;i++){
      const v=a+i*tau/4,dx=Math.sin(v),dz=Math.cos(v),height=.27+(motion?Math.sin(Math.PI*u)*.50:0)
      b.shard(x+dx*r*.5,height,z+dz*r*.5,.09*fade,.13*fade,r*.53,v,0,0,'#ffc4f4')
      for(let j=1;j<=3;j++){const d=r*j/3;b.mesh('star',x+dx*d,height,z+dz*d,.12,.30,.20,v,0,0,'#fff2d4',fade)}
    }
    b.glow(x,.42,z,1.45,'#fc89d0',fade*.7)
  }
}
