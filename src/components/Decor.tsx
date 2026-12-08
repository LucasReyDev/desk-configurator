import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useShallow } from 'zustand/react/shallow'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { useNight, useSetupStore } from '../store/useSetupStore'
import { roomBounds } from '../utils/room'
import { createCanvas, mulberry32 } from '../materials/noise'
import { fineNoise, variant, wood } from '../materials/textures'
import { emissiveMaterial } from '../materials/common'

/*
 * Low-poly room furnishing (config.decorOn), in world space. A pure layout
 * pass turns the room bounds into floor footprints: everything keeps out of
 * the desk clear zone (desk, chair, speaker stands), stays inside the walls
 * and never overlaps another item; whatever does not fit is skipped.
 */

interface Rect {
  x0: number
  x1: number
  z0: number
  z1: number
}

type Wall = 'front' | 'back' | 'left' | 'right'

/** Footprint center on the floor; rotY turns the item's local +Z (its front) toward the room. */
interface Pose {
  x: number
  z: number
  rotY: number
}

interface LayoutInput {
  xMin: number
  xMax: number
  zBack: number
  zFront: number
  height: number
  width: number
  depth: number
  windowsOn: boolean
}

interface Layout {
  rug: { x: number; z: number; w: number; d: number } | null
  sofa: { pose: Pose; width: number; wall: Wall; s: number } | null
  sideTable: Pose | null
  lamp: { pose: Pose; reach: number } | null
  art: { pose: Pose; w: number; h: number; y: number; wall: Wall } | null
  sideboard: { pose: Pose; length: number } | null
  tallPlant: Pose | null
  smallPlants: Pose[]
  /** every placed floor footprint, for overlap checks */
  footprints: (Rect & { name: string })[]
}

// gap to the walls (skirting is 12 mm thick)
const WALL_M = 0.03
const GAP = 0.06
// Room.tsx keeps the windows at least 0.5 m from the corners, so tall items may use the last 0.55 m of the left wall
const WINDOW_CORNER = 0.55
const SOFA_D = 0.9
const SOFA_MIN = 1.5
const SOFA_MAX = 2.0
const TABLE_W = 0.46
const LAMP_W = 0.36
const LAMP_REACH = 0.85
// the fig's leaves spread about 0.3 m around the trunk
const TALL_PLANT_W = 0.6
const SMALL_PLANT_W = 0.22
const SIDEBOARD_D = 0.4
// stays under the lowest window sill (0.45 m), so the sideboard may stand below the windows
const SIDEBOARD_H = 0.42
const SIDEBOARD_MIN = 1.1
const SIDEBOARD_MAX = 1.6
const ART_H = 0.68

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1

function computeLayout(b: LayoutInput): Layout {
  const { xMin, xMax, zBack, zFront } = b
  const clear: Rect = { x0: -b.width / 2 - 0.75, x1: b.width / 2 + 0.75, z0: zBack - 1, z1: b.depth / 2 + 1.1 }
  // tall items keep off the window stretch of the left wall
  const windowBand: Rect | null = b.windowsOn
    ? { x0: xMin - 1, x1: xMin + 0.6, z0: zBack + WINDOW_CORNER, z1: zFront - WINDOW_CORNER }
    : null
  const placed: (Rect & { name: string })[] = []

  /** bandInset lets an item reach that far past the window band (the fig's canopy may overlap a window edge) */
  const blockers = (tall: boolean, bandInset = 0) => {
    const list: Rect[] = [clear, ...placed]
    if (tall && windowBand) list.push({ ...windowBand, z0: windowBand.z0 + bandInset, z1: windowBand.z1 - bandInset })
    return list
  }
  const inside = (r: Rect, m: number) =>
    r.x0 >= xMin + m - 1e-6 && r.x1 <= xMax - m + 1e-6 && r.z0 >= zBack + m - 1e-6 && r.z1 <= zFront - m + 1e-6
  const fits = (r: Rect, tall: boolean, m = WALL_M, bandInset = 0) =>
    inside(r, m) && !blockers(tall, bandInset).some((o) => overlaps(r, o))
  const add = (r: Rect, name: string) => placed.push({ ...r, name })

  // walls: s runs along the wall, d is the distance from it into the room
  const sRange = (w: Wall): [number, number] =>
    w === 'front' || w === 'back' ? [xMin + WALL_M, xMax - WALL_M] : [zBack + WALL_M, zFront - WALL_M]
  const rectAt = (w: Wall, s0: number, s1: number, d0: number, d1: number): Rect => {
    switch (w) {
      case 'front':
        return { x0: s0, x1: s1, z0: zFront - d1, z1: zFront - d0 }
      case 'back':
        return { x0: s0, x1: s1, z0: zBack + d0, z1: zBack + d1 }
      case 'left':
        return { x0: xMin + d0, x1: xMin + d1, z0: s0, z1: s1 }
      case 'right':
        return { x0: xMax - d1, x1: xMax - d0, z0: s0, z1: s1 }
    }
  }
  const poseAt = (w: Wall, s: number, d: number): Pose => {
    switch (w) {
      case 'front':
        return { x: s, z: zFront - d, rotY: Math.PI }
      case 'back':
        return { x: s, z: zBack + d, rotY: 0 }
      case 'left':
        return { x: xMin + d, z: s, rotY: Math.PI / 2 }
      case 'right':
        return { x: xMax - d, z: s, rotY: -Math.PI / 2 }
    }
  }
  /** Free stretches of a wall for a band of the given depth. */
  const freeRuns = (w: Wall, depth: number, tall: boolean): [number, number][] => {
    const [a, c] = sRange(w)
    const band = rectAt(w, a, c, WALL_M, WALL_M + depth)
    let runs: [number, number][] = [[a, c]]
    for (const o of blockers(tall)) {
      if (!overlaps(band, o)) continue
      const along = w === 'front' || w === 'back'
      const lo = (along ? o.x0 : o.z0) - GAP
      const hi = (along ? o.x1 : o.z1) + GAP
      runs = runs.flatMap(([r0, r1]): [number, number][] => {
        if (hi <= r0 || lo >= r1) return [[r0, r1]]
        const out: [number, number][] = []
        if (lo > r0) out.push([r0, lo])
        if (hi < r1) out.push([hi, r1])
        return out
      })
    }
    return runs
  }
  const longest = (runs: [number, number][]) =>
    runs.reduce<[number, number] | null>((best, r) => (!best || r[1] - r[0] > best[1] - best[0] ? r : best), null)

  // rug under the desk front and the chair; it stays inside the clear zone, so nothing else overlaps it
  let rug: Layout['rug'] = null
  {
    const x0 = Math.max(-b.width / 2 - 0.5, xMin + 0.2)
    const x1 = Math.min(b.width / 2 + 0.5, xMax - 0.2)
    const z0 = Math.max(-b.depth / 2 + 0.2, zBack + 0.1)
    const z1 = Math.min(b.depth / 2 + 1.0, zFront - 0.2)
    if (x1 - x0 >= 1.2 && z1 - z0 >= 1.0) rug = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }
  }

  // plants sit in the corners, pots against both walls; the tall one goes first so the sofa packs around it
  const corner = (cx: 'l' | 'r', cz: 'b' | 'f', size: number, m: number): { rect: Rect; pose: Pose } => {
    const x0 = cx === 'l' ? xMin + m : xMax - m - size
    const z0 = cz === 'b' ? zBack + m : zFront - m - size
    const rect = { x0, x1: x0 + size, z0, z1: z0 + size }
    return { rect, pose: { x: x0 + size / 2, z: z0 + size / 2, rotY: 0 } }
  }
  let tallPlant: Pose | null = null
  for (const [cx, cz] of [
    ['l', 'f'],
    ['l', 'b'],
    ['r', 'b'],
    ['r', 'f'],
  ] as const) {
    const c = corner(cx, cz, TALL_PLANT_W, WALL_M)
    if (fits(c.rect, true, WALL_M, 0.12)) {
      tallPlant = c.pose
      add(c.rect, 'tallPlant')
      break
    }
  }
  // sofa on the longest free wall stretch, side table and lamp at its ends
  let sofa: Layout['sofa'] = null
  let sideTable: Layout['sideTable'] = null
  let lamp: Layout['lamp'] = null
  for (const w of ['front', 'right', 'back', 'left'] as const) {
    const run = longest(freeRuns(w, SOFA_D, true))
    if (!run) continue
    const len = run[1] - run[0]
    if (len < SOFA_MIN) continue
    const extras = TABLE_W + LAMP_W + 2 * GAP
    const width = len - extras >= SOFA_MIN ? Math.min(SOFA_MAX, len - extras) : Math.min(SOFA_MAX, len)
    const total = width + (len - extras >= SOFA_MIN ? extras : 0)
    const start = run[0] + (len - total) / 2 + (total > width ? TABLE_W + GAP : 0)
    const s = start + width / 2
    sofa = { pose: poseAt(w, s, WALL_M + SOFA_D / 2), width, wall: w, s }
    add(rectAt(w, start, start + width, WALL_M, WALL_M + SOFA_D), 'sofa')
    // side table on the low-s end and lamp on the other; each falls back to the free end
    const ends = [start - GAP, start + width + GAP]
    const endRect = (side: number, size: number, d0: number) => {
      const s0 = side === 0 ? ends[0] - size : ends[1]
      return { s: s0 + size / 2, rect: rectAt(w, s0, s0 + size, WALL_M + d0, WALL_M + d0 + size) }
    }
    const placeTable = (side: number) => {
      const e = endRect(side, TABLE_W, 0.2)
      if (!fits(e.rect, true)) return false
      sideTable = poseAt(w, e.s, WALL_M + 0.2 + TABLE_W / 2)
      add(e.rect, 'table')
      return true
    }
    const placeLamp = (side: number) => {
      const e = endRect(side, LAMP_W, 0.12)
      if (!fits(e.rect, true)) return false
      const d = WALL_M + 0.12 + LAMP_W / 2
      const p = poseAt(w, e.s, d)
      const toward = poseAt(w, s, d)
      // the arc reaches along the wall toward the sofa: local +X points there
      const rotY = Math.atan2(-(toward.z - p.z), toward.x - p.x)
      lamp = { pose: { ...p, rotY }, reach: Math.min(LAMP_REACH, width / 2) }
      add(e.rect, 'lamp')
      return true
    }
    if (!placeTable(0)) placeTable(1)
    if (!placeLamp(1)) placeLamp(0)
    break
  }

  // art above the sofa, never on the window wall
  let art: Layout['art'] = null
  if (sofa && !(sofa.wall === 'left' && b.windowsOn)) {
    const w = Math.min(1.0, sofa.width * 0.5)
    const h = Math.min(ART_H, w * 0.72)
    // bottom edge about 25 cm above the sofa back, lower under a low ceiling
    const y = Math.min(1.01 + h / 2, b.height - 0.3 - h / 2)
    if (y - h / 2 > 0.95) art = { pose: poseAt(sofa.wall, sofa.s, 0), w, h, y, wall: sofa.wall }
  }

  // low sideboard: under the windows when possible (it stays below the sill), else any free wall
  let sideboard: Layout['sideboard'] = null
  const boardWalls: Wall[] = b.windowsOn ? ['left', 'right', 'back', 'front'] : ['right', 'left', 'back', 'front']
  for (const w of boardWalls) {
    const run = longest(freeRuns(w, SIDEBOARD_D, false))
    if (!run || run[1] - run[0] < SIDEBOARD_MIN) continue
    const length = Math.min(SIDEBOARD_MAX, run[1] - run[0])
    const mid = w === 'left' ? (zBack + zFront) / 2 : (run[0] + run[1]) / 2
    const s = Math.min(Math.max(mid, run[0] + length / 2), run[1] - length / 2)
    sideboard = { pose: poseAt(w, s, WALL_M + SIDEBOARD_D / 2), length }
    add(rectAt(w, s - length / 2, s + length / 2, WALL_M, WALL_M + SIDEBOARD_D), 'sideboard')
    break
  }

  const smallPlants: Pose[] = []
  for (const [cx, cz] of [
    ['r', 'b'],
    ['l', 'b'],
    ['r', 'f'],
    ['l', 'f'],
  ] as const) {
    if (smallPlants.length >= 2) break
    // pots may touch the skirting: corner slivers beside the desk are narrow
    const c = corner(cx, cz, SMALL_PLANT_W, 0.015)
    if (fits(c.rect, true, 0.015)) {
      smallPlants.push({ ...c.pose, rotY: smallPlants.length * 1.3 })
      add(c.rect, 'smallPlant')
    }
  }

  return { rug, sofa, sideTable, lamp, art, sideboard, tallPlant, smallPlants, footprints: placed }
}

/* ------------------------------------------------------------------ */
/* Shared resources                                                    */
/* ------------------------------------------------------------------ */

type GpuResource = THREE.BufferGeometry | THREE.Material | THREE.Texture

/** Frees the GPU resources of a memoized record when it is rebuilt or the component unmounts. */
function useDispose(res: Record<string, GpuResource | GpuResource[]>) {
  useEffect(
    () => () => {
      for (const v of Object.values(res)) for (const r of Array.isArray(v) ? v : [v]) r.dispose()
    },
    [res],
  )
}

const BOOK_COLORS = ['#33474f', '#b4583b', '#d9cdb2', '#6e7360', '#262626', '#c39b4a']

/**
 * Leaf: a folded diamond pointing +Y (length 1), top face +Z, midrib raised.
 * w1 and w2 are the half-widths at 30 % and 68 % of the length.
 */
function leafGeometry(w1: number, w2: number) {
  const B = [0, 0, 0]
  const L1 = [-w1, 0.3, -0.06]
  const R1 = [w1, 0.3, -0.06]
  const L2 = [-w2, 0.68, -0.04]
  const R2 = [w2, 0.68, -0.04]
  const T = [0, 1, 0.02]
  const M1 = [0, 0.3, 0.05]
  const M2 = [0, 0.68, 0.04]
  const tris = [B, R1, M1, B, M1, L1, M1, R1, R2, M1, R2, M2, M1, M2, L2, M1, L2, L1, M2, R2, T, M2, T, L2]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3))
  return g
}

interface LeafSpec {
  pos: THREE.Vector3
  /** heading of the leaf tip around Y */
  yaw: number
  /** tip elevation above horizontal */
  pitch: number
  /** roll about the leaf's own axis */
  roll: number
  length: number
  width: number
  color: THREE.Color
}

const Y_AXIS = new THREE.Vector3(0, 1, 0)
const X_AXIS = new THREE.Vector3(1, 0, 0)

/** Merges transformed copies of one leaf into a single flat-shaded, vertex-colored mesh. */
function mergeLeaves(base: THREE.BufferGeometry, leaves: LeafSpec[]) {
  const qYaw = new THREE.Quaternion()
  const qPitch = new THREE.Quaternion()
  const qRoll = new THREE.Quaternion()
  const m = new THREE.Matrix4()
  const parts = leaves.map((l) => {
    const g = base.clone()
    // the leaf lies flat with its tip toward -Z after the pitch, then turns to its heading
    qYaw.setFromAxisAngle(Y_AXIS, l.yaw)
    qPitch.setFromAxisAngle(X_AXIS, l.pitch - Math.PI / 2)
    qRoll.setFromAxisAngle(Y_AXIS, l.roll)
    const q = qYaw.multiply(qPitch).multiply(qRoll)
    m.compose(l.pos, q, new THREE.Vector3(l.width, l.length, l.length * 0.6))
    g.applyMatrix4(m)
    const n = g.getAttribute('position').count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) l.color.toArray(col, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  })
  const merged = mergeGeometries(parts) ?? new THREE.BufferGeometry()
  parts.forEach((p) => p.dispose())
  merged.computeVertexNormals()
  return merged
}

/** Tip direction of a leaf with this yaw, flat on the ground. */
const headingVec = (yaw: number) => new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))

const GREEN_DARK = new THREE.Color('#2c5229')
const GREEN_LIGHT = new THREE.Color('#5f8f47')
const leafTone = (rand: () => number, bias = 0) =>
  GREEN_DARK.clone().lerp(GREEN_LIGHT, Math.min(1, Math.max(0, 0.35 + bias + (rand() - 0.5) * 0.5)))

/** Tapered cylinder from a to b. */
function stem(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) {
  const dir = b.clone().sub(a)
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 6, 1, true)
  const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.clone().normalize())
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
  return g
}

const TALL_POT_H = 0.42
const SMALL_POT_H = 0.24
const TINY_POT_H = 0.12

/** Fiddle-leaf fig: a trunk and two branches with broad leaves along their upper part. */
function buildFig() {
  const rand = mulberry32(1701)
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const stems: [THREE.Vector3, THREE.Vector3, number, number][] = [
    [v(0, TALL_POT_H - 0.04, 0), v(0.03, 1.62, 0.01), 0.024, 0.012],
    [v(0.01, 1.0, 0), v(0.17, 1.5, 0.07), 0.012, 0.007],
    [v(0.02, 1.12, 0), v(-0.13, 1.7, -0.09), 0.011, 0.006],
  ]
  const leaves: LeafSpec[] = []
  stems.forEach(([a, b], si) => {
    const count = si === 0 ? 16 : 10
    const from = si === 0 ? 0.45 : 0.15
    for (let i = 0; i < count; i++) {
      const t = from + ((1 - from) * (i + rand() * 0.6)) / count
      const yaw = i * 2.39996 + si * 1.1 + (rand() - 0.5) * 0.4
      const length = 0.2 + rand() * 0.1 + (1 - t) * 0.04
      const pos = a.clone().lerp(b, t).add(headingVec(yaw).multiplyScalar(0.025))
      leaves.push({
        pos,
        yaw,
        pitch: -0.25 + rand() * 0.9 + t * 0.3,
        roll: (rand() - 0.5) * 0.8,
        length,
        width: length * 0.72,
        color: leafTone(rand, t * 0.2 - 0.1),
      })
    }
  })
  const leafGeo = leafGeometry(0.32, 0.42)
  const leavesGeo = mergeLeaves(leafGeo, leaves)
  leafGeo.dispose()
  const parts = stems.map(([a, b, r0, r1]) => stem(a, b, r0, r1))
  const stemsGeo = mergeGeometries(parts) ?? new THREE.BufferGeometry()
  parts.forEach((p) => p.dispose())
  return { leaves: leavesGeo, stems: stemsGeo }
}

/** Snake plant: stiff upright blades fanning out of the soil. */
function buildSnake() {
  const rand = mulberry32(2203)
  const leaves: LeafSpec[] = []
  for (let i = 0; i < 11; i++) {
    const yaw = i * 2.39996 + rand() * 0.5
    const length = 0.38 + rand() * 0.3
    const r = 0.012 + rand() * 0.04
    const pos = headingVec(yaw + Math.PI)
      .multiplyScalar(r)
      .setY(SMALL_POT_H - 0.03)
    leaves.push({
      pos,
      yaw,
      pitch: 1.25 + rand() * 0.27,
      roll: (rand() - 0.5) * 1.2,
      length,
      width: 0.075 + rand() * 0.02,
      color: leafTone(rand, -0.15),
    })
  }
  const leafGeo = leafGeometry(0.5, 0.45)
  const geo = mergeLeaves(leafGeo, leaves)
  leafGeo.dispose()
  return geo
}

/** Small bushy plant for a shelf top: a dome of short round leaves. */
function buildBush() {
  const rand = mulberry32(3307)
  const leaves: LeafSpec[] = []
  for (let i = 0; i < 24; i++) {
    const yaw = i * 2.39996 + rand() * 0.3
    const up = rand()
    const pos = headingVec(yaw)
      .multiplyScalar(0.01 + (1 - up) * 0.045)
      .setY(TINY_POT_H - 0.01 + up * 0.08)
    const length = 0.07 + rand() * 0.04
    leaves.push({
      pos,
      yaw,
      pitch: -0.2 + up * 1.0 + rand() * 0.3,
      roll: (rand() - 0.5) * 0.6,
      length,
      width: length * 0.85,
      color: leafTone(rand, 0.2),
    })
  }
  const leafGeo = leafGeometry(0.42, 0.34)
  const geo = mergeLeaves(leafGeo, leaves)
  leafGeo.dispose()
  return geo
}

/** Off-white wool rug: speckled fibre noise and a double taupe border. */
function paintRug() {
  const W = 1024
  const H = 640
  const { canvas, ctx } = createCanvas(W, H)
  const img = ctx.createImageData(W, H)
  const rand = mulberry32(4409)
  for (let i = 0; i < W * H; i++) {
    const n = rand()
    const k = 0.94 + n * 0.06
    img.data[i * 4] = 226 * k
    img.data[i * 4 + 1] = 219 * k
    img.data[i * 4 + 2] = 205 * k
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  ctx.strokeStyle = 'rgba(150,134,112,0.75)'
  ctx.lineWidth = 14
  ctx.strokeRect(46, 46, W - 92, H - 92)
  ctx.lineWidth = 4
  ctx.strokeRect(78, 78, W - 156, H - 156)
  // faint tonal field inside the border
  ctx.fillStyle = 'rgba(190,178,158,0.12)'
  ctx.fillRect(96, 96, W - 192, H - 192)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Calm mid-century abstract: terracotta disc, sage arch, ochre dot, charcoal line. */
function paintArt() {
  const W = 1000
  const H = 720
  const { canvas, ctx } = createCanvas(W, H)
  ctx.fillStyle = '#ede5d7'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#7f8f78'
  ctx.beginPath()
  ctx.moveTo(470, H)
  ctx.lineTo(470, 390)
  ctx.arc(640, 390, 170, Math.PI, 0)
  ctx.lineTo(810, H)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#c2643f'
  ctx.beginPath()
  ctx.arc(360, 300, 165, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#d9a441'
  ctx.beginPath()
  ctx.arc(760, 170, 46, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2f3a45'
  ctx.fillRect(150, 520, 300, 120)
  ctx.strokeStyle = '#26282a'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(90, 120)
  ctx.bezierCurveTo(300, 60, 520, 640, 930, 560)
  ctx.stroke()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Room-independent materials and geometries, built once while the decor is on. */
function useDecorKit() {
  const kit = useMemo(() => {
    const fabricBump = variant(fineNoise('decor-fabric', 151, 0.25).bumpMap, 3, 3) ?? null
    const oakSet = wood('decor-oak', 161, { light: '#d6b88f', dark: '#b08a5e', pore: '#7a5a3a' })
    // grain runs along texture Y; rotate it to run along the long side of boxes
    const oakMap = variant(oakSet.map, 1, 2, Math.PI / 2) ?? null
    const oakRough = variant(oakSet.roughnessMap, 1, 2, Math.PI / 2) ?? null
    const rugMap = paintRug()
    const artMap = paintArt()
    const fig = buildFig()
    const fabricOpts = {
      roughness: 0.95,
      sheen: 0.6,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#f1e9dc'),
      bumpMap: fabricBump,
      bumpScale: 0.6,
    }
    return {
      // textures owned here (the cached base sets are shared and never disposed)
      fabricBump: fabricBump ?? [],
      oakMap: oakMap ?? [],
      oakRough: oakRough ?? [],
      rugMap,
      artMap,
      // materials
      fabric: new THREE.MeshPhysicalMaterial({ color: '#c3b9a9', ...fabricOpts }),
      cushion: new THREE.MeshPhysicalMaterial({ color: '#cfc6b7', ...fabricOpts }),
      pillowSage: new THREE.MeshPhysicalMaterial({ color: '#8b9879', ...fabricOpts }),
      pillowRust: new THREE.MeshPhysicalMaterial({ color: '#b2633f', ...fabricOpts }),
      oak: new THREE.MeshStandardMaterial({ map: oakMap, roughnessMap: oakRough, roughness: 0.75 }),
      blackMetal: new THREE.MeshStandardMaterial({ color: '#1e1e20', metalness: 0.7, roughness: 0.45 }),
      marble: new THREE.MeshStandardMaterial({ color: '#e6e3dd', roughness: 0.3 }),
      ceramic: new THREE.MeshStandardMaterial({ color: '#ebe9e3', roughness: 0.55, side: THREE.DoubleSide }),
      ceramicDark: new THREE.MeshStandardMaterial({ color: '#3b3936', roughness: 0.6, side: THREE.DoubleSide }),
      terracotta: new THREE.MeshStandardMaterial({ color: '#b8694b', roughness: 0.9, side: THREE.DoubleSide }),
      glaze: new THREE.MeshStandardMaterial({ color: '#5f6e69', roughness: 0.28, side: THREE.DoubleSide }),
      soil: new THREE.MeshStandardMaterial({ color: '#3a2c21', roughness: 1 }),
      leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide }),
      bark: new THREE.MeshStandardMaterial({ color: '#6b5539', roughness: 0.9 }),
      shade: new THREE.MeshStandardMaterial({
        color: '#f3eee6',
        roughness: 0.8,
        emissive: new THREE.Color('#ffdcb0'),
        emissiveIntensity: 0.25,
        side: THREE.DoubleSide,
      }),
      bulb: emissiveMaterial(null, '#ffe6c4', 2.5),
      rug: new THREE.MeshStandardMaterial({ map: rugMap, roughness: 1 }),
      art: new THREE.MeshStandardMaterial({ map: artMap, roughness: 0.85 }),
      passepartout: new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.9 }),
      frameBlack: new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.5 }),
      books: BOOK_COLORS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 })),
      // geometries
      box: new THREE.BoxGeometry(1, 1, 1),
      plane: new THREE.PlaneGeometry(1, 1),
      cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
      cyl24: new THREE.CylinderGeometry(1, 1, 1, 24),
      potTall: new THREE.CylinderGeometry(0.2, 0.16, TALL_POT_H, 20, 1, true),
      potSmall: new THREE.CylinderGeometry(0.1, 0.085, SMALL_POT_H, 16, 1, true),
      potTiny: new THREE.CylinderGeometry(0.065, 0.055, TINY_POT_H, 14, 1, true),
      figLeaves: fig.leaves,
      figStems: fig.stems,
      snake: buildSnake(),
      bush: buildBush(),
      vase: new THREE.LatheGeometry(
        [
          [0, 0],
          [0.05, 0],
          [0.066, 0.04],
          [0.07, 0.1],
          [0.056, 0.18],
          [0.03, 0.24],
          [0.027, 0.28],
          [0.035, 0.3],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        14,
      ),
      shadeGeo: new THREE.SphereGeometry(0.17, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      bulbGeo: new THREE.SphereGeometry(0.035, 10, 6),
      pebble: new THREE.SphereGeometry(0.045, 12, 8),
      pillow: new RoundedBoxGeometry(0.42, 0.42, 0.13, 2, 0.06),
    }
  }, [])
  useDispose(kit)
  return kit
}

type DecorKit = ReturnType<typeof useDecorKit>

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

const PoseGroup = ({ pose, children }: { pose: Pose; children: ReactNode }) => (
  <group position={[pose.x, 0, pose.z]} rotation={[0, pose.rotY, 0]}>
    {children}
  </group>
)

function Rug({ kit, rug }: { kit: DecorKit; rug: NonNullable<Layout['rug']> }) {
  const { w, d } = rug
  const owned = useMemo(() => {
    const r = 0.06
    const s = new THREE.Shape()
    s.moveTo(-w / 2 + r, -d / 2)
    s.lineTo(w / 2 - r, -d / 2)
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r)
    s.lineTo(w / 2, d / 2 - r)
    s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2)
    s.lineTo(-w / 2 + r, d / 2)
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r)
    s.lineTo(-w / 2, -d / 2 + r)
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false, curveSegments: 5 })
    // extrude UVs are in meters: stretch the painted rug over the whole top
    const pos = g.getAttribute('position')
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / d + 0.5)
    g.rotateX(-Math.PI / 2)
    return { geo: g }
  }, [w, d])
  useDispose(owned)
  // 1 mm lift plus 3 mm pile: top at 4 mm, clear of the floor plane
  return <mesh geometry={owned.geo} material={kit.rug} position={[rug.x, 0.001, rug.z]} receiveShadow />
}

const SOFA_ARM = 0.15
const SOFA_SEAT_Y = 0.29

/** Low 2.5-seater: oak feet, plinth, slim arms, two seat and two back cushions, throw pillows. */
function Sofa({ kit, width: W }: { kit: DecorKit; width: number }) {
  const D = SOFA_D
  const cw = (W - 2 * SOFA_ARM) / 2 - 0.008
  const g = useMemo(
    () => ({
      base: new RoundedBoxGeometry(W, 0.2, SOFA_D, 2, 0.03),
      arm: new RoundedBoxGeometry(SOFA_ARM, 0.5, SOFA_D, 2, 0.045),
      back: new RoundedBoxGeometry(W - 0.02, 0.47, 0.2, 2, 0.05),
      seat: new RoundedBoxGeometry(cw, 0.15, SOFA_D - 0.22, 2, 0.05),
      backCushion: new RoundedBoxGeometry(cw, 0.38, 0.17, 2, 0.07),
    }),
    [W, cw],
  )
  useDispose(g)
  const legX = W / 2 - 0.08
  const legZ = D / 2 - 0.08
  return (
    <group>
      {[
        [-legX, -legZ],
        [legX, -legZ],
        [-legX, legZ],
        [legX, legZ],
      ].map(([x, z]) => (
        <mesh
          key={`${x}${z}`}
          geometry={kit.cyl8}
          material={kit.oak}
          position={[x, 0.045, z]}
          scale={[0.02, 0.09, 0.02]}
        />
      ))}
      <mesh geometry={g.base} material={kit.fabric} position={[0, 0.19, 0]} castShadow receiveShadow />
      <mesh
        geometry={g.back}
        material={kit.fabric}
        position={[0, SOFA_SEAT_Y + 0.235, -D / 2 + 0.1]}
        castShadow
        receiveShadow
      />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={g.arm}
          material={kit.fabric}
          position={[side * (W / 2 - SOFA_ARM / 2), 0.34, 0]}
          castShadow
          receiveShadow
        />
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (cw / 2 + 0.004), 0, 0]}>
          <mesh
            geometry={g.seat}
            material={kit.cushion}
            position={[0, SOFA_SEAT_Y + 0.075, 0.1]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={g.backCushion}
            material={kit.cushion}
            position={[0, SOFA_SEAT_Y + 0.15 + 0.19, -D / 2 + 0.2 + 0.085]}
            rotation={[-0.14, 0, 0]}
            castShadow
            receiveShadow
          />
        </group>
      ))}
      <mesh
        geometry={kit.pillow}
        material={kit.pillowSage}
        position={[-(W / 2 - SOFA_ARM - 0.26), 0.66, -0.08]}
        rotation={[-0.28, 0.12, 0.08]}
        castShadow
      />
      <mesh
        geometry={kit.pillow}
        material={kit.pillowRust}
        position={[W / 2 - SOFA_ARM - 0.3, 0.64, -0.06]}
        rotation={[-0.3, -0.18, -0.1]}
        castShadow
      />
    </group>
  )
}

/** Round oak side table on a black pedestal, with two books and a pebble. */
function SideTable({ kit }: { kit: DecorKit }) {
  return (
    <group>
      <mesh
        geometry={kit.cyl24}
        material={kit.blackMetal}
        position={[0, 0.0075, 0]}
        scale={[0.15, 0.015, 0.15]}
        castShadow
      />
      <mesh
        geometry={kit.cyl8}
        material={kit.blackMetal}
        position={[0, 0.25, 0]}
        scale={[0.016, 0.47, 0.016]}
        castShadow
      />
      <mesh
        geometry={kit.cyl24}
        material={kit.oak}
        position={[0, 0.4975, 0]}
        scale={[0.22, 0.025, 0.22]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={kit.box}
        material={kit.books[0]}
        position={[-0.03, 0.527, 0.02]}
        rotation={[0, 0.3, 0]}
        scale={[0.2, 0.034, 0.15]}
        castShadow
      />
      <mesh
        geometry={kit.box}
        material={kit.books[2]}
        position={[-0.02, 0.557, 0.015]}
        rotation={[0, 0.1, 0]}
        scale={[0.17, 0.026, 0.12]}
        castShadow
      />
      <mesh
        geometry={kit.pebble}
        material={kit.ceramicDark}
        position={[0.1, 0.54, -0.08]}
        scale={[1, 0.7, 1]}
        castShadow
      />
    </group>
  )
}

/** Arc floor lamp: marble disc, steel arc reaching along local +X, domed shade with a warm glow. */
function ArcLamp({ kit, reach, roomH }: { kit: DecorKit; reach: number; roomH: number }) {
  const apex = Math.min(2.0, roomH - 0.2)
  const end = new THREE.Vector3(reach, apex - 0.22, 0)
  const owned = useMemo(() => {
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, 0.06, 0),
      new THREE.Vector3(0, apex * 1.05, 0),
      new THREE.Vector3(reach * 0.7, apex * 1.08, 0),
      new THREE.Vector3(reach, apex - 0.22, 0),
    )
    return { tube: new THREE.TubeGeometry(curve, 40, 0.011, 6) }
  }, [reach, apex])
  useDispose(owned)
  const night = useNight()
  useEffect(() => {
    // lit in the evening: a bright warm shade and bulb
    const shade = kit.shade as THREE.MeshStandardMaterial
    const bulb = kit.bulb as THREE.MeshStandardMaterial
    shade.emissiveIntensity = night ? 1.1 : 0.25
    bulb.emissiveIntensity = night ? 6 : 2.5
  }, [night, kit])
  return (
    <group>
      <mesh
        geometry={kit.cyl24}
        material={kit.marble}
        position={[0, 0.03, 0]}
        scale={[0.16, 0.06, 0.16]}
        castShadow
        receiveShadow
      />
      <mesh geometry={owned.tube} material={kit.blackMetal} castShadow />
      <mesh geometry={kit.shadeGeo} material={kit.shade} position={[end.x, end.y - 0.17, 0]} castShadow />
      <mesh geometry={kit.bulbGeo} material={kit.bulb} position={[end.x, end.y - 0.1, 0]} />
      {/* always mounted (dark by day) so switching day and night does not recompile every shader */}
      <pointLight
        position={[end.x, end.y - 0.16, 0]}
        color="#ffcf94"
        intensity={night ? 2.2 : 0}
        distance={6}
        decay={2}
      />
    </group>
  )
}

interface BookSpec {
  x: number
  t: number
  h: number
  d: number
  mat: number
}

/** Low oak sideboard on a black plinth with push-to-open fronts; books, a vase and a small plant on top. */
function Sideboard({ kit, length: L }: { kit: DecorKit; length: number }) {
  const n = L >= 1.35 ? 3 : 2
  const frontW = (L - 0.02 - (n - 1) * 0.006) / n
  const books = useMemo(() => {
    const rand = mulberry32(5501)
    const list: BookSpec[] = []
    let x = -L / 2 + 0.08
    for (let i = 0; i < 7; i++) {
      const t = 0.022 + rand() * 0.018
      list.push({
        x: x + t / 2,
        t,
        h: 0.19 + rand() * 0.07,
        d: 0.14 + rand() * 0.04,
        mat: Math.floor(rand() * BOOK_COLORS.length),
      })
      x += t + 0.002
    }
    return list
  }, [L])
  const top = SIDEBOARD_H
  return (
    <group>
      <mesh geometry={kit.box} material={kit.blackMetal} position={[0, 0.03, -0.02]} scale={[L - 0.08, 0.06, 0.32]} />
      <mesh
        geometry={kit.box}
        material={kit.oak}
        position={[0, (0.06 + top) / 2, 0]}
        scale={[L, top - 0.06, SIDEBOARD_D]}
        castShadow
        receiveShadow
      />
      {Array.from({ length: n }, (_, i) => (
        <mesh
          key={i}
          geometry={kit.box}
          material={kit.oak}
          position={[-L / 2 + 0.01 + frontW / 2 + i * (frontW + 0.006), (0.06 + top) / 2, SIDEBOARD_D / 2]}
          scale={[frontW, top - 0.1, 0.012]}
        />
      ))}
      {books.map((b, i) => (
        <mesh
          key={i}
          geometry={kit.box}
          material={kit.books[b.mat]}
          position={[b.x, top + b.h / 2, -0.06]}
          scale={[b.t, b.h, b.d]}
          castShadow
        />
      ))}
      <group position={[-L / 2 + 0.52, top, -0.02]} rotation={[0, 0.25, 0]}>
        <mesh
          geometry={kit.box}
          material={kit.books[3]}
          position={[0, 0.017, 0]}
          scale={[0.24, 0.034, 0.17]}
          castShadow
        />
        <mesh
          geometry={kit.box}
          material={kit.books[5]}
          position={[0.01, 0.048, 0]}
          rotation={[0, -0.2, 0]}
          scale={[0.2, 0.028, 0.14]}
          castShadow
        />
        <mesh geometry={kit.pebble} material={kit.ceramic} position={[0.03, 0.09, 0]} castShadow />
      </group>
      <mesh geometry={kit.vase} material={kit.glaze} position={[L / 2 - 0.2, top, -0.04]} castShadow />
      {L >= 1.3 && (
        <group position={[L / 2 - 0.45, top, -0.03]}>
          <mesh geometry={kit.potTiny} material={kit.terracotta} position={[0, TINY_POT_H / 2, 0]} castShadow />
          <mesh
            geometry={kit.cyl24}
            material={kit.soil}
            position={[0, TINY_POT_H - 0.015, 0]}
            scale={[0.06, 0.005, 0.06]}
          />
          <mesh geometry={kit.bush} material={kit.leaf} castShadow />
        </group>
      )}
    </group>
  )
}

function FigPlant({ kit }: { kit: DecorKit }) {
  return (
    <group>
      <mesh geometry={kit.potTall} material={kit.ceramic} position={[0, TALL_POT_H / 2, 0]} castShadow receiveShadow />
      <mesh geometry={kit.cyl24} material={kit.soil} position={[0, TALL_POT_H - 0.03, 0]} scale={[0.19, 0.005, 0.19]} />
      <mesh geometry={kit.figStems} material={kit.bark} castShadow />
      <mesh geometry={kit.figLeaves} material={kit.leaf} castShadow />
    </group>
  )
}

function SnakePlant({ kit, dark }: { kit: DecorKit; dark: boolean }) {
  return (
    <group>
      <mesh
        geometry={kit.potSmall}
        material={dark ? kit.ceramicDark : kit.terracotta}
        position={[0, SMALL_POT_H / 2, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={kit.cyl24}
        material={kit.soil}
        position={[0, SMALL_POT_H - 0.025, 0]}
        scale={[0.095, 0.005, 0.095]}
      />
      <mesh geometry={kit.snake} material={kit.leaf} castShadow />
    </group>
  )
}

/**
 * Framed print hung flat on a wall. Like the walls themselves it hides when
 * the camera is behind that wall, so it never floats in front of a culled wall.
 */
function WallArt({ kit, art }: { kit: DecorKit; art: NonNullable<Layout['art']> }) {
  const ref = useRef<THREE.Group>(null)
  const { pose, w, h, y } = art
  // inward wall normal from the pose rotation (local +Z)
  const nx = Math.sin(pose.rotY)
  const nz = Math.cos(pose.rotY)
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = (camera.position.x - pose.x) * nx + (camera.position.z - pose.z) * nz > 0
  })
  return (
    <group ref={ref} position={[pose.x, y, pose.z]} rotation={[0, pose.rotY, 0]}>
      <mesh geometry={kit.box} material={kit.frameBlack} position={[0, 0, 0.018]} scale={[w, h, 0.03]} castShadow />
      <mesh
        geometry={kit.plane}
        material={kit.passepartout}
        position={[0, 0, 0.0335]}
        scale={[w - 0.04, h - 0.04, 1]}
      />
      <mesh geometry={kit.plane} material={kit.art} position={[0, 0, 0.0345]} scale={[w - 0.17, h - 0.17, 1]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

function Furnishing({ layout, roomH }: { layout: Layout; roomH: number }) {
  const kit = useDecorKit()
  const { rug, sofa, sideTable, lamp, art, sideboard, tallPlant, smallPlants } = layout
  return (
    <group>
      {rug && <Rug kit={kit} rug={rug} />}
      {sofa && (
        <PoseGroup pose={sofa.pose}>
          <Sofa kit={kit} width={sofa.width} />
        </PoseGroup>
      )}
      {sideTable && (
        <PoseGroup pose={sideTable}>
          <SideTable kit={kit} />
        </PoseGroup>
      )}
      {lamp && (
        <PoseGroup pose={lamp.pose}>
          <ArcLamp kit={kit} reach={lamp.reach} roomH={roomH} />
        </PoseGroup>
      )}
      {art && <WallArt kit={kit} art={art} />}
      {sideboard && (
        <PoseGroup pose={sideboard.pose}>
          <Sideboard kit={kit} length={sideboard.length} />
        </PoseGroup>
      )}
      {tallPlant && (
        <PoseGroup pose={{ ...tallPlant, rotY: 0.6 }}>
          <FigPlant kit={kit} />
        </PoseGroup>
      )}
      {smallPlants.map((p, i) => (
        <PoseGroup key={i} pose={p}>
          <SnakePlant kit={kit} dark={i === 1} />
        </PoseGroup>
      ))}
    </group>
  )
}

/** Low-poly room furnishing (config.decorOn). World space, laid out from roomBounds. */
export function Decor() {
  const c = useSetupStore(
    useShallow((s) => ({
      decorOn: s.config.decorOn,
      windowsOn: s.config.windowsOn,
      width: s.config.width,
      depth: s.config.depth,
      wallGap: s.config.wallGap,
      roomWidth: s.config.roomWidth,
      roomDepth: s.config.roomDepth,
      roomHeight: s.config.roomHeight,
      deskOffsetX: s.config.deskOffsetX,
    })),
  )
  const layout = useMemo(() => {
    const b = roomBounds(c)
    return computeLayout({ ...b, width: c.width, depth: c.depth, windowsOn: c.windowsOn })
  }, [c])
  if (!c.decorOn) return null
  return <Furnishing layout={layout} roomH={c.roomHeight} />
}
