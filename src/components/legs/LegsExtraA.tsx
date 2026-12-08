import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { getMaterials } from '../../materials/common'
import type { LegMaterials } from '../../materials/legMaterials'
import { Beam } from './parts'
import type { LegProps } from './parts'

/** Steel options share one material for both axes; wood keeps them distinct. */
function isMetal(mats: LegMaterials) {
  return (mats.vertical as THREE.MeshStandardMaterial).metalness > 0.5
}

/** Plates, bolts and screws: same steel as the legs, or black steel under wood. */
function hardwareMaterial(mats: LegMaterials) {
  return isMetal(mats) ? mats.vertical : getMaterials().blackMatte
}

/**
 * Rounded box whose UVs are reprojected in meters so the grain (texture v) runs
 * along local Y on all four side faces. drei's RoundedBox gets this right only on
 * the extrude caps: its side walls map u along the long axis, which shows the wood
 * rings as horizontal bands on the narrow edges.
 */
function useGrainBox(w: number, h: number, d: number, radius: number) {
  const geo = useMemo(() => {
    const g = new RoundedBoxGeometry(w, h, d, 2, radius)
    const pos = g.attributes.position
    const nor = g.attributes.normal
    const uv = g.attributes.uv
    // non-indexed: pick the projection per triangle from its mean normal so a
    // triangle on a rounded corner never mixes two projections
    for (let t = 0; t < pos.count; t += 3) {
      let nx = 0
      let ny = 0
      let nz = 0
      for (let k = t; k < t + 3; k++) {
        nx += Math.abs(nor.getX(k))
        ny += Math.abs(nor.getY(k))
        nz += Math.abs(nor.getZ(k))
      }
      for (let k = t; k < t + 3; k++) {
        const x = pos.getX(k)
        const y = pos.getY(k)
        const z = pos.getZ(k)
        if (nx >= ny && nx >= nz) uv.setXY(k, z, y)
        else if (nz >= ny) uv.setXY(k, x, y)
        else uv.setXY(k, x, z)
      }
    }
    uv.needsUpdate = true
    return g
  }, [w, h, d, radius])
  useEffect(() => () => geo.dispose(), [geo])
  return geo
}

/* ------------------------------------------------------------------ */
/* Hairpin                                                             */
/* ------------------------------------------------------------------ */

const ROD_R = 0.0055 // 11 mm steel rod
const BEND_R = 0.013 // radius of the U at the tip (centerline)
const PIN_SPREAD = 0.042 // half spacing of the U rods on the mounting plate
const U_Z = -0.015 // plane of the U, toward the outer edge of the plate
const THIRD_Z = 0.04 // third rod, toward the inside of the desk
const PLATE = 0.1
const PLATE_T = 0.005

/** Circular arc in a plane of constant z. */
class ArcCurve3 extends THREE.Curve<THREE.Vector3> {
  cx: number
  cy: number
  z: number
  r: number
  a0: number
  a1: number
  constructor(cx: number, cy: number, z: number, r: number, a0: number, a1: number) {
    super()
    this.cx = cx
    this.cy = cy
    this.z = z
    this.r = r
    this.a0 = a0
    this.a1 = a1
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = this.a0 + (this.a1 - this.a0) * t
    return target.set(this.cx + Math.cos(a) * this.r, this.cy + Math.sin(a) * this.r, this.z)
  }
}

/**
 * One 3-rod hairpin leg in local space (x along the U, +z toward the desk center),
 * from the floor to yTop. Straight runs are tangent to the bend so the U reads as
 * one continuous rod; everything is merged into a single geometry.
 */
function buildHairpinRod(yTop: number) {
  const radial = 14
  // bend circle center: the lowest point of the rod rests on the floor
  const cy = ROD_R + BEND_R
  // tangent point on the left of the bend circle, seen from the left top pin
  const ax = -PIN_SPREAD
  const dx = -ax
  const dy = cy - yTop
  const d = Math.hypot(dx, dy)
  const L = Math.sqrt(d * d - BEND_R * BEND_R)
  const beta = Math.asin(BEND_R / d)
  const wx = dx / d
  const wy = dy / d
  const cands = [beta, -beta].map((b) => ({
    x: ax + L * (wx * Math.cos(b) - wy * Math.sin(b)),
    y: yTop + L * (wx * Math.sin(b) + wy * Math.cos(b)),
  }))
  const tl = cands[0].x < cands[1].x ? cands[0] : cands[1]
  const aL = Math.atan2(tl.y - cy, tl.x)
  const aR = Math.PI - aL - 2 * Math.PI // mirror of aL, on the same turn
  const parts: THREE.BufferGeometry[] = [
    new THREE.TubeGeometry(
      new THREE.LineCurve3(new THREE.Vector3(ax, yTop, U_Z), new THREE.Vector3(tl.x, tl.y, U_Z)),
      1,
      ROD_R,
      radial,
    ),
    new THREE.TubeGeometry(new ArcCurve3(0, cy, U_Z, BEND_R, aL, aR), 28, ROD_R, radial),
    new THREE.TubeGeometry(
      new THREE.LineCurve3(new THREE.Vector3(-tl.x, tl.y, U_Z), new THREE.Vector3(-ax, yTop, U_Z)),
      1,
      ROD_R,
      radial,
    ),
  ]
  // third rod: welded against the outside of the U just above its tip
  const end = new THREE.Vector3(0, ROD_R + 0.003, U_Z + ROD_R * 1.7)
  parts.push(
    new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, yTop, THIRD_Z), end), 1, ROD_R, radial),
  )
  parts.push(new THREE.SphereGeometry(ROD_R, radial, 10).translate(end.x, end.y, end.z))
  const merged = mergeGeometries(parts)
  for (const p of parts) p.dispose()
  return merged
}

/** Four 3-rod hairpin legs on small mounting plates. */
export function Hairpin({ width, depth, underside, inset, mats }: LegProps) {
  // keep the 10 cm plate under the desk even at the smallest inset
  const x = width / 2 - Math.max(inset, 0.06)
  const z = depth / 2 - 0.06
  // rod tops sink 1.5 mm into the plate so the open tube ends stay hidden
  const rodGeo = useMemo(() => buildHairpinRod(underside - PLATE_T + 0.0015), [underside])
  useEffect(() => () => rodGeo.dispose(), [rodGeo])
  const hw = hardwareMaterial(mats)
  // wood grain on a tube runs along u, which the rotated (horizontal) variant follows
  const rodMat = isMetal(mats) ? mats.vertical : mats.horizontal
  const corners: [number, number][] = [
    [-x, -z],
    [x, -z],
    [-x, z],
    [x, z],
  ]
  return (
    <group>
      {corners.map(([cx, cz]) => (
        // local +z points toward the desk center
        <group key={`${cx}:${cz}`} position={[cx, 0, cz]} rotation={[0, cz > 0 ? Math.PI : 0, 0]}>
          <mesh geometry={rodGeo} material={rodMat} castShadow receiveShadow />
          <Beam size={[PLATE, PLATE_T, PLATE]} position={[0, underside - PLATE_T / 2, 0]} material={hw} radius={0.002} />
          {/* screw heads under the plate */}
          {[-1, 1].flatMap((sx) =>
            [-1, 1].map((sz) => (
              <mesh
                key={`${sx}:${sz}`}
                position={[sx * 0.036, underside - PLATE_T - 0.0005, sz * 0.036]}
                material={hw}
                castShadow
                receiveShadow
              >
                <cylinderGeometry args={[0.0045, 0.0045, 0.003, 16]} />
              </mesh>
            )),
          )}
        </group>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* X frame                                                             */
/* ------------------------------------------------------------------ */

/**
 * Flat bar in the YZ plane, wide face toward +/-X, with the grain running along the
 * bar on every face. Both ends are extended along the axis
 * by exactly what the bevel cut needs, so the tilted end faces bury into the floor
 * and the top rail instead of leaving a wedge-shaped gap.
 */
function FlatBar({
  x,
  from,
  to,
  wide,
  thick,
  material,
}: {
  x: number
  from: [number, number]
  to: [number, number]
  wide: number
  thick: number
  material: THREE.Material
}) {
  const [z0, y0] = from
  const [z1, y1] = to
  const dz = z1 - z0
  const dy = y1 - y0
  const len = Math.hypot(dz, dy)
  const ext = (wide / 2) * (Math.abs(dz) / Math.abs(dy)) + 0.002
  const geo = useGrainBox(thick, len + 2 * ext, wide, Math.min(wide, thick) * 0.15)
  return (
    <mesh
      geometry={geo}
      position={[x, (y0 + y1) / 2, (z0 + z1) / 2]}
      rotation={[Math.atan2(dz, dy), 0, 0]}
      material={material}
      castShadow
      receiveShadow
    />
  )
}

/** Two crossing flat bars per side under a top rail, joined by a low rear stretcher. */
export function XFrame({ width, depth, underside, inset, mats }: LegProps) {
  const X = width / 2 - inset
  const thick = 0.022
  const wide = 0.06
  const railH = 0.045
  const railW = 2 * thick + 0.012
  const topY = underside - railH
  const footZ = depth * 0.42
  const topZ = depth * 0.34
  // the two bars sit side by side (bolted X), so their faces never overlap
  const off = thick / 2 + 0.0005
  const crossY = (topY * footZ) / (footZ + topZ)
  const stretcherY = 0.11
  // z of the rear-foot bar at the stretcher height
  const stretcherZ = -footZ + ((footZ + topZ) * stretcherY) / topY
  const hw = hardwareMaterial(mats)
  return (
    <group>
      {[-1, 1].map((sx) => {
        const x = sx * X
        return (
          <group key={sx}>
            {/* rail runs along z: the vertical variant puts its grain along the rail on the side faces */}
            <Beam size={[railW, railH, depth * 0.84]} position={[x, underside - railH / 2, 0]} material={mats.vertical} />
            {/* rear-foot bar on the inner side, front-foot bar on the outer side */}
            <FlatBar
              x={x - sx * off}
              from={[-footZ, 0]}
              to={[topZ, topY]}
              wide={wide}
              thick={thick}
              material={mats.vertical}
            />
            <FlatBar
              x={x + sx * off}
              from={[footZ, 0]}
              to={[-topZ, topY]}
              wide={wide}
              thick={thick}
              material={mats.vertical}
            />
            {/* bolt through the crossing */}
            <mesh position={[x, crossY, 0]} rotation={[0, 0, Math.PI / 2]} material={hw} castShadow receiveShadow>
              <cylinderGeometry args={[0.008, 0.008, 2 * thick + 0.009, 20]} />
            </mesh>
          </group>
        )
      })}
      {/* low stretcher between the inner bars, ends buried in the bars */}
      <Beam
        size={[2 * (X - off), 0.03, 0.02]}
        position={[0, stretcherY, stretcherZ]}
        material={mats.horizontal}
      />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Side panels (waterfall)                                             */
/* ------------------------------------------------------------------ */

/** Two full-depth solid side panels with a recessed modesty panel at the rear. */
export function SidePanels({ width, depth, underside, inset, mats }: LegProps) {
  const X = width / 2 - inset
  const T = 0.028
  const panelD = depth - 0.006
  // panels stand on hidden rubber glides, leaving a thin shadow line at the floor
  const glideH = 0.005
  const bottom = glideH - 0.001
  const panelH = underside - bottom
  const modestyH = Math.min(0.38, underside * 0.45)
  const modestyT = 0.018
  // spans between the inner faces, ends sunk 1 mm into each panel
  const modestyLen = 2 * (X - T / 2) + 0.002
  const rubber = getMaterials().rubber
  const panelGeo = useGrainBox(T, panelH, panelD, 0.003)
  return (
    <group>
      {[-1, 1].map((sx) => (
        <group key={sx}>
          {/* vertical grain on both faces and on the front and back edges */}
          <mesh
            geometry={panelGeo}
            position={[sx * X, bottom + panelH / 2, 0]}
            material={mats.vertical}
            castShadow
            receiveShadow
          />
          {[-1, 1].map((sz) => (
            <Beam
              key={sz}
              size={[T - 0.008, glideH, 0.05]}
              position={[sx * X, glideH / 2, sz * (depth / 2 - 0.08)]}
              material={rubber}
              radius={0.0015}
            />
          ))}
        </group>
      ))}
      <Beam
        size={[modestyLen, modestyH, modestyT]}
        position={[0, underside - modestyH / 2, -(depth / 2 - 0.06)]}
        material={mats.horizontal}
        radius={0.002}
      />
    </group>
  )
}
