import * as THREE from 'three'
import { EARTH_RADIUS, GOAL_ALTITUDE } from './physics.js'
import { predictTrajectory } from './flight-map.js'
import { stationTelemetry } from './orbital-mission.js'

// Normalized celestial coordinates keep large-scale rendering separate from metre-scale flight.
export const bodies = [{id:'earth',name:'Earth',radius:1,position:[0,0,0],type:'planet'}]
export function planetPosition(p){
 const a=p.z/EARTH_RADIUS,r=1+p.y/EARTH_RADIUS
 return [r*Math.sin(a),r*Math.cos(a),0]
}
// Fit a spherical body inside the narrower viewport dimension with room around the limb.
export function earthFitDistance(aspect,radius=1,fov=42){
 const halfFov=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1,Math.max(.15,aspect)))
 const fill=aspect>=1?.64:.80
 return radius/Math.sin(Math.atan(Math.tan(halfFov)*fill))
}
function earthTexture(){
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const g=c.getContext('2d')
 g.fillStyle='#195379';g.fillRect(0,0,1024,512)
 // Stylized geographic silhouettes; not a navigational Earth texture.
 const continents=[
 [[-165,67],[-140,72],[-105,72],[-81,61],[-59,50],[-66,43],[-81,26],[-98,19],[-112,31],[-125,49],[-153,58]],
 [[-81,12],[-62,9],[-35,-5],[-46,-23],[-58,-39],[-68,-55],[-76,-33],[-80,-10]],
 [[-55,60],[-49,83],[-21,80],[-18,65],[-37,59]],
 [[-17,35],[9,37],[32,31],[52,11],[40,-16],[20,-35],[9,-28],[-5,-4],[-17,14]],
 [[-11,36],[-10,58],[28,72],[62,76],[101,76],[146,68],[179,58],[153,41],[140,24],[119,9],[104,2],[89,23],[76,8],[58,26],[39,40],[21,40]],
 [[112,-12],[139,-10],[153,-27],[145,-39],[117,-35]],
 [[-180,-73],[-110,-70],[-40,-72],[30,-68],[90,-72],[180,-73],[180,-90],[-180,-90]]
 ]
 for(const poly of continents){g.beginPath();poly.forEach(([lon,lat],i)=>{const x=(lon+180)/360*1024,y=(90-lat)/180*512;i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();g.fillStyle=poly===continents[6]?'#d6e5e9':'#648b62';g.fill();g.strokeStyle='#82a67e';g.lineWidth=1;g.stroke()}
 g.globalAlpha=.13;g.fillStyle='#fff';for(let i=0;i<380;i++){const x=(i*137.507)%1024,y=(i*67.281)%512;g.beginPath();g.ellipse(x,y,12+i%33,2+i%5,-.3,0,Math.PI*2);g.fill()}
 g.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
}
// Local side profile: physical altitude scale, with a curved horizon below the craft.
export const ORBIT_REFERENCE_ALTITUDE=400000
export function earthSideFrame(state,aspect,zoom=1){
 const angle=state.z/EARTH_RADIUS
 const top=Math.max(ORBIT_REFERENCE_ALTITUDE,state.y*1.12)
 const height=2.6*top/EARTH_RADIUS*Math.max(.12,Math.min(12,zoom))
 return {angle,centerRadius:1+.32*top/EARTH_RADIUS,height,width:height*Math.max(.15,aspect)}
}
export function createPlanetView(){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#030817')
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,.0005,400)
 const earth=new THREE.Mesh(new THREE.SphereGeometry(1,96,64),new THREE.MeshStandardMaterial({map:earthTexture(),roughness:1}));earth.rotation.y=-Math.PI*.7;scene.add(earth)
 scene.add(new THREE.HemisphereLight('#c5e8ff','#12314d',1.7));const sun=new THREE.DirectionalLight('#fff4df',2.5);sun.position.set(-3,4,5);scene.add(sun)
 const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1+GOAL_ALTITUDE/EARTH_RADIUS,64,48),new THREE.MeshBasicMaterial({color:'#6dbdf4',transparent:true,opacity:.17,side:THREE.BackSide,depthWrite:false}));scene.add(atmosphere)
 // Draw reference arcs in the actual flight plane; they remain visible when PATH is off.
 const ring=(alt,color,dashed=false)=>{
  const r=1+alt/EARTH_RADIUS,points=[]
  for(let i=0;i<=1440;i++){const a=i*Math.PI*2/1440;points.push(new THREE.Vector3(r*Math.sin(a),r*Math.cos(a),0))}
  const material=dashed?new THREE.LineDashedMaterial({color,dashSize:.002,gapSize:.001,depthTest:false,transparent:true,opacity:.9}):new THREE.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:.9})
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),material);line.computeLineDistances();line.renderOrder=2;scene.add(line)
 }
 ring(0,'#83bbd6');ring(GOAL_ALTITUDE,'#7cdcff',true);ring(ORBIT_REFERENCE_ALTITUDE,'#d4a8ff',true)
 const referenceLabel=(text,color)=>{
  const c=document.createElement('canvas');c.width=512;c.height=64
  const g=c.getContext('2d');g.font='bold 36px system-ui';g.textBaseline='middle';g.fillStyle='#071321e8';g.fillRect(0,3,512,58);g.fillStyle=color;g.fillText(text,12,32)
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));label.renderOrder=8;scene.add(label);return label
 }
 const labels=[[0,referenceLabel('EARTH SURFACE','#b6d9e9')],[GOAL_ALTITUDE,referenceLabel('100 km · SPACE','#7cdcff')],[ORBIT_REFERENCE_ALTITUDE,referenceLabel('400 km · ORBIT REF.','#d4a8ff')]]
 const stars=[];for(let i=0;i<1600;i++){const a=i*2.39996323,b=Math.acos(1-2*(i+.5)/1600);stars.push(35*Math.sin(b)*Math.cos(a),35*Math.cos(b),35*Math.sin(b)*Math.sin(a))}
 const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:'#cfe7ff',size:.026,sizeAttenuation:true})))
 const marker=(color,r)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),new THREE.MeshBasicMaterial({color,depthTest:false}));m.renderOrder=5;scene.add(m);return m}
 const launch=marker('#ffffff',.007), shuttle=marker('#6bf2d6',.009),stationMarker=marker('#ff8be3',.008);stationMarker.visible=false;launch.position.set(0,1,0)
 const flown=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#6bf2d6',depthTest:false}));flown.renderOrder=4;scene.add(flown)
 const forecast=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:'#ffcb72',dashSize:.007,gapSize:.004,depthTest:false}));forecast.renderOrder=4;scene.add(forecast)
 const altitudeLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#87b8da',transparent:true,opacity:.7,depthTest:false}));scene.add(altitudeLine)
 const history=[{y:0,z:0}];let lastSample=0,lastPrediction=-Infinity,future=[],dirty=true
 const vec=p=>new THREE.Vector3(...planetPosition(p))
 function path(line,points){line.geometry.dispose();line.geometry=new THREE.BufferGeometry().setFromPoints(points.map(vec));line.computeLineDistances()}
 function reset(){history.splice(0,history.length,{y:0,z:0});lastSample=0;lastPrediction=-Infinity;future=[];dirty=true}
 function record(s){if(s.time-lastSample>=1){history.push({y:s.y,z:s.z});lastSample=s.time;if(history.length>3600)history.splice(1,1);dirty=true}}
 function render(renderer,s,orbit,showTrajectory,dt){
  const size=renderer.getSize(new THREE.Vector2())
  const frame=earthSideFrame(s,size.x/Math.max(1,size.y),orbit.zoom)
  const p=vec(s);shuttle.position.copy(p);const st=stationTelemetry(s);stationMarker.visible=!!st;if(st)stationMarker.position.copy(vec(st))
  const radial=new THREE.Vector3(Math.sin(frame.angle),Math.cos(frame.angle),0)
  const tangent=new THREE.Vector3(Math.cos(frame.angle),-Math.sin(frame.angle),0)
  const center=radial.clone().multiplyScalar(frame.centerRadius)
  camera.left=-frame.width/2;camera.right=frame.width/2;camera.top=frame.height/2;camera.bottom=-frame.height/2
  camera.position.copy(center).add(new THREE.Vector3(0,0,4));camera.up.copy(radial);camera.lookAt(center);camera.updateProjectionMatrix()
  const pixel=frame.height/Math.max(1,size.y)
  shuttle.scale.setScalar(pixel*7/.009);launch.scale.setScalar(pixel*4/.007);stationMarker.scale.setScalar(pixel*6/.008)
  const labelWidth=Math.min(150,size.x*.38)*pixel,labelHeight=labelWidth/8
  for(const [alt,label] of labels){
   const r=1+alt/EARTH_RADIUS
   const x=Math.min(r*.65,Math.max(0,frame.width/2-labelWidth*.55-pixel*8))
   const y=Math.sqrt(r*r-x*x)
   label.position.copy(radial).multiplyScalar(y+labelHeight*.65).addScaledVector(tangent,-x)
   label.scale.set(labelWidth,labelHeight,1)
   label.visible=labelHeight>0
  }
  flown.visible=forecast.visible=showTrajectory
  altitudeLine.visible=true
  if(showTrajectory&&(dirty||s.time-lastPrediction>=2)){path(flown,[...history,{y:s.y,z:s.z}]);future=predictTrajectory(s);path(forecast,[{y:s.y,z:s.z},...future]);lastPrediction=s.time;dirty=false}
  altitudeLine.geometry.dispose();altitudeLine.geometry=new THREE.BufferGeometry().setFromPoints([p.clone().normalize(),p])
  renderer.render(scene,camera)
  return {zoom:1/Math.max(.12,Math.min(12,orbit.zoom)),spanKm:frame.height*EARTH_RADIUS/1000}
 }
 return {reset,record,render}
}
