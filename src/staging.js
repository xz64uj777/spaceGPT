import * as THREE from 'three'
import { EARTH_RADIUS,G0 } from './physics.js'
// Detached stages inherit the stack velocity, then coast independently.
// No collision solver here; this is ballistic visual staging.
export function createStaging(scene,ship){
 const debris=[]
 const up=new THREE.Vector3(0,1,0)
 function release(model,s,kick){
   const q=new THREE.Quaternion().setFromUnitVectors(up,new THREE.Vector3(0,Math.cos(s.pitch),Math.sin(s.pitch)))
   model.position.set(s.x,s.y,s.z);model.quaternion.copy(q)
   scene.add(model)
   debris.push({model,time:s.time,origin:model.position.clone(),velocity:new THREE.Vector3(s.vx+kick,s.vy-3,s.vz),spin:kick*.018})
 }
 function separateBoosters(s){
   for(const sign of [-1,1]){
     const part=new THREE.Group()
     for(const child of ship.boosters.children)if(Math.sign(child.position.x)===sign)part.add(child.clone(true))
     release(part,s,sign*7)
   }
 }
 function separateTank(s){release(ship.tank.clone(true),s,-3)}
 function update(s){
   for(let i=debris.length-1;i>=0;i--){
     const d=debris[i],t=Math.max(0,s.time-d.time),g=G0*(EARTH_RADIUS/(EARTH_RADIUS+Math.max(0,d.origin.y)))**2
     d.model.position.copy(d.origin).addScaledVector(d.velocity,t);d.model.position.y-=.5*g*t*t
     d.model.rotation.z=d.spin*t
     if(t>30||d.model.position.y<0){scene.remove(d.model);debris.splice(i,1)}
   }
 }
 function reset(){for(const d of debris)scene.remove(d.model);debris.length=0}
 return {separateBoosters,separateTank,update,reset}
}
