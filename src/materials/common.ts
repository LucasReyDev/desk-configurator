import * as THREE from 'three'
import { fineNoise, variant } from './textures'
import { walnutTextures } from './legMaterials'

/**
 * Shared, long-lived materials for the peripherals. Created lazily once;
 * they are never disposed because peripherals only toggle visibility.
 */

let lib: ReturnType<typeof build> | null = null

function build() {
  const fine = fineNoise('device', 111, 0.12)
  const walnut = walnutTextures()
  return {
    silverAlu: new THREE.MeshPhysicalMaterial({
      color: '#d3d5d8',
      metalness: 1,
      roughness: 0.32,
      roughnessMap: variant(fine.roughnessMap, 3, 3) ?? null,
    }),
    darkAlu: new THREE.MeshPhysicalMaterial({
      color: '#3a3b3e',
      metalness: 0.9,
      roughness: 0.38,
      roughnessMap: variant(fine.roughnessMap, 3, 3) ?? null,
    }),
    brushedAlu: new THREE.MeshPhysicalMaterial({
      color: '#bfc2c6',
      metalness: 1,
      roughness: 0.28,
      anisotropy: 0.5,
    }),
    blackMatte: new THREE.MeshPhysicalMaterial({ color: '#121214', metalness: 0.1, roughness: 0.62 }),
    softTouch: new THREE.MeshPhysicalMaterial({ color: '#19191b', metalness: 0, roughness: 0.85 }),
    graphite: new THREE.MeshPhysicalMaterial({ color: '#2a2b2e', metalness: 0.2, roughness: 0.55 }),
    rubber: new THREE.MeshPhysicalMaterial({ color: '#0b0b0b', metalness: 0, roughness: 0.95 }),
    glossBlack: new THREE.MeshPhysicalMaterial({
      color: '#050506',
      metalness: 0,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    }),
    knob: new THREE.MeshPhysicalMaterial({ color: '#c3c6ca', metalness: 1, roughness: 0.22, anisotropy: 0.6 }),
    keyLight: new THREE.MeshPhysicalMaterial({ color: '#e9e6df', metalness: 0, roughness: 0.55 }),
    keyDark: new THREE.MeshPhysicalMaterial({ color: '#2b2c30', metalness: 0, roughness: 0.6 }),
    keyAccent: new THREE.MeshPhysicalMaterial({ color: '#e0662f', metalness: 0, roughness: 0.55 }),
    port: new THREE.MeshPhysicalMaterial({ color: '#050505', metalness: 0.3, roughness: 0.7 }),
    speakerWalnut: new THREE.MeshPhysicalMaterial({
      map: variant(walnut.map, 1, 0.6) ?? null,
      roughnessMap: variant(walnut.roughnessMap, 1, 0.6) ?? null,
      bumpMap: variant(walnut.bumpMap, 1, 0.6) ?? null,
      bumpScale: 0.3,
      roughness: 0.65,
      clearcoat: 0.3,
      clearcoatRoughness: 0.35,
    }),
    // flax sandwich cone: woven beige fibre look
    flax: new THREE.MeshPhysicalMaterial({
      color: '#a68c5f',
      metalness: 0,
      roughness: 0.8,
      bumpMap: variant(fine.bumpMap, 6, 6) ?? null,
      bumpScale: 0.6,
      sheen: 0.4,
      sheenColor: new THREE.Color('#d8c49a'),
    }),
    tweeter: new THREE.MeshPhysicalMaterial({ color: '#8d9096', metalness: 1, roughness: 0.25 }),
    standSteel: new THREE.MeshPhysicalMaterial({ color: '#202022', metalness: 0.7, roughness: 0.5 }),
  }
}

export function getMaterials() {
  if (!lib) lib = build()
  return lib
}

/** Emissive surface that skips tone mapping so it can drive bloom. */
export function emissiveMaterial(map: THREE.Texture | null, color: THREE.ColorRepresentation, intensity: number) {
  return new THREE.MeshStandardMaterial({
    color: '#000000',
    emissive: new THREE.Color(color),
    emissiveMap: map,
    emissiveIntensity: intensity,
    roughness: 0.25,
    metalness: 0,
    toneMapped: false,
  })
}
