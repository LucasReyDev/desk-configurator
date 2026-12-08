import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { canvasTexture, decalMaterial } from '../../materials/decals'
import { deckKeyIcon, smallDisplay } from '../../materials/textures'
import { ModelOrFallback } from './ModelOrFallback'
import { useSetupStore } from '../../store/useSetupStore'

/*
 * Elgato Stream Deck +, modelled from Elgato's product photos: a 140 x 137 mm
 * slab, 24 mm thick, leaning back on a separate wedge stand (140 x 138 x
 * 110 mm overall). Face, measured from the top edge: logo at 6 mm, two rows
 * of four LCD keys (17.5 mm caps in square wells, 29.8 mm by 22 mm pitch)
 * centred at 21.5 and 43.5 mm, a flush black glass window (121 x 24 mm)
 * holding the 110 x 14 mm touch strip at 71 mm, and a recessed pocket
 * (121 x 35 mm) with four knurled dials, 30.5 mm apart, at 108 mm.
 */

const W = 0.14
const L = 0.137
const T = 0.024
/** Front skin carrying the recesses, in front of the solid back block. */
const SKIN = 0.004
const CORNER_R = 0.011
const EDGE_R = 0.0016
/** Lean back from vertical. */
const LEAN = THREE.MathUtils.degToRad(46)
const STAND_T = 0.006
const GAP = 0.0004

/** Face positions in mm from the top edge, converted to local y (up from the bottom edge). */
const fromTop = (mm: number) => L - mm / 1000

const KEY = 0.0175
const WELL = 0.0198
const KEY_PITCH_X = 0.0298
const KEY_ROWS = [fromTop(21.5), fromTop(43.5)]
const STRIP_Y = fromTop(71)
const POCKET = { w: 0.121, h: 0.035, r: 0.0125, y: fromTop(108) }
const DIAL = { r: 0.0092, h: 0.0145, pitch: 0.0305 }

function roundedRect(shape: THREE.Shape | THREE.Path, cx: number, cy: number, w: number, h: number, r: number) {
  const x0 = cx - w / 2
  const y0 = cy - h / 2
  shape.moveTo(x0 + r, y0)
  shape.lineTo(x0 + w - r, y0)
  shape.absarc(x0 + w - r, y0 + r, r, -Math.PI / 2, 0, false)
  shape.lineTo(x0 + w, y0 + h - r)
  shape.absarc(x0 + w - r, y0 + h - r, r, 0, Math.PI / 2, false)
  shape.lineTo(x0 + r, y0 + h)
  shape.absarc(x0 + r, y0 + h - r, r, Math.PI / 2, Math.PI, false)
  shape.lineTo(x0, y0 + r)
  shape.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  return shape
}

const keyCenters = KEY_ROWS.flatMap((y) => [0, 1, 2, 3].map((c) => [(c - 1.5) * KEY_PITCH_X, y] as const))

/** Body: a solid back block plus a front skin with the key wells and the dial pocket cut through. */
function bodyGeometries() {
  const outline = () => roundedRect(new THREE.Shape(), 0, L / 2, W, L, CORNER_R) as THREE.Shape
  const back = new THREE.ExtrudeGeometry(outline(), {
    depth: T - SKIN - EDGE_R,
    bevelEnabled: true,
    bevelThickness: EDGE_R,
    bevelSize: 0,
    bevelSegments: 3,
    curveSegments: 16,
  })
  back.translate(0, 0, -T + EDGE_R)
  const skinShape = outline()
  for (const [x, y] of keyCenters) skinShape.holes.push(roundedRect(new THREE.Path(), x, y, WELL, WELL, 0.0022) as THREE.Path)
  skinShape.holes.push(roundedRect(new THREE.Path(), 0, POCKET.y, POCKET.w, POCKET.h, POCKET.r) as THREE.Path)
  const skin = new THREE.ExtrudeGeometry(skinShape, {
    depth: SKIN - EDGE_R,
    bevelEnabled: true,
    bevelThickness: EDGE_R,
    bevelSize: -0.0004,
    bevelOffset: 0,
    bevelSegments: 3,
    curveSegments: 16,
  })
  skin.translate(0, 0, -SKIN)
  return { back, skin }
}

/** Dial: knurled aluminium barrel with a chamfered, spun top. */
function dialGeometries() {
  const knurl = new THREE.CylinderGeometry(DIAL.r, DIAL.r, DIAL.h * 0.72, 120, 1, true)
  const pos = knurl.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const a = Math.atan2(z, x)
    const k = DIAL.r - 0.00028 * (0.5 + 0.5 * Math.cos(a * 60))
    pos.setX(i, Math.cos(a) * k)
    pos.setZ(i, Math.sin(a) * k)
  }
  knurl.computeVertexNormals()
  knurl.translate(0, (DIAL.h * 0.72) / 2, 0)
  const top = new THREE.LatheGeometry(
    [
      new THREE.Vector2(DIAL.r, DIAL.h * 0.72),
      new THREE.Vector2(DIAL.r, DIAL.h * 0.86),
      new THREE.Vector2(DIAL.r - 0.0008, DIAL.h),
      new THREE.Vector2(0, DIAL.h),
    ],
    64,
  )
  return { knurl, top }
}

/** Elgato mark and "STREAM DECK", printed white above the keys. */
function logoTexture(ink: string) {
  return canvasTexture(`streamdeck-logo-${ink}`, 512, 64, (ctx, w, h) => {
    ctx.fillStyle = ink
    ctx.strokeStyle = ink
    const r = h * 0.36
    const cx = w * 0.17
    ctx.lineWidth = h * 0.07
    ctx.beginPath()
    ctx.arc(cx, h / 2, r, Math.PI * 0.3, Math.PI * 2.05)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - r * 0.25, h / 2 - r * 0.45)
    ctx.lineTo(cx + r * 0.45, h / 2)
    ctx.lineTo(cx - r * 0.25, h / 2 + r * 0.45)
    ctx.closePath()
    ctx.fill()
    ctx.font = `700 ${h * 0.62}px "Helvetica Neue", Arial, sans-serif`
    ctx.textBaseline = 'middle'
    ctx.fillText('STREAM DECK', cx + r * 1.7, h / 2 + 1)
  })
}

function offset<M extends THREE.Material>(mat: M, factor = -1) {
  mat.polygonOffset = true
  mat.polygonOffsetFactor = factor
  mat.polygonOffsetUnits = factor
  return mat
}

/** White version: white shell, stand and pocket; glass, dials and print stay black. */
const WHITE = { shell: '#eceae6', pocket: '#e2e0dc', well: '#d9d7d3', ink: '#1b1b1d' }

export function StreamDeck() {
  const m = getMaterials()
  const white = useSetupStore((s) => s.config.streamDeckColor === 'white')
  const parts = useMemo(() => {
    const body = bodyGeometries()
    const dial = dialGeometries()
    const pocket = new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), 0, POCKET.y, POCKET.w, POCKET.h, POCKET.r) as THREE.Shape, 16)
    const well = new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), 0, 0, WELL, WELL, 0.0022) as THREE.Shape, 6)
    const window = new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), 0, STRIP_Y, 0.121, 0.024, 0.0015) as THREE.Shape, 4)

    // stand profile in (z, y): base plate plus a kickstand under the body back
    const groupZ = PERIPHERALS.streamdeck.size.d / 2 - 0.002
    const sin = Math.sin(LEAN)
    const cos = Math.cos(LEAN)
    const backAt = (s: number) => new THREE.Vector2(groupZ - T * cos - s * sin - GAP, STAND_T + s * cos)
    const zBack = -PERIPHERALS.streamdeck.size.d / 2
    // the plate stops just past the pivot edge, hidden under the body
    const zFront = groupZ - T * cos + 0.004
    const s = new THREE.Shape()
    s.moveTo(zFront, 0)
    s.lineTo(zBack, 0)
    s.lineTo(zBack, 0.0075)
    const top = backAt(0.07)
    s.lineTo(top.x - 0.004, top.y + 0.002)
    s.lineTo(top.x, top.y)
    const foot = backAt(0)
    s.lineTo(foot.x, foot.y)
    s.lineTo(zFront, STAND_T)
    s.closePath()
    // hollow the wedge: the stand reads as a plate and a strut, not a block
    const hole = new THREE.Path()
    hole.moveTo(foot.x - 0.006, STAND_T + 0.001)
    hole.lineTo(zBack + 0.012, STAND_T + 0.001)
    hole.lineTo(backAt(0.05).x - 0.006, backAt(0.05).y - 0.004)
    hole.closePath()
    s.holes.push(hole)
    const stand = new THREE.ExtrudeGeometry(s, { depth: 0.118, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2 })
    stand.rotateY(Math.PI / 2)
    stand.translate(-0.059, 0, 0)

    const glass = new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 })
    const pocketMat = white
      ? new THREE.MeshPhysicalMaterial({ color: WHITE.pocket, roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color: '#0d0d0f', roughness: 0.35, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2 })
    const shell = white ? new THREE.MeshPhysicalMaterial({ color: WHITE.shell, roughness: 0.55, metalness: 0, sheen: 0.2 }) : m.softTouch.clone()
    const standMat = white ? shell : m.blackMatte.clone()
    const wellMat = white ? new THREE.MeshStandardMaterial({ color: WHITE.well, roughness: 0.6 }) : m.blackMatte.clone()
    const aluminium = new THREE.MeshPhysicalMaterial({ color: '#1c1c1f', roughness: 0.42, metalness: 0.75 })
    const spun = new THREE.MeshPhysicalMaterial({ color: '#2b2b2f', roughness: 0.26, metalness: 0.85 })
    const keys = Array.from({ length: 8 }, (_, i) => offset(emissiveMaterial(deckKeyIcon(i), '#ffffff', 1.5)))
    const strip = offset(emissiveMaterial(smallDisplay('strip'), '#ffffff', 1.3), -2)
    const logo = decalMaterial(logoTexture(white ? WHITE.ink : '#e9e9ea'), 0.5)
    return { body, dial, pocket, well, window, stand, groupZ, glass, pocketMat, shell, standMat, wellMat, aluminium, spun, keys, strip, logo }
  }, [white, m])
  useEffect(
    () => () => {
      const p = parts
      ;[p.body.back, p.body.skin, p.dial.knurl, p.dial.top, p.pocket, p.well, p.window, p.stand].forEach((g) => g.dispose())
      ;[p.glass, p.pocketMat, p.shell, p.standMat, p.wellMat, p.aluminium, p.spun, p.strip, p.logo, ...p.keys].forEach((mat) => mat.dispose())
    },
    [parts],
  )
  const p = parts
  return (
    <ModelOrFallback name="stream-deck-plus" size={PERIPHERALS.streamdeck.size}>
      <group>
        <mesh geometry={p.stand} material={p.standMat} castShadow receiveShadow />
        {/* the body pivots on its back bottom edge, which rests on the stand plate */}
        <group position={[0, STAND_T + T * Math.sin(LEAN), p.groupZ]} rotation={[-LEAN, 0, 0]}>
          <mesh geometry={p.body.back} material={p.shell} castShadow receiveShadow />
          <mesh geometry={p.body.skin} material={p.shell} castShadow receiveShadow />
          {/* floors of the recesses */}
          <mesh geometry={p.pocket} material={p.pocketMat} position={[0, 0, -SKIN + GAP]} receiveShadow />
          {keyCenters.map(([x, y], i) => (
            <group key={i} position={[x, y, 0]}>
              <mesh geometry={p.well} material={p.wellMat} position={[0, 0, -SKIN + GAP]} />
              <mesh material={p.glass} position={[0, 0, -SKIN / 2 - 0.0005]} castShadow>
                <boxGeometry args={[KEY, KEY, SKIN]} />
              </mesh>
              <mesh material={p.keys[i]} position={[0, 0, -0.0005 + GAP]}>
                <planeGeometry args={[0.0146, 0.0146]} />
              </mesh>
            </group>
          ))}
          <mesh geometry={p.window} material={p.glass} position={[0, 0, GAP]} />
          <mesh material={p.strip} position={[0, STRIP_Y, GAP * 2]}>
            <planeGeometry args={[0.11, 0.014]} />
          </mesh>
          <mesh material={p.logo} position={[0.002, fromTop(6), GAP]}>
            <planeGeometry args={[0.034, 0.00425]} />
          </mesh>
          {[0, 1, 2, 3].map((i) => (
            <group key={i} position={[(i - 1.5) * DIAL.pitch, POCKET.y, -SKIN]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={p.dial.knurl} material={p.aluminium} castShadow />
              <mesh geometry={p.dial.top} material={p.spun} castShadow />
            </group>
          ))}
        </group>
      </group>
    </ModelOrFallback>
  )
}
