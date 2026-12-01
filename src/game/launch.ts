import * as THREE from 'three'

/** Scaled, guided ascent: a playable launch prologue, not a real orbital solver. */
export const LAUNCH_SECONDS = 18
export const LAUNCH_ALTITUDE_KM = 120
export function launchTrajectory(elapsed: number) {
  const t = THREE.MathUtils.clamp(elapsed / LAUNCH_SECONDS, 0, 1)
  const turn = THREE.MathUtils.smoothstep(t, 0.22, 0.92)
  return {
    altitudeKm: LAUNCH_ALTITUDE_KM * t * t,
    position: new THREE.Vector3(0, 8 + 180 * t * t, -100 * turn * t),
    pitch: Math.PI / 2 * (1 - turn),
    sky: THREE.MathUtils.smoothstep(t, 0.05, 0.85),
    complete: t >= 1,
  }
}

/** Ground hardware is procedural, so launch never requires additional downloads. */
export function createLaunchComplex(): THREE.Group {
  const group = new THREE.Group()
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: '#647665', roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.4
  group.add(ground)
  const concrete = new THREE.MeshStandardMaterial({ color: '#777f85', roughness: 0.9 })
  const steel = new THREE.MeshStandardMaterial({ color: '#536373', roughness: 0.7, metalness: 0.45 })
  const bright = new THREE.MeshStandardMaterial({ color: '#e5d5a9', roughness: 0.8 })
  const pad = new THREE.Mesh(new THREE.BoxGeometry(35, 0.8, 35), concrete)
  group.add(pad)
  const circle = new THREE.Mesh(new THREE.RingGeometry(8.5, 9, 48), new THREE.MeshBasicMaterial({ color: '#f5e9c7', side: THREE.DoubleSide }))
  circle.rotation.x = -Math.PI / 2
  circle.position.y = 0.43
  group.add(circle)
  const road = new THREE.Mesh(new THREE.BoxGeometry(9, 0.1, 220), concrete)
  road.position.set(0, -0.26, 125)
  group.add(road)
  for (const x of [-12, -8]) {
    for (const z of [-4, 0]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 23, 0.55), steel)
      beam.position.set(x, 11.5, z)
      group.add(beam)
    }
  }
  for (let y = 2; y <= 22; y += 4) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.28, 5), steel)
    deck.position.set(-10, y, -2)
    group.add(deck)
  }
  const arm = new THREE.Mesh(new THREE.BoxGeometry(6, 0.45, 1.4), bright)
  arm.position.set(-5, 12, -2)
  group.add(arm)
  for (const x of [-24, 24]) for (const z of [-24, 24]) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe8ab' }))
    light.position.set(x, 0.8, z)
    group.add(light)
  }
  return group
}
