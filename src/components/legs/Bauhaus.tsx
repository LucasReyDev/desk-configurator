import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { getMaterials } from '../../materials/common'
import { variant } from '../../materials/textures'
import { walnutVeneer } from '../../materials/legMaterials'
import type { LegProps } from './parts'

/*
 * Tubular steel desk in the Bauhaus manner (La Redoute, 155 x 60 cm, 73 cm
 * high), modelled from the product photos. Each end is one closed loop of
 * 25 mm satin nickel tube: under the top it runs along the front edge, round
 * the end and back along the rear edge, drops at both inner corners and
 * returns along the floor as a sled. The left loop carries a walnut cabinet
 * with a door, the right one two walnut shelves that reach out past the end.
 * Proportions follow the real 155 cm desk and scale with the plate.
 */

const TUBE_R = 0.0125
/** Corner radius of the plate and of the tube bends round its ends. */
export const BAUHAUS_CORNER_R = 0.06
const BEND_R = 0.05
const GLIDE_H = 0.006
const REAL_WIDTH = 1.55
/** Inner verticals, from each end of the real desk. */
const INNER = 0.33

type V3 = [number, number, number]

/** A path through the points with every corner replaced by a quadratic round of radius r. */
function roundedPath(points: V3[], radius: number, closed: boolean) {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const pts = points.map((p) => new THREE.Vector3(...p))
  const n = pts.length
  const corner = (i: number) => {
    const p = pts[(i - 1 + n) % n]
    const c = pts[i]
    const q = pts[(i + 1) % n]
    const k = Math.min(radius, c.distanceTo(p) / 2, c.distanceTo(q) / 2)
    return {
      a: c.clone().add(p.clone().sub(c).setLength(k)),
      c,
      b: c.clone().add(q.clone().sub(c).setLength(k)),
    }
  }
  const first = closed ? 0 : 1
  const last = closed ? n - 1 : n - 2
  let prev = closed ? corner(0).b : pts[0]
  for (let i = closed ? 1 : first; i <= last; i++) {
    const r = corner(i)
    path.add(new THREE.LineCurve3(prev, r.a))
    path.add(new THREE.QuadraticBezierCurve3(r.a, r.c, r.b))
    prev = r.b
  }
  if (closed) {
    const r = corner(0)
    path.add(new THREE.LineCurve3(prev, r.a))
    path.add(new THREE.QuadraticBezierCurve3(r.a, r.c, r.b))
  } else path.add(new THREE.LineCurve3(prev, pts[n - 1]))
  return path
}

function tube(points: V3[], closed: boolean, radius = BEND_R) {
  const path = roundedPath(points, radius, closed)
  return new THREE.TubeGeometry(path, Math.ceil(path.getLength() / 0.01), TUBE_R, 14, closed)
}

/** Flat slab with rounded corners on its outer end (s: which end is outer). */
function shelfGeometry(length: number, depth: number, thickness: number, s: 1 | -1) {
  const r = 0.035
  const sh = new THREE.Shape()
  const x0 = 0
  const x1 = length
  const z0 = -depth / 2
  const z1 = depth / 2
  sh.moveTo(x0, z0)
  sh.lineTo(x1 - r, z0)
  sh.quadraticCurveTo(x1, z0, x1, z0 + r)
  sh.lineTo(x1, z1 - r)
  sh.quadraticCurveTo(x1, z1, x1 - r, z1)
  sh.lineTo(x0, z1)
  sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, { depth: thickness, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 6 })
  // shape (x, y) is plan (x, z); extrusion is height
  g.rotateX(Math.PI / 2)
  g.translate(0, thickness, 0)
  if (s < 0) g.scale(-1, 1, 1)
  return g
}

export function Bauhaus({ width, depth, underside }: LegProps) {
  const m = getMaterials()
  const parts = useMemo(() => {
    const k = width / REAL_WIDTH
    const xIn = width / 2 - INNER * k
    const xEnd = width / 2 - TUBE_R * 0.6
    const zEdge = depth / 2 - TUBE_R * 0.6
    const yTop = underside - TUBE_R
    const yFloor = GLIDE_H + TUBE_R
    const loop = (s: 1 | -1) =>
      tube(
        [
          [s * xIn, yTop, zEdge],
          [s * xEnd, yTop, zEdge],
          [s * xEnd, yTop, -zEdge],
          [s * xIn, yTop, -zEdge],
          [s * xIn, yFloor, -zEdge],
          [s * (xEnd - 0.004), yFloor, -zEdge],
          [s * (xEnd - 0.004), yFloor, zEdge],
          [s * xIn, yFloor, zEdge],
        ].map(([x, y, z]) => [x, y, z] as V3),
        true,
        BAUHAUS_CORNER_R,
      )
    // shelves: a U of tube under each, from the rear vertical out round the end to the front one
    const shelfD = Math.min(0.42, depth - 0.16)
    // measured on the front photo: the shelf tubes sit at 0.347 and 0.669 of the
    // way from the floor tube to the top tube (25 and 47 cm on the real desk),
    // splitting it in near-equal thirds; y is each slab's underside, on its tube
    const shelfYs = [0.347, 0.669].map((t) => yFloor + t * (yTop - yFloor) + TUBE_R)
    const shelfTubes = shelfYs.map((y) =>
      tube(
        [
          [xIn, y - TUBE_R, -zEdge],
          [xIn, y - TUBE_R, -shelfD / 2],
          [xEnd - 0.004, y - TUBE_R, -shelfD / 2],
          [xEnd - 0.004, y - TUBE_R, shelfD / 2],
          [xIn, y - TUBE_R, shelfD / 2],
          [xIn, y - TUBE_R, zEdge],
        ],
        false,
        0.03,
      ),
    )
    const shelfLen = xEnd + TUBE_R - (xIn - 0.015)
    const shelf = shelfGeometry(shelfLen, shelfD + 2 * TUBE_R, 0.018, 1)
    const set = walnutVeneer()
    const veneer = (rx: number, ry: number, turn: number) =>
      new THREE.MeshPhysicalMaterial({
        map: variant(set.map, rx, ry, turn) ?? null,
        roughnessMap: variant(set.roughnessMap, rx, ry, turn) ?? null,
        bumpMap: variant(set.bumpMap, rx, ry, turn) ?? null,
        bumpScale: 0.25,
        roughness: 0.62,
        metalness: 0,
        clearcoat: 0.3,
        clearcoatRoughness: 0.35,
      })
    const wood = {
      // box faces map 0..1: about 40 cm of 25 cm wide grain, running up
      vertical: veneer(1.8, 0.45, 0),
      // shelf UVs are in meters: a quarter turn runs the grain along the shelf
      horizontal: veneer(1 / 0.25, 1, Math.PI / 2),
    }
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#dcdde0', metalness: 1, roughness: 0.16 })
    const cabinet = {
      x0: -(width / 2 - 0.004),
      x1: -(xIn + TUBE_R + 0.004),
      y0: 0.15 * (underside / 0.71),
      y1: 0.585 * (underside / 0.71),
      d: depth - 0.05,
    }
    return { left: loop(-1), right: loop(1), shelfTubes, shelf, shelfYs, shelfX: xIn - 0.015, xIn, xEnd, zEdge, wood, chrome, cabinet, shelfD }
  }, [width, depth, underside])
  useEffect(
    () => () => {
      ;[parts.left, parts.right, parts.shelf, ...parts.shelfTubes].forEach((g) => g.dispose())
      ;[parts.wood.vertical, parts.wood.horizontal, parts.chrome].forEach((mat) => {
        const pm = mat as THREE.MeshPhysicalMaterial
        pm.map?.dispose()
        pm.roughnessMap?.dispose()
        pm.bumpMap?.dispose()
        pm.dispose()
      })
    },
    [parts],
  )
  const p = parts
  const c = p.cabinet
  const cw = c.x1 - c.x0
  const ch = c.y1 - c.y0
  const cx = (c.x0 + c.x1) / 2
  const cy = (c.y0 + c.y1) / 2
  const front = c.d / 2
  const glides: V3[] = []
  for (const s of [-1, 1]) for (const z of [-1, 1]) for (const x of [p.xIn + 0.04, p.xEnd - 0.05]) glides.push([s * x, GLIDE_H / 2, z * p.zEdge])
  return (
    <group>
      <mesh geometry={p.left} material={p.chrome} castShadow receiveShadow />
      <mesh geometry={p.right} material={p.chrome} castShadow receiveShadow />
      {glides.map((g, i) => (
        <mesh key={i} position={g} material={m.rubber}>
          <cylinderGeometry args={[0.008, 0.008, GLIDE_H, 12]} />
        </mesh>
      ))}

      {/* walnut cabinet on the left loop, door facing the room */}
      <RoundedBox args={[cw, ch, c.d]} radius={0.012} smoothness={3} position={[cx, cy, 0]} material={p.wood.vertical} castShadow receiveShadow />
      {/* door outline: a fine dark gap just inside the front edges */}
      {[
        [cx, c.y1 - 0.008, cw - 0.02, 0.0015],
        [cx, c.y0 + 0.008, cw - 0.02, 0.0015],
        [c.x0 + 0.009, cy, 0.0015, ch - 0.016],
        [c.x1 - 0.009, cy, 0.0015, ch - 0.016],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, front + 0.0004]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#1a100a" />
        </mesh>
      ))}
      {/* vertical bar handle on the door's inner side, on two posts */}
      <group position={[c.x1 - 0.035, c.y1 - ch * 0.4, front]}>
        <mesh position={[0, 0, 0.022]} material={p.chrome} castShadow>
          <cylinderGeometry args={[0.005, 0.005, 0.14, 16]} />
        </mesh>
        {[-0.055, 0.055].map((y) => (
          <mesh key={y} position={[0, y, 0.011]} rotation={[Math.PI / 2, 0, 0]} material={p.chrome}>
            <cylinderGeometry args={[0.0035, 0.0035, 0.022, 10]} />
          </mesh>
        ))}
      </group>

      {/* two shelves on the right loop, reaching past the end */}
      {p.shelfYs.map((y, i) => (
        <group key={y}>
          <mesh geometry={p.shelfTubes[i]} material={p.chrome} castShadow receiveShadow />
          <mesh geometry={p.shelf} position={[p.shelfX, y, 0]} material={p.wood.horizontal} castShadow receiveShadow />
        </group>
      ))}
    </group>
  )
}
