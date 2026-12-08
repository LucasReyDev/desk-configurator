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
 * Recline of the screen in its desk stand, back from vertical. Corsair gives
 * no figure; 25 deg matches the wedge of the stand's side frames in product
 * photos (thin at the top, about three times deeper at the base).
 */
const RECLINE = THREE.MathUtils.degToRad(25)
/** Front lip the bottom edge of the screen sits on. */
const LIP = { h: 0.007, d: 0.008, rise: 0.005 }
/** Side frames that clasp the screen ends, and the stand's back wall thickness. */
const FRAME_T = 0.01
const BACK_T = 0.01

const sin = Math.sin(RECLINE)
const cos = Math.cos(RECLINE)
/** Bottom front edge of the screen, placed so the stand's footprint is centered on the origin. */
const EDGE_Z = (BODY.h * sin + BODY.t * cos + BACK_T - LIP.d) / 2
const EDGE_Y = LIP.h

/** A point of the reclined screen, from its local (up along the glass, out of the glass) coordinates. */
function onScreen(up: number, out: number): [number, number] {
  return [EDGE_Z - up * sin + out * cos, EDGE_Y + up * cos + out * sin]
}

/**
 * Side frame profile in (z, y): a wedge whose front edge follows the glass
 * and whose back is a vertical wall, with a window cut out behind the screen.
 */
function frameShape() {
  const [topFrontZ, topY] = onScreen(BODY.h + 0.002, 0.002)
  const [backTopZ] = onScreen(BODY.h, -BODY.t)
  const backZ = backTopZ - BACK_T
  const frontZ = EDGE_Z + LIP.d
  const outline: [number, number][] = [
    [frontZ, 0],
    [frontZ, EDGE_Y + LIP.rise],
    [topFrontZ, topY],
    [backZ, topY],
    [backZ, 0],
  ]
  // window between the screen's back and the back wall, inset 8 mm all round
  const inset = 0.008
  const backOfScreenZ = (y: number) => {
    const up = (y - EDGE_Y + BODY.t * sin) / cos
    return EDGE_Z - up * sin - BODY.t * cos
  }
  const y0 = 0.018
  // the gap narrows toward the top: stop the window where it gets under 6 mm wide
  let y1 = topY - 0.02
  while (y1 > y0 && backOfScreenZ(y1) - inset - (backZ + inset) < 0.006) y1 -= 0.002
  const hole: [number, number][] = [
    [backZ + inset, y0],
    [backOfScreenZ(y0) - inset, y0],
    [backOfScreenZ(y1) - inset, y1],
    [backZ + inset, y1],
  ]
  // the shape's x is -z so that rotating the extrusion onto X keeps +z forward
  const toShape = (pts: [number, number][]) => pts.map(([z, y]) => new THREE.Vector2(-z, y))
  const shape = new THREE.Shape(toShape(outline).reverse())
  if (y1 - y0 > 0.02) shape.holes.push(new THREE.Path(toShape(hole)))
  return { shape, backZ, topY }
}

/**
 * Corsair Xeneon Edge in its desk stand: two side frames clasp the screen
 * ends, joined by a back wall and a front lip the screen rests on. Origin at
 * the bottom center of the footprint, screen facing +Z (the user).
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

  const frame = useMemo(() => {
    const { shape, backZ, topY } = frameShape()
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: FRAME_T,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 2,
      curveSegments: 2,
    })
    geo.translate(0, 0, -FRAME_T / 2)
    geo.rotateY(Math.PI / 2)
    return { geo, backZ, topY }
  }, [])
  useEffect(() => () => frame.geo.dispose(), [frame])

  const frameX = BODY.w / 2 + FRAME_T / 2
  const wallH = frame.topY

  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={frame.geo} position={[side * frameX, 0, 0]} material={m.blackMatte} castShadow receiveShadow />
      ))}
      {/* back wall between the frames */}
      <RoundedBox
        args={[BODY.w, wallH, BACK_T]}
        radius={0.002}
        smoothness={2}
        position={[0, wallH / 2, frame.backZ + BACK_T / 2]}
        material={m.blackMatte}
        castShadow
        receiveShadow
      />
      {/* front lip: the screen's bottom edge sits on it, its front rises 5 mm over the bezel */}
      <RoundedBox
        args={[BODY.w, EDGE_Y + LIP.rise, LIP.d]}
        radius={0.002}
        smoothness={2}
        position={[0, (EDGE_Y + LIP.rise) / 2, EDGE_Z + LIP.d / 2]}
        material={m.blackMatte}
        castShadow
        receiveShadow
      />

      {/* screen, reclined about its bottom front edge */}
      <group position={[0, EDGE_Y, EDGE_Z]} rotation={[-RECLINE, 0, 0]}>
        <RoundedBox
          args={[BODY.w, BODY.h, BODY.t]}
          radius={0.004}
          smoothness={3}
          position={[0, BODY.h / 2, -BODY.t / 2]}
          material={m.graphite}
          castShadow
          receiveShadow
        />
        {/* black cover glass, then the lit panel 0.8 mm in front of it */}
        <mesh position={[0, BODY.h / 2, 0.0004]} material={m.glossBlack}>
          <planeGeometry args={[BODY.w - 0.004, BODY.h - 0.004]} />
        </mesh>
        <mesh position={[0, BODY.h / 2 + 0.002, 0.0012]} material={screen}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        </mesh>
      </group>
    </group>
  )
}
