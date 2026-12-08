import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { useSetupStore } from '../../store/useSetupStore'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { xeneonDashboard } from '../../materials/textures'

/** Corsair Xeneon Edge: 372 x 120 x 22 mm body, 14.5" 32:9 panel (about 355 x 100 mm active area). */
const BODY = { w: 0.372, h: 0.12, t: 0.022 }
const SCREEN = { w: 0.3546, h: 0.0997 }
/**
 * Recline of the screen on its magnetic stand, back from vertical. Corsair
 * gives no figure; 30 deg matches the product and desk photos.
 */
const RECLINE = THREE.MathUtils.degToRad(30)
const SIN = Math.sin(RECLINE)
const COS = Math.cos(RECLINE)

/**
 * The stand is a shell exactly as wide as the screen, hidden behind it: two
 * open end frames, a back panel (cable notch at the bottom), a floor, a front
 * lip and a cable cover in the middle of the top. Measured in (z, y) on the
 * side profile, z toward the user.
 */
const WALL = 0.007 // end frame bar width
const CAP_T = 0.008 // end frame thickness along x
const PANEL_T = 0.004 // back panel, floor and lip thickness
const FLOOR = 0.004
/** The stand holds the screen's back up to this far along it. */
const HOLD_UP = 0.1
/** Length of the end frame's flat top behind the screen. */
const TOP_LEN = 0.025
const CHAMFER = 0.01

/** Screen frame: origin on its bottom back edge, `up` along its back, `out` toward the user. */
const Z_B = (TOP_LEN + HOLD_UP * SIN - BODY.t * COS - PANEL_T) / 2
const Y_B = FLOOR
function onScreen(up: number, out: number): [number, number] {
  return [Z_B - up * SIN + out * COS, Y_B + up * COS + out * SIN]
}

const [HOLD_Z, TOP_Y] = onScreen(HOLD_UP, 0)
const BACK_Z = HOLD_Z - TOP_LEN
const [CORNER_Z, LIP_Y] = onScreen(0, BODY.t)
const FRONT_Z = CORNER_Z + PANEL_T

/** End frame profile with its window, as a shape in (-z, y) so that extruding and turning it onto X keeps +z forward. */
function endFrameShape() {
  const outline: [number, number][] = [
    [FRONT_Z, 0],
    [FRONT_Z, LIP_Y],
    [CORNER_Z, LIP_Y],
    [Z_B, Y_B],
    [HOLD_Z, TOP_Y],
    [BACK_Z + CHAMFER, TOP_Y],
    [BACK_Z, TOP_Y - CHAMFER],
    [BACK_Z, CHAMFER],
    [BACK_Z + CHAMFER, 0],
  ]
  // window: WALL inside the outline, its front following the screen's back
  const frontAt = (y: number) => Z_B - (y - Y_B) * Math.tan(RECLINE) - WALL / COS
  const backZ = BACK_Z + WALL
  const y0 = Y_B + WALL
  let y1 = TOP_Y - WALL
  while (y1 > y0 && frontAt(y1) - backZ < 0.01) y1 -= 0.001
  const c = 0.005
  const hole: [number, number][] = [
    [frontAt(y0), y0],
    [backZ + c, y0],
    [backZ, y0 + c],
    [backZ, y1],
    [frontAt(y1), y1],
  ]
  const toShape = (pts: [number, number][]) => pts.map(([z, y]) => new THREE.Vector2(-z, y))
  const shape = new THREE.Shape(toShape(outline))
  shape.holes.push(new THREE.Path(toShape(hole)))
  return shape
}

/** Back panel, seen from behind: a rectangle with a cable notch at the bottom center. */
function backPanelShape(width: number, height: number) {
  const r = 0.012
  const s = new THREE.Shape()
  s.moveTo(-width / 2, 0)
  s.lineTo(-r, 0)
  s.absarc(0, 0, r, Math.PI, 0, true)
  s.lineTo(width / 2, 0)
  s.lineTo(width / 2, height)
  s.lineTo(-width / 2, height)
  s.closePath()
  return s
}

/**
 * Corsair Xeneon Edge on its magnetic desk stand. Origin at the bottom center
 * of the footprint, screen facing +Z (the user).
 */
export function Xeneon({ index }: { index: 0 | 1 }) {
  const m = getMaterials()
  const brightness = useSetupStore((s) => s.config.screenBrightness)
  const screen = useMemo(() => {
    // the LG slider drives both screens; this LCD tops out lower than the OLED
    const mat = emissiveMaterial(xeneonDashboard(index), '#ffffff', brightness * 0.6)
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [index, brightness])
  useEffect(() => () => screen.dispose(), [screen])

  const inner = BODY.w - 2 * CAP_T
  const geo = useMemo(() => {
    const bevel = { bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 6 }
    const frame = new THREE.ExtrudeGeometry(endFrameShape(), { depth: CAP_T - 0.002, ...bevel })
    frame.translate(0, 0, -(CAP_T - 0.002) / 2)
    frame.rotateY(Math.PI / 2)
    const panel = new THREE.ExtrudeGeometry(backPanelShape(inner, TOP_Y - 0.002), { depth: PANEL_T - 0.002, ...bevel })
    panel.translate(0, 0, -(PANEL_T - 0.002) / 2)
    return { frame, panel }
  }, [inner])
  useEffect(() => () => {
    geo.frame.dispose()
    geo.panel.dispose()
  }, [geo])

  const stand = m.blackMatte
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={geo.frame} position={[side * (BODY.w / 2 - CAP_T / 2), 0, 0]} material={stand} castShadow receiveShadow />
      ))}
      <mesh geometry={geo.panel} position={[0, 0, BACK_Z + PANEL_T / 2]} material={stand} castShadow receiveShadow />
      {/* floor, from the back panel to the lip */}
      <mesh position={[0, FLOOR / 2, (BACK_Z + FRONT_Z) / 2]} material={stand} receiveShadow>
        <boxGeometry args={[inner, FLOOR, FRONT_Z - BACK_Z - 0.002]} />
      </mesh>
      {/* front lip, just under the bottom bezel */}
      <RoundedBox
        args={[inner, LIP_Y, PANEL_T]}
        radius={0.0015}
        smoothness={2}
        position={[0, LIP_Y / 2, FRONT_Z - PANEL_T / 2]}
        material={stand}
        castShadow
      />
      {/* cable cover across the middle of the top */}
      <RoundedBox
        args={[0.07, 0.008, TOP_LEN + 0.004]}
        radius={0.002}
        smoothness={2}
        position={[0, TOP_Y - 0.004, BACK_Z + (TOP_LEN + 0.004) / 2]}
        material={stand}
        castShadow
      />

      {/* screen, its back resting on the stand */}
      <group position={[0, Y_B, Z_B]} rotation={[-RECLINE, 0, 0]}>
        <RoundedBox
          args={[BODY.w, BODY.h, BODY.t]}
          radius={0.004}
          smoothness={3}
          position={[0, BODY.h / 2, BODY.t / 2]}
          material={m.graphite}
          castShadow
          receiveShadow
        />
        {/* black cover glass, then the lit panel just in front of it */}
        <mesh position={[0, BODY.h / 2, BODY.t + 0.0004]} material={m.glossBlack}>
          <planeGeometry args={[BODY.w - 0.004, BODY.h - 0.004]} />
        </mesh>
        <mesh position={[0, BODY.h / 2, BODY.t + 0.0012]} material={screen}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        </mesh>
      </group>
    </group>
  )
}
