import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../../store/useSetupStore'
import type { HueId } from '../../store/useSetupStore'
import { HUE_BAR_SIZE } from '../../data/catalog'
import { getMaterials } from '../../materials/common'

/** Luminance multiplier that turns the 0..2 UI slider into RectAreaLight units. */
const BAR_LUMINANCE = 70

/**
 * Resting tilt on one bottom facet. Philips publishes no profile drawing:
 * the bottom is modeled as a shallow ridge whose facets meet the 44 mm face
 * at this angle, so the bar settles tipped about 15 deg to either side.
 */
const REST_ANGLE = THREE.MathUtils.degToRad(15)
const CAP_BEVEL = 0.001
/** Seen from the light face, the ends are rounded with this corner radius. */
const END_R = 0.017

/** Cross-section with the light face up, in (z, y): ridge at the origin, face at y = depth. */
function profilePoints(): [number, number][] {
  const { width, depth } = HUE_BAR_SIZE
  const a = width / 2 - CAP_BEVEL
  const r = a * Math.tan(REST_ANGLE)
  const top = depth - CAP_BEVEL
  const shoulder = top * 0.6
  return [
    [0, 0],
    [a, r],
    [a, shoulder],
    [a - 0.0025, top],
    [-(a - 0.0025), top],
    [-a, shoulder],
    [-a, r],
  ]
}

/** Polygon with every corner replaced by a small quadratic round. */
function roundedShape(points: [number, number][], radius: number) {
  const shape = new THREE.Shape()
  const n = points.length
  for (let i = 0; i < n; i++) {
    const [px, py] = points[(i - 1 + n) % n]
    const [cx, cy] = points[i]
    const [nx, ny] = points[(i + 1) % n]
    const lenIn = Math.hypot(cx - px, cy - py)
    const lenOut = Math.hypot(nx - cx, ny - cy)
    const k = Math.min(radius, lenIn / 2, lenOut / 2)
    const ax = cx + ((px - cx) / lenIn) * k
    const ay = cy + ((py - cy) / lenIn) * k
    const bx = cx + ((nx - cx) / lenOut) * k
    const by = cy + ((ny - cy) / lenOut) * k
    if (i === 0) shape.moveTo(ax, ay)
    else shape.lineTo(ax, ay)
    shape.quadraticCurveTo(cx, cy, bx, by)
  }
  shape.closePath()
  return shape
}

/**
 * Narrows the bar toward its ends so that, seen from the light face, they are
 * rounded: |z| is scaled down to the corner arc within END_R of each end.
 */
function roundEnds(geo: THREE.BufferGeometry, length: number) {
  const half = HUE_BAR_SIZE.width / 2
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const d = Math.abs(pos.getX(i)) - (length / 2 - END_R)
    if (d <= 0) continue
    const hw = half - END_R + Math.sqrt(Math.max(0, END_R * END_R - d * d))
    pos.setZ(i, (pos.getZ(i) * hw) / half)
  }
  geo.computeVertexNormals()
  return geo
}

/**
 * Extrudes the profile along local X, centered on x = 0, then rounds its
 * ends. The shape's x is the profile's -z so that turning the extrusion axis
 * onto X keeps the profile's +z on world +z.
 */
function barGeometry(length: number) {
  const pts = profilePoints().map(([z, y]) => [-z, y] as [number, number])
  const geo = new THREE.ExtrudeGeometry(roundedShape(pts.reverse(), 0.003), {
    depth: length,
    bevelEnabled: false,
    curveSegments: 4,
    // fine steps so the rounded ends follow their arc
    steps: Math.ceil(length / 0.0012),
  })
  geo.translate(0, 0, -length / 2)
  geo.rotateY(Math.PI / 2)
  return roundEnds(geo, length)
}

/** One bar's light: the master switch and the bar's own switch must both be on. */
function useHueBar(id: HueId) {
  return useSetupStore(
    useShallow((s) => ({
      on: s.config.hueOn && s.config.hueBars[id].on,
      lean: s.config.hueBars[id].lean,
      color: s.config.hueColor,
      intensity: s.config.hueIntensity,
      white: s.config.hueBodyColor === 'white',
    })),
  )
}

/**
 * Philips Hue Play light bar lying straight on the plate, no stand: it rests
 * on one of the two facets of its ridged back, so the light face tips 15 deg
 * toward the wall (-Z) or toward the room. The bar runs along local X; origin
 * at the plate surface under the bar's center.
 */
export function HueBar({ id }: { id: HueId }) {
  const { on, lean, color, intensity, white } = useHueBar(id)
  const m = getMaterials()
  const { length: L, width: FW, depth: FD } = HUE_BAR_SIZE
  const lit = on && intensity > 0
  // a +X rotation tips the face toward +Z (the room); the wall side is -Z
  const angle = lean === 'wall' ? -REST_ANGLE : REST_ANGLE

  const parts = useMemo(() => {
    const body = barGeometry(L)
    // light face: the same rounded outline, inset from the housing edge
    const face = new THREE.PlaneGeometry(L - 0.006, FW - 2 * CAP_BEVEL - 0.009, 200, 1)
    face.rotateX(-Math.PI / 2)
    roundEnds(face, L - 0.004)
    // seat the tipped bar on the plate: lowest point at y = 0, centered in z
    const probe = body.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(angle))
    probe.computeBoundingBox()
    const box = probe.boundingBox as THREE.Box3
    probe.dispose()
    const center = box.getCenter(new THREE.Vector3())
    return { body, face, lift: -box.min.y, shiftZ: -center.z }
  }, [L, FW, angle])
  useEffect(
    () => () => {
      parts.body.dispose()
      parts.face.dispose()
    },
    [parts],
  )

  const diffuser = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      // the white model's opal diffuser reads milky white when off
      color: white ? '#e4e3df' : '#202020',
      emissive: new THREE.Color(color),
      emissiveIntensity: on ? 2.5 * intensity : 0,
      roughness: 0.4,
      toneMapped: false,
    })
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [color, intensity, on, white])
  useEffect(() => () => diffuser.dispose(), [diffuser])

  // white model: white aluminium housing
  const whiteMats = useMemo(
    () =>
      white
        ? {
            body: new THREE.MeshPhysicalMaterial({ color: '#efeeea', roughness: 0.38, metalness: 0.15, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
          }
        : null,
    [white],
  )
  useEffect(
    () => () => {
      whiteMats?.body.dispose()
    },
    [whiteMats],
  )

  const faceY = FD - CAP_BEVEL

  return (
    <group position={[0, parts.lift, parts.shiftZ]} rotation={[angle, 0, 0]}>
      {/* aluminium body between two soft-touch end caps */}
      <mesh geometry={parts.body} material={whiteMats?.body ?? m.blackMatte} castShadow receiveShadow />
      {/* glowing face, 0.8 mm above the top of the profile */}
<mesh geometry={parts.face} position={[0, faceY + 0.0008, 0]} material={diffuser} />
      {lit && (
        <rectAreaLight
          position={[0, faceY + 0.003, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          width={L * 1.2}
          height={FW * 1.6}
          color={color}
          intensity={BAR_LUMINANCE * intensity}
        />
      )}
    </group>
  )
}

/**
 * Stand-in for light bounced off the wall: a large, dim colored area light
 * on the wall facing the room. It tints the plate and peripherals and puts a
 * colored highlight on metallic tops, like the real setup does.
 */
export function HueWallBounce({ z, y, width }: { z: number; y: number; width: number }) {
  const { lit, color, intensity } = useSetupStore(
    useShallow((s) => ({
      // share of the four bars that glow: the bounce dims as bars go off
      lit: s.config.hueOn ? Object.values(s.config.hueBars).filter((b) => b.on).length / 4 : 0,
      color: s.config.hueColor,
      intensity: s.config.hueIntensity,
    })),
  )
  if (lit === 0 || intensity <= 0) return null
  return (
    <rectAreaLight
      position={[0, y, z + 0.02]}
      rotation={[0, Math.PI, 0]}
      width={width}
      height={0.9}
      color={color}
      intensity={0.35 * intensity * lit}
    />
  )
}
