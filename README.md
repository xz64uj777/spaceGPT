# SpaceGPT — Shuttle Simulator

A clean Three.js space-shuttle ascent simulator. The old prototype is preserved on the archive/pre-shuttle-rewrite branch; no old game code or models are used.

## Mission 01: ascent
Start with a vertically oriented shuttle stack on a launch pad. Ignite the engines, pilot pitch in a fixed launch plane or enable ascent autopilot, manage main-engine throttle, and reach 100 km. Solid rocket boosters separate automatically when spent; the external tank separates after main fuel depletion. The ascent uses simplified point-mass physics, not a validated aerospace model. Reaching 100 km is a spaceflight milestone, not proof of stable orbit.

Controls: Left/Right arrows (or W/S, A/D) pitch, P toggles ascent autopilot, Shift/Ctrl throttle, Space ignition, C camera. Mobile controls and throttle slider are built in. Time acceleration 1x/4x/10x.

## Development
pnpm install --frozen-lockfile
pnpm test
pnpm dev
pnpm build

The GitHub Actions workflow runs tests, builds and publishes the main branch to Pages.

Build 02: dedicated propellant gauges show remaining mass, low-fuel warnings, separation status and estimated main engine burn time. Autopilot uses a simplified altitude-based pitch program, not orbital insertion guidance.

## Babylon engine preview (branch only)
This branch ports the running scene to Babylon.js with npm-packaged Havok initialized for local rigid-body work. The existing deterministic ascent physics and controls are retained. The launch stack is still driven by the flight solver, not Havok; collision-driven staging and curved-Earth flight are follow-up work. WebGL is the default; append `?webgpu=1` to try WebGPU with fallback. Use `pnpm install --no-frozen-lockfile` once to generate the updated lockfile before promoting this branch. CI checks build and browser startup; main Pages deployment is unchanged.
