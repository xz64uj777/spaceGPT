// Camera-only input. It never changes spacecraft attitude, throttle or physics.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
export function createOrbitState(){return {yaw:0,elevation:0,zoom:1}}
export function dragOrbit(s,dx,dy){if(s.lockRotation)return;s.yaw=(s.yaw-dx*.007)%(2*Math.PI);s.elevation=clamp(s.elevation+dy*.007,-Math.PI/2,Math.PI/2)}
export function zoomOrbit(s,ratio){if(Number.isFinite(ratio)&&ratio>0)s.zoom=clamp(s.zoom*ratio,s.minZoom??.35,s.maxZoom??6)}
export function orbitOffset(s,x,y,z,minRadius=42,maxRadius=850){
 const radius=Math.hypot(x,y,z)||1
 const yaw=Math.atan2(x,z)+s.yaw
 const elevation=clamp(Math.asin(clamp(y/radius,-1,1))+s.elevation,-1.35,1.35)
 const r=clamp(radius*s.zoom,minRadius,maxRadius)
 return {x:r*Math.cos(elevation)*Math.sin(yaw),y:r*Math.sin(elevation),z:r*Math.cos(elevation)*Math.cos(yaw)}
}
export function resetOrbit(s){Object.assign(s,createOrbitState())}
export function isDoubleTap(first,second){
 return !!first&&second.time-first.time>=0&&second.time-first.time<=320&&Math.hypot(second.x-first.x,second.y-first.y)<=28&&first.type===second.type
}
export function bindCameraGestures(canvas,s,onChange=()=>{}){
 const pointers=new Map()
 let pinch=0,tap=null,lastTap=null
 const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
 const point=e=>({x:e.clientX,y:e.clientY})
 const down=e=>{
   if(e.pointerType==='mouse'&&e.button!==0)return
   e.preventDefault()
   if(pointers.size===0)tap={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,type:e.pointerType}
   else{tap=null;lastTap=null}
   pointers.set(e.pointerId,point(e));canvas.setPointerCapture(e.pointerId);pinch=distance()
   canvas.classList.add('camera-dragging')
 }
 const move=e=>{
   const prev=pointers.get(e.pointerId);if(!prev)return
   e.preventDefault();pointers.set(e.pointerId,point(e))
   if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>12){tap=null;lastTap=null}
   if(pointers.size>=2){const d=distance();if(pinch>0&&d>0)zoomOrbit(s,pinch/d);pinch=d}
   else{dragOrbit(s,e.clientX-prev.x,e.clientY-prev.y)}
   onChange()
 }
 const end=e=>{
   if(!pointers.has(e.pointerId))return
   const candidate=tap&&tap.id===e.pointerId&&e.type==='pointerup'&&pointers.size===1&&e.timeStamp-tap.time<=250&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=12
   pointers.delete(e.pointerId);pinch=distance()
   if(!pointers.size)canvas.classList.remove('camera-dragging')
   if(candidate){
     const current={x:e.clientX,y:e.clientY,time:e.timeStamp,type:e.pointerType}
     if(isDoubleTap(lastTap,current)){resetOrbit(s);lastTap=null;onChange()}
     else lastTap=current
   }else lastTap=null
   tap=null
 }
 const clear=()=>{pointers.clear();pinch=0;tap=null;lastTap=null;canvas.classList.remove('camera-dragging')}
 canvas.addEventListener('pointerdown',down)
 canvas.addEventListener('pointermove',move)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end)
 canvas.addEventListener('wheel',e=>{e.preventDefault();const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;zoomOrbit(s,Math.exp(clamp(e.deltaY*unit,-300,300)*.002));onChange()},{passive:false})
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 window.addEventListener('blur',clear)
 return {reset(){clear();resetOrbit(s)}}
}
