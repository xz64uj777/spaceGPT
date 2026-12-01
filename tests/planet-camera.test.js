import test from 'node:test'
import assert from 'node:assert/strict'
import { earthFitDistance, earthSideFrame, ORBIT_REFERENCE_ALTITUDE } from '../src/planet-view.js'
import { createOrbitState,zoomOrbit,orbitOffset } from '../src/camera-orbit.js'
test('entire globe fits on portrait and landscape displays',()=>{for(const aspect of [.42,.6,1,1.8,2.3]){const d=earthFitDistance(aspect);const half=Math.atan(Math.tan(42*Math.PI/360)*Math.min(1,aspect));assert.ok(Math.asin(1/d)<half);assert.ok(d>1)}})
test('Earth zoom has expanded range without entering planet',()=>{const s={...createOrbitState(),minZoom:.06,maxZoom:12};zoomOrbit(s,.001);assert.equal(s.zoom,.06);const p=orbitOffset(s,0,0,4,1.045,160);assert.ok(Math.hypot(p.x,p.y,p.z)>=1.045);zoomOrbit(s,1000);assert.equal(s.zoom,12)})

test('side profile fits surface, space boundary and orbit reference at default zoom',()=>{for(const aspect of [.42,1,2.3]){for(const y of [0,100000,400000,900000]){const f=earthSideFrame({y,z:230000},aspect);const lo=f.centerRadius-f.height/2,hi=f.centerRadius+f.height/2;assert.ok(lo<1);assert.ok(hi>1+Math.max(y,ORBIT_REFERENCE_ALTITUDE)/6371000);assert.equal(f.width,f.height*aspect)}}})
test('side profile follows downrange horizon and pinch adjusts scale',()=>{const s={y:100000,z:6371000*Math.PI/4};const f=earthSideFrame(s,1);assert.ok(Math.abs(f.angle-Math.PI/4)<1e-10);assert.equal(earthSideFrame(s,1,.5).height,f.height*.5);assert.equal(earthSideFrame(s,1,2).height,f.height*2)})
