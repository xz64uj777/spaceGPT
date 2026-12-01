import test from 'node:test'
import assert from 'node:assert/strict'
import { createOrbitState,dragOrbit,zoomOrbit,orbitOffset } from '../src/camera-orbit.js'
test('default camera offset preserves preset',()=>{const p=orbitOffset(createOrbitState(),77,30,102);assert.ok(Math.abs(p.x-77)<1e-9);assert.ok(Math.abs(p.y-30)<1e-9);assert.ok(Math.abs(p.z-102)<1e-9)})
test('drag changes angle without changing distance',()=>{const s=createOrbitState();dragOrbit(s,90,30);const p=orbitOffset(s,77,30,102);assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-Math.hypot(77,30,102))<1e-9);assert.notEqual(p.x,77)})
test('pinch zoom is bounded and cannot cross the shuttle',()=>{const s=createOrbitState();zoomOrbit(s,.00001);let p=orbitOffset(s,0,0,100);assert.ok(Math.hypot(p.x,p.y,p.z)>=42);zoomOrbit(s,1e6);p=orbitOffset(s,0,0,100);assert.ok(Math.hypot(p.x,p.y,p.z)<=850)})
test('extreme vertical drag does not flip camera',()=>{const s=createOrbitState();dragOrbit(s,0,1e6);const p=orbitOffset(s,0,0,100);assert.ok(p.y<100);assert.ok(p.z>0)})
