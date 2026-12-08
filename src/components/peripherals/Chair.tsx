import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { useSetupStore } from '../../store/useSetupStore'
import { getMaterials } from '../../materials/common'
import { createCanvas } from '../../materials/noise'
import { fineNoise, variant } from '../../materials/textures'

/*
 * Procedural office chairs. Every model shares the same floor stage (five-star
 * base, casters, gas lift) and builds its upper body once, in seat-local
 * coordinates (y = 0 at the seat top), so dragging the desk height only moves
 * a group instead of rebuilding geometry.
 */

type Vec2 = [number, number]
type Vec3 = [number, number, number]

/** Caster axis distance from the column: keeps the base inside 0.70 m. */
const CASTER_R = 0.3
const LEG_ANGLES = Array.from({ length: 5 }, (_, k) => Math.PI + (k * 2 * Math.PI) / 5)
const UP = new THREE.Vector3(0, 1, 0)
const SIDE = new THREE.Vector3(1, 0, 0)

/** Real-product proportions (meters), also the source of the reported dimensions. */
const EMBODY = { seatW: 0.48, seatD: 0.47, seatT: 0.055, seatZ: 0.03, backTop: 0.6, armTop: 0.207 }
const FREEDOM = { seatW: 0.5, seatD: 0.49, seatT: 0.09, seatZ: 0.03, backW: 0.44, backT: 0.072, headY: 0.69 }
const AERON = { seatW: 0.49, seatD: 0.45, seatZ: 0.035, backTop: 0.6 }
const GESTURE = { seatW: 0.5, seatD: 0.49, seatT: 0.075, seatZ: 0.025, backTop: 0.64, backT: 0.065 }
const EAMES = { ribX: 0.235, padPitch: 0.094, padLen: 0.086, padT: 0.032 }

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const lerp = THREE.MathUtils.lerp
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/** Sign-preserving power: the superellipse building block. */
function spow(v: number, e: number) {
  return Math.sign(v) * Math.abs(v) ** e
}

/* ------------------------------------------------------------------ */
/* Geometry builders                                                   */
/* ------------------------------------------------------------------ */

/** Quad grid indices; wrap joins the last column / row back to the first without seam vertices. */
function gridIndices(cols: number, rows: number, wrapU: boolean, wrapV: boolean, flip: boolean) {
  const out: number[] = []
  const cn = wrapU ? cols : cols - 1
  const rn = wrapV ? rows : rows - 1
  for (let r = 0; r < rn; r++) {
    const r1 = (r + 1) % rows
    for (let c = 0; c < cn; c++) {
      const c1 = (c + 1) % cols
      const a = r * cols + c
      const b = r * cols + c1
      const d = r1 * cols + c
      const e = r1 * cols + c1
      if (flip) out.push(a, b, d, b, e, d)
      else out.push(a, d, b, b, d, e)
    }
  }
  return out
}

function finish(pos: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

interface LoftSpec {
  curve: THREE.Curve<THREE.Vector3>
  /** The section's second size runs along `up` (made square to the tangent), the first across. */
  up: THREE.Vector3
  size: (t: number) => Vec2
  segV?: number
  segU?: number
  /** Superellipse exponent of the section: 2 is round, higher is boxier. */
  p?: number
  /** Length of the rounded end caps, so open lofts are closed solids. */
  cap?: number
  closed?: boolean
}

/** Sweeps a superellipse section along a curve: legs, frames, ribs, loops, pads. */
function loft({ curve, up, size, segV = 16, segU = 12, p = 2, cap = 0.01, closed = false }: LoftSpec) {
  const L = curve.getLength()
  const capLen = Math.min(cap, L / 2)
  const ts: number[] = []
  if (closed) {
    for (let i = 0; i < segV; i++) ts.push(i / segV)
  } else {
    // a few extra rings inside the caps so the rounding reads smooth
    const c = capLen / L
    const ends = [0, 0.12, 0.35, 0.65]
    for (const f of ends) ts.push(f * c)
    for (let i = 0; i <= segV; i++) ts.push(c + ((1 - 2 * c) * i) / segV)
    for (const f of ends.slice().reverse()) ts.push(1 - f * c)
  }
  const mid = size(0.5)
  const perimeter = (Math.PI * (mid[0] + mid[1])) / 2
  const pos: number[] = []
  const uv: number[] = []
  const c = new THREE.Vector3()
  const tg = new THREE.Vector3()
  const side = new THREE.Vector3()
  const nrm = new THREE.Vector3()
  const prev = new THREE.Vector3(0, 0, 1)
  for (const t of ts) {
    curve.getPointAt(t, c)
    curve.getTangentAt(t, tg)
    side.crossVectors(tg, up)
    if (side.lengthSq() < 1e-10) side.copy(prev)
    else side.normalize()
    prev.copy(side)
    nrm.crossVectors(side, tg).normalize()
    let [w, h] = size(t)
    if (!closed && capLen > 0) {
      const d = Math.min(t, 1 - t) * L
      if (d < capLen - 1e-9) {
        const k = Math.sqrt(Math.max(0, 1 - (1 - d / capLen) ** 2))
        w *= k
        h *= k
      }
    }
    for (let j = 0; j < segU; j++) {
      const a = (j / segU) * Math.PI * 2
      const cs = (spow(Math.cos(a), 2 / p) * w) / 2
      const sn = (spow(Math.sin(a), 2 / p) * h) / 2
      pos.push(c.x + side.x * cs + nrm.x * sn, c.y + side.y * cs + nrm.y * sn, c.z + side.z * cs + nrm.z * sn)
      uv.push((j / segU) * perimeter, t * L)
    }
  }
  return finish(pos, uv, gridIndices(segU, ts.length, true, closed, false))
}

type PillowMap = (ux: number, uz: number, h: number, out: THREE.Vector3) => void

interface PillowSpec {
  /** Edge radius as a fraction of the half width (x) and the half length (z). */
  rx: number
  rz: number
  /** Outline superellipse exponent; pTop overrides it on the uz > 0 half (straight top edges). */
  p?: number
  pTop?: number
  segU?: number
  /** Ring counts: top face, rounded edge, bottom face. */
  rows?: Vec3
  uvPlane?: 'xz' | 'xy'
}

/**
 * Closed cushion with a full-round edge. The generator works in a unit frame
 * (ux, uz across the outline, h = 0 bottom .. 1 top) and `map` places every
 * vertex, which lets one builder make flat seats, curved backs and headrests.
 * UVs are planar in meters so fabric textures keep a physical scale.
 */
function pillow(spec: PillowSpec, map: PillowMap) {
  const { rx, rz, p = 3, pTop = p, segU = 48, rows = [7, 8, 3], uvPlane = 'xz' } = spec
  const [nTop, nEdge, nBot] = rows
  const prof: Vec3[] = []
  for (let i = 0; i < nTop; i++) prof.push([i / nTop, 0, 1])
  for (let j = 0; j <= nEdge; j++) {
    const a = (j / nEdge) * Math.PI
    prof.push([1, Math.sin(a), 0.5 + 0.5 * Math.cos(a)])
  }
  for (let i = nBot - 1; i >= 0; i--) prof.push([i / nBot, 0, 0])

  // the map may mirror the unit frame: probe it so faces always point outward
  const o = new THREE.Vector3()
  const ax = new THREE.Vector3()
  const az = new THREE.Vector3()
  const ah = new THREE.Vector3()
  map(0, 0, 0.5, o)
  map(0.1, 0, 0.5, ax)
  map(0, 0.1, 0.5, az)
  map(0, 0, 1, ah)
  ax.sub(o)
  az.sub(o)
  ah.sub(o)
  const flip = ax.cross(az).dot(ah) < 0

  const pos: number[] = []
  const uv: number[] = []
  for (const [f, d, h] of prof) {
    for (let j = 0; j < segU; j++) {
      const th = (j / segU) * Math.PI * 2
      const s = Math.sin(th)
      const e = 2 / (s >= 0 ? pTop : p)
      const cx = spow(Math.cos(th), e)
      const cz = spow(s, e)
      map(cx * (f * (1 - rx) + d * rx), cz * (f * (1 - rz) + d * rz), h, o)
      pos.push(o.x, o.y, o.z)
      uv.push(o.x, uvPlane === 'xz' ? o.z : o.y)
    }
  }
  return finish(pos, uv, gridIndices(segU, prof.length, true, false, flip))
}

/** Single-layer membrane inside a superellipse outline (mesh seat and back). */
function disc(
  segU: number,
  segR: number,
  p: number,
  map: (ux: number, uz: number, r: number, out: THREE.Vector3) => void,
  uvPlane: 'xz' | 'xy',
) {
  const o = new THREE.Vector3()
  const pos: number[] = []
  const uv: number[] = []
  for (let i = 0; i <= segR; i++) {
    const r = i / segR
    for (let j = 0; j < segU; j++) {
      const th = (j / segU) * Math.PI * 2
      map(spow(Math.cos(th), 2 / p) * r, spow(Math.sin(th), 2 / p) * r, r, o)
      pos.push(o.x, o.y, o.z)
      uv.push(o.x, uvPlane === 'xz' ? o.z : o.y)
    }
  }
  return finish(pos, uv, gridIndices(segU, segR + 1, true, false, false))
}

/** Rectangular single-layer sheet, u across and v along. */
function sheet(nu: number, nv: number, map: (u: number, v: number, out: THREE.Vector3) => void, uvSize: Vec2) {
  const o = new THREE.Vector3()
  const pos: number[] = []
  const uv: number[] = []
  for (let i = 0; i <= nv; i++) {
    for (let j = 0; j <= nu; j++) {
      map(j / nu, i / nv, o)
      pos.push(o.x, o.y, o.z)
      uv.push((j / nu) * uvSize[0], (i / nv) * uvSize[1])
    }
  }
  return finish(pos, uv, gridIndices(nu + 1, nv + 1, false, false, false))
}

/** Side profile of a backrest: a YZ curve rising from bottom to top, a width law and a lateral wrap. */
interface Profile {
  curve: THREE.CatmullRomCurve3
  width: (t: number) => number
  wrap: number
}

function profile(pts: Vec2[], width: (t: number) => number, wrap: number): Profile {
  return { curve: new THREE.CatmullRomCurve3(pts.map(([y, z]) => v3(0, y, z)), false, 'centripetal'), width, wrap }
}

const P_TMP = new THREE.Vector3()
const T_TMP = new THREE.Vector3()

/** Point on a curved back: ux across (-1..1), t up the profile, off along the forward normal. */
function onBack(pr: Profile, ux: number, t: number, off: number, out: THREE.Vector3) {
  const tc = clamp01(t)
  pr.curve.getPointAt(tc, P_TMP)
  pr.curve.getTangentAt(tc, T_TMP)
  const x = (ux * pr.width(tc)) / 2
  // the profile rises, so (0, -tz, ty) is its forward-facing normal
  return out.set(x, P_TMP.y - T_TMP.z * off, P_TMP.z + T_TMP.y * off + pr.wrap * x * x)
}

function backNormal(pr: Profile, t: number) {
  pr.curve.getTangentAt(clamp01(t), T_TMP)
  return v3(0, -T_TMP.z, T_TMP.y).normalize()
}

/* ------------------------------------------------------------------ */
/* Materials and ownership                                             */
/* ------------------------------------------------------------------ */

function isDisposable(v: unknown): v is { dispose: () => void } {
  return typeof v === 'object' && v !== null && 'dispose' in v && typeof v.dispose === 'function'
}

/** Disposes every geometry, material or texture (or array of them) held in `bag` on unmount. */
function useOwned(bag: object) {
  useEffect(
    () => () => {
      const values: unknown[] = Object.values(bag)
      for (const v of values) {
        const list: unknown[] = Array.isArray(v) ? v : [v]
        for (const x of list) if (isDisposable(x)) x.dispose()
      }
    },
    [bag],
  )
}

/** Plain weave height map: alternating over/under floats. */
function weaveTexture() {
  const S = 64
  const cell = 8
  const { canvas, ctx } = createCanvas(S, S)
  const img = ctx.createImageData(S, S)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const over = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0
      const fx = ((x % cell) + 0.5) / cell
      const fy = ((y % cell) + 0.5) / cell
      const g = Math.round(50 + 180 * Math.sin(Math.PI * (over ? fy : fx)))
      const i = (y * S + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = g
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.NoColorSpace
  tex.anisotropy = 4
  // UVs are meters: one 8-thread tile every 12.5 mm
  tex.repeat.set(80, 80)
  return tex
}

/**
 * Open weave for the Aeron membrane. Strands cover about 60 % of a cell, above
 * the alpha test, so distant mip levels turn solid instead of vanishing.
 */
function meshTexture() {
  const S = 16
  const strand = 6
  const { canvas, ctx } = createCanvas(S, S)
  const img = ctx.createImageData(S, S)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const a = x < strand || y < strand ? 255 : 0
      const i = (y * S + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = a
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.NoColorSpace
  tex.anisotropy = 4
  // 4 mm weave pitch
  tex.repeat.set(250, 250)
  return tex
}

function buildChairMaterials() {
  const weave = weaveTexture()
  const grid = meshTexture()
  const grain = variant(fineNoise('chair-leather', 913, 0.35).bumpMap, 2, 2) ?? null
  const fabric = (color: string, sheen: string) =>
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0,
      roughness: 0.92,
      sheen: 0.7,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(sheen),
      bumpMap: weave,
      bumpScale: 0.5,
    })
  const leather = new THREE.MeshPhysicalMaterial({
    color: '#151515',
    metalness: 0,
    roughness: 0.45,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    bumpMap: grain,
    bumpScale: 0.4,
  })
  const sling = leather.clone()
  sling.side = THREE.DoubleSide
  return {
    embodyFabric: fabric('#3d3e42', '#7a7c82'),
    freedomFabric: fabric('#18181a', '#4a4a50'),
    gestureFabric: fabric('#2d2f33', '#666970'),
    mesh: new THREE.MeshStandardMaterial({
      color: '#2a2b2f',
      metalness: 0,
      roughness: 0.72,
      alphaMap: grid,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    }),
    leather,
    sling,
    polished: new THREE.MeshPhysicalMaterial({ color: '#e7e9ec', metalness: 1, roughness: 0.1 }),
    textures: grain ? [weave, grid, grain] : [weave, grid],
  }
}

type ChairMats = ReturnType<typeof buildChairMaterials>

function useChairMaterials() {
  const mats = useMemo(() => buildChairMaterials(), [])
  useOwned(mats)
  return mats
}

/* ------------------------------------------------------------------ */
/* Small mesh helpers                                                  */
/* ------------------------------------------------------------------ */

function Part({ geometry, material }: { geometry: THREE.BufferGeometry; material: THREE.Material }) {
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />
}

function Box({
  size,
  at,
  material,
  radius = 0.008,
  rotY = 0,
}: {
  size: Vec3
  at: Vec3
  material: THREE.Material
  radius?: number
  rotY?: number
}) {
  return (
    <RoundedBox
      args={size}
      radius={Math.min(radius, Math.min(...size) / 2 - 0.0005)}
      smoothness={2}
      position={at}
      rotation={[0, rotY, 0]}
      material={material}
      castShadow
      receiveShadow
    />
  )
}

/* ------------------------------------------------------------------ */
/* Shared floor stage: base, casters, gas lift                         */
/* ------------------------------------------------------------------ */

/** Clones `geo` once per leg: `local` places it on a leg pointing along +Z, then it is spun around the column. */
function perLeg(geo: THREE.BufferGeometry, local: THREE.Matrix4) {
  const spin = new THREE.Matrix4()
  const copies = LEG_ANGLES.map((a) => geo.clone().applyMatrix4(local).applyMatrix4(spin.makeRotationY(a)))
  const merged = mergeGeometries(copies)
  for (const c of copies) c.dispose()
  geo.dispose()
  return merged
}

const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z)

/**
 * Five-star base, one leg pointing straight back, twin-wheel casters trailing
 * outward. All five legs and casters are merged per material: four draw calls.
 */
function StarBase({ material, slim = false }: { material: THREE.Material; slim?: boolean }) {
  const parts = useMemo(() => {
    const [w0, w1, h0, h1] = slim ? [0.044, 0.026, 0.04, 0.022] : [0.06, 0.036, 0.05, 0.03]
    const leg = loft({
      curve: new THREE.LineCurve3(v3(0, 0.136, 0), v3(CASTER_R + 0.016, 0.104, 0)),
      up: UP,
      size: (t) => [lerp(w0, w1, t), lerp(h0, h1, t)],
      segV: 6,
      segU: 16,
      p: slim ? 2.6 : 3.2,
      cap: 0.016,
    })
    // legs are built along +X; turn them onto +Z before spinning
    const legs = perLeg(leg, new THREE.Matrix4().makeRotationY(-Math.PI / 2))
    const hub = new THREE.CylinderGeometry(0.042, 0.05, 0.08, 32).translate(0, 0.125, 0)
    const frame = mergeGeometries([legs, hub])
    legs.dispose()
    hub.dispose()

    const stem = perLeg(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 12), at(0, 0.084, CASTER_R))
    const hood = perLeg(new RoundedBoxGeometry(0.024, 0.05, 0.06, 2, 0.01), at(0, 0.052, CASTER_R + 0.012))
    // RoundedBoxGeometry is non-indexed, and merging needs every input alike
    const stemFlat = stem.toNonIndexed()
    const housings = mergeGeometries([stemFlat, hood.index ? hood.toNonIndexed() : hood])
    for (const x of [stem, stemFlat, hood]) x.dispose()

    const wheel = new THREE.CylinderGeometry(0.03, 0.03, 0.016, 24).rotateZ(Math.PI / 2)
    const pair = mergeGeometries([wheel.clone().translate(-0.021, 0, 0), wheel.clone().translate(0.021, 0, 0)])
    wheel.dispose()
    const wheels = perLeg(pair, at(0, 0.03, CASTER_R + 0.02))
    const axles = perLeg(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 16).rotateZ(Math.PI / 2), at(0, 0.03, CASTER_R + 0.02))
    return { frame, housings, wheels, axles }
  }, [slim])
  useOwned(parts)
  const m = getMaterials()
  return (
    <group>
      <Part geometry={parts.frame} material={material} />
      <Part geometry={parts.housings} material={m.blackMatte} />
      <Part geometry={parts.wheels} material={m.rubber} />
      <Part geometry={parts.axles} material={m.glossBlack} />
    </group>
  )
}

/** Fixed housing on the hub plus a piston that only moves, so the slider never rebuilds geometry. */
function GasLift({ top, material }: { top: number; material: THREE.Material }) {
  const m = getMaterials()
  return (
    <group>
      <mesh position={[0, 0.23, 0]} material={m.blackMatte} castShadow receiveShadow>
        <cylinderGeometry args={[0.027, 0.03, 0.14, 28]} />
      </mesh>
      <mesh position={[0, top - 0.09, 0]} material={material} castShadow receiveShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.18, 28]} />
      </mesh>
    </group>
  )
}

interface ModelProps {
  seat: number
  mats: ChairMats
}

/* ------------------------------------------------------------------ */
/* Herman Miller Embody                                                */
/* ------------------------------------------------------------------ */

function Embody({ seat, mats }: ModelProps) {
  const m = getMaterials()
  const { seatW, seatD, seatT, seatZ } = EMBODY
  const g = useMemo(() => {
    const a = seatW / 2
    const b = seatD / 2
    const cushion = pillow({ rx: seatT / 2 / a, rz: seatT / 2 / b, p: 2.8 }, (ux, uz, h, o) => {
      // shallow pan and a rolled front edge for the knees
      const dish = 0.008 * h * (1 - ux * ux) * (1 - uz * uz)
      const fall = 0.016 * Math.max(0, (uz - 0.55) / 0.45) ** 2
      o.set(ux * a * (0.96 + 0.02 * (uz + 1)), (h - 1) * seatT - dish - fall, seatZ + uz * b)
    })

    // narrow at the shoulders, widest over the lumbar, reclining S-curve
    const back = profile(
      [
        [0.07, -0.205],
        [0.17, -0.212],
        [0.32, -0.242],
        [0.46, -0.283],
        [0.6, -0.33],
      ],
      (t) => 0.32 + 0.15 * (1 - t ** 1.6),
      0.7,
    )
    const panelT = 0.016
    const panel = pillow(
      { rx: 0.008 / 0.2, rz: 0.008 / 0.28, p: 2.5, segU: 56, rows: [10, 6, 4], uvPlane: 'xy' },
      (ux, uz, h, o) => onBack(back, ux, (uz + 1) / 2, h * panelT, o),
    )

    // rib cage behind the fabric; ends flex forward like the real pixel back
    const ribList: THREE.BufferGeometry[] = []
    for (let i = 0; i < 14; i++) {
      const t = 0.05 + (i * 0.9) / 13
      const pts = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((u) => {
        const pt = onBack(back, u * 0.94, t, -0.008, new THREE.Vector3())
        pt.z += 0.012 * Math.abs(u) ** 3
        return pt
      })
      ribList.push(
        loft({
          curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
          up: backNormal(back, t),
          size: (s) => [0.013 * (1 - 0.45 * Math.abs(2 * s - 1)), 0.006],
          segV: 10,
          segU: 6,
          p: 2.4,
          cap: 0.006,
        }),
      )
    }
    const ribs = mergeGeometries(ribList)
    for (const r of ribList) r.dispose()

    const spinePts = [v3(0, -0.08, -0.06), v3(0, -0.07, -0.16), v3(0, -0.01, -0.215)]
    for (const t of [0.06, 0.3, 0.55, 0.8, 0.98]) spinePts.push(onBack(back, 0, t, -0.018, new THREE.Vector3()))
    const spine = loft({
      curve: new THREE.CatmullRomCurve3(spinePts, false, 'centripetal'),
      up: SIDE,
      size: (t) => [0.022, lerp(0.075, 0.03, t)],
      segV: 28,
      segU: 12,
      p: 3,
      cap: 0.012,
    })
    return { cushion, panel, ribs, spine }
  }, [seatW, seatD, seatT, seatZ])
  useOwned(g)

  const mechY = -seatT - 0.028
  return (
    <group>
      <StarBase material={mats.polished} />
      <GasLift top={seat + mechY - 0.025} material={m.glossBlack} />
      <group position={[0, seat, 0]}>
        <Part geometry={g.cushion} material={mats.embodyFabric} />
        <Box size={[0.44, 0.012, 0.42]} at={[0, -seatT - 0.004, seatZ]} radius={0.005} material={m.graphite} />
        <Box size={[0.24, 0.05, 0.28]} at={[0, mechY, 0]} material={m.graphite} />
        <mesh position={[0.135, mechY, 0.06]} rotation={[0, 0, Math.PI / 2]} material={m.blackMatte} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.028, 24]} />
        </mesh>
        <Part geometry={g.panel} material={mats.embodyFabric} />
        <Part geometry={g.ribs} material={m.graphite} />
        <Part geometry={g.spine} material={m.graphite} />
        {[-1, 1].map((s) => (
          <group key={s}>
            {/* T arm: bracket from the seat, telescoping post, flat pad */}
            <Box size={[0.16, 0.022, 0.05]} at={[s * 0.18, -0.1, -0.03]} material={m.graphite} />
            <Box size={[0.036, 0.16, 0.056]} at={[s * 0.265, -0.03, -0.03]} material={m.graphite} />
            <Box size={[0.026, 0.15, 0.044]} at={[s * 0.265, 0.11, -0.03]} material={m.blackMatte} />
            <Box size={[0.09, 0.024, 0.24]} at={[s * 0.265, EMBODY.armTop - 0.012, 0]} radius={0.011} material={m.softTouch} />
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Humanscale Freedom with headrest                                    */
/* ------------------------------------------------------------------ */

function Freedom({ seat, mats }: ModelProps) {
  const m = getMaterials()
  const { seatW, seatD, seatT, seatZ, backW, backT, headY } = FREEDOM
  const g = useMemo(() => {
    const a = seatW / 2
    const b = seatD / 2
    const cushion = pillow({ rx: 0.042 / a, rz: 0.042 / b, p: 3.2 }, (ux, uz, h, o) => {
      // deep contoured bowl, waterfall front, slightly raised rear
      const bowl = 0.02 * h * (1 - ux * ux) ** 1.5 * (1 - uz * uz)
      const fall = 0.03 * Math.max(0, (uz - 0.5) / 0.5) ** 2
      const rear = (0.012 * Math.max(0, -uz - 0.4)) / 0.6
      o.set(ux * a, (h - 1) * seatT - bowl - fall + rear, seatZ + uz * b)
    })

    const back = profile(
      [
        [0.13, -0.215],
        [0.28, -0.232],
        [0.43, -0.262],
        [0.57, -0.3],
      ],
      (t) => backW - 0.02 * t,
      0.55,
    )
    const backLen = back.curve.getLength()
    const backCushion = pillow(
      { rx: 0.036 / (backW / 2), rz: 0.036 / (backLen / 2), p: 3.6, segU: 56, rows: [9, 8, 4], uvPlane: 'xy' },
      (ux, uz, h, o) => onBack(back, ux, (uz + 1) / 2, h * backT, o),
    )

    // curved side frames from under the seat up to the back pivots
    const frames: THREE.BufferGeometry[] = []
    const pivots: Vec3[] = []
    for (const s of [-1, 1]) {
      const pts = [v3(s * 0.12, -0.125, -0.05), v3(s * 0.22, -0.12, -0.12), v3(s * 0.238, -0.09, -0.21)]
      for (const t of [0.0, 0.3, 0.6, 0.85]) pts.push(onBack(back, s * 1.08, t, 0.035, new THREE.Vector3()))
      const end = pts[pts.length - 1]
      pivots.push([end.x, end.y, end.z])
      frames.push(
        loft({
          curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
          up: SIDE,
          size: () => [0.03, 0.016],
          segV: 32,
          segU: 10,
          p: 3,
          cap: 0.01,
        }),
      )
    }

    // linked arms: a closed loop per side plus a bar behind the back joining them
    const arms: THREE.BufferGeometry[] = []
    const loopYZ: Vec2[] = [
      [-0.075, 0.09],
      [0.1, 0.15],
      [0.205, 0.11],
      [0.215, -0.06],
      [0.19, -0.2],
      [0.07, -0.25],
      [-0.06, -0.13],
    ]
    for (const s of [-1, 1]) {
      arms.push(
        loft({
          curve: new THREE.CatmullRomCurve3(
            loopYZ.map(([y, z]) => v3(s * 0.275, y, z)),
            true,
            'centripetal',
          ),
          up: SIDE,
          size: () => [0.03, 0.022],
          segV: 44,
          segU: 10,
          p: 2.6,
          closed: true,
        }),
      )
    }
    const link = loft({
      curve: new THREE.CatmullRomCurve3(
        [v3(-0.275, 0.185, -0.205), v3(-0.2, 0.17, -0.31), v3(0, 0.16, -0.335), v3(0.2, 0.17, -0.31), v3(0.275, 0.185, -0.205)],
        false,
        'centripetal',
      ),
      up: UP,
      size: () => [0.02, 0.02],
      segV: 24,
      segU: 10,
      cap: 0.01,
    })

    const head = pillow({ rx: 0.03 / 0.15, rz: 0.03 / 0.075, p: 2.8, rows: [6, 8, 3], uvPlane: 'xy' }, (ux, uz, h, o) => {
      const x = ux * 0.15
      // wraps around the head and leans its top edge slightly forward
      o.set(x, headY + uz * 0.075, -0.345 + 0.012 * uz + h * 0.06 + 1.1 * x * x)
    })
    const stem = loft({
      curve: new THREE.CatmullRomCurve3(
        [v3(0, 0.47, -0.262), v3(0, 0.55, -0.322), v3(0, 0.63, -0.345), v3(0, headY - 0.01, -0.335)],
        false,
        'centripetal',
      ),
      up: SIDE,
      size: (t) => [0.024, lerp(0.04, 0.03, t)],
      segV: 20,
      segU: 10,
      p: 3,
      cap: 0.01,
    })
    return { cushion, backCushion, frames, pivots, arms, link, head, stem }
  }, [seatW, seatD, seatT, seatZ, backW, backT, headY])
  useOwned(g)

  const mechY = -seatT - 0.035
  return (
    <group>
      <StarBase material={m.blackMatte} />
      <GasLift top={seat + mechY - 0.0225} material={m.glossBlack} />
      <group position={[0, seat, 0]}>
        <Part geometry={g.cushion} material={mats.freedomFabric} />
        <Box size={[0.42, 0.02, 0.36]} at={[0, -seatT - 0.008, 0]} material={m.blackMatte} />
        <Box size={[0.3, 0.045, 0.3]} at={[0, mechY, 0]} material={m.blackMatte} />
        <Part geometry={g.backCushion} material={mats.freedomFabric} />
        {g.frames.map((geo, i) => (
          <Part key={i} geometry={geo} material={m.glossBlack} />
        ))}
        {g.pivots.map((p, i) => (
          <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]} material={m.blackMatte} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.026, 20]} />
          </mesh>
        ))}
        {g.arms.map((geo, i) => (
          <Part key={i} geometry={geo} material={m.glossBlack} />
        ))}
        <Part geometry={g.link} material={m.glossBlack} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box size={[0.17, 0.022, 0.05]} at={[s * 0.19, -0.088, -0.02]} material={m.blackMatte} />
            <Box size={[0.07, 0.026, 0.26]} at={[s * 0.275, 0.235, -0.04]} radius={0.012} material={m.softTouch} />
          </group>
        ))}
        <Part geometry={g.stem} material={m.glossBlack} />
        <Part geometry={g.head} material={mats.freedomFabric} />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Herman Miller Aeron (size B)                                        */
/* ------------------------------------------------------------------ */

/** Seat ring centerline: wider at the front, waterfall dip, rear lip raised. */
function aeronSeat(ux: number, uz: number, out: THREE.Vector3) {
  const x = ux * (AERON.seatW / 2) * (0.9 + 0.05 * (uz + 1))
  const y = -0.016 - 0.022 * Math.max(0, (uz - 0.45) / 0.55) ** 2 + 0.014 * Math.max(0, -uz)
  return out.set(x, y, AERON.seatZ + uz * (AERON.seatD / 2))
}

function Aeron({ seat, mats }: ModelProps) {
  const m = getMaterials()
  const g = useMemo(() => {
    const ringPts: THREE.Vector3[] = []
    for (let k = 0; k < 40; k++) {
      const th = (k / 40) * Math.PI * 2
      ringPts.push(aeronSeat(spow(Math.cos(th), 2 / 3), spow(Math.sin(th), 2 / 3), new THREE.Vector3()))
    }
    const seatRing = loft({
      curve: new THREE.CatmullRomCurve3(ringPts, true, 'centripetal'),
      up: UP,
      size: () => [0.03, 0.036],
      segV: 72,
      segU: 10,
      p: 3.2,
      closed: true,
    })
    // membrane edges sit on the ring centerline, hidden inside the frame
    const seatMesh = disc(48, 8, 3, (ux, uz, r, o) => aeronSeat(ux, uz, o).setY(o.y - 0.014 * (1 - r * r)), 'xz')

    // trapezoid back, wider at the shoulders
    const back = profile(
      [
        [0.06, -0.205],
        [0.18, -0.208],
        [0.36, -0.24],
        [0.6, -0.3],
      ],
      (t) => 0.38 + 0.09 * t ** 0.8,
      0.6,
    )
    const backUp = v3(0, 0.22, 1).normalize()
    const framePts: THREE.Vector3[] = []
    for (let k = 0; k < 48; k++) {
      const th = (k / 48) * Math.PI * 2
      const cz = spow(Math.sin(th), 2 / 3.4)
      framePts.push(onBack(back, spow(Math.cos(th), 2 / 3.4), (cz + 1) / 2, 0, new THREE.Vector3()))
    }
    const backFrame = loft({
      curve: new THREE.CatmullRomCurve3(framePts, true, 'centripetal'),
      up: backUp,
      size: () => [0.028, 0.032],
      segV: 84,
      segU: 10,
      p: 3.2,
      closed: true,
    })
    const backMesh = disc(48, 10, 3.4, (ux, uz, r, o) => onBack(back, ux, (uz + 1) / 2, -0.012 * (1 - r * r), o), 'xy')

    // Y spine: one stem out of the mechanism forking into the back frame sides
    const spine: THREE.BufferGeometry[] = [
      loft({
        curve: new THREE.CatmullRomCurve3(
          [v3(0, -0.075, -0.09), v3(0, -0.06, -0.19), v3(0, 0.0, -0.245), v3(0, 0.06, -0.255)],
          false,
          'centripetal',
        ),
        up: SIDE,
        size: (t) => [0.032, lerp(0.06, 0.045, t)],
        segV: 20,
        segU: 12,
        p: 3,
        cap: 0.012,
      }),
    ]
    const fork = v3(0, 0.05, -0.252)
    for (const s of [-1, 1]) {
      const end = onBack(back, s * 0.96, 0.3, -0.004, new THREE.Vector3())
      const mid = fork.clone().lerp(end, 0.5)
      mid.z -= 0.02
      spine.push(
        loft({
          curve: new THREE.CatmullRomCurve3([fork, mid, end], false, 'centripetal'),
          up: backUp,
          size: () => [0.03, 0.026],
          segV: 16,
          segU: 10,
          p: 3,
          cap: 0.012,
        }),
      )
    }

    const loopYZ: Vec2[] = [
      [-0.07, 0.0],
      [0.05, 0.11],
      [0.19, 0.12],
      [0.215, 0.02],
      [0.205, -0.12],
      [0.12, -0.22],
      [-0.02, -0.17],
    ]
    const arms = [-1, 1].map((s) =>
      loft({
        curve: new THREE.CatmullRomCurve3(
          loopYZ.map(([y, z]) => v3(s * 0.28, y, z)),
          true,
          'centripetal',
        ),
        up: SIDE,
        size: () => [0.03, 0.024],
        segV: 44,
        segU: 10,
        p: 2.8,
        closed: true,
      }),
    )
    return { seatRing, seatMesh, backFrame, backMesh, spine, arms }
  }, [])
  useOwned(g)

  return (
    <group>
      <StarBase material={m.darkAlu} />
      <GasLift top={seat - 0.102} material={m.glossBlack} />
      <group position={[0, seat, 0]}>
        <Part geometry={g.seatRing} material={m.graphite} />
        <Part geometry={g.seatMesh} material={mats.mesh} />
        <Box size={[0.43, 0.018, 0.03]} at={[0, -0.045, 0.17]} material={m.graphite} />
        <Box size={[0.4, 0.018, 0.03]} at={[0, -0.033, -0.12]} material={m.graphite} />
        <Box size={[0.26, 0.06, 0.3]} at={[0, -0.072, 0]} material={m.graphite} />
        <Part geometry={g.backFrame} material={m.graphite} />
        <Part geometry={g.backMesh} material={mats.mesh} />
        {g.spine.map((geo, i) => (
          <Part key={i} geometry={geo} material={m.graphite} />
        ))}
        {g.arms.map((geo, i) => (
          <Part key={i} geometry={geo} material={m.graphite} />
        ))}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box size={[0.17, 0.022, 0.05]} at={[s * 0.195, -0.08, -0.05]} material={m.graphite} />
            <Box size={[0.068, 0.024, 0.22]} at={[s * 0.28, 0.232, -0.02]} radius={0.011} material={m.softTouch} />
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Steelcase Gesture                                                   */
/* ------------------------------------------------------------------ */

function Gesture({ seat, mats }: ModelProps) {
  const m = getMaterials()
  const { seatW, seatD, seatT, seatZ, backT } = GESTURE
  const g = useMemo(() => {
    const a = seatW / 2
    const b = seatD / 2
    const cushion = pillow({ rx: 0.035 / a, rz: 0.035 / b, p: 3.4 }, (ux, uz, h, o) => {
      const dish = 0.008 * h * (1 - ux * ux) * (1 - uz * uz)
      const fall = 0.02 * Math.max(0, (uz - 0.5) / 0.5) ** 2
      o.set(ux * a, (h - 1) * seatT - dish - fall, seatZ + uz * b)
    })

    const back = profile(
      [
        [0.1, -0.2],
        [0.22, -0.206],
        [0.42, -0.238],
        [0.64, -0.288],
      ],
      (t) => 0.4 + 0.065 * Math.sqrt(t),
      0.55,
    )
    const backLen = back.curve.getLength()
    // pTop squares the upper outline into the Gesture's straight top edge
    const backCushion = pillow(
      { rx: 0.032 / 0.215, rz: 0.032 / (backLen / 2), p: 3.2, pTop: 8, segU: 64, rows: [10, 8, 4], uvPlane: 'xy' },
      (ux, uz, h, o) => onBack(back, ux, (uz + 1) / 2, h * backT, o),
    )
    const shell = pillow(
      { rx: 0.007 / 0.2, rz: 0.007 / (backLen / 2), p: 3.2, pTop: 8, rows: [5, 6, 3], uvPlane: 'xy' },
      (ux, uz, h, o) => onBack(back, ux * 0.93, 0.04 + ((uz + 1) / 2) * 0.9, -0.012 + h * 0.014, o),
    )
    const spinePts = [v3(0, -0.09, -0.07), v3(0, -0.075, -0.18), v3(0, 0.0, -0.23)]
    for (const t of [0.1, 0.3, 0.5]) spinePts.push(onBack(back, 0, t, -0.016, new THREE.Vector3()))
    const spine = loft({
      curve: new THREE.CatmullRomCurve3(spinePts, false, 'centripetal'),
      up: SIDE,
      size: (t) => [0.024, lerp(0.08, 0.06, t)],
      segV: 24,
      segU: 12,
      p: 3.2,
      cap: 0.02,
    })
    // arm support: runs out from the back mechanism, then turns up into the post
    const arms = [-1, 1].map((s) =>
      loft({
        curve: new THREE.CatmullRomCurve3(
          [v3(s * 0.1, -0.1, -0.13), v3(s * 0.21, -0.105, -0.11), v3(s * 0.258, -0.085, -0.07), v3(s * 0.262, 0.0, -0.06), v3(s * 0.262, 0.16, -0.06)],
          false,
          'centripetal',
        ),
        up: v3(0, 0, 1),
        size: () => [0.035, 0.05],
        segV: 28,
        segU: 12,
        p: 3,
        cap: 0.012,
      }),
    )
    return { cushion, backCushion, shell, spine, arms }
  }, [seatW, seatD, seatT, seatZ, backT])
  useOwned(g)

  const mechY = -seatT - 0.027
  return (
    <group>
      <StarBase material={m.blackMatte} />
      <GasLift top={seat + mechY - 0.025} material={m.glossBlack} />
      <group position={[0, seat, 0]}>
        <Part geometry={g.cushion} material={mats.gestureFabric} />
        <Box size={[0.44, 0.016, 0.4]} at={[0, -seatT - 0.002, 0.01]} radius={0.006} material={m.graphite} />
        <Box size={[0.28, 0.05, 0.3]} at={[0, mechY, 0]} material={m.blackMatte} />
        <Part geometry={g.backCushion} material={mats.gestureFabric} />
        <Part geometry={g.shell} material={m.graphite} />
        <Part geometry={g.spine} material={m.blackMatte} />
        {g.arms.map((geo, i) => (
          <Part key={i} geometry={geo} material={m.blackMatte} />
        ))}
        {[-1, 1].map((s) => (
          // 360 pivot: the pad swings about the post, shown turned slightly inward
          <group key={s} position={[s * 0.262, 0.17, -0.06]} rotation={[0, -s * 0.2, 0]}>
            <mesh material={m.glossBlack} castShadow>
              <cylinderGeometry args={[0.026, 0.026, 0.022, 24]} />
            </mesh>
            <Box size={[0.095, 0.024, 0.2]} at={[0, 0.023, 0.04]} radius={0.011} material={m.softTouch} />
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Eames Aluminum Group, Soft Pad                                      */
/* ------------------------------------------------------------------ */

function Eames({ seat, mats }: ModelProps) {
  const g = useMemo(() => {
    const { ribX, padPitch, padLen, padT } = EAMES
    // sling centerline from the curled front edge, under the sitter, up the back
    const sling = new THREE.CatmullRomCurve3(
      [
        v3(0, -0.062, 0.245),
        v3(0, -0.028, 0.215),
        v3(0, -0.036, 0.1),
        v3(0, -0.045, -0.05),
        v3(0, -0.04, -0.16),
        v3(0, 0.0, -0.222),
        v3(0, 0.1, -0.252),
        v3(0, 0.3, -0.282),
        v3(0, 0.53, -0.318),
      ],
      false,
      'centripetal',
    )
    const L = sling.getLength()
    const frame = (t: number) => {
      const c = sling.getPointAt(t)
      const tg = sling.getTangentAt(t)
      return { c, n: v3(0, -tg.z, tg.y).normalize() }
    }

    const ribs = [-1, 1].map((s) => {
      const pts: THREE.Vector3[] = []
      for (let i = 0; i <= 40; i++) {
        const { c, n } = frame(i / 40)
        pts.push(c.addScaledVector(n, 0.006).setX(s * ribX))
      }
      return loft({
        curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
        up: SIDE,
        size: () => [0.034, 0.02],
        segV: 64,
        segU: 12,
        p: 2.6,
        cap: 0.012,
      })
    })

    // horizontal padded bands, the Soft Pad signature
    const padList: THREE.BufferGeometry[] = []
    const s0 = 0.045
    const count = Math.floor((L - 0.01 - s0) / padPitch)
    for (let i = 0; i < count; i++) {
      const { c, n } = frame((s0 + padPitch * (i + 0.5)) / L)
      c.addScaledVector(n, padT / 2 + 0.001)
      padList.push(
        loft({
          curve: new THREE.LineCurve3(v3(-0.222, c.y, c.z), v3(0.222, c.y, c.z)),
          up: n,
          size: () => [padLen, padT],
          segV: 6,
          segU: 16,
          p: 2.3,
          cap: 0.016,
        }),
      )
    }
    const pads = mergeGeometries(padList)
    for (const p of padList) p.dispose()

    const slingSheet = sheet(
      8,
      48,
      (u, v, o) => {
        const { c, n } = frame(v)
        o.set((2 * u - 1) * 0.228, c.y + n.y * 0.001, c.z + n.z * 0.001)
      },
      [0.456, L],
    )

    const bar = (y: number, z: number, size: Vec2) =>
      loft({ curve: new THREE.LineCurve3(v3(-ribX, y, z), v3(ribX, y, z)), up: UP, size: () => size, segV: 4, segU: 12, p: 3, cap: 0.008 })
    const bars = [bar(-0.06, 0.06, [0.03, 0.022]), bar(-0.066, -0.12, [0.03, 0.022]), bar(0.5, -0.335, [0.025, 0.018])]

    const arms = [-1, 1].map((s) =>
      loft({
        curve: new THREE.CatmullRomCurve3(
          [v3(s * 0.262, -0.055, 0.07), v3(s * 0.262, 0.08, 0.105), v3(s * 0.262, 0.175, 0.06), v3(s * 0.262, 0.19, -0.08), v3(s * 0.262, 0.175, -0.2), v3(s * 0.258, 0.13, -0.262)],
          false,
          'centripetal',
        ),
        up: SIDE,
        size: () => [0.024, 0.016],
        segV: 36,
        segU: 10,
        p: 2.8,
        cap: 0.008,
      }),
    )
    return { ribs, pads, slingSheet, bars, arms }
  }, [])
  useOwned(g)

  return (
    <group>
      <StarBase material={mats.polished} slim />
      <GasLift top={seat - 0.12} material={mats.polished} />
      <group position={[0, seat, 0]}>
        {g.ribs.map((geo, i) => (
          <Part key={i} geometry={geo} material={mats.polished} />
        ))}
        <Part geometry={g.pads} material={mats.leather} />
        <Part geometry={g.slingSheet} material={mats.sling} />
        {g.bars.map((geo, i) => (
          <Part key={i} geometry={geo} material={mats.polished} />
        ))}
        <Box size={[0.14, 0.05, 0.2]} at={[0, -0.095, -0.03]} radius={0.012} material={mats.polished} />
        {g.arms.map((geo, i) => (
          <Part key={i} geometry={geo} material={mats.polished} />
        ))}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box size={[0.035, 0.02, 0.04]} at={[s * 0.248, -0.05, 0.07]} radius={0.006} material={mats.polished} />
            <Box size={[0.048, 0.02, 0.22]} at={[s * 0.262, 0.2, -0.07]} radius={0.009} material={mats.leather} />
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */

/** Office chair, model from config.chairModel. Origin at the floor, base center, front toward +Z. */
export function Chair() {
  const model = useSetupStore((s) => s.config.chairModel)
  const height = useSetupStore((s) => s.config.height)
  const mats = useChairMaterials()
  // seat top tracks the desk plate so the elbows land near desk height
  const seat = THREE.MathUtils.clamp(height - 0.27, 0.42, 0.55)
  switch (model) {
    case 'embody':
      return <Embody seat={seat} mats={mats} />
    case 'freedom':
      return <Freedom seat={seat} mats={mats} />
    case 'aeron':
      return <Aeron seat={seat} mats={mats} />
    case 'gesture':
      return <Gesture seat={seat} mats={mats} />
    case 'eames':
      return <Eames seat={seat} mats={mats} />
  }
}
