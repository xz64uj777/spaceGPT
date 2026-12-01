import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState,ignite,step,EARTH_RADIUS } from '../src/physics.js'
import { predictTrajectory,earthPoint,guidanceText } from '../src/flight-map.js'
test('forecast uses live solver without changing live state',()=>{const s=initialState();ignite(s);s.autopilot=true;const before={...s},forecast=predictTrajectory(s,4,4);assert.deepEqual(s,before);for(let i=0;i<240;i++)step(s,{},1/60);assert.deepEqual(forecast[0],{y:s.y,z:s.z})})
test('Earth map starts on surface and moves above it',()=>{assert.deepEqual(earthPoint({y:0,z:0},100,0,0),[0,-100]);const p=earthPoint({y:100000,z:EARTH_RADIUS*Math.PI/2},100,0,0);assert.ok(p[0]>100);assert.ok(Math.abs(p[1])<1e-8)})

test('autopilot still gives actionable pitch and throttle guidance',()=>{const s=initialState();ignite(s);s.autopilot=true;s.y=24000;s.pitch=10*Math.PI/180;s.vy=100;const t=guidanceText(s);assert.match(t,/AUTO/);assert.match(t,/pitch/i);assert.match(t,/throttle/i)})
