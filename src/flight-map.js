import { EARTH_RADIUS, GOAL_ALTITUDE, step, guidance, orbitalElements, TARGET_ORBIT } from './physics.js'

import { stationTelemetry } from './orbital-mission.js'

export function predictTrajectory(state, seconds=120, interval=4) {
  if (!state.ignited || state.ended) return []
  const copy={...state}, points=[]
  if(!state.tank&&!state.omsActive&&orbitalElements(state).stable&&seconds===120&&interval===4){seconds=Math.min(7200,orbitalElements(state).period);interval=30}
  const tick=interval===30?1:1/60
  for(let t=0;t<seconds&&!copy.ended;t+=interval){
    for(let i=0;i<Math.round(interval/tick)&&!copy.ended;i++)step(copy,{},tick)
    points.push({y:copy.y,z:copy.z})
  }
  return points
}
export function earthPoint(point, radius, cx, cy, altitudeScale=1){
  const angle=point.z/EARTH_RADIUS, r=radius*(1+point.y/EARTH_RADIUS*altitudeScale)
  return [cx+r*Math.sin(angle),cy-r*Math.cos(angle)]
}
export function guidanceText(s){
 if(s.ended)return 'Flight ended. Reset for another launch.'
 if(!s.ignited)return 'Training: set throttle to 100%, switch AUTO on for assistance, then ignite.'
 if(s.y<180)return (s.autopilot?'AUTO · ':'')+'Hold pitch at 0° (vertical) until clear of the tower.'
 const o=orbitalElements(s)
 if(!s.tank)return s.omsActive?'OMS armed: prograde raises the opposite side of your orbit; retrograde lowers it. Watch periapsis.':o.stable?'Orbit established. Main engines off. Coast or arm OMS for maneuvers.':'Suborbital coast. Arm OMS if fuel permits; periapsis is below safe altitude.'
 const g=guidance(s),target=Math.round(g.target*180/Math.PI),throttle=Math.round(g.throttle*100)
 return (s.autopilot?'AUTO · ':'')+(s.boosters?'Booster ascent':s.reachedSpace?'Orbital insertion':'Main engine ascent')+' · target '+target+'° pitch / '+throttle+'% throttle. '+(o.stable?'Aim for both orbit heights near 400 km.':s.reachedSpace?'Build horizontal speed. Periapsis is the lowest point of your orbit.':'Right arrow pitches toward the horizon; left pitches back toward vertical.')
}
export function createFlightMap(canvas){
  const ctx=canvas.getContext('2d'), history=[{y:0,z:0}]
  let lastSample=0, lastPrediction=-Infinity, future=[]
  const drawPath=(points,project,color,dash=[])=>{
    if(!points.length)return
    ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=1.8
    points.forEach((p,i)=>{const [x,y]=project(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)})
    ctx.stroke();ctx.setLineDash([])
  }
  const dot=(x,y,color,r=3)=>{ctx.beginPath();ctx.fillStyle=color;ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
  function reset(){history.splice(0,history.length,{y:0,z:0});lastSample=0;lastPrediction=-Infinity;future=[]}
  function record(s){
    if(s.time-lastSample>=1){history.push({y:s.y,z:s.z});lastSample=s.time
      if(history.length>3600)history.splice(1,1)}
  }
  function draw(s,showTrajectory){
    if(!canvas.clientWidth||!canvas.clientHeight)return
    const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height)
    const W=width,H=height,cx=W*.25,cy=H*.54,r=Math.min(W*.19,H*.36)
    const current={y:s.y,z:s.z}
    if(showTrajectory&&s.time-lastPrediction>=2){future=predictTrajectory(s);lastPrediction=s.time}
    const actual=[...history,current],predicted=showTrajectory?[current,...future]:[]
    ctx.font='10px system-ui';ctx.fillStyle='#acc9dc';ctx.fillText('EARTH / GLOBAL',8,12)
    const ocean=ctx.createRadialGradient(cx-r*.35,cy-r*.35,1,cx,cy,r);ocean.addColorStop(0,'#2d92be');ocean.addColorStop(1,'#0a2e50')
    ctx.fillStyle=ocean;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill()
    ctx.save();ctx.clip();ctx.strokeStyle='#8ac4dc44';ctx.lineWidth=.7
    for(const k of [-.65,-.33,0,.33,.65]){ctx.beginPath();ctx.ellipse(cx,cy+k*r,r*Math.sqrt(1-k*k),r*.09,0,0,Math.PI*2);ctx.stroke()}
    for(const k of [.35,.7]){ctx.beginPath();ctx.ellipse(cx,cy,r*k,r,0,0,Math.PI*2);ctx.stroke()}
    ctx.restore();ctx.strokeStyle='#6abce5';ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke()
    ctx.strokeStyle='#9edaff88';ctx.beginPath();ctx.arc(cx,cy,r*(1+GOAL_ALTITUDE/EARTH_RADIUS),0,Math.PI*2);ctx.stroke()
    const project=p=>earthPoint(p,r,cx,cy)
    if(showTrajectory){drawPath(actual,project,'#7fe4d0');drawPath(predicted,project,'#f5cb76',[4,3])}
    const launch=project({y:0,z:0}),now=project(current);dot(...launch,'#ffffff',2.5);dot(...now,'#7fe4d0',3)
    const station=stationTelemetry(s);if(station){const p=project(station);dot(...p,'#ff8be3',4);ctx.fillStyle='#ffb7ef';ctx.fillText('STATION',Math.min(W*.49-45,Math.max(3,p[0]+5)),Math.max(12,p[1]-5))}
    ctx.fillStyle='#c9dfed';ctx.fillText('LAUNCH',Math.max(3,cx-20),Math.min(H-5,cy+r+15))
    const left=W*.49,right=W-9,top=25,bottom=H-25
    ctx.fillStyle='#acc9dc';ctx.fillText('ASCENT / ZOOM',left,12)
    const all=[...actual,...predicted],maxZ=Math.max(10000,...all.map(p=>p.z)),maxY=Math.max(125000,...all.map(p=>p.y))
    const zoom=p=>[left+(right-left)*Math.max(0,p.z)/maxZ,bottom-(bottom-top)*Math.max(0,p.y)/maxY]
    ctx.strokeStyle='#456378';ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,bottom);ctx.lineTo(right,bottom);ctx.stroke()
    const [,spaceY]=zoom({y:GOAL_ALTITUDE,z:0})
    ctx.strokeStyle='#6abce5';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(left,spaceY);ctx.lineTo(right,spaceY);ctx.stroke();ctx.setLineDash([])
    ctx.fillStyle='#a8cde3';ctx.fillText('100 km',left+3,Math.max(top+9,spaceY-4))
    if(showTrajectory){drawPath(actual,zoom,'#7fe4d0');drawPath(predicted,zoom,'#f5cb76',[4,3])}
    dot(...zoom({y:0,z:0}),'#fff',3);dot(...zoom(current),'#7fe4d0',4)
    ctx.fillStyle='#c9dfed';ctx.fillText('0',left,bottom+13);ctx.textAlign='right';ctx.fillText(Math.round(maxZ/1000)+' km',right,bottom+13);ctx.textAlign='left'
  }
  return {reset,record,draw}
}
