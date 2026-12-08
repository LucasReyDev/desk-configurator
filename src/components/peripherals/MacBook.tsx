import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { useSetupStore } from '../../store/useSetupStore'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { wallpaper } from '../../materials/textures'
import { ModelOrFallback } from './ModelOrFallback'

const W = 0.3126
const D = 0.2212
const BASE_H = 0.0105
const LID_H = 0.005
/** Closed thickness: lid resting flush on the base (15.5 mm). */
const CLOSED_H = BASE_H + LID_H
/** drei's RoundedBox comes out 10 um long on X and Y; subtracted so lid and base meet exactly. */
const RB_EPS = 0.00001
const OPEN_ANGLE = THREE.MathUtils.degToRad(110)
const PLATFORM_TILT = THREE.MathUtils.degToRad(12)
const PLATFORM_TOP = 0.14
/** Minimum lift of an overlay above the surface beneath it (z-fighting rule). */
const OVERLAY_GAP = 0.0008

/** Keyboard layout: well plane, key caps standing above it. */
const WELL_Y = BASE_H + OVERLAY_GAP
const WELL_Z = -0.043
const KEY_SIZE = 0.0158
const KEY_PITCH = 0.0185
/** Key caps run from below the well plane (hidden) to 1.2 mm above it. */
const KEY_BOTTOM = BASE_H + 0.0004
const KEY_TOP = WELL_Y + 0.0012
const TRACKPAD_Z = 0.0625

/** Vertical holder: slim aluminium slot, about 18 mm tall. */
const CRADLE_L = 0.124
const PLATE_H = 0.003
const PLATE_D = 0.046
const FIN_T = 0.003
const FIN_TOP = 0.018
const LINER_H = 0.001
/** Clearance between the laptop and each fin. */
const SLOT_GAP = 0.0008
/** Height at which the laptop's front edge rests, on the rubber liner. */
const SEAT = PLATE_H + LINER_H

/** Marks a thin overlay material so it always wins the depth test against the surface below. */
function asOverlay<T extends THREE.Material>(mat: T): T {
  mat.polygonOffset = true
  mat.polygonOffsetFactor = -1
  mat.polygonOffsetUnits = -1
  return mat
}

/** Top of the rubber strips in the platform frame: the laptop rests here. */
const STRIP_TOP = 0.004

/** Rotating aluminium riser: round base, swivel column, tilted platform. Children ride the platform frame. */
function RotatingStand({ children }: { children?: ReactNode }) {
  const m = getMaterials()
  return (
    <group>
      <mesh position={[0, 0.005, 0]} material={m.silverAlu} castShadow receiveShadow>
        <cylinderGeometry args={[0.085, 0.088, 0.01, 64]} />
      </mesh>
      <mesh position={[0, 0.0105, 0]} material={m.rubber}>
        <cylinderGeometry args={[0.06, 0.06, 0.001, 48]} />
      </mesh>
      <mesh position={[0, 0.06, -0.02]} material={m.silverAlu} castShadow>
        <cylinderGeometry args={[0.022, 0.026, 0.1, 32]} />
      </mesh>
      <mesh position={[0, 0.115, -0.02]} rotation={[0, 0, Math.PI / 2]} material={m.silverAlu} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 0.07, 32]} />
      </mesh>
      <group position={[0, PLATFORM_TOP - 0.006, 0]} rotation={[PLATFORM_TILT, 0, 0]}>
        <RoundedBox args={[0.26, 0.006, 0.22]} radius={0.0025} smoothness={2} material={m.silverAlu} castShadow receiveShadow />
        <mesh position={[0, 0.008, 0.108]} material={m.silverAlu} castShadow>
          <boxGeometry args={[0.2, 0.012, 0.004]} />
        </mesh>
        {[-0.09, 0.09].map((x) => (
          <mesh key={x} position={[x, STRIP_TOP - 0.0005, 0]} material={m.rubber}>
            <boxGeometry args={[0.03, 0.001, 0.18]} />
          </mesh>
        ))}
        {children}
      </group>
    </group>
  )
}

/**
 * Aluminium base and lid, origin at the bottom center. The lid pivots on the
 * rear hinge; angle 0 closes it flush on the base with no gap and no overlap.
 */
function Shell({ lidAngle, deck, lid }: { lidAngle: number; deck?: ReactNode; lid?: ReactNode }) {
  const m = getMaterials()
  return (
    <group>
      <RoundedBox
        args={[W - RB_EPS, BASE_H - RB_EPS, D]}
        radius={0.004}
        smoothness={3}
        position={[0, BASE_H / 2, 0]}
        material={m.silverAlu}
        castShadow
        receiveShadow
      />
      {deck}
      <group position={[0, BASE_H, -D / 2]} rotation={[-lidAngle, 0, 0]}>
        <RoundedBox
          args={[W - RB_EPS, LID_H - RB_EPS, D]}
          radius={0.0022}
          smoothness={3}
          position={[0, LID_H / 2, D / 2]}
          material={m.silverAlu}
          castShadow
          receiveShadow
        />
        {lid}
      </group>
    </group>
  )
}

function OpenLaptop() {
  const m = getMaterials()
  const brightness = useSetupStore((s) => s.config.screenBrightness)
  const screen = useMemo(
    () => asOverlay(emissiveMaterial(wallpaper('mbp', 1024, 664, ['#5e2a84', '#1d4e89', '#7a2f4f']), '#ffffff', brightness)),
    [brightness],
  )
  useEffect(() => () => screen.dispose(), [screen])
  // Local overlay copies: polygonOffset must not leak into the shared library materials.
  const overlays = useMemo(
    () => ({
      well: asOverlay(m.softTouch.clone()),
      bezel: asOverlay(m.glossBlack.clone()),
      trackpad: asOverlay(
        new THREE.MeshPhysicalMaterial({ color: '#c9cbce', metalness: 0.6, roughness: 0.18, clearcoat: 0.6 }),
      ),
    }),
    [m],
  )
  useEffect(
    () => () => {
      overlays.well.dispose()
      overlays.bezel.dispose()
      overlays.trackpad.dispose()
    },
    [overlays],
  )
  const keyGeometry = useMemo(() => new THREE.BoxGeometry(KEY_SIZE, KEY_TOP - KEY_BOTTOM, KEY_SIZE), [])
  useEffect(() => () => keyGeometry.dispose(), [keyGeometry])
  const keys = useMemo(() => {
    const out: [number, number][] = []
    const cols = 14
    const rows = 6
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) out.push([(c - (cols - 1) / 2) * KEY_PITCH, -0.0895 + r * KEY_PITCH])
    }
    return out
  }, [])
  const deck = (
    <>
      <mesh position={[0, WELL_Y, WELL_Z]} rotation={[-Math.PI / 2, 0, 0]} material={overlays.well} receiveShadow>
        <planeGeometry args={[0.272, 0.115]} />
      </mesh>
      {keys.map(([x, z], i) => (
        <mesh
          key={i}
          position={[x, (KEY_BOTTOM + KEY_TOP) / 2, z]}
          geometry={keyGeometry}
          material={m.blackMatte}
          receiveShadow
        />
      ))}
      {/* Starts 8 mm in front of the well so the two planes never overlap. */}
      <mesh position={[0, BASE_H + OVERLAY_GAP, TRACKPAD_Z]} rotation={[-Math.PI / 2, 0, 0]} material={overlays.trackpad} receiveShadow>
        <planeGeometry args={[0.14, 0.08]} />
      </mesh>
    </>
  )
  // Lid underside is local y = 0, facing -Y: bezel 0.8 mm off it, panel 0.8 mm off the bezel.
  const lid = (
    <>
      <mesh position={[0, -OVERLAY_GAP, D / 2]} rotation={[Math.PI / 2, 0, 0]} material={overlays.bezel}>
        <planeGeometry args={[W - 0.004, D - 0.004]} />
      </mesh>
      <mesh position={[0, -2 * OVERLAY_GAP, D / 2 + 0.002]} rotation={[Math.PI / 2, 0, 0]} material={screen}>
        <planeGeometry args={[0.3024, 0.1965]} />
      </mesh>
    </>
  )
  return <Shell lidAngle={OPEN_ANGLE} deck={deck} lid={lid} />
}

/** Closed: only the two aluminium halves, keyboard and screen are sandwiched out of sight. */
function ClosedLaptop() {
  return <Shell lidAngle={0} />
}

/**
 * Minimal vertical holder: a thin aluminium plate with two low fins forming a
 * slot just wider than the closed laptop, and a rubber liner on the slot floor.
 */
function VerticalCradle() {
  const m = getMaterials()
  const finZ = CLOSED_H / 2 + SLOT_GAP + FIN_T / 2
  const finBottom = PLATE_H - 0.001
  const linerBottom = PLATE_H - 0.0005
  return (
    <group>
      <RoundedBox
        args={[CRADLE_L + 0.004 - RB_EPS, PLATE_H - RB_EPS, PLATE_D]}
        radius={0.0012}
        smoothness={3}
        position={[0, PLATE_H / 2, 0]}
        material={m.silverAlu}
        castShadow
        receiveShadow
      />
      {[-finZ, finZ].map((z) => (
        <RoundedBox
          key={z}
          args={[CRADLE_L, FIN_TOP - finBottom, FIN_T]}
          radius={0.0012}
          smoothness={3}
          position={[0, (finBottom + FIN_TOP) / 2, z]}
          material={m.silverAlu}
          castShadow
          receiveShadow
        />
      ))}
      <mesh position={[0, (linerBottom + SEAT) / 2, 0]} material={m.rubber} receiveShadow>
        <boxGeometry args={[CRADLE_L - 0.004, SEAT - linerBottom, CLOSED_H + 2 * SLOT_GAP - 0.002]} />
      </mesh>
    </group>
  )
}

/**
 * The model's Screen mesh has no UVs, so a texture would read one texel.
 * Planar UVs on a private copy of the geometry: u runs left to right, v from
 * the top edge (the end farther from the hinge, LidRoot's origin) down.
 */
function withScreenUVs(screen: THREE.Mesh, lidRoot: THREE.Object3D) {
  const geometry = screen.geometry.clone()
  geometry.computeBoundingBox()
  const box = geometry.boundingBox as THREE.Box3
  const size = box.getSize(new THREE.Vector3()).toArray()
  // the thinnest axis is the screen normal, x is left to right, the third runs hinge to top
  const normal = size.indexOf(Math.min(...size))
  const vAxis = [1, 2].find((a) => a !== normal) ?? 1
  root3(screen)
  const hinge = screen.worldToLocal(lidRoot.getWorldPosition(new THREE.Vector3())).getComponent(vAxis)
  const lo = box.min.getComponent(vAxis)
  const hi = box.max.getComponent(vAxis)
  const topAtHi = Math.abs(hi - hinge) > Math.abs(lo - hinge)
  const pos = geometry.getAttribute('position')
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getComponent(i, vAxis) - lo) / (hi - lo)
    uv[i * 2] = (pos.getX(i) - box.min.x) / (box.max.x - box.min.x)
    uv[i * 2 + 1] = topAtHi ? 1 - t : t
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/** World matrices of a detached clone are stale until refreshed from its root. */
function root3(obj: THREE.Object3D) {
  let top = obj
  while (top.parent) top = top.parent
  top.updateMatrixWorld(true)
}

/** Lid pose of the scanned model: open at 112 deg as authored, or swung shut. */
type LidPose = 'open' | 'closed'

/**
 * Jonas Silva's real-size MacBook Pro 14 (CC BY 4.0): origin at the bottom
 * center of the base, front toward +Z, lid parts under LidRoot (pivot on the
 * hinge axis, open at 112 deg). Its hinge pivots at mid-base height, so a lid
 * swung 180 deg would sink into the base: it is lifted onto the base and moved
 * 6.3 mm forward to sit flush. Open, the wallpaper goes on the Screen mesh.
 */
function ScannedLaptop({ pose, children }: { pose: LidPose; children: ReactNode }) {
  const brightness = useSetupStore((s) => s.config.screenBrightness)
  const customize = (root: THREE.Object3D) => {
    if (pose === 'closed') {
      const lid = root.getObjectByName('LidRoot')
      if (lid) {
        lid.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI)
        lid.position.y += 0.0076
        lid.position.z += 0.0063
      }
      return
    }
    const screen = root.getObjectByName('Screen') as THREE.Mesh | undefined
    const lidRoot = root.getObjectByName('LidRoot')
    if (!screen || !lidRoot) return
    const geometry = withScreenUVs(screen, lidRoot)
    screen.geometry = geometry
    // the UVs put v = 0 at the top edge, which is the canvas' first row unflipped
    const map = wallpaper('mbp', 1024, 664, ['#5e2a84', '#1d4e89', '#7a2f4f']).clone()
    map.flipY = false
    map.needsUpdate = true
    const mat = emissiveMaterial(map, '#ffffff', brightness)
    // the model's screen lies a fraction of a millimeter in front of the black
    // bezel glass that spans the whole lid: without an offset the two fight in
    // the depth buffer and the screen breaks into blocky patches at a distance
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -4
    mat.polygonOffsetUnits = -4
    screen.material = mat
    return () => {
      geometry.dispose()
      mat.dispose()
      map.dispose()
    }
  }
  return (
    <ModelOrFallback
      name="macbook-pro-14"
      size={{ w: W, d: D, h: CLOSED_H }}
      anchor="origin"
      customize={customize}
      variant={`${pose}:${brightness}`}
    >
      {children}
    </ModelOrFallback>
  )
}

export function MacBook() {
  const mode = useSetupStore((s) => s.config.macbookMode)

  if (mode === 'closedFlat')
    return (
      <ScannedLaptop pose="closed">
        <ClosedLaptop />
      </ScannedLaptop>
    )

  if (mode === 'closedVertical') {
    // Rotated +90 deg about X: hinge edge up, keyboard side facing +Z, front edge on the liner.
    return (
      <group>
        <VerticalCradle />
        <group position={[0, SEAT + D / 2, -CLOSED_H / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <ScannedLaptop pose="closed">
            <ClosedLaptop />
          </ScannedLaptop>
        </group>
      </group>
    )
  }

  // the Lululook stand stays procedural; the GLB only replaces the laptop
  return (
    <RotatingStand>
      {/* Laptop sits on the rubber strips, front edge 0.4 mm short of the lip (inner face z 0.106). */}
      <group position={[0, STRIP_TOP, -0.005]}>
        <ScannedLaptop pose="open">
          <OpenLaptop />
        </ScannedLaptop>
      </group>
    </RotatingStand>
  )
}
