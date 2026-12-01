import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { initialState, ignite, step, BOOSTER_FUEL, TANK_FUEL, GOAL_ALTITUDE, EARTH_RADIUS, MU, TARGET_ORBIT, orbitalElements, setOMS } from '../src/physics.js'
import { createShuttle } from '../src/shuttle.js'
test('shuttle nose is above its engines and base sits at pad height',()=>{
 const s=createShuttle();s.stack.updateMatrixWorld(true)
 const nose=s.stack.getObjectByName('orbiter-nose'),engine=s.stack.getObjectByName('orbiter-engine')
 assert.ok(nose.getWorldPosition(new THREE.Vector3()).y>engine.getWorldPosition(new THREE.Vector3()).y+20)
 const booster=s.stack.getObjectByName('booster-nozzle')
 const bounds=new THREE.Box3().setFromObject(booster)
 assert.ok(Math.abs(bounds.min.y)<1e-6)
 assert.ok(s.stack.quaternion.equals(new THREE.Quaternion()))
})
test('prelaunch remains stationary until ignition',()=>{const s=initialState();step(s,{},1);assert.equal(s.y,0);assert.equal(s.boosterFuel,BOOSTER_FUEL);assert.equal(s.tankFuel,TANK_FUEL)})
test('ignition lifts stack and burns fuel',()=>{const s=initialState();ignite(s);for(let i=0;i<600;i++)step(s,{},1/60);assert.ok(s.y>100);assert.ok(s.vy>0);assert.ok(s.boosterFuel<BOOSTER_FUEL)})
test('pitch is constrained near tower then becomes steerable',()=>{const s=initialState();ignite(s);step(s,{pitch:1},1);assert.ok(s.pitch<=.07);s.y=1000;step(s,{pitch:1},1);assert.ok(s.pitch>.07);assert.ok(s.vz>0)})
test('booster separation occurs and full-throttle vertical ascent reaches space',()=>{const s=initialState();ignite(s);for(let i=0;i<60*320;i++)step(s,{},1/60);assert.equal(s.boosters,false);assert.equal(s.boosterFuel,0);assert.ok(s.y>=GOAL_ALTITUDE);assert.equal(s.reachedSpace,true)})

test('heading input cannot move shuttle out of the launch plane',()=>{const s=initialState();ignite(s);s.y=2000;step(s,{pitch:1,heading:1},1);assert.equal(s.vx,0);assert.ok(s.vz>0)})
test('autopilot reaches space and permits manual takeover',()=>{const s=initialState();s.autopilot=true;ignite(s);for(let i=0;i<60*400&&!s.reachedSpace&&!s.ended;i++)step(s,{pitch:-1,throttle:-1},1/60);assert.ok(s.reachedSpace);assert.ok(s.pitch>0);assert.equal(s.vx,0);assert.equal(s.throttle,1);s.autopilot=false;const p=s.pitch;step(s,{pitch:-1},1);assert.ok(s.pitch<p)})

test('empty boosters jettison immediately and only once',()=>{const s=initialState();ignite(s);s.boosterFuel=1;s.y=10000;step(s,{},1/60);assert.equal(s.boosters,false);assert.equal(s.boosterFuel,0);assert.equal(s.stageEvent,'BOOSTERS JETTISONED');step(s,{},1/60);assert.equal(s.stageEvent,null)})

test('circular orbit has equal apsides and a finite period',()=>{const s=initialState();s.y=TARGET_ORBIT;s.vz=Math.sqrt(MU/(EARTH_RADIUS+s.y));const o=orbitalElements(s);assert.ok(o.stable&&o.target);assert.ok(Math.abs(o.apoapsis-TARGET_ORBIT)<1e-5);assert.ok(Math.abs(o.periapsis-TARGET_ORBIT)<1e-5);assert.ok(o.period>5000)})
test('100 km altitude alone is not orbit',()=>{const s=initialState();s.y=100000;s.vy=1000;assert.equal(orbitalElements(s).stable,false)})
test('autopilot reaches target, cuts engines, jettisons tank and coasts one revolution',()=>{const s=initialState();s.autopilot=true;ignite(s);for(let i=0;i<60*1200&&!s.orbitComplete&&!s.ended;i++)step(s,{},1/60);assert.ok(s.orbitComplete);assert.ok(orbitalElements(s).target);assert.equal(s.tank,false);assert.equal(s.throttle,0);assert.ok(s.tankFuel>0);const o=orbitalElements(s);for(let i=0;i<Math.ceil(o.period*60);i++)step(s,{},1/60);assert.ok(orbitalElements(s).stable);assert.equal(s.ended,false);assert.ok(Math.abs(orbitalElements(s).periapsis-o.periapsis)<2000)})
test('OMS consumes independent fuel only when armed',()=>{const s=initialState();s.tank=false;s.boosters=false;s.ignited=true;s.y=400000;s.vz=Math.sqrt(MU/(EARTH_RADIUS+s.y));assert.ok(setOMS(s,true));s.pitch=Math.PI/2;s.throttle=1;const before=s.omsFuel;step(s,{},1);assert.ok(s.omsFuel<before);setOMS(s,false);const remaining=s.omsFuel;step(s,{},1);assert.equal(s.omsFuel,remaining)})
