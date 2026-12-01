# SpaceGPT — Shuttle Simulator

A clean Three.js space-shuttle ascent simulator. The old prototype is preserved on the archive/pre-shuttle-rewrite branch; no old game code or models are used.

## Mission 01: ascent
Start with a vertically oriented shuttle stack on a launch pad. Ignite the engines, pilot pitch and heading, manage main-engine throttle, and reach 100 km. Solid rocket boosters separate automatically when spent; the external tank separates after main fuel depletion. The ascent uses simplified point-mass physics, not a validated aerospace model. Reaching 100 km is a spaceflight milestone, not proof of stable orbit.

Controls: W/S pitch, A/D heading, Shift/Ctrl throttle, Space ignition, C camera. Mobile controls and throttle slider are built in. Time acceleration 1x/4x/10x.

## Development
pnpm install --frozen-lockfile
pnpm test
pnpm dev
pnpm build

The GitHub Actions workflow runs tests, builds and publishes the main branch to Pages.
