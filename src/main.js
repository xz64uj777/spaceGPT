import { createBabylonView } from './babylon-view.js'
import { initialState, step, ignite, flightPhase, BOOSTER_FUEL, TANK_FUEL, GOAL_ALTITUDE, mass } from './physics.js'
import './style.css'
const $=id=>document.getElementById(id)
const canvas=$('scene')
async function boot(){
const graphics=await createBabylonView(canvas)
let state=initialState(), paused=false, warp=1, view=0, last=performance.now(), accumulator=0
const held=new Set(), keymap={KeyW:'left',ArrowUp:'left',KeyS:'right',ArrowDown:'right',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'more',ShiftRight:'more',ControlLeft:'less',ControlRight:'less'}
const axis=(pos,neg)=>Number(held.has(pos))-Number(held.has(neg))
let noticeUntil=0
function notify(s){$('notice').textContent=s;$('notice').classList.add('visible');noticeUntil=performance.now()+3500}
function toggleAuto(){if(state.ended||!state.tank)return;state.autopilot=!state.autopilot;held.clear();notify(state.autopilot?'AUTOPILOT ENGAGED — GUIDED ASCENT':'MANUAL CONTROL');hud()}
function launch(){if(ignite(state)){notify('IGNITION CONFIRMED — HOLD VERTICAL UNTIL CLEAR');$('ignite').disabled=true}}
function reset(){state=initialState();paused=false;warp=1;accumulator=0;held.clear();$('throttle').value='100';$('pause').textContent='PAUSE';$('warp').textContent='1×';$('ignite').disabled=false;syncVisual(0,true);hud()}
function togglePause(){paused=!paused;$('pause').textContent=paused?'RESUME':'PAUSE';accumulator=0;held.clear()}
function toggleCamera(){view=(view+1)%3;$('camera').textContent=['CAMERA: TRACK','CAMERA: CHASE','CAMERA: SIDE'][view]}
$('auto').addEventListener('click',toggleAuto);$('ignite').addEventListener('click',launch);$('reset').addEventListener('click',reset);$('pause').addEventListener('click',togglePause);$('camera').addEventListener('click',toggleCamera)
$('warp').addEventListener('click',()=>{warp=warp===1?4:warp===4?10:1;$('warp').textContent=warp+'×'})
$('throttle').addEventListener('input',e=>{if(!state.autopilot)state.throttle=Number(e.target.value)/100})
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
window.addEventListener('resize',()=>graphics.resize());graphics.resize()
function syncVisual(dt,snap=false){graphics.sync(state,view,dt,snap)}
function hud(){
  $('phase').textContent=paused?'PAUSED':flightPhase(state)
  $('altitude').textContent=(state.y/1000).toFixed(2)
  $('vertical').textContent=Math.round(state.vy).toLocaleString()+' m/s'
  $('horizontal').textContent=Math.round(Math.hypot(state.vx,state.vz)).toLocaleString()+' m/s'
  $('met').textContent=String(Math.floor(state.time/60)).padStart(2,'0')+':'+String(Math.floor(state.time%60)).padStart(2,'0')
  $('pitch').textContent=Math.round(state.pitch*180/Math.PI)+'°'
  $('auto').textContent=state.autopilot?'AUTO: ON':'AUTO: OFF';$('auto').setAttribute('aria-pressed',String(state.autopilot));$('auto').disabled=state.ended||!state.tank
  $('throttle').disabled=state.autopilot||!state.tank||state.ended
  for(const b of document.querySelectorAll('[data-hold]'))b.disabled=state.autopilot||state.ended
  $('mass').textContent=Math.round(mass(state)/1000).toLocaleString()+' t'
  const fuel=state.tankFuel/TANK_FUEL*100,boost=state.boosterFuel/BOOSTER_FUEL*100
  $('fuelPct').textContent=Math.ceil(fuel)+'%';$('fuelBar').style.width=fuel+'%'
  $('boostPct').textContent=Math.ceil(boost)+'%';$('boostBar').style.width=boost+'%'
  $('fuelMass').textContent=state.tank?Math.round(state.tankFuel/1000).toLocaleString()+' t remaining':'TANK SEPARATED'
  $('boostMass').textContent=state.boosters?Math.round(state.boosterFuel/1000).toLocaleString()+' t remaining':'BOOSTERS SEPARATED'
  for(const [id,pct] of [['fuelBar',fuel],['boostBar',boost]])$(id).style.background=pct<=15?'#ff756d':pct<=35?'#ffc66d':''
  $('burnTime').textContent=state.tank&&state.throttle>0?Math.ceil(state.tankFuel/(1450*state.throttle))+' s':'—'
  $('throttlePct').textContent=Math.round(state.throttle*100)+'%';$('throttle').value=String(Math.round(state.throttle*100))
  $('goalBar').style.width=Math.min(100,state.y/GOAL_ALTITUDE*100)+'%'
  $('objective').textContent=state.ended?(state.crashed?'Flight ended':'Touchdown'):state.reachedSpace?'SPACE REACHED':state.ignited?'Climb to 100 km':'Prepare for launch'
  $('detail').textContent=state.ended?'Reset to attempt another flight.':state.reachedSpace?'Ascent objective complete. Continue flying or coast.':state.ignited?(state.y<180?'Maintain vertical attitude until clear of the tower.':state.autopilot?'Guidance is controlling pitch and throttle. Toggle AUTO to take over.':'Control pitch and throttle. Watch fuel and climb rate.'):'Set throttle and ignite. Take the shuttle above 100 km.'
}
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now
  if(!paused&&!state.ended){
    accumulator+=dt*warp
    while(accumulator>=1/60){
      step(state,{pitch:axis('right','left'),throttle:axis('more','less')},1/60)
      if(state.stageEvent)notify(state.stageEvent)
      accumulator-=1/60
    }
  }
  syncVisual(dt);hud();if(now>noticeUntil)$('notice').classList.remove('visible')
  graphics.render();requestAnimationFrame(frame)
}
reset();requestAnimationFrame(frame)

}
boot().catch(error=>{console.error(error);$('phase').textContent='ENGINE ERROR';$('notice').textContent='Unable to start 3D engine: '+error.message;$('notice').classList.add('visible')})
