import * as THREE from 'three'
import { createShuttle, createPad } from './shuttle.js'
import { initialState, step, ignite, flightPhase, BOOSTER_FUEL, TANK_FUEL, GOAL_ALTITUDE, TARGET_ORBIT, OMS_FUEL, orbitalElements, setOMS, mass } from './physics.js'
import { createFlightMap, guidanceText } from './flight-map.js'
import { createPlanetView } from './planet-view.js'
import { createStaging } from './staging.js'
import { createOrbitState, orbitOffset, bindCameraGestures } from './camera-orbit.js'
import { startRendezvous, stationTelemetry, selectAssist, orbitalControl, safeWarp, missionGuidance } from './orbital-mission.js'
import './style.css'
const $=id=>document.getElementById(id)
const canvas=$('scene')
const orbit=createOrbitState(), cameraGestures=bindCameraGestures(canvas,orbit,()=>{$('camera-hint').classList.add('used')})
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
renderer.outputColorSpace=THREE.SRGBColorSpace
renderer.toneMapping=THREE.ACESFilmicToneMapping
renderer.toneMappingExposure=1.15
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(48,1,.4,900000)
const day=new THREE.Color(0x7baed3), night=new THREE.Color(0x030817)
scene.background=day.clone()
scene.fog=new THREE.FogExp2(day,0.00012)
scene.add(new THREE.HemisphereLight(0xe3f3ff,0x4b534c,2.2))
const sun=new THREE.DirectionalLight(0xfff2d9,3.3);sun.position.set(120,240,180);scene.add(sun)
const pad=createPad();scene.add(pad)
const ground=new THREE.Mesh(new THREE.PlaneGeometry(160000,160000),new THREE.MeshStandardMaterial({color:0x647f65,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-2.05;scene.add(ground)
const road=new THREE.Mesh(new THREE.PlaneGeometry(12,2200),new THREE.MeshStandardMaterial({color:0x7a8183}));road.rotation.x=-Math.PI/2;road.position.set(0,-2,1120);scene.add(road)
const sea=new THREE.Mesh(new THREE.PlaneGeometry(100000,160000),new THREE.MeshStandardMaterial({color:0x286585,roughness:.58}));sea.rotation.x=-Math.PI/2;sea.position.set(61000,-1.98,0);scene.add(sea)
const starsGeo=new THREE.BufferGeometry(), starPositions=[]
for(let i=0;i<1700;i++){const a=i*2.39996323,b=Math.acos(1-2*(i+.5)/1700);starPositions.push(220000*Math.sin(b)*Math.cos(a),220000*Math.cos(b),220000*Math.sin(b)*Math.sin(a))}
starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3))
const stars=new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0xe2ecff,size:110,transparent:true,opacity:0,depthWrite:false,fog:false}));scene.add(stars)
const ship=createShuttle();scene.add(ship.stack)
const stationModel=new THREE.Group();stationModel.visible=false;scene.add(stationModel)
const stationBody=new THREE.Mesh(new THREE.BoxGeometry(12,5,5),new THREE.MeshStandardMaterial({color:0xd7e4ef,metalness:.65,roughness:.4}));stationModel.add(stationBody)
const truss=new THREE.Mesh(new THREE.BoxGeometry(4,3,70),new THREE.MeshStandardMaterial({color:0xbcc9d5}));stationModel.add(truss)
for(const z of [-31,-15,15,31])for(const x of [-13,13]){const panel=new THREE.Mesh(new THREE.BoxGeometry(22,.35,8),new THREE.MeshStandardMaterial({color:0x244c92,metalness:.35,roughness:.5,emissive:0x07132c}));panel.position.set(x,0,z);stationModel.add(panel)}
const staging=createStaging(scene,ship), planetView=createPlanetView(), flightMap=createFlightMap($('earth-map'))
let trajectory=true, hudVisible=true, lastMapDraw=0, lastPlanetReadout=0
function setView(next){
 view=next;cameraGestures.reset()
 const earth=view===3
 orbit.minZoom=earth?.12:.35;orbit.maxZoom=earth?12:6;orbit.lockRotation=earth
 $('earth-fit').hidden=!earth
 $('sim').classList.toggle('planet-mode',earth)
 $('camera').textContent=['CAM: TRACK','CAM: CHASE','CAM: SIDE','CAM: EARTH SIDE'][view]
 $('map-toggle').textContent=earth?'SHUTTLE':'EARTH'
 $('map-toggle').setAttribute('aria-pressed',String(earth))
 $('trajectory-toggle').hidden=!earth
 $('map-legend').hidden=!earth
}
$('map-toggle').addEventListener('click',()=>setView(view===3?0:3))
function setTrajectory(next){
 trajectory=next
 for(const id of ['trajectory-toggle','diagram-trajectory']){const b=$(id);b.textContent=trajectory?'PATH ON':'PATH OFF';b.setAttribute('aria-pressed',String(trajectory))}
 if(!$('map-panel').hidden)flightMap.draw(state,trajectory)
}
$('trajectory-toggle').addEventListener('click',()=>setTrajectory(!trajectory))
$('diagram-trajectory').addEventListener('click',()=>setTrajectory(!trajectory))
function setDiagram(open){$('map-panel').hidden=!open;$('diagram-toggle').setAttribute('aria-expanded',String(open));if(open)flightMap.draw(state,trajectory)}
$('diagram-toggle').addEventListener('click',()=>setDiagram($('map-panel').hidden))
$('map-close').addEventListener('click',()=>setDiagram(false))
$('earth-fit').addEventListener('click',()=>cameraGestures.reset())
$('hud-toggle').addEventListener('click',()=>{hudVisible=!hudVisible;$('sim').classList.toggle('clean-view',!hudVisible);$('hud-toggle').textContent=hudVisible?'HUD ON':'HUD OFF';$('hud-toggle').setAttribute('aria-pressed',String(hudVisible))})
let state=initialState(), paused=false, warp=1, view=0, last=performance.now(), accumulator=0
const held=new Set(), keymap={KeyW:'left',ArrowUp:'left',KeyS:'right',ArrowDown:'right',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'more',ShiftRight:'more',ControlLeft:'less',ControlRight:'less'}
const axis=(pos,neg)=>Number(held.has(pos))-Number(held.has(neg))
const up=new THREE.Vector3(0,1,0), direction=new THREE.Vector3(), target=new THREE.Vector3(), desired=new THREE.Vector3(), lastShipPosition=new THREE.Vector3(), cameraDelta=new THREE.Vector3()
let noticeUntil=0
function notify(s){$('notice').textContent=s;$('notice').classList.add('visible');noticeUntil=performance.now()+3500}
function toggleAuto(){if(state.ended||!state.tank)return;state.autopilot=!state.autopilot;held.clear();notify(state.autopilot?'AUTOPILOT ENGAGED — GUIDED ASCENT':'MANUAL CONTROL');hud()}
function launch(){if(ignite(state)){notify('IGNITION CONFIRMED — HOLD VERTICAL UNTIL CLEAR');$('ignite').disabled=true}}
function reset(){cameraGestures.reset();staging.reset();planetView.reset();flightMap.reset();state=initialState();paused=false;warp=1;accumulator=0;held.clear();$('throttle').value='100';$('pause').textContent='PAUSE';$('warp').textContent='1×';$('ignite').disabled=false;camera.position.set(83,55,104);syncVisual(0,true);hud()}
function togglePause(){paused=!paused;$('pause').textContent=paused?'RESUME':'PAUSE';accumulator=0;held.clear()}
function toggleCamera(){setView((view+1)%4)}
$('oms').addEventListener('click',()=>{if(state.orbitAssist==='rendezvous')selectAssist(state,'manual');if(setOMS(state,!state.omsActive))notify(state.omsActive?'OMS ARMED — SET PITCH AND THROTTLE':'OMS OFF — COASTING')});$('auto').addEventListener('click',toggleAuto);$('ignite').addEventListener('click',launch);$('reset').addEventListener('click',reset);$('pause').addEventListener('click',togglePause);$('camera').addEventListener('click',toggleCamera)
$('warp').addEventListener('click',()=>{const options=[1,4,10,25,50,100].filter(x=>safeWarp(state,x)===x);warp=options[(options.indexOf(warp)+1)%options.length];$('warp').textContent=warp+'×'})
$('mission-next').addEventListener('click',()=>{if(startRendezvous(state)){warp=1;paused=false;$('pause').textContent='PAUSE';notify('MISSION 2 — STATION RENDEZVOUS');hud()}})
for(const b of document.querySelectorAll('[data-assist]'))b.addEventListener('click',()=>{if(selectAssist(state,b.dataset.assist)){held.clear();warp=1;notify(b.dataset.assist==='rendezvous'?'RENDEZVOUS AUTOPILOT ENGAGED':b.dataset.assist.toUpperCase()+' ATTITUDE');hud()}})

$('throttle').addEventListener('input',e=>{if(!state.autopilot&&state.orbitAssist!=='rendezvous'&&(state.tank||state.omsActive))state.throttle=Number(e.target.value)/100})
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;if(keymap[e.code]){e.preventDefault();held.add(keymap[e.code])}if(e.repeat)return;if(e.code==='Space'){e.preventDefault();launch()}if(e.code==='KeyC')toggleCamera();if(e.code==='KeyP')toggleAuto();if(e.code==='Escape')togglePause()})
window.addEventListener('keyup',e=>{if(keymap[e.code])held.delete(keymap[e.code])})
window.addEventListener('blur',()=>held.clear())
document.addEventListener('visibilitychange',()=>{if(document.hidden){held.clear();if(state.ignited&&!paused)togglePause()}})
for(const button of document.querySelectorAll('[data-hold]')){
  const action=button.dataset.hold
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);held.add(action);button.classList.add('pressed')})
  const release=()=>{held.delete(action);button.classList.remove('pressed')}
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release)
}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.fov=camera.aspect<.8?58:48;camera.updateProjectionMatrix()}
window.addEventListener('resize',resize);resize()
function syncVisual(dt,snap=false){
  const {x,y,z,pitch}=state
  ship.stack.position.set(x,y,z)
  const st=stationTelemetry(state);stationModel.visible=!!st&&st.distance<10000;if(st)stationModel.position.set(x,y+st.radial,z+st.tangent)
  if(!snap)camera.position.add(cameraDelta.copy(ship.stack.position).sub(lastShipPosition))
  lastShipPosition.copy(ship.stack.position)
  staging.update(state)
  direction.set(0,Math.cos(pitch),Math.sin(pitch))
  ship.stack.quaternion.setFromUnitVectors(up,direction)
  ship.boosters.visible=state.boosters;ship.tank.visible=state.tank
  ship.flames.visible=state.ignited&&!state.ended&&(state.boosters||(state.tank&&state.throttle>.01))
  for(const f of ship.boosterFlames){f.visible=state.boosters;f.scale.y=.9+Math.random()*.25}
  ship.mainFlame.visible=state.tank&&state.throttle>.01;ship.mainFlame.scale.y=state.throttle*(.8+Math.random()*.25)
  const skyBlend=THREE.MathUtils.smoothstep(y,4000,65000)
  scene.background.copy(day).lerp(night,skyBlend);scene.fog.color.copy(scene.background);scene.fog.density=.00012*(1-skyBlend)+.000001*skyBlend
  stars.position.set(x,y,z);stars.material.opacity=skyBlend
  const centerHeight=state.tank?22:18
  target.copy(direction).multiplyScalar(centerHeight).add(ship.stack.position)
  if(view===0)desired.copy(target).add(new THREE.Vector3(77,30,102))
  else if(view===1)desired.copy(target).addScaledVector(direction,-82).add(new THREE.Vector3(31,15,38))
  else desired.copy(target).add(new THREE.Vector3(123,18,15))
  desired.sub(target)
  const offset=orbitOffset(orbit,desired.x,desired.y,desired.z)
  desired.set(offset.x,offset.y,offset.z).add(target)
  desired.y=Math.max(3,desired.y)
  if(snap||camera.position.distanceTo(desired)>5000)camera.position.copy(desired);else camera.position.lerp(desired,1-Math.exp(-5*Math.max(0,dt)))
  camera.up.copy(up);camera.lookAt(target)
}
function hud(){
  $('phase').textContent=paused?'PAUSED':flightPhase(state)
  $('altitude').textContent=(state.y/1000).toFixed(2)
  $('vertical').textContent=Math.round(state.vy).toLocaleString()+' m/s'
  $('horizontal').textContent=Math.round(Math.hypot(state.vx,state.vz)).toLocaleString()+' m/s'
  $('met').textContent=String(Math.floor(state.time/60)).padStart(2,'0')+':'+String(Math.floor(state.time%60)).padStart(2,'0')
  $('pitch').textContent=Math.round(state.pitch*180/Math.PI)+'°'
  $('auto').textContent=state.autopilot?'AUTO: ON':'AUTO: OFF';$('auto').setAttribute('aria-pressed',String(state.autopilot));$('auto').disabled=state.ended||!state.tank
  $('throttle').disabled=state.autopilot||state.orbitAssist==='rendezvous'||(!state.tank&&!state.omsActive)||state.ended
  $('oms').hidden=state.tank;$('oms').disabled=state.ended||state.omsFuel<=0;$('oms').textContent=state.omsActive?'OMS ON':'OMS OFF';$('oms').setAttribute('aria-pressed',String(state.omsActive))
  $('throttle-label').textContent=state.tank?'MAIN ENGINE THROTTLE':'OMS THROTTLE'
  for(const b of document.querySelectorAll('[data-hold]'))b.disabled=state.autopilot||state.ended||(!state.tank&&state.orbitAssist&&state.orbitAssist!=='manual')
  $('mass').textContent=Math.round(mass(state)/1000).toLocaleString()+' t'
  const fuel=state.tankFuel/TANK_FUEL*100,boost=state.boosterFuel/BOOSTER_FUEL*100
  $('fuelPct').textContent=Math.ceil(fuel)+'%';$('fuelBar').style.width=fuel+'%'
  $('boostPct').textContent=state.boosters?(boost<1&&boost>0?'<1%':Math.ceil(boost)+'%'):'JETTISONED';$('boostBar').style.width=boost+'%'
  $('fuelMass').textContent=state.tank?Math.round(state.tankFuel/1000).toLocaleString()+' t remaining':'TANK SEPARATED'
  $('boostMass').textContent=state.boosters?Math.round(state.boosterFuel/1000).toLocaleString()+' t remaining':'BOOSTERS SEPARATED'
  for(const [id,pct] of [['fuelBar',fuel],['boostBar',boost]])$(id).style.background=pct<=15?'#ff756d':pct<=35?'#ffc66d':''
  $('burnTime').textContent=state.tank&&state.throttle>0?Math.ceil(state.tankFuel/(1450*state.throttle))+' s':state.omsActive&&state.throttle>0?Math.ceil(state.omsFuel/(17*state.throttle))+' s':'—'
  $('throttlePct').textContent=Math.round(state.throttle*100)+'%';$('throttle').value=String(Math.round(state.throttle*100))
  const o=orbitalElements(state),formatAlt=v=>Number.isFinite(v)?Math.round(v/1000).toLocaleString()+' km':'ESCAPE'
  $('apoapsis').textContent=state.airborne?formatAlt(o.apoapsis):'—'
  $('periapsis').textContent=state.airborne?formatAlt(o.periapsis):'—'
  $('orbit-status').textContent=state.ended?'FLIGHT ENDED':o.stable?'BOUND ORBIT':state.reachedSpace?'SUBORBITAL':'ASCENT'
  $('orbit-status').classList.toggle('stable',o.stable&&!state.ended)
  $('orbit-period').textContent=o.stable?(o.period/60).toFixed(1)+' min':'—'
  $('oms-fuel').textContent=Math.round(state.omsFuel/OMS_FUEL*100)+'%'
  $('oms-row').hidden=state.tank
  $('goalBar').style.width=(state.orbitComplete?100:Math.max(0,Math.min(99,Math.min(state.y/TARGET_ORBIT,Math.abs(state.vz)/o.circularSpeed)*100)))+'%'
  $('objective').textContent=state.ended?(state.crashed?'Flight ended':'Touchdown'):state.orbitComplete?(o.stable?'ORBIT ESTABLISHED':'ORBIT LOST'):state.reachedSpace?'Achieve target orbit':state.ignited?'Ascent to orbit':'Prepare for launch'
  const mg=missionGuidance(state),st=stationTelemetry(state)
  $('mission-label').textContent=state.station?'MISSION 02 / RENDEZVOUS':'MISSION 01 / ASCENT'
  $('sim').classList.toggle('orbital-mode',!state.tank&&!state.ended)
  $('orbital-controls').hidden=state.tank||state.ended
  $('mission-next').hidden=!state.orbitComplete||!o.stable||!!state.station
  for(const b of document.querySelectorAll('[data-assist]')){b.hidden=b.dataset.assist==='rendezvous'&&(!state.station||state.station.complete);b.disabled=state.omsFuel<=0;b.setAttribute('aria-pressed',String((state.orbitAssist||'manual')===b.dataset.assist))}
  $('station-data').textContent=st?(state.station.complete?'RENDEZVOUS COMPLETE · ':'STATION · ')+(st.distance>=1000?(st.distance/1000).toFixed(2)+' km':Math.round(st.distance)+' m')+' · REL '+st.speed.toFixed(1)+' m/s':''
  if(state.station)$('objective').textContent=state.station.complete?'RENDEZVOUS COMPLETE':'RENDEZVOUS WITH STATION'
  $('next-guidance').textContent=mg||guidanceText(state)
  $('compact-guidance').textContent=(mg||guidanceText(state))+(st?' · '+$('station-data').textContent:'')
  $('warp').textContent=warp+'×'
  $('compact-data').textContent=(state.y/1000).toFixed(1)+' km · '+Math.round(Math.hypot(state.vy,state.vz)).toLocaleString()+' m/s · '+Math.round(state.pitch*180/Math.PI)+'° pitch · '+Math.round(state.throttle*100)+'% throttle · '+(o.stable?'ORBIT':'SUBORBITAL')+' · AP '+formatAlt(o.apoapsis)+' / PE '+formatAlt(o.periapsis)
  $('map-distance').textContent=(state.z/1000).toFixed(1)+' km downrange · '+(state.y/1000).toFixed(1)+' km altitude'
  $('diagram-distance').textContent=$('map-distance').textContent
  $('detail').textContent=state.ended?'Reset to attempt another flight.':state.station?(state.station.complete?'Station rendezvous complete. Docking is not implemented yet.':'Match position and relative velocity with the station.'):state.orbitComplete?'Mission 1 complete. Coast, practice OMS maneuvers or start Mission 2.':state.reachedSpace?'Raise periapsis and apoapsis into the 350–450 km target band.':state.ignited?(state.y<180?'Maintain vertical attitude until clear of the tower.':state.autopilot?'Guidance is controlling pitch and throttle. Toggle AUTO to take over.':'Control pitch and throttle. Watch fuel and climb rate.'):'Set throttle and ignite. Take the shuttle above 100 km.'
}
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now
  if(!paused&&!state.ended){
    warp=safeWarp(state,warp);accumulator+=dt*warp
    while(accumulator>=1/60){
      const hadBoosters=state.boosters,hadTank=state.tank
      const wasComplete=state.station?.complete
      step(state,orbitalControl(state,{pitch:axis('right','left'),throttle:axis('more','less')},1/60),1/60)
      if(!wasComplete&&state.station?.complete){warp=1;accumulator=0;notify('MISSION 2 COMPLETE — RENDEZVOUS')}
      warp=safeWarp(state,warp)
      if(hadBoosters&&!state.boosters)staging.separateBoosters(state)
      if(hadTank&&!state.tank)staging.separateTank(state)
      planetView.record(state);flightMap.record(state)
      if(state.stageEvent)notify(state.stageEvent)
      accumulator-=1/60
    }
  }
  syncVisual(dt);hud();if(now>noticeUntil)$('notice').classList.remove('visible')
  if(view===3){
   const info=planetView.render(renderer,state,orbit,trajectory,dt)
   if(now-lastPlanetReadout>150){$('earth-scale').textContent=info.zoom.toFixed(2)+'× · '+Math.round(info.spanKm).toLocaleString()+' km vertical view';lastPlanetReadout=now}
  }else renderer.render(scene,camera)
  if(!$('map-panel').hidden&&now-lastMapDraw>200){flightMap.draw(state,trajectory);lastMapDraw=now}
  requestAnimationFrame(frame)
}
setView(0);reset();requestAnimationFrame(frame)
