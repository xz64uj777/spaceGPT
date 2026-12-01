import test from 'node:test'
import assert from 'node:assert/strict'
import { createOrbitState,dragOrbit,zoomOrbit,orbitOffset,resetOrbit,isDoubleTap } from '../src/camera-orbit.js'
test('default camera offset preserves preset',()=>{const p=orbitOffset(createOrbitState(),77,30,102);assert.ok(Math.abs(p.x-77)<1e-9);assert.ok(Math.abs(p.y-30)<1e-9);assert.ok(Math.abs(p.z-102)<1e-9)})
test('drag changes angle without changing distance',()=>{const s=createOrbitState();dragOrbit(s,90,30);const p=orbitOffset(s,77,30,102);assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-Math.hypot(77,30,102))<1e-9);assert.notEqual(p.x,77)})
test('pinch zoom is bounded and cannot cross the shuttle',()=>{const s=createOrbitState();zoomOrbit(s,.00001);let p=orbitOffset(s,0,0,100);assert.ok(Math.hypot(p.x,p.y,p.z)>=42);zoomOrbit(s,1e6);p=orbitOffset(s,0,0,100);assert.ok(Math.hypot(p.x,p.y,p.z)<=850)})
test('extreme vertical drag does not flip camera',()=>{const s=createOrbitState();dragOrbit(s,0,1e6);const p=orbitOffset(s,0,0,100);assert.ok(p.y<100);assert.ok(p.z>0)})

test('locked Earth camera ignores rotation but allows zoom',()=>{const s={...createOrbitState(),lockRotation:true};dragOrbit(s,80,50);assert.equal(s.yaw,0);assert.equal(s.elevation,0);zoomOrbit(s,2);assert.equal(s.zoom,2)})
test('reset restores camera angles and zoom without changing mode',()=>{const s={...createOrbitState(),lockRotation:true,minZoom:.06,maxZoom:12};s.yaw=1;s.elevation=.4;s.zoom=3;resetOrbit(s);assert.equal(s.yaw,0);assert.equal(s.elevation,0);assert.equal(s.zoom,1);assert.equal(s.lockRotation,true);assert.equal(s.minZoom,.06)})
test('double tap requires nearby short interval taps of same input type',()=>{const a={x:10,y:10,time:100,type:'touch'};assert.equal(isDoubleTap(a,{...a,time:300,x:20}),true);assert.equal(isDoubleTap(a,{...a,time:500}),false);assert.equal(isDoubleTap(a,{...a,time:200,x:100}),false);assert.equal(isDoubleTap(a,{...a,time:200,type:'mouse'}),false)})
