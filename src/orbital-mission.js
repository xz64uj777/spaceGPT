import { EARTH_RADIUS, MU, TARGET_ORBIT, orbitalElements, setOMS, mass } from './physics.js'
const TAU=2*Math.PI, R=EARTH_RADIUS+TARGET_ORBIT, N=Math.sqrt(MU/R**3)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function startRendezvous(s){
 if(s.station||s.tank||s.ended||!s.orbitComplete||!orbitalElements(s).stable)return false
 s.station={angle:s.z/EARTH_RADIUS+8000/R,start:s.time,complete:false}
 s.orbitAssist='manual';return true
}
export function stationTelemetry(s){
 if(!s.station)return null
 const angle=s.station.angle+N*(s.time-s.station.start),d=wrap(angle-s.z/EARTH_RADIUS),r=EARTH_RADIUS+s.y
 const radial=R*Math.cos(d)-r,tangent=R*Math.sin(d)
 const radialV=-R*N*Math.sin(d)-s.vy,tangentV=R*N*Math.cos(d)-s.vz
 return {y:TARGET_ORBIT,z:angle*EARTH_RADIUS,radial,tangent,radialV,tangentV,distance:Math.hypot(radial,tangent),speed:Math.hypot(radialV,tangentV)}
}
export function selectAssist(s,mode){
 if(s.tank||s.ended||s.omsFuel<=0||!['manual','prograde','retrograde','rendezvous'].includes(mode)||mode==='rendezvous'&&(!s.station||s.station.complete))return false
 s.orbitAssist=mode
 if(mode==='rendezvous'){if(!s.omsActive)setOMS(s,true);s.throttle=0}
 else if(mode==='manual'){s.throttle=0}
 return true
}
export function orbitalControl(s,input={},dt=1/60){
 const m=s.orbitAssist||'manual'
 if(s.tank||s.ended)return input
 const station=stationTelemetry(s)
 if(station&&!s.station.complete&&station.distance<=100&&station.speed<=.5){s.station.complete=true;s.orbitAssist='manual';if(s.omsActive)setOMS(s,false);return {pitch:0,throttle:0}}
 if(m==='manual')return input
 let target=Math.atan2(s.vz,s.vy)+(m==='retrograde'?Math.PI:0)
 if(m==='rendezvous'){
  const q=stationTelemetry(s)
  if(!q||s.omsFuel<=0){s.orbitAssist='manual';s.throttle=0;return input}
  if(q.distance<=100&&q.speed<=0.5){
   s.station.complete=true;s.orbitAssist='manual';setOMS(s,false);return {pitch:0,throttle:0}
  }
  if(!s.omsActive){s.orbitAssist='manual';return input}
  // Inertial relative-position/velocity feedback, expressed in the local radial/tangent basis.
  const r=EARTH_RADIUS+s.y,d=wrap(q.z/EARTH_RADIUS-s.z/EARTH_RADIUS)
  const closing=Math.min(12,Math.max(0,q.distance-70)/45),norm=Math.max(1,q.distance)
  const ar=(q.radialV+q.radial/norm*closing)/12+MU/r**2-MU/R**2*Math.cos(d)
  const at=(q.tangentV+q.tangent/norm*closing)/12-MU/R**2*Math.sin(d)
  target=Math.atan2(at,ar)
  s.throttle=Math.abs(wrap(target-s.pitch))<.12?clamp(Math.hypot(ar,at)*mass(s)/53000,0,1):0
 }
 return {...input,pitch:clamp(wrap(target-s.pitch)/(.28*dt),-1,1),throttle:m==='rendezvous'?0:input.throttle}
}
export function safeWarp(s,requested){
 if(s.ended)return 1
 if(s.tank)return Math.min(requested,10)
 if(s.omsActive||s.orbitAssist==='rendezvous'||!orbitalElements(s).stable)return Math.min(requested,10)
 const q=stationTelemetry(s)
 if(q&&q.distance<10000&&!s.station.complete)return Math.min(requested,10)
 return requested
}
export function missionGuidance(s){
 if(s.tank||s.ended||!s.orbitComplete)return null
 if(!s.station)return 'Mission 1 complete. Start Mission 2 to rendezvous with the station.'
 const q=stationTelemetry(s)
 if(s.station.complete)return 'Rendezvous complete. Relative velocity matched. Docking is a future mission.'
 if(s.orbitAssist==='rendezvous')return 'AUTO rendezvous: matching station position and velocity. Monitor OMS fuel.'
 return 'Mission 2: close to within 100 m at 0.5 m/s or less. Use prograde/retrograde or AUTO RNDZ.'
}
