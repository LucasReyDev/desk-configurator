import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Beam, Strut } from './parts'
import type { LegProps } from './parts'
import { getMaterials } from '../../materials/common'

/** Appends a rounded rectangle (counter-clockwise) to a path in (z, y) shape space. */
function roundedRect(path: THREE.Path, z0: number, y0: number, z1: number, y1: number, r: number) {
  path.moveTo(z0 + r, y0)
  path.lineTo(z1 - r, y0)
  path.absarc(z1 - r, y0 + r, r, -Math.PI / 2, 0, false)
  path.lineTo(z1, y1 - r)
  path.absarc(z1 - r, y1 - r, r, 0, Math.PI / 2, false)
  path.lineTo(z0 + r, y1)
  path.absarc(z0 + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  path.lineTo(z0, y0 + r)
  path.absarc(z0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
}

const SLED_BAR = 0.04 // section seen from the side (in the YZ plane)
const SLED_THICK = 0.02 // section seen from the front (along x)
const SLED_PAD = 0.003 // rubber glides lift the runner off the floor
const SLED_R = 0.055 // outer corner radius

/** Sled legs: a closed rounded loop of 40 x 20 mm steel per side, plus a rear stretcher. */
export function Sled({ width, depth, underside, inset, mats }: LegProps) {
  const xA = width / 2 - inset
  const bar = SLED_BAR
  const thick = SLED_THICK
  const padH = SLED_PAD
  const runner = Math.min(depth * 0.86, 0.78)

  // One extruded annulus gives a true rectangular section with continuous rounded corners.
  const loopGeo = useMemo(() => {
    const bar = SLED_BAR
    const thick = SLED_THICK
    const padH = SLED_PAD
    const outerR = SLED_R
    const top = underside - 0.001 // a hair under the plate
    const bevel = 0.0015
    const z0 = -runner / 2 + bevel
    const z1 = runner / 2 - bevel
    const y0 = padH + bevel
    const y1 = top - bevel
    const shape = new THREE.Shape()
    roundedRect(shape, z0, y0, z1, y1, outerR - bevel)
    const hole = new THREE.Path()
    const innerR = Math.max(outerR - bar, 0.006)
    roundedRect(
      hole,
      -runner / 2 + bar - bevel,
      padH + bar - bevel,
      runner / 2 - bar + bevel,
      top - bar + bevel,
      innerR + bevel,
    )
    shape.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thick - 2 * bevel,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 14,
    })
    // center the extrusion, then map shape x to world z and the extrusion axis to world x
    g.translate(0, 0, -(thick - 2 * bevel) / 2)
    g.rotateY(-Math.PI / 2)
    return g
  }, [runner, underside])
  useEffect(() => () => loopGeo.dispose(), [loopGeo])

  const rubber = getMaterials().rubber
  const rearZ = -(runner / 2 - bar / 2)
  return (
    <group>
      {[-xA, xA].map((x) => (
        <group key={x}>
          <mesh geometry={loopGeo} position={[x, 0, 0]} material={mats.vertical} castShadow receiveShadow />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[x, padH / 2, s * (runner / 2 - 0.05)]} material={rubber} castShadow receiveShadow>
              <boxGeometry args={[thick - 0.002, padH, 0.05]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* thin rear stretcher, ends buried in the rear uprights */}
      <Beam
        size={[2 * xA - thick + 0.004, 0.035, 0.012]}
        position={[0, underside - 0.13, rearZ]}
        material={mats.horizontal}
        radius={0.003}
      />
    </group>
  )
}

/** Slim metal A-frame trestles: two legs meeting at an apex, a crossbar and a top bearer. */
export function AFrame({ width, depth, underside, inset, mats }: LegProps) {
  const xA = width / 2 - inset
  const bearerH = 0.03
  const spread = depth * 0.38
  const apexGap = 0.006 // leg centerlines stop just short of each other so the inner edges meet
  const topY = underside - bearerH + 0.012 // leg tops buried in the bearer
  const barY = (underside - bearerH) * 0.42
  // z of a leg centerline at height y
  const zAt = (y: number) => spread + (apexGap - spread) * (y / topY)
  return (
    <group>
      {[-xA, xA].map((x) => (
        <group key={x}>
          <Beam size={[0.035, bearerH, depth * 0.82]} position={[x, underside - bearerH / 2, 0]} material={mats.horizontal} radius={0.003} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Strut x={x} from={[s * spread, 0]} to={[s * apexGap, topY]} section={[0.03, 0.015]} material={mats.vertical} />
              {/* rubber foot cap */}
              <mesh position={[x, 0.002, s * spread]} material={getMaterials().rubber} castShadow receiveShadow>
                <boxGeometry args={[0.032, 0.004, 0.026]} />
              </mesh>
            </group>
          ))}
          {/* the bar of the A, ends meeting the leg centerlines */}
          <Beam size={[0.02, 0.015, zAt(barY) * 2]} position={[x, barY, 0]} material={mats.horizontal} radius={0.003} />
        </group>
      ))}
    </group>
  )
}

const DEG = Math.PI / 180
const COMPASS_R_TOP = 0.0225
const COMPASS_R_BOT = 0.0125
const COMPASS_APRON_H = 0.07
const COMPASS_APRON_T = 0.02
const COMPASS_CLEAR = 0.002 // gap between a leg and the inner faces of the apron boards
const COMPASS_EDGE = 0.01 // feet stay this far inside the plate outline

/** Mid-century compass legs: tapered round legs splayed in X and Z, set inside a slim apron's corners. */
export function Compass({ width, depth, underside, inset, mats }: LegProps) {
  const xA = width / 2 - inset
  const apronH = COMPASS_APRON_H
  const apronT = COMPASS_APRON_T
  const apronTop = underside - 0.001

  const leg = useMemo(() => {
    const dR = COMPASS_R_TOP - COMPASS_R_BOT
    // leg top just under the plate, accounting for the tilted top disc
    const yT = underside - 0.008
    const yB = underside - 0.001 - COMPASS_APRON_H // apron lower edge
    // leg radius at the apron lower edge, lower bound (assumes the largest possible foot lift)
    const rB0 = COMPASS_R_BOT + (dR * (yB - COMPASS_R_BOT)) / (yT - COMPASS_R_BOT)
    // In X the apron is fixed by inset, so the splay is capped by the room left between the apron
    // and the plate edge: this keeps the feet inside the plate (under 8 degrees only for small
    // insets on tall desks).
    const roomX = inset + COMPASS_APRON_T / 2 + COMPASS_CLEAR + rB0 - COMPASS_R_BOT - COMPASS_EDGE
    const ax = Math.min(10 * DEG, Math.atan(roomX / yB))
    const az = 8 * DEG
    const tx = Math.tan(ax)
    const tz = Math.tan(az)
    // lift the foot so the lowest rim point of the tilted bottom disc touches y = 0
    const axisY = 1 / Math.hypot(tx, 1, tz)
    const lift = COMPASS_R_BOT * Math.sqrt(1 - axisY * axisY)
    const drop = yT - lift
    const rB = COMPASS_R_BOT + (dR * (yB - lift)) / drop
    // The leg leans outward, so it comes closest to the apron at the lower edge. Set its top inward
    // from the board centerlines so it just clears the inner faces there (r / cos is the half
    // width of the tilted leg's horizontal section).
    const inX = COMPASS_APRON_T / 2 + COMPASS_CLEAR + rB / Math.cos(ax) + tx * (yT - yB)
    const inZ = COMPASS_APRON_T / 2 + COMPASS_CLEAR + rB / Math.cos(az) + tz * (yT - yB)
    const offX = tx * drop
    const offZ = tz * drop
    // In Z the apron setback follows the splay so the feet stay inside the front and back edges.
    const zA = Math.min(depth / 2 - 0.06, depth / 2 - COMPASS_R_BOT - COMPASS_EDGE - offZ + inZ)
    const length = Math.hypot(offX, drop, offZ)
    const geo = new THREE.CylinderGeometry(COMPASS_R_TOP, COMPASS_R_BOT, length, 40, 1)
    return { geo, yT, lift, offX, offZ, zA, cx: xA - inX, cz: zA - inZ }
  }, [depth, underside, inset, xA])
  useEffect(() => () => leg.geo.dispose(), [leg])
  const zA = leg.zA

  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]
  return (
    <group>
      {/* apron: long boards run past the corners, side boards fit between them */}
      {[-1, 1].map((s) => (
        <Beam
          key={`l${s}`}
          size={[2 * xA + apronT, apronH, apronT]}
          position={[0, apronTop - apronH / 2, s * zA]}
          material={mats.horizontal}
          radius={0.003}
        />
      ))}
      {[-1, 1].map((s) => (
        <Beam
          key={`s${s}`}
          size={[apronT, apronH, 2 * zA - apronT]}
          position={[s * xA, apronTop - apronH / 2, 0]}
          material={mats.horizontal}
          radius={0.003}
        />
      ))}
      {corners.map(([sx, sz]) => {
        const top = new THREE.Vector3(sx * leg.cx, leg.yT, sz * leg.cz)
        const foot = new THREE.Vector3(sx * (leg.cx + leg.offX), leg.lift, sz * (leg.cz + leg.offZ))
        const up = top.clone().sub(foot).normalize()
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up)
        const mid = top.clone().add(foot).multiplyScalar(0.5)
        return (
          <mesh
            key={`${sx}:${sz}`}
            geometry={leg.geo}
            position={mid}
            quaternion={q}
            material={mats.vertical}
            castShadow
            receiveShadow
          />
        )
      })}
    </group>
  )
}
