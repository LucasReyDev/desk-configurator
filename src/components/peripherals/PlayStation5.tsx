import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial } from '../../materials/common'
import { ModelOrFallback } from './ModelOrFallback'

/*
 * Sony PlayStation 5 (2020, disc edition) standing on its round stand,
 * modelled from Sony's product shots: 390 x 104 x 260 mm. A glossy black
 * core between two white wings. Seen from the front, the left wing flares
 * out toward the top (39 mm left of center at the base, 51 mm at the tip)
 * while the right wing bulges at the bottom around the disc drive (51 mm
 * at the base, 37 mm at the tip). Blue light strips run along the core,
 * the USB ports and buttons sit on its front, the disc slot on the right
 * wing.
 */

const H = 0.39
const DEPTH = 0.26
const STAND_H = 0.012
const STAND_R = 0.07
const GAP = 0.0003

const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** Front-view outline of each part, by height fraction t (0 at the base, 1 at the top). */
const leftOuter = (t: number) => -(0.039 + 0.012 * t)
const leftInner = (t: number) => leftOuter(t) + 0.016
const rightOuter = (t: number) => 0.051 - 0.008 * t - 0.006 * smooth(0.85, 1, t)
const rightInner = (t: number) => 0.0106 + 0.0104 * t

/** Side outline (z, y) of a wing or the core: a tall rounded rectangle, dense along its height. */
function sideOutline(depth: number, height: number, rTop: number, rBottom: number, crown: number) {
  const pts: THREE.Vector2[] = []
  const zf = depth / 2
  const zb = -depth / 2
  const steps = 48
  const arc = (cz: number, cy: number, r: number, a0: number, a1: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8
      pts.push(new THREE.Vector2(cz + Math.cos(a) * r, cy + Math.sin(a) * r))
    }
  }
  // front edge, bottom to top
  arc(zf - rBottom, rBottom, rBottom, -Math.PI / 2, 0)
  for (let i = 1; i < steps; i++) pts.push(new THREE.Vector2(zf, rBottom + ((height - rTop - rBottom) * i) / steps))
  arc(zf - rTop, height - rTop, rTop, 0, Math.PI / 2)
  // top edge: a slight crown between the two top corners
  for (let i = 1; i < 12; i++) {
    const z = zf - rTop - ((depth - 2 * rTop) * i) / 12
    const k = (z / (depth / 2 - rTop)) ** 2
    pts.push(new THREE.Vector2(z, height + crown * (1 - k)))
  }
  arc(zb + rTop, height - rTop, rTop, Math.PI / 2, Math.PI)
  for (let i = 1; i < steps; i++) pts.push(new THREE.Vector2(zb, height - rTop - ((height - rTop - rBottom) * i) / steps))
  arc(zb + rBottom, rBottom, rBottom, Math.PI, Math.PI * 1.5)
  return new THREE.Shape(pts)
}

/**
 * Extrudes a side outline across the width, then bends it so that at each
 * height it spans x from lo(t) to hi(t). The extrusion axis maps to -x, which
 * keeps the triangle winding outward.
 */
function bentSlab(shape: THREE.Shape, lo: (t: number) => number, hi: (t: number) => number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 8, steps: 1 })
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getX(i)
    const y = pos.getY(i)
    const s = pos.getZ(i)
    const t = Math.min(1, Math.max(0, y / H))
    pos.setXYZ(i, hi(t) - s * (hi(t) - lo(t)), y + STAND_H, z)
  }
  g.computeVertexNormals()
  return g
}

/** Thin strip along a slanted edge x = edge(t), between heights t0 and t1, on a face at depth z. */
function edgeStrip(edge: (t: number) => number, t0: number, t1: number, z: number, width: number) {
  const x0 = edge(t0)
  const x1 = edge(t1)
  const len = Math.hypot(x1 - x0, (t1 - t0) * H)
  return {
    position: [(x0 + x1) / 2, STAND_H + ((t0 + t1) / 2) * H, z] as [number, number, number],
    rotation: [0, 0, -Math.atan2(x1 - x0, (t1 - t0) * H)] as [number, number, number],
    args: [width, len] as [number, number],
  }
}

export function PlayStation5() {
  const parts = useMemo(() => {
    const wingShape = sideOutline(DEPTH, H, 0.026, 0.01, 0.004)
    const coreShape = sideOutline(DEPTH - 0.02, H - 0.014, 0.02, 0.006, 0)
    const geo = {
      left: bentSlab(wingShape, leftOuter, leftInner),
      right: bentSlab(wingShape, rightInner, rightOuter),
      // the core reaches a little under both wings so no gap shows
      core: bentSlab(
        coreShape,
        (t) => leftInner(t) - 0.002,
        (t) => rightInner(t) + 0.002,
      ),
    }
    const white = new THREE.MeshPhysicalMaterial({ color: '#f2f2f0', roughness: 0.32, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.25 })
    const gloss = new THREE.MeshPhysicalMaterial({ color: '#0a0a0c', roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 })
    const matte = new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.7 })
    const port = new THREE.MeshBasicMaterial({ color: '#030303' })
    const tongue = new THREE.MeshStandardMaterial({ color: '#2d2e31', roughness: 0.5 })
    const glow = emissiveMaterial(null, '#3d5bff', 1.8)
    for (const m of [port, tongue, glow]) {
      m.polygonOffset = true
      m.polygonOffsetFactor = -1
      m.polygonOffsetUnits = -1
    }
    return { geo, white, gloss, matte, port, tongue, glow }
  }, [])
  useEffect(
    () => () => {
      const p = parts
      Object.values(p.geo).forEach((g) => g.dispose())
      ;[p.white, p.gloss, p.matte, p.port, p.tongue, p.glow].forEach((m) => m.dispose())
    },
    [parts],
  )
  const p = parts
  const coreFront = (DEPTH - 0.02) / 2 + GAP
  const center = (t: number) => (leftInner(t) + rightInner(t)) / 2
  const onCore = (t: number) => [center(t), STAND_H + t * H, coreFront] as [number, number, number]
  const glowL = edgeStrip((t) => leftInner(t) + 0.0012, 0.05, 0.96, coreFront, 0.0012)
  const glowR = edgeStrip((t) => rightInner(t) - 0.0012, 0.05, 0.96, coreFront, 0.0012)
  const slot = edgeStrip(() => 0.0237, 0.067, 0.387, DEPTH / 2 + GAP, 0.0022)
  return (
    <ModelOrFallback name="playstation-5" size={PERIPHERALS.ps5.size}>
      <group>
        {/* round vertical stand */}
        <mesh material={p.matte} position={[-0.003, STAND_H / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[STAND_R - 0.004, STAND_R, STAND_H, 48]} />
        </mesh>
        <mesh geometry={p.geo.core} material={p.gloss} castShadow receiveShadow />
        <mesh geometry={p.geo.left} material={p.white} castShadow receiveShadow />
        <mesh geometry={p.geo.right} material={p.white} castShadow receiveShadow />

        {/* blue light along both sides of the core */}
        <mesh material={p.glow} position={glowL.position} rotation={glowL.rotation}>
          <planeGeometry args={glowL.args} />
        </mesh>
        <mesh material={p.glow} position={glowR.position} rotation={glowR.rotation}>
          <planeGeometry args={glowR.args} />
        </mesh>

        {/* front I/O: USB-A, USB-C, power and eject */}
        <group position={onCore(0.467)}>
          <mesh material={p.port}>
            <planeGeometry args={[0.0065, 0.0125]} />
          </mesh>
          <mesh material={p.tongue} position={[0.0012, 0, GAP]}>
            <planeGeometry args={[0.0018, 0.0105]} />
          </mesh>
        </group>
        <mesh material={p.port} position={onCore(0.42)}>
          <planeGeometry args={[0.003, 0.0085]} />
        </mesh>
        <mesh material={p.tongue} position={onCore(0.18)}>
          <planeGeometry args={[0.0015, 0.011]} />
        </mesh>
        <mesh material={p.tongue} position={onCore(0.12)}>
          <planeGeometry args={[0.0015, 0.011]} />
        </mesh>

        {/* disc slot on the front edge of the right wing */}
        <mesh material={p.port} position={slot.position} rotation={slot.rotation}>
          <planeGeometry args={slot.args} />
        </mesh>
      </group>
    </ModelOrFallback>
  )
}
