import * as B from '@babylonjs/core'
import HavokPhysics from '@babylonjs/havok'
const V=(x=0,y=0,z=0)=>new B.Vector3(x,y,z)
const color=hex=>B.Color3.FromHexString(hex)
export function createShuttleModel(scene){
  const stack=new B.TransformNode('upright-launch-stack',scene)
  function group(name,parent,x=0,y=0,z=0){const g=new B.TransformNode(name,scene);g.parent=parent;g.position.set(x,y,z);return g}
  function material(name,hex,metal=0.1,rough=.55){const m=new B.PBRMaterial(name,scene);m.albedoColor=color(hex);m.metallic=metal;m.roughness=rough;return m}
  const white=material('thermal tiles','#ecebe3'),dark=material('heat shield','#242b35'),orange=material('tank insulation','#bd6a32'),steel=material('steel','#6c7781',.5),glass=material('glass','#102b40',.5,.15)
  function mesh(parent,m,mat,x=0,y=0,z=0){m.parent=parent;m.material=mat;m.position.set(x,y,z);return m}
  function cyl(parent,name,r1,r2,h,y,mat,x=0,z=0){return mesh(parent,B.MeshBuilder.CreateCylinder(name,{diameterTop:r1*2,diameterBottom:r2*2,height:h,tessellation:32},scene),mat,x,y,z)}
  function sphere(parent,name,sx,sy,sz,y,mat,x=0,z=0){const m=mesh(parent,B.MeshBuilder.CreateSphere(name,{diameter:2,segments:24},scene),mat,x,y,z);m.scaling.set(sx,sy,sz);return m}
  function box(parent,name,w,h,d,x,y,z,mat){return mesh(parent,B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene),mat,x,y,z)}
  const tank=group('external-tank',stack)
  cyl(tank,'tank-barrel',4.2,4.2,34,21,orange)
  sphere(tank,'tank-nose',4.2,7.56,4.2,38,orange)
  sphere(tank,'tank-bottom',4.2,3.36,4.2,4.5,orange)
  for(const y of [8,30])cyl(tank,'tank-band',4.25,4.25,.32,y,steel)
  const boosters=group('solid-boosters',stack)
  for(const x of [-6.1,6.1]){
    cyl(boosters,'booster-body',1.8,1.8,33,18.5,white,x)
    cyl(boosters,'booster-nose',0,1.8,5,37.5,white,x)
    cyl(boosters,'booster-nozzle',1.75,2.15,2.1,1.05,dark,x)
    for(const y of [6,28,32])cyl(boosters,'booster-band',1.83,1.83,.55,y,dark,x)
  }
  const orbiter=group('orbiter',stack,0,4.1,6)
  sphere(orbiter,'orbiter-fuselage',2.65,14,2.35,15,white)
  sphere(orbiter,'orbiter-nose',1.62,3.9,1.6,27.5,dark)
  sphere(orbiter,'heat-shield',2.52,12,.9,13.5,dark,0,-1.2)
  sphere(orbiter,'cockpit-windows',1.75,1.45,.64,25.7,glass,0,1.13)
  box(orbiter,'payload-bay',3.25,12,.25,0,15.5,2.11,white)
  for(const side of [-1,1]){
    const verts=[1.4,20,2.2,8.5,13.5,2.2,8.1,9.6,2.2,1.3,9.6,2.2].map((n,i)=>i%3===0?n*side:n)
    const m=new B.Mesh('delta-wing',scene);const data=new B.VertexData();data.positions=verts;data.indices=side===1?[0,1,2,0,2,3]:[0,2,1,0,3,2];data.normals=[];B.VertexData.ComputeNormals(verts,data.indices,data.normals);data.applyToMesh(m);m.parent=orbiter;m.material=white;white.backFaceCulling=false
  }
  const fin=box(orbiter,'vertical-tail',.35,7,4,0,7,-3.5,white);fin.rotation.x=.25
  for(const x of [-1.2,0,1.2])cyl(orbiter,'orbiter-engine',.55,.9,1.9,1.4,dark,x,x===0?.45:-.3)
  const flames=group('exhaust',stack)
  const glow=new B.StandardMaterial('flame',scene);glow.emissiveColor=color('#ff9a34');glow.diffuseColor=glow.emissiveColor;glow.alpha=.85
  const core=new B.StandardMaterial('flame-core',scene);core.emissiveColor=color('#fff1c4')
  function flame(x,z,y){const g=group('engine-exhaust',flames,x,y,z);cyl(g,'outer-flame',2.1,0,13,-6.5,glow);cyl(g,'flame-core',.85,0,8,-4,core);return g}
  const boosterFlames=[flame(-6.1,0,0),flame(6.1,0,0)],mainFlame=flame(0,6,4.3)
  flames.setEnabled(false)
  return {stack,tank,boosters,orbiter,flames,boosterFlames,mainFlame}
}
export async function createBabylonView(canvas){
  let engine,backend='WebGL'
  if(new URLSearchParams(location.search).get('webgpu')==='1'){
    try{if(await B.WebGPUEngine.IsSupportedAsync){engine=new B.WebGPUEngine(canvas,{antialias:true});await engine.initAsync();backend='WebGPU'}}catch(error){engine?.dispose();engine=undefined;console.warn('WebGPU unavailable',error)}
  }
  engine??=new B.Engine(canvas,true,{stencil:true},false)
  engine.setHardwareScalingLevel(1/Math.min(devicePixelRatio,1.5))
  const scene=new B.Scene(engine)
  scene.useRightHandedSystem=true
  const day=color('#7baed3'),night=color('#030817')
  scene.clearColor=new B.Color4(day.r,day.g,day.b,1)
  scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogColor=day.clone();scene.fogDensity=.00012
  const camera=new B.FreeCamera('tracking-camera',V(83,55,104),scene);camera.minZ=.4;camera.maxZ=900000;camera.fov=.84;scene.activeCamera=camera
  const hemi=new B.HemisphericLight('sky-light',V(0,1,0),scene);hemi.intensity=1.1;hemi.groundColor=color('#4b534c')
  const sun=new B.DirectionalLight('sunlight',V(-.4,-1,-.6),scene);sun.intensity=2.1
  scene.imageProcessingConfiguration.exposure=1.1
  const terrain=new B.StandardMaterial('terrain',scene);terrain.diffuseColor=color('#647f65');terrain.specularColor=B.Color3.Black()
  const ground=B.MeshBuilder.CreateGround('terrain',{width:160000,height:160000},scene);ground.position.y=-2.05;ground.material=terrain
  const steel=new B.StandardMaterial('launch steel',scene);steel.diffuseColor=color('#767e82')
  function box(name,w,h,d,x,y,z){const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.material=steel;return m}
  const pad=box('launch-pad',42,2,42,0,-1,0)
  for(const x of [-25,-15])for(const z of [-9,-1])box('tower-leg',.8,57,.8,x,28,z)
  for(let y=4;y<57;y+=5){box('tower-platform',10,.45,8,-20,y,-5);for(const z of [-9,-1])box('brace',.38,11,.38,-20,y+2.4,z).rotation.z=.95}
  box('access-arm',12,1.1,2,-12,30,-4)
  let physicsReady=false
  try{const havok=await HavokPhysics();physicsReady=scene.enablePhysics(V(0,-9.80665,0),new B.HavokPlugin(true,havok));if(!physicsReady)throw new Error('Havok enablePhysics returned false');new B.PhysicsAggregate(pad,B.PhysicsShapeType.BOX,{mass:0},scene)}catch(error){console.warn('Havok initialization failed',error);physicsReady=false}
  const ship=createShuttleModel(scene)
  canvas.dataset.renderer=backend;canvas.dataset.havok=physicsReady?'ready':'unavailable'
  const stars=[];for(let i=0;i<400;i++){const a=i*2.39996323,b=Math.acos(1-2*(i+.5)/400);stars.push(V(220000*Math.sin(b)*Math.cos(a),220000*Math.cos(b),220000*Math.sin(b)*Math.sin(a)))}
  const starMesh=new B.Mesh('stars',scene);starMesh.setVerticesData(B.VertexBuffer.PositionKind,stars.flatMap(v=>[v.x,v.y,v.z]));starMesh.setIndices(stars.map((_,i)=>i));const sm=new B.StandardMaterial('starlight',scene);sm.pointsCloud=true;sm.pointSize=2;sm.disableLighting=true;sm.emissiveColor=color('#e2ecff');starMesh.material=sm;starMesh.applyFog=false;starMesh.alwaysSelectAsActiveMesh=true;starMesh.setEnabled(false)
  function resize(){engine.resize();camera.fov=canvas.clientWidth/Math.max(1,canvas.clientHeight)<.8?1.01:.84}
  function sync(s,view,dt,snap){
    ship.stack.position.set(s.x,s.y,s.z);ship.stack.rotation.x=s.pitch
    ship.boosters.setEnabled(s.boosters);ship.tank.setEnabled(s.tank)
    ship.flames.setEnabled(s.ignited&&!s.ended&&(s.boosters||(s.tank&&s.throttle>.01)))
    for(const f of ship.boosterFlames){f.setEnabled(s.boosters);f.scaling.y=.9+Math.random()*.25}
    ship.mainFlame.setEnabled(s.tank&&s.throttle>.01);ship.mainFlame.scaling.y=s.throttle*(.8+Math.random()*.25)
    const k=Math.max(0,Math.min(1,(s.y-4000)/61000)),blend=k*k*(3-2*k)
    const sky=B.Color3.Lerp(day,night,blend);scene.clearColor.set(sky.r,sky.g,sky.b,1);scene.fogColor.copyFrom(sky);scene.fogDensity=.00012*(1-blend)+.000001*blend
    starMesh.position.copyFrom(ship.stack.position);starMesh.setEnabled(blend>.65)
    const direction=V(0,Math.cos(s.pitch),Math.sin(s.pitch)),target=ship.stack.position.add(direction.scale(s.tank?22:18))
    const desired=view===0?target.add(V(77,30,102)):view===1?target.subtract(direction.scale(82)).add(V(31,15,38)):target.add(V(123,18,15))
    if(snap||B.Vector3.Distance(camera.position,desired)>5000)camera.position.copyFrom(desired);else B.Vector3.LerpToRef(camera.position,desired,1-Math.exp(-5*Math.max(0,dt)),camera.position)
    camera.setTarget(target)
  }
  return {resize,sync,render:()=>scene.render(),physicsReady,backend}
}
