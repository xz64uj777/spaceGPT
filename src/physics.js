// Simplified point-mass ascent with SI units, gravity, drag, propellant and staging.
export const G0 = 9.80665
export const EARTH_RADIUS = 6371000
export const GOAL_ALTITUDE = 100000
export const BOOSTER_FUEL = 1000000
export const TANK_FUEL = 720000
const BOOSTER_DRY = 180000, TANK_DRY = 26000, ORBITER_DRY = 78000
const BOOST_BURN = 8100, MAIN_BURN = 1450
const BOOST_THRUST = 25800000, MAIN_THRUST = 6800000
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export function initialState() {
  return { x:0,y:0,z:0,vx:0,vy:0,vz:0,pitch:0,throttle:1,time:0,autopilot:false,
    boosterFuel:BOOSTER_FUEL,tankFuel:TANK_FUEL,boosters:true,tank:true,ignited:false,
    airborne:false,reachedSpace:false,ended:false,crashed:false,stageEvent:null }
}
export function mass(s) {
  return ORBITER_DRY + (s.tank ? TANK_DRY+s.tankFuel : 0) + (s.boosters ? BOOSTER_DRY+s.boosterFuel : 0)
}
export function density(altitude) { return 1.225 * Math.exp(-Math.max(0, altitude)/8500) }
export function ignite(s) { if (s.ended || s.ignited) return false; s.ignited=true; return true }
// Guided ascent in the fixed launch plane. Pitch is measured from vertical.
export function guidance(s) {
  const degrees = clamp((s.y-180)/2400,0,62)
  const target = degrees*Math.PI/180
  return {pitch:clamp((target-s.pitch)/0.14,-1,1), throttle:1}
}
export function step(s, input={}, dt=1/60) {
  if (!s.ignited || s.ended || !(dt>0)) return
  s.stageEvent=null
  // Keep stack near upright until safely clear of the launch tower.
  const maxPitch = s.y<180 ? 0 : Math.PI*0.48
  const auto = s.autopilot && s.tank ? guidance(s) : null
  const pitchInput = auto ? auto.pitch : (input.pitch||0)
  s.pitch=clamp(s.pitch+pitchInput*0.28*dt,0,maxPitch)
  s.throttle=auto ? auto.throttle : clamp(s.throttle+(input.throttle||0)*0.35*dt,0,1)
  const boost=s.boosters&&s.boosterFuel>0
  const main=s.tank&&s.tankFuel>0
  const boostFraction=boost?Math.min(1,s.boosterFuel/(BOOST_BURN*dt)):0
  const mainFraction=main&&s.throttle>0?Math.min(1,s.tankFuel/(MAIN_BURN*s.throttle*dt)):0
  const thrust=BOOST_THRUST*boostFraction+MAIN_THRUST*s.throttle*mainFraction
  const accel=thrust/mass(s)
  const grav=G0*(EARTH_RADIUS/(EARTH_RADIUS+Math.max(0,s.y)))**2
  const speed=Math.hypot(s.vx,s.vy,s.vz)
  const drag=0.5*density(s.y)*0.46*80*speed/mass(s)
  const sin=Math.sin(s.pitch)
  s.vx-=drag*s.vx*dt
  s.vz+=(accel*sin-drag*s.vz)*dt
  s.vy+=(accel*Math.cos(s.pitch)-grav-drag*s.vy)*dt
  s.x+=s.vx*dt; s.y+=s.vy*dt; s.z+=s.vz*dt
  if (boost) s.boosterFuel=Math.max(0,s.boosterFuel-BOOST_BURN*dt)
  if (main) s.tankFuel=Math.max(0,s.tankFuel-MAIN_BURN*s.throttle*dt)
  if(s.boosters&&s.boosterFuel<=0){s.boosters=false;s.stageEvent='BOOSTERS JETTISONED'}
  if(s.tank&&s.tankFuel<=0&&!s.boosters){s.tank=false;s.autopilot=false;s.throttle=0;s.stageEvent='MAIN ENGINE CUTOFF / TANK SEPARATION'}
  s.time+=dt
  if(s.y>1)s.airborne=true
  if(s.y>=GOAL_ALTITUDE)s.reachedSpace=true
  if(s.y<=0){
    if(s.airborne){s.crashed=Math.abs(s.vy)>12;s.ended=true;s.stageEvent=s.crashed?'GROUND IMPACT':'TOUCHDOWN'}
    s.y=0;s.vy=0;s.vx=0;s.vz=0
  }
}
export function flightPhase(s){
  if(s.ended)return s.crashed?'FLIGHT ENDED':'TOUCHDOWN'
  if(!s.ignited)return 'PRELAUNCH'
  if(!s.tank)return 'COAST'
  if(s.reachedSpace)return 'SPACE / POWERED ASCENT'
  if(!s.boosters)return 'MAIN ENGINE ASCENT'
  if(s.y<180)return 'LIFTOFF'
  return 'BOOSTER ASCENT'
}
