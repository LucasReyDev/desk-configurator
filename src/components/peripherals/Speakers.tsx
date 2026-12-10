import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { useSetupStore } from '../../store/useSetupStore'
import type { SpeakerStandStyle } from '../../store/useSetupStore'
import { speakerStandHeight } from '../../utils/listening'
import { getMaterials } from '../../materials/common'
import { walnutTextures } from '../../materials/legMaterials'
import { variant } from '../../materials/textures'
import { FocalShapeTwin } from './FocalShapeTwin'

/** Overlay gap above the surface beneath (z-fighting rule: never under 0.8 mm). */
const GAP = 0.001

/* Stand stack, bottom to top. The pads' top face is the stand height. */
const FOOT_H = 0.008
const BASE = { w: 0.25, t: 0.016, d: 0.29 }
const TOP = { w: 0.18, t: 0.01, d: 0.24 }
const PAD_H = 0.006
const COLUMN_R = 0.019
const COLUMN_X = 0.055

/**
 * Studio monitor stand: heavy steel base on rubber feet, twin 38 mm columns
 * (cables run between them), top plate with four isolation pads.
 * The base stays inside the 26 x 30 cm floor footprint from the catalog.
 */
function TwinStand({ height }: { height: number }) {
  const m = getMaterials()
  const baseTop = FOOT_H + BASE.t
  const topBottom = height - PAD_H - TOP.t
  const padY = topBottom + TOP.t
  const columnH = topBottom - baseTop
  return (
    <group>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`f${sx}${sz}`} position={[sx * 0.1, FOOT_H / 2, sz * 0.12]} material={m.rubber} receiveShadow>
            <cylinderGeometry args={[0.013, 0.015, FOOT_H, 20]} />
          </mesh>
        )),
      )}
      <RoundedBox
        args={[BASE.w, BASE.t, BASE.d]}
        radius={0.005}
        smoothness={3}
        position={[0, FOOT_H + BASE.t / 2, 0]}
        material={m.standSteel}
        castShadow
        receiveShadow
      />
      {[-1, 1].map((sx) => (
        <group key={`c${sx}`} position={[sx * COLUMN_X, 0, 0]}>
          <mesh position={[0, baseTop + columnH / 2, 0]} material={m.standSteel} castShadow receiveShadow>
            <cylinderGeometry args={[COLUMN_R, COLUMN_R, columnH, 32]} />
          </mesh>
          {/* welded collars, sunk 1 mm into the plates */}
          <mesh position={[0, baseTop + 0.0015, 0]} material={m.standSteel} castShadow>
            <cylinderGeometry args={[COLUMN_R + 0.007, COLUMN_R + 0.009, 0.005, 32]} />
          </mesh>
          <mesh position={[0, topBottom - 0.0015, 0]} material={m.standSteel} castShadow>
            <cylinderGeometry args={[COLUMN_R + 0.009, COLUMN_R + 0.007, 0.005, 32]} />
          </mesh>
        </group>
      ))}
      <RoundedBox
        args={[TOP.w, TOP.t, TOP.d]}
        radius={0.004}
        smoothness={2}
        position={[0, topBottom + TOP.t / 2, 0]}
        material={m.standSteel}
        castShadow
        receiveShadow
      />
      {/* isolation pads: the cabinet rests on their top faces */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`p${sx}${sz}`} position={[sx * 0.068, padY + PAD_H / 2 - 0.0005, sz * 0.092]} material={m.rubber} castShadow>
            <cylinderGeometry args={[0.013, 0.014, PAD_H + 0.001, 24]} />
          </mesh>
        )),
      )}
    </group>
  )
}

type Vec3 = [number, number, number]
const Y_UP = new THREE.Vector3(0, 1, 0)

/** Cylinder spanning two points, for tilted tubes and rods. */
interface RodProps {
  a: Vec3
  b: Vec3
  r: number
  material: THREE.Material
  segments?: number
}

function Rod({ a, b, r, material, segments = 16 }: RodProps) {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const dir = vb.clone().sub(va)
  const len = dir.length()
  const q = new THREE.Quaternion().setFromUnitVectors(Y_UP, dir.normalize())
  return (
    <mesh position={va.add(vb).multiplyScalar(0.5)} quaternion={q} material={material} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, len, segments]} />
    </mesh>
  )
}

/** Four pads whose top faces land exactly at y, sunk 0.5 mm into the plate below. */
interface PadsProps {
  y: number
  x: number
  z: number
  r: number
  h: number
  material: THREE.Material
}

function Pads({ y, x, z, r, h, material }: PadsProps) {
  return (
    <>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * x, y - (h + 0.0005) / 2, sz * z]} material={material} castShadow>
            <cylinderGeometry args={[r, r + 0.001, h + 0.0005, 24]} />
          </mesh>
        )),
      )}
    </>
  )
}

const corners = (x: number, z: number): [number, number][] => [
  [-x, -z],
  [x, -z],
  [x, z],
  [-x, z],
]

/* Pillar stack: spikes, base plate, single column, top plate, pads. */
const PILLAR = {
  spikeH: 0.02,
  base: { w: 0.25, t: 0.018, d: 0.29 },
  column: { w: 0.1, d: 0.08 },
  top: { w: 0.19, t: 0.01, d: 0.23 },
}

/**
 * Single-column stand: a 10 x 8 cm hollow steel box section (the plates hide
 * its open ends, so it is modelled solid) on a heavy base with floor spikes.
 */
function PillarStand({ height }: { height: number }) {
  const m = getMaterials()
  const { spikeH, base, column, top } = PILLAR
  const baseTop = spikeH + base.t
  const topBottom = height - PAD_H - top.t
  const columnH = topBottom - baseTop
  return (
    <group>
      {corners(0.098, 0.118).map(([x, z]) => (
        <group key={`s${x}${z}`} position={[x, 0, z]}>
          {/* floor cup protecting the floor from the spike tip */}
          <mesh position={[0, 0.002, 0]} material={m.darkAlu} receiveShadow>
            <cylinderGeometry args={[0.013, 0.015, 0.004, 24]} />
          </mesh>
          {/* cone spike, tip sunk 1 mm into the cup */}
          <mesh position={[0, 0.0085, 0]} material={m.darkAlu} castShadow>
            <cylinderGeometry args={[0.008, 0.0012, 0.011, 20]} />
          </mesh>
          {/* hex lock nut under the base */}
          <mesh position={[0, 0.0172, 0]} material={m.darkAlu} castShadow>
            <cylinderGeometry args={[0.011, 0.011, 0.0058, 6]} />
          </mesh>
        </group>
      ))}
      <RoundedBox
        args={[base.w, base.t, base.d]}
        radius={0.004}
        smoothness={3}
        position={[0, spikeH + base.t / 2, 0]}
        material={m.blackMatte}
        castShadow
        receiveShadow
      />
      {/* column overlaps both plates by 1 mm so no seam shows */}
      <RoundedBox
        args={[column.w, columnH + 0.002, column.d]}
        radius={0.006}
        smoothness={3}
        position={[0, baseTop + columnH / 2, 0]}
        material={m.blackMatte}
        castShadow
        receiveShadow
      />
      {/* rear cable channel */}
      {columnH > 0.12 && (
        <mesh position={[0, baseTop + columnH / 2, -column.d / 2 - GAP]} rotation={[0, Math.PI, 0]} material={m.port}>
          <planeGeometry args={[0.016, columnH - 0.08]} />
        </mesh>
      )}
      <RoundedBox
        args={[top.w, top.t, top.d]}
        radius={0.003}
        smoothness={2}
        position={[0, topBottom + top.t / 2, 0]}
        material={m.blackMatte}
        castShadow
        receiveShadow
      />
      <Pads y={height} x={0.07} z={0.09} r={0.013} h={PAD_H} material={m.rubber} />
    </group>
  )
}

/* Tripod: fixed leg spread, telescoping centre tube. */
const TRIPOD = {
  /** Foot radius from the axis: with the ball tip every foot stays within 0.16 m of the centre. */
  footR: 0.148,
  legR: 0.0095,
  tipR: 0.0115,
  outerR: 0.019,
  innerR: 0.0145,
  hubMin: 0.1,
  hubMax: 0.36,
  /** Clearance from the hub to the top of the outer tube. */
  hubToClamp: 0.05,
  /** Socket under the plate plus a visible run of inner tube. */
  clampToPlate: 0.07,
  plate: { w: 0.22, t: 0.008, d: 0.22 },
}
/** One leg to the back, two to the front corners. */
const TRIPOD_ANGLES = [Math.PI, Math.PI / 3, -Math.PI / 3]

/** Classic studio speaker tripod in black steel. */
function TripodStand({ height }: { height: number }) {
  const m = getMaterials()
  const { footR, legR, tipR, outerR, innerR, plate } = TRIPOD
  const topBottom = height - PAD_H - plate.t
  const hubY = THREE.MathUtils.clamp(height * 0.38, TRIPOD.hubMin, TRIPOD.hubMax)
  const lowY = hubY * 0.6
  const outerBottom = lowY - 0.03
  const outerTop = Math.min(hubY + 0.3, topBottom - TRIPOD.clampToPlate)
  const clampY = outerTop - 0.01
  const socketH = 0.035
  return (
    <group>
      {/* outer tube with a rubber end cap */}
      <mesh position={[0, (outerBottom + outerTop) / 2, 0]} material={m.standSteel} castShadow receiveShadow>
        <cylinderGeometry args={[outerR, outerR, outerTop - outerBottom, 24]} />
      </mesh>
      <mesh position={[0, outerBottom - 0.004, 0]} material={m.rubber}>
        <cylinderGeometry args={[outerR + 0.0005, outerR + 0.0005, 0.008, 24]} />
      </mesh>
      {/* inner tube runs from inside the clamp collar into the plate socket */}
      <mesh position={[0, (outerTop + topBottom) / 2 - 0.02, 0]} material={m.standSteel} castShadow receiveShadow>
        <cylinderGeometry args={[innerR, innerR, topBottom - outerTop, 24]} />
      </mesh>
      {/* hub collar where the legs hinge */}
      <mesh position={[0, hubY, 0]} material={m.standSteel} castShadow receiveShadow>
        <cylinderGeometry args={[0.027, 0.027, 0.045, 24]} />
      </mesh>
      {/* sliding collar for the braces */}
      <mesh position={[0, lowY, 0]} material={m.standSteel} castShadow receiveShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.03, 24]} />
      </mesh>
      {/* height clamp collar and its T-knob */}
      <mesh position={[0, clampY, 0]} material={m.standSteel} castShadow receiveShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.03, 24]} />
      </mesh>
      <Rod a={[0.022, clampY, 0]} b={[0.046, clampY, 0]} r={0.0035} material={m.standSteel} segments={12} />
      <mesh position={[0.052, clampY, 0]} rotation={[0, 0, Math.PI / 2]} material={m.blackMatte} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.014, 20]} />
      </mesh>
      {TRIPOD_ANGLES.map((phi) => {
        const ux = Math.sin(phi)
        const uz = Math.cos(phi)
        // legs pivot in brackets outside the collar, so they never cut through the centre tube
        const hinge: Vec3 = [ux * 0.034, hubY, uz * 0.034]
        const foot: Vec3 = [ux * footR, tipR, uz * footR]
        const dir = new THREE.Vector3(hinge[0] - foot[0], hinge[1] - foot[1], hinge[2] - foot[2]).normalize()
        const bootTop: Vec3 = [foot[0] + dir.x * 0.05, foot[1] + dir.y * 0.05, foot[2] + dir.z * 0.05]
        const mid: Vec3 = [(hinge[0] + foot[0]) / 2, (hinge[1] + foot[1]) / 2, (hinge[2] + foot[2]) / 2]
        return (
          <group key={phi}>
            {/* hinge bracket welded to the hub collar; it hides the leg's top end */}
            <mesh position={[ux * 0.033, hubY, uz * 0.033]} rotation={[0, phi, 0]} material={m.standSteel} castShadow>
              <boxGeometry args={[0.024, 0.03, 0.018]} />
            </mesh>
            <Rod a={hinge} b={foot} r={legR} material={m.standSteel} />
            <Rod a={[ux * 0.02, lowY, uz * 0.02]} b={mid} r={0.0055} material={m.standSteel} segments={12} />
            {/* rubber boot ending in a ball whose bottom touches the floor */}
            <Rod a={bootTop} b={foot} r={tipR} material={m.rubber} />
            <mesh position={foot} material={m.rubber} castShadow receiveShadow>
              <sphereGeometry args={[tipR, 16, 12]} />
            </mesh>
          </group>
        )
      })}
      {/* plate socket, sunk 1 mm into the plate */}
      <mesh position={[0, topBottom - socketH / 2 + 0.0005, 0]} material={m.standSteel} castShadow receiveShadow>
        <cylinderGeometry args={[0.023, 0.026, socketH + 0.001, 24]} />
      </mesh>
      <RoundedBox
        args={[plate.w, plate.t, plate.d]}
        radius={0.003}
        smoothness={2}
        position={[0, topBottom + plate.t / 2, 0]}
        material={m.standSteel}
        castShadow
        receiveShadow
      />
      <Pads y={height} x={0.07} z={0.085} r={0.013} h={PAD_H} material={m.rubber} />
    </group>
  )
}

/* Plinth: walnut veneer body over a recessed dark shadow gap, felt pads on top. */
const PLINTH = { w: 0.2, d: 0.25, gap: 0.016, inset: 0.014, feltH: 0.003 }
/** Real-world size of one wood tile (across, along the grain). */
const WOOD_TILE = [0.25, 1.0]

/** Box whose UVs are in meters with V running up every side face, so the grain stays vertical. */
function plinthGeometry(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  // face order +x, -x, +y, -y, +z, -z; four vertices each
  const sizes = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ]
  sizes.forEach(([su, sv], face) => {
    for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  })
  uv.needsUpdate = true
  return g
}

function usePlinthMaterials() {
  const mats = useMemo(() => {
    const set = walnutTextures()
    const [rx, ry] = [1 / WOOD_TILE[0], 1 / WOOD_TILE[1]]
    const wood = new THREE.MeshPhysicalMaterial({
      map: variant(set.map, rx, ry) ?? null,
      roughnessMap: variant(set.roughnessMap, rx, ry) ?? null,
      bumpMap: variant(set.bumpMap, rx, ry) ?? null,
      bumpScale: 0.35,
      roughness: 0.7,
      metalness: 0,
      clearcoat: 0.15,
      clearcoatRoughness: 0.5,
    })
    const felt = new THREE.MeshPhysicalMaterial({
      color: '#2c2c2e',
      roughness: 1,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#5c5c60'),
    })
    return { wood, felt }
  }, [])
  useEffect(
    () => () => {
      mats.wood.map?.dispose()
      mats.wood.roughnessMap?.dispose()
      mats.wood.bumpMap?.dispose()
      mats.wood.dispose()
      mats.felt.dispose()
    },
    [mats],
  )
  return mats
}

function PlinthStand({ height }: { height: number }) {
  const m = getMaterials()
  const mats = usePlinthMaterials()
  const { w, d, gap, inset, feltH } = PLINTH
  const bodyH = height - feltH - gap
  const body = useMemo(() => plinthGeometry(w, bodyH, d), [w, bodyH, d])
  useEffect(() => () => body.dispose(), [body])
  return (
    <group>
      {/* recessed base: reads as a dark shadow line, top sunk 1 mm into the body */}
      <mesh position={[0, (gap + 0.001) / 2, 0]} material={m.blackMatte} receiveShadow>
        <boxGeometry args={[w - inset * 2, gap + 0.001, d - inset * 2]} />
      </mesh>
      <mesh geometry={body} position={[0, gap + bodyH / 2, 0]} material={mats.wood} castShadow receiveShadow />
      <Pads y={height} x={0.07} z={0.09} r={0.014} h={feltH} material={mats.felt} />
    </group>
  )
}

/* Wire frame: thin powder-coated rods between two thin plates. */
const WIRE = {
  feetH: 0.003,
  base: { w: 0.22, t: 0.005, d: 0.26 },
  top: { w: 0.19, t: 0.005, d: 0.23 },
  baseCorner: [0.092, 0.112],
  topCorner: [0.078, 0.098],
  rodR: 0.0045,
  ringR: 0.003,
  padH: 0.004,
}

/** Minimalist welded rod frame in white powder coat, slightly tapered toward the top. */
function WireStand({ height }: { height: number }) {
  const m = getMaterials()
  const powder = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#e9e8e4', roughness: 0.55, metalness: 0.1, clearcoat: 0.1 }),
    [],
  )
  useEffect(() => () => powder.dispose(), [powder])
  const { feetH, base, top, baseCorner, topCorner, rodR, ringR, padH } = WIRE
  const baseTop = feetH + base.t
  const topBottom = height - padH - top.t
  const span = topBottom - baseTop
  // frame corners at a fraction t of the way from the base plate to the top plate
  const at = (t: number) =>
    corners(baseCorner[0] + (topCorner[0] - baseCorner[0]) * t, baseCorner[1] + (topCorner[1] - baseCorner[1]) * t)
  const bottom = at(0)
  const upper = at(1)
  // welded rings near both plates, plus mid rings so tall frames do not look spindly
  const ringYs: number[] = []
  if (span >= 0.14) {
    const n = THREE.MathUtils.clamp(Math.round(span / 0.3) + 1, 2, 5)
    for (let i = 0; i < n; i++) ringYs.push(baseTop + 0.045 + (i * (span - 0.09)) / (n - 1))
  }
  return (
    <group>
      {corners(0.095, 0.115).map(([x, z]) => (
        <mesh key={`f${x}${z}`} position={[x, feetH / 2, z]} material={m.rubber} receiveShadow>
          <cylinderGeometry args={[0.009, 0.009, feetH, 16]} />
        </mesh>
      ))}
      <RoundedBox
        args={[base.w, base.t, base.d]}
        radius={0.002}
        smoothness={2}
        position={[0, feetH + base.t / 2, 0]}
        material={powder}
        castShadow
        receiveShadow
      />
      {/* uprights sunk 1 mm into both plates */}
      {bottom.map(([x, z], i) => (
        <Rod
          key={`u${i}`}
          a={[x, baseTop - 0.001, z]}
          b={[upper[i][0], topBottom + 0.001, upper[i][1]]}
          r={rodR}
          material={powder}
          segments={12}
        />
      ))}
      {ringYs.map((y) => {
        const ring = at((y - baseTop) / span)
        return ring.map(([x, z], i) => {
          const [nx, nz] = ring[(i + 1) % 4]
          return <Rod key={`r${y}${i}`} a={[x, y, z]} b={[nx, y, nz]} r={ringR} material={powder} segments={10} />
        })
      })}
      <RoundedBox
        args={[top.w, top.t, top.d]}
        radius={0.002}
        smoothness={2}
        position={[0, topBottom + top.t / 2, 0]}
        material={powder}
        castShadow
        receiveShadow
      />
      <Pads y={height} x={0.07} z={0.09} r={0.01} h={padH} material={m.rubber} />
    </group>
  )
}

/*
 * Norstone Stylum 3, argent satin (80 cm, from Norstone's product page and
 * photos): a 250 x 250 mm base plate on four spikes with protective discs,
 * two touching round columns (a thick one in front, a thinner one behind),
 * and a 165 x 220 mm top plate with four spikes up into the speaker.
 */
const STYLUM = {
  footH: 0.016,
  base: { w: 0.25, t: 0.006, d: 0.25, corner: 0.105 },
  top: { w: 0.165, t: 0.005, d: 0.22, corner: [0.07, 0.097] as [number, number] },
  front: { r: 0.0375, z: 0.03 },
  rear: { r: 0.03, z: -0.033 },
  spikeH: 0.007,
}

function StylumStand({ height }: { height: number }) {
  const m = getMaterials()
  const satin = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#bfc1c4', roughness: 0.4, metalness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    [],
  )
  useEffect(() => () => satin.dispose(), [satin])
  const { footH, base, top, front, rear, spikeH } = STYLUM
  const baseTop = footH + base.t
  const topBottom = height - spikeH - top.t
  const columnH = topBottom - baseTop + 0.002
  return (
    <group>
      {/* floor spikes resting in their discs, knurled lock nuts on the plate */}
      {corners(base.corner, base.corner).map(([x, z]) => (
        <group key={`f${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.0015, 0]} material={m.standSteel} receiveShadow>
            <cylinderGeometry args={[0.011, 0.012, 0.003, 24]} />
          </mesh>
          <mesh position={[0, 0.003 + (footH - 0.003) / 2, 0]} rotation={[Math.PI, 0, 0]} material={m.standSteel} castShadow>
            <cylinderGeometry args={[0.0045, 0.0012, footH - 0.003, 12]} />
          </mesh>
          <mesh position={[0, baseTop + 0.003, 0]} material={satin} castShadow>
            <cylinderGeometry args={[0.0062, 0.0062, 0.006, 16]} />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[base.w, base.t, base.d]} radius={0.0025} smoothness={2} position={[0, footH + base.t / 2, 0]} material={satin} castShadow receiveShadow />
      {[front, rear].map((c) => (
        <mesh key={c.z} position={[0, baseTop - 0.001 + columnH / 2, c.z]} material={satin} castShadow receiveShadow>
          <cylinderGeometry args={[c.r, c.r, columnH, 40]} />
        </mesh>
      ))}
      <RoundedBox args={[top.w, top.t, top.d]} radius={0.002} smoothness={2} position={[0, topBottom + top.t / 2, 0]} material={satin} castShadow receiveShadow />
      {/* spikes up into the speaker, nuts under the plate */}
      {corners(top.corner[0], top.corner[1]).map(([x, z]) => (
        <group key={`t${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, topBottom + top.t + spikeH / 2, 0]} material={m.standSteel} castShadow>
            <cylinderGeometry args={[0.0008, 0.003, spikeH, 12]} />
          </mesh>
          <mesh position={[0, topBottom - 0.0025, 0]} material={m.standSteel} castShadow>
            <cylinderGeometry args={[0.005, 0.005, 0.005, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Lowest pad height per style, so the shortest column never inverts or self-intersects. */
const STAND_MIN: Record<SpeakerStandStyle, number> = {
  twin: FOOT_H + BASE.t + 0.02 + TOP.t + PAD_H,
  pillar: PILLAR.spikeH + PILLAR.base.t + 0.02 + PILLAR.top.t + PAD_H,
  tripod: TRIPOD.hubMin + TRIPOD.hubToClamp + TRIPOD.clampToPlate + TRIPOD.plate.t + PAD_H,
  plinth: PLINTH.gap + 0.03 + PLINTH.feltH,
  wire: WIRE.feetH + WIRE.base.t + 0.02 + WIRE.top.t + WIRE.padH,
  stylum3: STYLUM.footH + STYLUM.base.t + 0.02 + STYLUM.top.t + STYLUM.spikeH,
  shelf: 0,
}

function Stand({ style, height }: { style: SpeakerStandStyle; height: number }) {
  switch (style) {
    case 'twin':
      return <TwinStand height={height} />
    case 'pillar':
      return <PillarStand height={height} />
    case 'tripod':
      return <TripodStand height={height} />
    case 'plinth':
      return <PlinthStand height={height} />
    case 'wire':
      return <WireStand height={height} />
    case 'stylum3':
      return <StylumStand height={height} />
    case 'shelf':
      return null
  }
}

/** One speaker on its floor stand; origin at the floor, centered on the stand, facing +Z. */
export function Speaker() {
  const standH = useSetupStore((s) => speakerStandHeight(s.config))
  const style = useSetupStore((s) => s.config.speakerStandStyle)
  // the cabinet sits on the stand's top face, clamped above that style's shortest build
  const seatY = Math.max(standH, STAND_MIN[style])
  return (
    <group>
      <Stand style={style} height={seatY} />
      <group position={[0, seatY, 0]}>
        <FocalShapeTwin />
      </group>
    </group>
  )
}
