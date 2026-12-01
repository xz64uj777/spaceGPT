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

Build 03: Earth view opens a live schematic of the launch plane with flown and predicted trajectory toggles, and a zoomed altitude/downrange plot. Forecast uses the same ascent solver with unchanged controls (or active autopilot). Boosters and tank visibly jettison and coast separately on approximate ballistic paths. The ascent model remains simplified, not a full orbital solver.

Build 04: drag the 3D view to orbit the shuttle; pinch with two fingers or scroll the mouse wheel to zoom. Camera presets reset the orbit offset. Flight controls are unchanged.

Build 05: Earth is a full-screen 3D camera mode with an independent planetary scene, optional trajectory, drag/pinch controls, and a minimal guidance strip. HUD ON/OFF toggles full flight instruments. Planet imagery and Earth-relative position are schematic; no orbital or other-body physics are implemented yet. Autopilot continues to display guidance.

Build 06: restores the independent Earth/trajectory diagram (MAP) alongside Earth 3D. The Earth camera is centered on the globe and fits it to portrait or landscape screens, with a wider zoom range and FIT reset. Both views share the trajectory visibility setting. Planet and flight coordinates remain schematic.

Build 07: double tap or double click the 3D canvas to reset the active camera. Earth 3D is locked to the side of the flight plane; pinch or scroll to zoom. The original trajectory diagram remains available.

Build 09: planar spherical-Earth dynamics, osculating apoapsis/periapsis, and 400 km target orbit (both apsides 350–450 km). Target capture automatically cuts main engines and separates the tank, leaving an independent OMS reserve for manual orbital maneuvers. A bound orbit requires periapsis at least 120 km in this simulation; this is a gameplay safety threshold, not a guarantee of long-term real-world stability. The simplified guidance, atmosphere and propulsion are not NASA-validated; no Earth rotation, reentry heating or perturbations. Orbital coast prediction uses the same solver with a longer time step.
