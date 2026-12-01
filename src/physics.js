// Planar, spherical-Earth point-mass flight. SI units; no Earth rotation or perturbations.
// y = altitude, z = accumulated surface arc, vy = radial speed, vz = tangential speed.
export const G0=9.80665, EARTH_RADIUS=6371000, MU=G0*EARTH_RADIUS**2
export const GOAL_ALTITUDE=100000, TARGET_ORBIT=400000, ORBIT_TOLERANCE=50000, SAFE_PERIAPSIS=120000
export const BOOSTER_FUEL=1000000,TANK_FUEL=720000,OMS_FUEL=4000
const BOOSTER_DRY=180000,TANK_DRY=26000,ORBITER_DRY=74000
const BOOST_BURN=8100,MAIN_BURN=1450,OMS_BURN=17
const BOOST_THRUST=25800000,MAIN_THRUST=6800000,OMS_THRUST=53000
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const wrap=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
export function initialState(){
 return {x:0,y:0,z:0,vx:0,vy:0,vz:0,pitch:0,throttle:1,time:0,autopilot:false,boosterFuel:BOOSTER_FUEL,tankFuel:TANK_FUEL,omsFuel:OMS_FUEL,boosters:true,tank:true,ignited:false,airborne:false,reachedSpace:false,ended:false,crashed:false,stageEvent:null,orbitComplete:false,orbitTime:null,omsActive:false,cutoff:false}
}
export function mass(s){return ORBITER_DRY+s.omsFuel+(s.tank?TANK_DRY+s.tankFuel:0)+(s.boosters?BOOSTER_DRY+s.boosterFuel:0)}
export function density(y){return 1.225*Math.exp(-Math.max(0,y)/8500)}
export function ignite(s){if(s.ended||s.ignited)return false;s.ignited=true;return true}
export function orbitalElements(s){
 const r=EARTH_RADIUS+s.y,vr=s.vy,vt=s.vz,h=r*vt,p=h*h/MU
 const energy=(vr*vr+vt*vt)/2-MU/r
 const eccentricity=Math.hypot(vt*vt*r/MU-1,vr*vt*r/MU)
 const periapsis=p/(1+eccentricity)-EARTH_RADIUS
 const bound=energy<0&&eccentricity<1
 const apoapsis=bound?p/(1-eccentricity)-EARTH_RADIUS:Infinity
 const period=bound?2*Math.PI*Math.sqrt((-MU/(2*energy))**3/MU):Infinity
 return {periapsis,apoapsis,eccentricity,period,bound,circularSpeed:Math.sqrt(MU/r),stable:bound&&periapsis>=SAFE_PERIAPSIS,target:bound&&periapsis>=TARGET_ORBIT-ORBIT_TOLERANCE&&apoapsis<=TARGET_ORBIT+ORBIT_TOLERANCE}
}
export function guidance(s){
 const r=EARTH_RADIUS+s.y,boost=s.boosters&&s.boosterFuel>0
 const available=((boost?BOOST_THRUST:0)+MAIN_THRUST)/mass(s)
 const effectiveGravity=MU/r**2-s.vz**2/r
 const vGoal=Math.min(3000,Math.max(-300,(TARGET_ORBIT-s.y)/60),s.time*35)
 const radial=effectiveGravity+(vGoal-s.vy)/12
 const tangential=(Math.sqrt(MU/(EARTH_RADIUS+TARGET_ORBIT))-s.vz)/12+s.vy*s.vz/r
 let target=boost?Math.acos(clamp(radial/available,-1,1)):Math.atan2(tangential,radial)
 if(s.y<180)target=0
 return {pitch:clamp(wrap(target-s.pitch)/.08,-1,1),target,throttle:boost?1:clamp(Math.hypot(radial,tangential)/available,0,1)}
}
export function setOMS(s,enabled){
 if(s.tank||s.ended||s.omsFuel<=0)return false
 s.omsActive=!!enabled;s.throttle=0;return true
}
export function step(s,input={},dt=1/60){
 if(!s.ignited||s.ended||!(dt>0))return
 s.stageEvent=null
 const auto=s.autopilot&&s.tank?guidance(s):null
 const pitchInput=auto?auto.pitch:(input.pitch||0)
 s.pitch=s.y<180?0:wrap(s.pitch+pitchInput*.28*dt)
 s.throttle=auto?auto.throttle:clamp(s.throttle+(input.throttle||0)*.35*dt,0,1)
 const boost=s.boosters&&s.boosterFuel>0,main=s.tank&&s.tankFuel>0,oms=!s.tank&&s.omsActive&&s.omsFuel>0
 const fraction=(fuel,burn)=>burn>0?Math.min(1,fuel/(burn*dt)):0
 const thrust=BOOST_THRUST*(boost?fraction(s.boosterFuel,BOOST_BURN):0)+MAIN_THRUST*s.throttle*(main?fraction(s.tankFuel,MAIN_BURN*s.throttle):0)+OMS_THRUST*s.throttle*(oms?fraction(s.omsFuel,OMS_BURN*s.throttle):0)
 const accel=thrust/mass(s),r=EARTH_RADIUS+s.y
 const drag=.5*density(s.y)*.46*80*Math.hypot(s.vy,s.vz)/mass(s)
 // Polar equations include curvature and conservation of angular momentum.
 const vr=s.vy,vt=s.vz
 s.vy+=(accel*Math.cos(s.pitch)-MU/r**2+vt*vt/r-drag*vr)*dt
 s.vz+=(accel*Math.sin(s.pitch)-vr*vt/r-drag*vt)*dt
 s.y+=s.vy*dt;s.z+=s.vz*EARTH_RADIUS/r*dt
 if(boost)s.boosterFuel=Math.max(0,s.boosterFuel-BOOST_BURN*dt)
 if(main)s.tankFuel=Math.max(0,s.tankFuel-MAIN_BURN*s.throttle*dt)
 if(oms)s.omsFuel=Math.max(0,s.omsFuel-OMS_BURN*s.throttle*dt)
 if(s.omsFuel<=0){s.omsActive=false;if(!s.tank)s.throttle=0}
 if(s.boosters&&s.boosterFuel<=0){s.boosters=false;s.stageEvent='BOOSTERS JETTISONED'}
 s.time+=dt
 if(s.y>1)s.airborne=true
 if(s.y>=GOAL_ALTITUDE)s.reachedSpace=true
 if(!s.boosters&&s.tank&&s.y>=SAFE_PERIAPSIS&&orbitalElements(s).target){
  s.orbitComplete=true;s.orbitTime=s.time;s.cutoff=true;s.tank=false;s.autopilot=false;s.throttle=0;s.stageEvent='ORBIT ESTABLISHED / MECO / TANK JETTISON'
 }else if(s.tank&&s.tankFuel<=0&&!s.boosters){
  s.tank=false;s.autopilot=false;s.throttle=0;s.cutoff=true;s.stageEvent='FUEL DEPLETED / TANK JETTISON'
 }
 if(s.y<=0){
  if(s.airborne){s.crashed=Math.abs(s.vy)>12;s.ended=true;s.stageEvent=s.crashed?'GROUND IMPACT':'TOUCHDOWN'}
  s.y=0;s.vy=0;s.vz=0;s.vx=0
 }
}
export function flightPhase(s){
 if(s.ended)return s.crashed?'FLIGHT ENDED':'TOUCHDOWN'
 if(!s.ignited)return 'PRELAUNCH'
 if(!s.tank){if(s.omsActive)return 'ORBITAL MANEUVER';return orbitalElements(s).stable?'ORBIT ESTABLISHED':'SUBORBITAL COAST'}
 if(s.reachedSpace)return 'ORBITAL INSERTION'
 if(!s.boosters)return 'MAIN ENGINE ASCENT'
 return s.y<180?'LIFTOFF':'BOOSTER ASCENT'
}
