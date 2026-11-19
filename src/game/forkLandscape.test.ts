import { expect, test } from 'bun:test'
import { Brush } from './art'
import { forkArchitecture } from './forkLandscape'
import { buildLandmark } from './landmarkArt'
import { landmarkFor } from './landmarks'
import { LIMIT } from './types'

for(const route of ['nest','vault'] as const){
  test(`${route}: only the correct landmark enters the walkable square, even in camera projection`,()=>{
    const {geometry,lamps}=forkArchitecture(route)
    try{
      const p=geometry.getAttribute('position').array,c=geometry.getAttribute('color').array
      expect(p.length/9).toBeLessThan(11000);expect(c.length).toBe(p.length);expect(geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true)
      const base=new Brush();buildLandmark(base,landmarkFor(route==='nest'?0:1)!)
      const seam=p.length-base.p.length
      expect(p.slice(seam)).toEqual(Float32Array.from(base.p));expect(c.slice(seam)).toEqual(Float32Array.from(base.c))
      let gap=Infinity
      for(let i=0;i<seam;i+=9)for(const slope of [0,17.5/28]){
        const xs=[p[i],p[i+3],p[i+6]],zs=[0,3,6].map(k=>p[i+k+2]-slope*p[i+k+1])
        gap=Math.min(gap,Math.max(Math.min(...xs),-Math.max(...xs),Math.min(...zs),-Math.max(...zs))-LIMIT)
      }
      expect(gap).toBeGreaterThan(.1);expect(lamps.length).toBeLessThanOrEqual(4)
      expect(lamps.every(l=>Math.abs(l.x)>LIMIT||l.z<-LIMIT)).toBe(true)
    }finally{geometry.dispose()}
  })
}

test.skipIf(process.env.YUANQI_LAND_WEBGL!=='1')('WebGL2: fork routing, exact floor paint, desktop/portrait budgets and release',async()=>{
  const probe=`export {scenery} from './environment';export {GROUND_PATCHES,routeGround} from './routes';
    export {Scene,Fog,Color,HemisphereLight,DirectionalLight,OrthographicCamera,WebGLRenderer,Raycaster,Vector3} from 'three'`
  const build=await Bun.build({entrypoints:[import.meta.path],target:'browser',minify:true,plugins:[{name:'landscape-probe',setup(build){
    build.onLoad({filter:/forkLandscape\.test\.ts$/},()=>({contents:probe,loader:'ts'}))
  }}]})
  expect(build.success).toBe(true)
  const proc=Bun.spawn(['python','-c',`
import sys,json,os,pathlib
from playwright.sync_api import sync_playwright
module=sys.stdin.read(); dest=os.environ.get('YUANQI_LAND_SHOTS')
with sync_playwright() as pw:
 with pw.chromium.launch(args=['--enable-unsafe-swiftshader']) as browser:
  page=browser.new_page(viewport={'width':960,'height':540});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  page.set_content('<style>*{margin:0}canvas{display:block}</style><canvas></canvas>')
  page.evaluate("async m=>{window.api=await import('data:text/javascript;base64,'+m)}",module)
  page.evaluate('''() => {
    const {Scene,Color,Fog,WebGLRenderer,HemisphereLight,DirectionalLight}=api;
    const scene=new Scene(),r=new WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,stencil:false});
    const sun=new DirectionalLight('#ffdfda',2.18),rim=new DirectionalLight('#dbb6f4',1.26);sun.position.set(-9,15,6);rim.position.set(5,8,-13);
    scene.add(sun,rim,new HemisphereLight('#ecf4dc','#a29ba9',1.92));window.mapView={scene,r};
  }''')
  budgets=[]
  for route in ['nest','vault']:
   for w,h in [(960,540),(390,844)]:
    page.set_viewport_size({'width':w,'height':h})
    budget=page.evaluate('''([route,w,h])=>{
      const {scenery,Color,Fog,OrthographicCamera,Raycaster,Vector3,GROUND_PATCHES,routeGround}=api,{scene,r}=mapView;
      const start=performance.now(),s=scenery(1,route),bakeMs=Math.round(performance.now()-start);
      if(s.root.name!=='fork:'+route)throw Error('wrong region');scene.background=new Color(s.sky);scene.fog=new Fog(s.mist,43,65);scene.add(s.root);
      const a=w/h,span=Math.max(22.65,15.1/a),cam=new OrthographicCamera(-span*a/2,span*a/2,span/2,-span/2,.1,115);
      cam.position.set(0,28,15.65);cam.lookAt(0,0,-1.85);r.setSize(w,h);s.update(0);r.render(scene,cam);
      const calls=r.info.render.calls,tris=r.info.render.triangles,mem=r.info.memory,floor=s.root.children[0],tex=floor.material.map,cn=tex.image;
      if(calls!==2 || tris>11002 || mem.geometries!==2 || mem.textures!==1 || cn.width*cn.height>1024*768)throw Error('static GPU budget');
      const pixels=cn.getContext('2d').getImageData(0,0,cn.width,cn.height).data,ray=new Raycaster(),down=new Vector3(0,-1,0);
      const red=(x,z)=>{ray.set(new Vector3(x,2,z),down);const hit=ray.intersectObject(floor)[0],uv=tex.transformUv(hit.uv);return pixels[4*(Math.floor(uv.y*cn.height)*cn.width+Math.floor(uv.x*cn.width))]};
      for(const p of GROUND_PATCHES[route])for(let i=0;i<48;i++){
        const a=2*Math.PI*i/48,at=(radius)=>[p.x+radius*Math.sin(a),p.z+radius*Math.cos(a)],active=routeGround(route,...at(p.r-.02));
        if(active!==(route==='nest'?'resin':'glass')||routeGround(route,...at(p.r+.02))!==null)throw Error('rule/bed mismatch');
        const rim=Math.max(...[.055,.08,.104].map(inset=>red(...at(p.r-inset))));const outside=red(...at(p.r+.12));
        if(rim-outside<20)throw Error(route+' edge not visible @'+i+' rim '+rim+' / '+outside);
      }
      s.update(135);r.render(scene,cam);if(calls!==r.info.render.calls||tris!==r.info.render.triangles)throw Error('per-frame growth');
      window.release=()=>{scene.remove(s.root);s.dispose();if(mem.geometries||mem.textures)throw Error('retained GPU resources')};
      return {route,w,h,calls,tris,bakeMs};
    }''',[route,w,h]);budgets.append(budget)
    if dest:
     d=pathlib.Path(dest);d.mkdir(parents=True,exist_ok=True);page.locator('canvas').screenshot(path=str(d/f'{route}-{w}.png'))
    page.evaluate('release()')
  page.evaluate('''()=>{
    const signature=(stage,route)=>{const s=api.scenery(stage,route),floor=s.root.children[0],objects=s.root.children[1],cn=floor.material.map.image;
      const hash=arr=>{let h=2166136261;for(const v of arr)h=Math.imul(h^v,16777619);return h>>>0};
      const sig=JSON.stringify([s.sky,s.mist,s.lamps,hash(new Uint8Array(objects.geometry.attributes.position.array.buffer)),hash(cn.getContext('2d').getImageData(0,0,cn.width,cn.height).data)]);s.dispose();return sig};
    for(const stage of [0,1,2]){const baseline=signature(stage);for(const route of stage===1?['classic']:['classic','nest','vault'])if(baseline!==signature(stage,route))throw Error('legacy map changed: '+stage+':'+route)}
    mapView.r.dispose();
  }''')
  assert not errors,errors
  print(json.dumps(budgets))
`],{stdin:new Blob([Buffer.from(await build.outputs[0].arrayBuffer()).toString('base64')]),stdout:'pipe',stderr:'pipe'})
  const [out,err,code]=await Promise.all([new Response(proc.stdout).text(),new Response(proc.stderr).text(),proc.exited]);if(code)throw Error(err.slice(-3500))
  console.info(out.trim());expect(JSON.parse(out)).toHaveLength(4)
},90000)
