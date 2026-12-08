import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial } from '../../materials/common'
import { canvasTexture, decalMaterial } from '../../materials/decals'
import { ModelOrFallback } from './ModelOrFallback'

/*
 * Sony PlayStation 5 (2020, disc edition) standing on its round stand,
 * modelled from Sony's product shots: 390 x 104 x 260 mm.
 *
 * Seen from the front, the left wing flares out toward the top (39 mm left
 * of center at the base, 51 mm at the tip) while the right wing bulges at
 * the bottom around the disc drive (51 mm at the base, 37 mm at the tip).
 * The wings are thin shells that curl in over the front and back edges, so
 * from the front they read as white bands reaching the glossy black core.
 * Between wings and core, the dark vent body; blue light along the core;
 * USB ports and buttons on its front; the disc slot on the right wing.
 */

const H = 0.39
const DEPTH = 0.26
const STAND_H = 0.012
const STAND_R = 0.07
const SHELL = 0.0035
/** Depth over which a wing curls in at its front and back edges. */
const CURL = 0.034
const GAP = 0.0003

const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** Front-view outline, by height fraction t (0 at the base, 1 at the top). */
const leftOuter = (t: number) => -(0.039 + 0.012 * t)
const leftInner = (t: number) => leftOuter(t) + 0.016
const rightOuter = (t: number) => 0.051 - 0.008 * t - 0.006 * smooth(0.85, 1, t)
const rightInner = (t: number) => 0.0106 + 0.0104 * t

/** 1 at the front and back edges of a wing, 0 over its middle. */
const curlAt = (z: number) => smooth(DEPTH / 2 - CURL, DEPTH / 2, z) + smooth(-DEPTH / 2 + CURL, -DEPTH / 2, z)

/** Wing top edge: rounded corners and a slight crown. */
function wingTop(z: number) {
  const r = 0.03
  const half = DEPTH / 2
  const crown = 0.004 * (1 - (z / half) ** 2)
  const d = Math.abs(z) - (half - r)
  return H + crown - (d > 0 ? r - Math.sqrt(Math.max(0, r * r - d * d)) : 0)
}
function wingBottom(z: number) {
  const r = 0.008
  const d = Math.abs(z) - (DEPTH / 2 - r)
  return d > 0 ? r - Math.sqrt(Math.max(0, r * r - d * d)) : 0
}

/**
 * A wing as a thin curved shell over a (z, y) grid. side -1 is the left
 * wing, +1 the right; outer(t) is its outer face over the middle, edge(t)
 * where its curled front and back edges end (the core's sides).
 */
function wingGeometry(side: -1 | 1, outer: (t: number) => number, edge: (t: number) => number) {
  const NU = 44
  const NV = 72
  const point = (u: number, v: number, s: number) => {
    const z = -DEPTH / 2 + u * DEPTH
    const y0 = wingBottom(z)
    const y = y0 + v * (wingTop(z) - y0)
    const t = Math.min(1, y / H)
    const c = curlAt(z)
    // outer face slides from outer(t) toward edge(t) as the shell curls in
    const o = outer(t) + c * (edge(t) - side * SHELL - outer(t))
    return [o - side * s * SHELL, y + STAND_H, z]
  }
  const pos: number[] = []
  const idx: number[] = []
  const grid = (s: number) => {
    const base = pos.length / 3
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...point(i / NU, j / NV, s))
    for (let j = 0; j < NV; j++)
      for (let i = 0; i < NU; i++) {
        const a = base + j * (NU + 1) + i
        idx.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1)
      }
  }
  grid(0)
  grid(1)
  // rim joining the two faces all around
  const ring: [number, number][] = []
  for (let i = 0; i < NU; i++) ring.push([i / NU, 0])
  for (let j = 0; j < NV; j++) ring.push([1, j / NV])
  for (let i = NU; i > 0; i--) ring.push([i / NU, 1])
  for (let j = NV; j > 0; j--) ring.push([0, j / NV])
  const base = pos.length / 3
  for (const [u, v] of ring) pos.push(...point(u, v, 0), ...point(u, v, 1))
  for (let k = 0; k < ring.length; k++) {
    const a = base + 2 * k
    const b = base + 2 * ((k + 1) % ring.length)
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Side outline (z, y) of the core and vent body: a rounded rectangle, dense along its height. */
function sideOutline(depth: number, height: number, rTop: number, rBottom: number) {
  const pts: THREE.Vector2[] = []
  const zf = depth / 2
  const zb = -depth / 2
  const steps = 40
  const arc = (cz: number, cy: number, r: number, a0: number, a1: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8
      pts.push(new THREE.Vector2(cz + Math.cos(a) * r, cy + Math.sin(a) * r))
    }
  }
  arc(zf - rBottom, rBottom, rBottom, -Math.PI / 2, 0)
  for (let i = 1; i < steps; i++) pts.push(new THREE.Vector2(zf, rBottom + ((height - rTop - rBottom) * i) / steps))
  arc(zf - rTop, height - rTop, rTop, 0, Math.PI / 2)
  arc(zb + rTop, height - rTop, rTop, Math.PI / 2, Math.PI)
  for (let i = 1; i < steps; i++) pts.push(new THREE.Vector2(zb, height - rTop - ((height - rTop - rBottom) * i) / steps))
  arc(zb + rBottom, rBottom, rBottom, Math.PI, Math.PI * 1.5)
  return new THREE.Shape(pts)
}

/** Extrudes a side outline across the width and bends it to span lo(t)..hi(t) at each height. */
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

/** Where the right wing's curled front reaches x at height t: depth and the tilt of its surface there. */
function onRightFront(x: number, t: number) {
  const surf = (z: number) => rightOuter(t) + curlAt(z) * (rightInner(t) - SHELL - rightOuter(t))
  let a = DEPTH / 2 - CURL
  let b = DEPTH / 2
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2
    if (surf(m) > x) a = m
    else b = m
  }
  const z = (a + b) / 2
  const dxdz = (surf(z + 1e-4) - surf(z - 1e-4)) / 2e-4
  return { z, angle: Math.atan2(1, -dxdz) }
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

/** PlayStation logo, debossed light grey on the white wing. */
function logoTexture() {
  return canvasTexture('ps5-logo', 128, 128, (ctx) => {
    ctx.fillStyle = 'rgba(150,150,154,0.85)'
    // the P: a tall slanted stem with its bowl
    ctx.beginPath()
    ctx.moveTo(44, 18)
    ctx.lineTo(60, 14)
    ctx.lineTo(60, 92)
    ctx.lineTo(44, 98)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(60, 14)
    ctx.bezierCurveTo(96, 22, 98, 58, 64, 56)
    ctx.lineTo(64, 44)
    ctx.bezierCurveTo(78, 44, 76, 28, 60, 28)
    ctx.closePath()
    ctx.fill()
    // the S, lying flat at the foot of the P
    ctx.beginPath()
    ctx.moveTo(16, 92)
    ctx.bezierCurveTo(10, 84, 30, 76, 44, 74)
    ctx.lineTo(44, 82)
    ctx.bezierCurveTo(34, 84, 24, 88, 30, 90)
    ctx.bezierCurveTo(42, 92, 60, 86, 72, 80)
    ctx.lineTo(72, 88)
    ctx.bezierCurveTo(56, 96, 26, 102, 16, 92)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(64, 76)
    ctx.bezierCurveTo(90, 64, 120, 66, 112, 78)
    ctx.bezierCurveTo(108, 84, 92, 90, 66, 98)
    ctx.lineTo(66, 90)
    ctx.bezierCurveTo(84, 84, 100, 80, 98, 76)
    ctx.bezierCurveTo(94, 72, 80, 76, 64, 84)
    ctx.closePath()
    ctx.fill()
  })
}

/** Vent fins seen in the top gap between the wings and the core. */
function ventTexture() {
  const tex = canvasTexture('ps5-vents', 64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0d0d0f'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#26272b'
    for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 3)
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

export function PlayStation5() {
  const parts = useMemo(() => {
    const wingL = (t: number) => leftInner(t)
    const geo = {
      left: wingGeometry(-1, leftOuter, wingL),
      right: wingGeometry(1, rightOuter, rightInner),
      // glossy core: between the curled wing edges, set back from them
      core: bentSlab(
        sideOutline(DEPTH - 0.02, H - 0.014, 0.022, 0.006),
        (t) => leftInner(t) - 0.0015,
        (t) => rightInner(t) + 0.0015,
      ),
      // vent body filling the space behind the wings' middle
      vents: bentSlab(
        sideOutline(DEPTH - 2 * CURL + 0.01, H - 0.02, 0.016, 0.004),
        (t) => leftOuter(t) + SHELL + 0.0005,
        (t) => rightOuter(t) - SHELL - 0.0005,
      ),
    }
    const vt = ventTexture()
    vt.repeat.set(1, 1)
    const white = new THREE.MeshPhysicalMaterial({
      color: '#f3f3f1',
      roughness: 0.3,
      metalness: 0,
      clearcoat: 0.4,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
    })
    // a softer gloss: a mirror finish picks up the whole room and reads brown under warm light
    const gloss = new THREE.MeshPhysicalMaterial({ color: '#08080a', roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.14, envMapIntensity: 0.55 })
    const vent = new THREE.MeshStandardMaterial({ color: '#2a2b2f', map: vt, roughness: 0.75 })
    const matte = new THREE.MeshStandardMaterial({ color: '#0f0f11', roughness: 0.75, envMapIntensity: 0.5 })
    const port = new THREE.MeshBasicMaterial({ color: '#030303' })
    const tongue = new THREE.MeshStandardMaterial({ color: '#2d2e31', roughness: 0.5 })
    const glow = emissiveMaterial(null, '#3d5bff', 1.8)
    for (const m of [port, tongue, glow]) {
      m.polygonOffset = true
      m.polygonOffsetFactor = -1
      m.polygonOffsetUnits = -1
    }
    const logo = decalMaterial(logoTexture(), 0.35)
    return { geo, white, gloss, vent, matte, port, tongue, glow, logo }
  }, [])
  useEffect(
    () => () => {
      const p = parts
      Object.values(p.geo).forEach((g) => g.dispose())
      ;[p.white, p.gloss, p.vent, p.matte, p.port, p.tongue, p.glow, p.logo].forEach((m) => m.dispose())
    },
    [parts],
  )
  const p = parts
  const coreFront = (DEPTH - 0.02) / 2 + GAP
  const center = (t: number) => (leftInner(t) + rightInner(t)) / 2
  const onCore = (t: number) => [center(t), STAND_H + t * H, coreFront] as [number, number, number]
  const glowL = edgeStrip((t) => leftInner(t) + 0.0032, 0.05, 0.955, coreFront, 0.0016)
  const glowR = edgeStrip((t) => rightInner(t) - 0.0032, 0.05, 0.955, coreFront, 0.0016)
  const slotFace = onRightFront(0.0255, 0.227)
  // logo on the left wing, near its top front corner
  const logoT = 0.86
  const logoZ = 0.07
  return (
    <ModelOrFallback name="playstation-5" size={PERIPHERALS.ps5.size}>
      <group>
        {/* round vertical stand */}
        <mesh material={p.matte} position={[-0.003, STAND_H / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[STAND_R - 0.004, STAND_R, STAND_H, 48]} />
        </mesh>
        <mesh geometry={p.geo.vents} material={p.vent} receiveShadow />
        <mesh geometry={p.geo.core} material={p.gloss} castShadow receiveShadow />
        <mesh geometry={p.geo.left} material={p.white} castShadow receiveShadow />
        <mesh geometry={p.geo.right} material={p.white} castShadow receiveShadow />
        <mesh material={p.logo} position={[leftOuter(logoT) - GAP * 3, STAND_H + logoT * H, logoZ]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.018, 0.018]} />
        </mesh>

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

        {/* disc slot, on the curled front of the right wing */}
        <mesh
          material={p.port}
          position={[0.0255 + Math.sin(slotFace.angle) * 0.0004, STAND_H + 0.227 * H, slotFace.z + Math.cos(slotFace.angle) * 0.0004]}
          rotation={[0, slotFace.angle, 0]}
        >
          <planeGeometry args={[0.0022, 0.125]} />
        </mesh>
      </group>
    </ModelOrFallback>
  )
}
