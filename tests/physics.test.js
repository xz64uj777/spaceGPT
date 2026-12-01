import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { initialState, ignite, step, BOOSTER_FUEL, TANK_FUEL, GOAL_ALTITUDE } from '../src/physics.js'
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
