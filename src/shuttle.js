import * as THREE from 'three'
// Geometry convention: +Y is the nose, -Y is the exhaust. The stack base is y=0.
const mat=(color,roughness=.65,metalness=.15)=>new THREE.MeshStandardMaterial({color,roughness,metalness})
const white=mat(0xecebe3), dark=mat(0x242b35), orange=mat(0xbd6a32), steel=mat(0x6c7781), glass=mat(0x102b40,.18,.65)
function mesh(g,geo,material,x=0,y=0,z=0,name=''){
  const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.name=name;m.castShadow=true;m.receiveShadow=true;g.add(m);return m
}
function cyl(g,r1,r2,h,y,material,x=0,z=0,name=''){return mesh(g,new THREE.CylinderGeometry(r1,r2,h,32),material,x,y,z,name)}
function wing(g,side){
  const shape=new THREE.Shape()
  shape.moveTo(side*1.4,8);shape.lineTo(side*8.5,1.5);shape.lineTo(side*8.1,-2.4);shape.lineTo(side*1.3,-2.4);shape.closePath()
  mesh(g,new THREE.ExtrudeGeometry(shape,{depth:.35,bevelEnabled:false}),white,0,12,2.2)
}
export function createShuttle(){
  const stack=new THREE.Group();stack.name='upright-launch-stack'
  const tank=new THREE.Group();tank.name='external-tank';stack.add(tank)
  cyl(tank,4.2,4.2,34,21,orange,0,0,'tank-barrel')
  const cap=mesh(tank,new THREE.SphereGeometry(4.2,32,24),orange,0,38,0,'tank-nose');cap.scale.y=1.8
  const bottom=mesh(tank,new THREE.SphereGeometry(4.2,32,20),orange,0,4.5,0);bottom.scale.y=.8
  for(const y of [8,30])cyl(tank,4.25,4.25,.32,y,steel)
  const boosters=new THREE.Group();boosters.name='solid-boosters';stack.add(boosters)
  for(const x of [-6.1,6.1]){
    cyl(boosters,1.8,1.8,33,18.5,white,x,0,'booster-body')
    cyl(boosters,0,1.8,5,37.5,white,x,0,'booster-nose')
    cyl(boosters,1.75,2.15,2.1,1.05,dark,x,0,'booster-nozzle')
    for(const y of [6,28,32])cyl(boosters,1.83,1.83,.55,y,dark,x)
  }
  const orbiter=new THREE.Group();orbiter.name='orbiter';orbiter.position.set(0,4.1,6);stack.add(orbiter)
  const body=mesh(orbiter,new THREE.SphereGeometry(1,32,24),white,0,15,0,'orbiter-fuselage');body.scale.set(2.65,14,2.35)
  const nose=mesh(orbiter,new THREE.SphereGeometry(1,32,24),dark,0,27.5,0,'orbiter-nose');nose.scale.set(1.62,3.9,1.6)
  const belly=mesh(orbiter,new THREE.SphereGeometry(1,24,20),dark,0,13.5,-1.2,'heat-shield');belly.scale.set(2.52,12,.9)
  const cockpit=mesh(orbiter,new THREE.SphereGeometry(1,24,16),glass,0,25.7,1.13,'cockpit-windows');cockpit.scale.set(1.75,1.45,.64)
  const deck=mesh(orbiter,new THREE.BoxGeometry(3.25,12,.25),white,0,15.5,2.11,'payload-bay')
  mesh(orbiter,new THREE.BoxGeometry(.06,12.1,.06),dark,0,15.5,2.28)
  wing(orbiter,-1);wing(orbiter,1)
  const finShape=new THREE.Shape();finShape.moveTo(0,0);finShape.lineTo(0,9);finShape.lineTo(4,2);finShape.lineTo(4,0);finShape.closePath()
  const fin=mesh(orbiter,new THREE.ExtrudeGeometry(finShape,{depth:.3,bevelEnabled:false}),white,0,3,-2);fin.rotation.y=Math.PI/2
  for(const x of [-1.2,0,1.2])cyl(orbiter,.55,.9,1.9,1.4,dark,x,x===0?.45:-.3,'orbiter-engine')
  const flames=new THREE.Group();stack.add(flames);flames.name='exhaust'
  const glow=new THREE.MeshBasicMaterial({color:0xffa348,transparent:true,opacity:.72,depthWrite:false})
  const core=new THREE.MeshBasicMaterial({color:0xfff4c2,transparent:true,opacity:.92,depthWrite:false})
  const makeFlame=(x,z,y)=>{const g=new THREE.Group();g.position.set(x,y,z);flames.add(g);const outer=mesh(g,new THREE.ConeGeometry(2.1,13,20),glow,0,-6.5,0);outer.rotation.z=Math.PI;const inner=mesh(g,new THREE.ConeGeometry(.85,8,18),core,0,-4,0);inner.rotation.z=Math.PI;return g}
  const boosterFlames=[makeFlame(-6.1,0,0),makeFlame(6.1,0,0)]
  const mainFlame=makeFlame(0,6,4.3)
  flames.visible=false
  return {stack,tank,boosters,orbiter,flames,boosterFlames,mainFlame}
}
export function createPad(){
  const g=new THREE.Group()
  mesh(g,new THREE.BoxGeometry(42,2,42),mat(0x767e82),0,-1,0)
  const ring=mesh(g,new THREE.RingGeometry(12,12.4,64),new THREE.MeshBasicMaterial({color:0xd7d2b5,side:THREE.DoubleSide}),0,.04,0);ring.rotation.x=-Math.PI/2
  for(const x of [-25,-15])for(const z of [-9,-1])mesh(g,new THREE.BoxGeometry(.8,57,.8),steel,x,28,z)
  for(let y=4;y<57;y+=5){mesh(g,new THREE.BoxGeometry(10,.45,8),steel,-20,y,-5);for(const z of [-9,-1]){const diagonal=mesh(g,new THREE.BoxGeometry(.38,11,.38),steel,-20,y+2.4,z);diagonal.rotation.z=.95}}
  mesh(g,new THREE.BoxGeometry(12,1.1,2),steel,-12,30,-4)
  for(const x of [-19,19])for(const z of [-19,19]){mesh(g,new THREE.CylinderGeometry(.23,.23,4,8),steel,x,2,z);mesh(g,new THREE.SphereGeometry(.35,12,8),new THREE.MeshBasicMaterial({color:0xffda91}),x,4,z)}
  return g
}
