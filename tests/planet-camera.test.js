import test from 'node:test'
import assert from 'node:assert/strict'
import { earthFitDistance } from '../src/planet-view.js'
import { createOrbitState,zoomOrbit,orbitOffset } from '../src/camera-orbit.js'
test('entire globe fits on portrait and landscape displays',()=>{for(const aspect of [.42,.6,1,1.8,2.3]){const d=earthFitDistance(aspect);const half=Math.atan(Math.tan(42*Math.PI/360)*Math.min(1,aspect));assert.ok(Math.asin(1/d)<half);assert.ok(d>1)}})
test('Earth zoom has expanded range without entering planet',()=>{const s={...createOrbitState(),minZoom:.06,maxZoom:12};zoomOrbit(s,.001);assert.equal(s.zoom,.06);const p=orbitOffset(s,0,0,4,1.045,160);assert.ok(Math.hypot(p.x,p.y,p.z)>=1.045);zoomOrbit(s,1000);assert.equal(s.zoom,12)})
