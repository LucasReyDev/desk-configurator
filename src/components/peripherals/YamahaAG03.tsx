import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { AG03_SIZE } from '../../data/catalog'
import { emissiveMaterial } from '../../materials/common'
import { canvasTexture, decalMaterial, roundRect } from '../../materials/decals'
import { ModelOrFallback } from './ModelOrFallback'

/*
 * Yamaha AG03MK2 White, modelled from Yamaha's product photos (top, three
 * quarter and rear views): 126 x 63 x 201 mm. A white shell whose top has
 * two slopes: the input deck at the back (combo XLR, guitar and line jacks,
 * monitor outs) and, past a small step, the control deck (channel 1 fader,
 * buttons, headset jacks, streaming switch and the grey monitor panel).
 * Rounded cheeks and nose, two USB-C ports at the back.
 *
 * Positions are measured on Yamaha's top view, scaled to 1100 px: the body
 * spans x 258 to 840 px (126 mm) and y 92 to 1003 px (201 mm).
 */

const { w: W, d: D } = AG03_SIZE
const PX = { x0: 258, x1: 840, y0: 92, y1: 1003 }
const PX_PER_MM_X = (PX.x1 - PX.x0) / (W * 1000)
const PX_PER_MM_Z = (PX.y1 - PX.y0) / (D * 1000)
/** Photo pixels to body coordinates (meters, origin at the center of the footprint). */
const toX = (px: number) => (px - (PX.x0 + PX.x1) / 2) / PX_PER_MM_X / 1000
const toZ = (py: number) => -D / 2 + (py - PX.y0) / PX_PER_MM_Z / 1000

const FEET_H = 0.003
/** Side cheeks: rounding of the long edges. */
const CHEEK = 0.006
/** Top deck slopes: (z, y) of their back and front ends. */
const REAR = { z0: -0.097, y0: 0.056, z1: toZ(418), y1: 0.047 }
const FRONT = { z0: toZ(422), y0: 0.045, z1: 0.093, y1: 0.03 }
const slope = (s: typeof REAR) => Math.atan2(s.y0 - s.y1, s.z1 - s.z0)
const GAP = 0.0003

function deckAt(z: number) {
  const s = z < (REAR.z1 + FRONT.z0) / 2 ? REAR : FRONT
  const t = (z - s.z0) / (s.z1 - s.z0)
  return { y: s.y0 + (s.y1 - s.y0) * t, a: slope(s) }
}

/** Position and tilt of a part standing on the top deck at photo pixel (px, py). */
function onDeck(px: number, py: number) {
  const z = toZ(py)
  const { y, a } = deckAt(z)
  return { position: [toX(px), y, z] as [number, number, number], rotation: [a, 0, 0] as [number, number, number] }
}

/* ------------------------------------------------------------------ */
/* Printing                                                            */
/* ------------------------------------------------------------------ */

const S = 8 // canvas pixels per mm
const INK = '#6d6e71'
const PANEL = '#8f9093'

/** Top print over the whole deck, drawn in photo coordinates. */
function topPrint() {
  const cw = Math.round(W * 1000 * S)
  const ch = Math.round(D * 1000 * S)
  return canvasTexture('ag03-top', cw, ch, (ctx) => {
    const X = (px: number) => ((px - PX.x0) / PX_PER_MM_X) * S
    const Y = (py: number) => ((py - PX.y0) / PX_PER_MM_Z) * S
    const mm = (v: number) => v * S
    const font = (size: number, weight = 600) => `${weight} ${mm(size)}px "Helvetica Neue", Arial, sans-serif`
    const text = (t: string, px: number, py: number, size = 2.1, color = INK, weight = 600, align: CanvasTextAlign = 'center') => {
      ctx.fillStyle = color
      ctx.font = font(size, weight)
      ctx.textAlign = align
      ctx.textBaseline = 'middle'
      ctx.fillText(t, X(px), Y(py))
    }
    const line = (pts: [number, number][], color = INK, width = 0.25) => {
      ctx.strokeStyle = color
      ctx.lineWidth = mm(width)
      ctx.beginPath()
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(X(px), Y(py)) : ctx.moveTo(X(px), Y(py))))
      ctx.stroke()
    }
    const box = (x0: number, y0: number, x1: number, y1: number, r = 1.2, color = INK) => {
      ctx.strokeStyle = color
      ctx.lineWidth = mm(0.25)
      roundRect(ctx, X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0), mm(r))
      ctx.stroke()
    }
    const panel = (x0: number, y0: number, x1: number, y1: number, r = 1.2) => {
      ctx.fillStyle = PANEL
      roundRect(ctx, X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0), mm(r))
      ctx.fill()
    }
    const scale = (px: number, py: number, r: number, from = 0.75, to = 2.25) => {
      // knob scale: dots around the knob, 0 and 10 at the ends
      ctx.fillStyle = INK
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (from + ((to - from) * i) / 10)
        ctx.beginPath()
        ctx.arc(X(px) + Math.cos(a) * mm(r), Y(py) + Math.sin(a) * mm(r), mm(i % 5 ? 0.3 : 0.45), 0, Math.PI * 2)
        ctx.fill()
      }
      text('0', px - r * PX_PER_MM_X * 0.72, py + r * PX_PER_MM_Z * 0.95, 1.8)
      text('10', px + r * PX_PER_MM_X * 0.8, py + r * PX_PER_MM_Z * 0.95, 1.8)
    }
    const speaker = (px: number, py: number) => {
      ctx.strokeStyle = INK
      ctx.lineWidth = mm(0.3)
      roundRect(ctx, X(px) - mm(2.2), Y(py) - mm(3.2), mm(4.4), mm(6.4), mm(0.4))
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(X(px), Y(py) + mm(0.9), mm(1.3), 0, Math.PI * 2)
      ctx.arc(X(px), Y(py) - mm(1.8), mm(0.5), 0, Math.PI * 2)
      ctx.stroke()
    }
    const phones = (px: number, py: number, r = 2.2) => {
      ctx.strokeStyle = INK
      ctx.lineWidth = mm(0.35)
      ctx.beginPath()
      ctx.arc(X(px), Y(py), mm(r), Math.PI, 0)
      ctx.stroke()
      ctx.fillStyle = INK
      ctx.fillRect(X(px) - mm(r + 0.4), Y(py), mm(0.9), mm(1.6))
      ctx.fillRect(X(px) + mm(r - 0.5), Y(py), mm(0.9), mm(1.6))
    }
    const mic = (px: number, py: number) => {
      ctx.strokeStyle = INK
      ctx.lineWidth = mm(0.35)
      roundRect(ctx, X(px) - mm(0.9), Y(py) - mm(2.4), mm(1.8), mm(3), mm(0.9))
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(X(px), Y(py) - mm(0.4), mm(1.5), 0, Math.PI)
      ctx.moveTo(X(px), Y(py) + mm(1.1))
      ctx.lineTo(X(px), Y(py) + mm(2))
      ctx.stroke()
    }

    // section rules
    line([[425, 147], [425, 1003]])
    line([[593, 147], [593, 420]])
    line([[425, 500], [513, 500]])
    line([[425, 790], [645, 790]])
    line([[535, 790], [535, 1003]])
    // input deck
    panel(430, 147, 512, 308)
    text('2G', 471, 250, 2.3, '#ffffff', 700)
    text('GUITAR', 471, 265, 2.3, '#ffffff', 700)
    box(428, 145, 590, 335)
    text('2', 527, 222, 2.1)
    text('L/', 527, 237, 2)
    text('MONO', 535, 251, 2)
    text('3', 527, 300, 2.1)
    text('R', 527, 318, 2)
    text('LINE', 466, 327, 2.1)
    mic(384, 300)
    text('+48V', 330, 327, 2.1)
    text('LINE', 384, 390, 2.1)
    text('GAIN', 478, 391, 2.1, INK, 600, 'right')
    text('HIGH', 520, 381, 2.1, INK, 600, 'left')
    text('LOW', 520, 396, 2.1, INK, 600, 'left')
    text('MONITOR OUT', 702, 152, 2.5)
    text('L', 604, 240, 2)
    text('R', 604, 307, 2)
    text('L', 785, 230, 2)
    text('R', 785, 263, 2)
    speaker(787, 190)
    speaker(787, 296)
    box(603, 182, 678, 312, 1.5)
    box(612, 325, 690, 413)
    text('FOOT SW', 651, 404, 2.2)
    phones(782, 362)
    text('1', 358, 452, 2.6)
    text('2/3', 508, 452, 2.6)
    // Yamaha mark and wordmark
    ctx.strokeStyle = INK
    ctx.lineWidth = mm(0.4)
    ctx.beginPath()
    ctx.arc(X(647), Y(458), mm(2.6), 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2
      line([[647, 458], [647 + Math.cos(a) * 10, 458 + Math.sin(a) * 10]], INK, 0.35)
    }
    text('YAMAHA', 663, 459, 5, INK, 700, 'left')
    // control deck
    ctx.fillStyle = INK
    ctx.font = `italic 700 ${mm(4.2)}px "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('AG03', X(726), Y(507))
    text('+48V', 368, 520, 2.1, INK, 600, 'left')
    text('PEAK', 428, 520, 2.1, INK, 600, 'left')
    text('GAIN', 413, 545, 2.1)
    scale(452, 575, 6.5)
    text('COMP/EQ', 455, 630, 2.1)
    text('REVERB', 455, 683, 2.1)
    text('MUTE', 455, 736, 2.1)
    // fader slot and scale
    ctx.fillStyle = '#2a2a2c'
    roundRect(ctx, X(356), Y(565), mm(1.8), Y(905) - Y(565), mm(0.9))
    ctx.fill()
    for (let i = 0; i < 12; i++) {
      const py = 590 + i * 27
      line([[333, py], [347, py]], INK, i === 3 ? 0.45 : 0.25)
      line([[371, py], [385, py]], INK, i === 3 ? 0.45 : 0.25)
    }
    mic(360, 940)
    // headset and streaming boxes
    panel(518, 503, 640, 520, 1)
    box(518, 503, 640, 608)
    text('HEADSET', 579, 512, 2.2, '#ffffff', 700)
    text('TO', 538, 586, 1.9)
    text('CH 1', 538, 600, 1.9)
    mic(565, 593)
    phones(611, 595, 1.8)
    text('AUX', 549, 647, 2.2)
    box(518, 673, 643, 785)
    text('STREAMING OUT', 580, 686, 2.1)
    ctx.fillStyle = INK
    roundRect(ctx, X(527), Y(700), X(628) - X(527), mm(3.2), mm(1.6))
    ctx.fill()
    text('24-bit/192kHz', 578, 707, 1.8, '#ffffff', 700)
    text('DRY CH1-2G', 523, 731, 2, INK, 600, 'left')
    text('INPUT MIX', 527, 753, 2, INK, 600, 'left')
    text('LOOPBACK', 523, 775, 2, INK, 600, 'left')
    text('PEAK', 737, 594, 2.1)
    text('SIG', 737, 623, 2.1)
    text('L', 688, 606, 2)
    text('R', 787, 606, 2)
    // power symbol
    ctx.strokeStyle = INK
    ctx.lineWidth = mm(0.35)
    ctx.beginPath()
    ctx.arc(X(762), Y(552), mm(1.5), -Math.PI * 0.3, Math.PI * 1.3)
    ctx.stroke()
    line([[762, 541], [762, 551]], INK, 0.35)
    // grey monitor panel
    panel(650, 638, 802, 972, 1.8)
    text('MIX MINUS', 737, 653, 2.3, '#ffffff', 700)
    text('CH1-2G', 737, 704, 2.3, '#ffffff', 700)
    text('MONITOR', 723, 945, 3, '#ffffff', 700)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = mm(0.3)
    ctx.beginPath()
    ctx.moveTo(X(676), Y(705))
    ctx.lineTo(X(676), Y(685))
    ctx.lineTo(X(712), Y(685))
    ctx.stroke()
    // bottom knob icons and scales
    scale(480, 875, 8.5)
    scale(590, 875, 8.5)
    text('0', 705, 800, 1.8, '#ffffff')
    text('10', 770, 800, 1.8, '#ffffff')
    text('0', 705, 902, 1.8, '#ffffff')
    text('10', 770, 902, 1.8, '#ffffff')
    // guitar, keyboard, laptop and phone icons
    ctx.strokeStyle = INK
    ctx.lineWidth = mm(0.35)
    ctx.strokeRect(X(468), Y(937), mm(10), mm(2.4))
    ctx.strokeRect(X(560), Y(927), mm(8), mm(5))
    ctx.strokeRect(X(613), Y(930), mm(1.8), mm(4))
    ctx.beginPath()
    ctx.arc(X(445), Y(944), mm(1.6), 0, Math.PI * 2)
    ctx.moveTo(X(445), Y(940))
    ctx.lineTo(X(445), Y(925))
    ctx.stroke()
  })
}

/** Rear panel print: Yamaha wordmark, AG03 logo and the two USB-C ports. */
function rearPrint() {
  return canvasTexture('ag03-rear', 912, 328, (ctx, w, h) => {
    const mm = (v: number) => v * 8
    ctx.fillStyle = INK
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${mm(5)}px "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign = 'left'
    ctx.fillText('YAMAHA', mm(17), mm(11))
    ctx.strokeStyle = INK
    ctx.lineWidth = mm(0.45)
    ctx.beginPath()
    ctx.arc(mm(12), mm(11), mm(2.8), 0, Math.PI * 2)
    ctx.stroke()
    ctx.font = `italic 800 ${mm(6.5)}px "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign = 'right'
    ctx.fillText('AG03', w - mm(8), mm(10))
    ctx.font = `600 ${mm(2.2)}px "Helvetica Neue", Arial, sans-serif`
    ctx.fillText('LIVE STREAMING MIXER', w - mm(8), mm(16))
    // USB-C ports with their boxes
    const port = (cx: number, label: string) => {
      ctx.strokeStyle = INK
      ctx.lineWidth = mm(0.3)
      roundRect(ctx, mm(cx - 9), mm(23), mm(18), mm(11), mm(1.2))
      ctx.stroke()
      ctx.fillStyle = INK
      ctx.font = `600 ${mm(2.2)}px "Helvetica Neue", Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText(label, mm(cx), mm(25.5))
      ctx.fillStyle = '#1b1b1d'
      roundRect(ctx, mm(cx - 4.4), mm(28.6), mm(8.8), mm(3.2), mm(1.6))
      ctx.fill()
      ctx.fillStyle = '#5b5c60'
      roundRect(ctx, mm(cx - 3), mm(29.8), mm(6), mm(0.8), mm(0.4))
      ctx.fill()
    }
    port(w / 16 - 13, '5V DC')
    port(w / 16 + 13, 'USB 2.0')
    ctx.fillStyle = '#1b1b1d'
    roundRect(ctx, mm(22), mm(20), mm(8), mm(3.4), mm(1.7))
    ctx.fill()
    void h
  })
}

/** "YAMAHA" printed along the right cheek, near the nose. */
function sidePrint() {
  return canvasTexture('ag03-side', 320, 64, (ctx, w, h) => {
    ctx.fillStyle = '#2b2b2e'
    ctx.font = `800 ${h * 0.72}px "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('YAMAHA', w * 0.56, h / 2 + 2)
    ctx.strokeStyle = '#2b2b2e'
    ctx.lineWidth = h * 0.07
    ctx.beginPath()
    ctx.arc(w * 0.08, h / 2, h * 0.32, 0, Math.PI * 2)
    ctx.stroke()
  })
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

function shellGeometry() {
  const s = new THREE.Shape()
  const zb = -D / 2
  const zf = D / 2
  s.moveTo(zb, FEET_H + 0.004)
  s.lineTo(zb, REAR.y0 - 0.002)
  s.quadraticCurveTo(zb, REAR.y0 + 0.0008, REAR.z0, REAR.y0)
  s.lineTo(REAR.z1, REAR.y1)
  s.quadraticCurveTo(REAR.z1 + 0.0012, REAR.y1 - 0.0005, FRONT.z0, FRONT.y0)
  s.lineTo(FRONT.z1, FRONT.y1)
  s.quadraticCurveTo(zf, FRONT.y1 - 0.0004, zf, FRONT.y1 - 0.009)
  s.quadraticCurveTo(zf, FEET_H, zf - 0.012, FEET_H)
  s.lineTo(zb + 0.004, FEET_H)
  s.quadraticCurveTo(zb, FEET_H, zb, FEET_H + 0.004)
  const g = new THREE.ExtrudeGeometry(s, {
    depth: W - 2 * CHEEK,
    bevelEnabled: true,
    bevelThickness: CHEEK,
    bevelSize: CHEEK,
    bevelOffset: -CHEEK,
    bevelSegments: 6,
    curveSegments: 16,
  })
  g.rotateY(-Math.PI / 2)
  g.translate((W - 2 * CHEEK) / 2, 0, 0)
  return g
}

/** Flat plane lying on one deck slope, showing its slice of the top print. */
function deckPlane(s: typeof REAR) {
  const len = Math.hypot(s.z1 - s.z0, s.y0 - s.y1)
  const g = new THREE.PlaneGeometry(W - 2 * CHEEK + 0.004, len)
  const vTop = 1 - (s.z0 + D / 2) / D
  const vBottom = 1 - (s.z1 + D / 2) / D
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)
    uv.setXY(i, CHEEK / W - 0.002 / W + u * ((W - 2 * CHEEK + 0.004) / W), vBottom + uv.getY(i) * (vTop - vBottom))
  }
  return g
}

function jackGeometry() {
  // nut and bushing of a 6.3 mm jack, seen from the top
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0034, 0),
      new THREE.Vector2(0.0034, 0.0032),
      new THREE.Vector2(0.0042, 0.0034),
      new THREE.Vector2(0.0052, 0.0028),
      new THREE.Vector2(0.0064, 0.0022),
      new THREE.Vector2(0.0066, 0.001),
      new THREE.Vector2(0.0066, 0),
    ],
    40,
  )
}

function knobGeometries(r: number, h: number) {
  const skirt = new THREE.CylinderGeometry(r * 0.88, r, h, 48, 1, false)
  const pos = skirt.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const rr = Math.hypot(x, z)
    if (rr < 1e-5) continue
    const a = Math.atan2(z, x)
    const k = 1 - 0.035 * (0.5 + 0.5 * Math.cos(a * 24))
    pos.setX(i, x * k)
    pos.setZ(i, z * k)
  }
  skirt.computeVertexNormals()
  skirt.translate(0, h / 2, 0)
  const capR = r * 0.74
  const cap = new THREE.LatheGeometry(
    [
      new THREE.Vector2(capR, 0),
      new THREE.Vector2(capR, h * 0.35),
      new THREE.Vector2(capR * 0.92, h * 0.47),
      new THREE.Vector2(capR * 0.5, h * 0.52),
      new THREE.Vector2(0, h * 0.53),
    ],
    40,
  )
  cap.translate(0, h, 0)
  return { skirt, cap }
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

const JACKS: [number, number][] = [
  [468, 205],
  [548, 205],
  [548, 285],
  [738, 205],
  [738, 273],
  [655, 360],
  [737, 360],
]
const MINI_JACKS: [number, number][] = [
  [546, 550],
  [611, 550],
  [614, 647],
]
type ButtonDef = { at: [number, number]; red?: boolean }
const BUTTONS: ButtonDef[] = [
  { at: [332, 355], red: true },
  { at: [384, 355] },
  { at: [508, 355] },
  { at: [468, 293] },
  { at: [467, 653] },
  { at: [467, 706] },
  { at: [467, 760], red: true },
  { at: [737, 678] },
]
const LEDS: { at: [number, number]; color: string; on: boolean }[] = [
  { at: [342, 520], color: '#ff3b2f', on: false },
  { at: [416, 520], color: '#ff3b2f', on: false },
  { at: [429, 655], color: '#ffc21a', on: true },
  { at: [429, 708], color: '#ffc21a', on: false },
  { at: [429, 762], color: '#ff3b2f', on: false },
  { at: [707, 594], color: '#ff3b2f', on: false },
  { at: [768, 594], color: '#ff3b2f', on: false },
  { at: [707, 623], color: '#38e05a', on: true },
  { at: [768, 623], color: '#38e05a', on: true },
]
const SCREWS: [number, number][] = [
  [310, 160],
  [405, 265],
  [676, 240],
  [493, 518],
  [310, 545],
  [790, 545],
  [310, 938],
  [787, 938],
]
/** Knob centers, sizes and pointer angles (radians from straight back, clockwise). */
const KNOBS: { at: [number, number]; big: boolean; turn: number }[] = [
  { at: [452, 575], big: false, turn: -0.6 },
  { at: [480, 875], big: true, turn: -0.5 },
  { at: [590, 875], big: true, turn: -0.3 },
  { at: [737, 773], big: true, turn: 0.3 },
  { at: [737, 862], big: true, turn: 0.5 },
]

export function YamahaAG03() {
  const parts = useMemo(() => {
    const white = new THREE.MeshPhysicalMaterial({ color: '#ecebe7', roughness: 0.48, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.4 })
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#d4d5d8', roughness: 0.22, metalness: 1 })
    const black = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.55 })
    const hole = new THREE.MeshBasicMaterial({ color: '#050505' })
    const grey = new THREE.MeshPhysicalMaterial({ color: '#7d7e82', roughness: 0.5, clearcoat: 0.3 })
    const dark = new THREE.MeshPhysicalMaterial({ color: '#4a4b4f', roughness: 0.55 })
    const red = new THREE.MeshPhysicalMaterial({ color: '#e0412f', roughness: 0.45, clearcoat: 0.3 })
    const knobWhite = new THREE.MeshPhysicalMaterial({ color: '#f2f1ee', roughness: 0.4, clearcoat: 0.4 })
    const rcaRed = new THREE.MeshStandardMaterial({ color: '#d4322a', roughness: 0.5 })
    const rcaWhite = new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.5 })
    const feet = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.9 })
    const top = decalMaterial(topPrint(), 0.5)
    const rear = decalMaterial(rearPrint(), 0.5)
    const side = decalMaterial(sidePrint(), 0.5)
    const leds = LEDS.map((l) => (l.on ? emissiveMaterial(null, l.color, 2.2) : new THREE.MeshPhysicalMaterial({ color: l.color, roughness: 0.2, transmission: 0, opacity: 0.9 })))
    const geo = {
      shell: shellGeometry(),
      rearDeck: deckPlane(REAR),
      frontDeck: deckPlane(FRONT),
      jack: jackGeometry(),
      big: knobGeometries(0.0072, 0.0105),
      small: knobGeometries(0.0052, 0.0098),
    }
    return { white, chrome, black, hole, grey, dark, red, knobWhite, rcaRed, rcaWhite, feet, top, rear, side, leds, geo }
  }, [])
  useEffect(
    () => () => {
      const p = parts
      const g = p.geo
      ;[g.shell, g.rearDeck, g.frontDeck, g.jack, g.big.skirt, g.big.cap, g.small.skirt, g.small.cap].forEach((x) => x.dispose())
      ;[p.white, p.chrome, p.black, p.hole, p.grey, p.dark, p.red, p.knobWhite, p.rcaRed, p.rcaWhite, p.feet, p.top, p.rear, p.side, ...p.leds].forEach((m) =>
        m.dispose(),
      )
    },
    [parts],
  )
  const p = parts
  const deck = (s: typeof REAR) => ({
    position: [0, (s.y0 + s.y1) / 2 + GAP, (s.z0 + s.z1) / 2] as [number, number, number],
    rotation: [-Math.PI / 2 + slope(s), 0, 0] as [number, number, number],
  })
  return (
    <ModelOrFallback name="yamaha-ag03mk2" size={AG03_SIZE}>
      <group>
        <mesh geometry={p.geo.shell} material={p.white} castShadow receiveShadow />
        <mesh geometry={p.geo.rearDeck} material={p.top} {...deck(REAR)} />
        <mesh geometry={p.geo.frontDeck} material={p.top} {...deck(FRONT)} />
        <mesh material={p.rear} position={[0, 0.0285, -D / 2 - GAP]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.114, 0.041]} />
        </mesh>
        <mesh material={p.side} position={[W / 2 + GAP, 0.017, 0.062]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.032, 0.0064]} />
        </mesh>

        {/* combo XLR input */}
        <group {...onDeck(352, 215)}>
          <mesh material={p.black} position={[0, 0.0008, 0]} castShadow>
            <cylinderGeometry args={[0.0115, 0.0118, 0.0016, 40]} />
          </mesh>
          <mesh material={p.dark} position={[0, 0.0012, 0]}>
            <cylinderGeometry args={[0.0088, 0.0088, 0.0012, 40]} />
          </mesh>
          <mesh material={p.hole} position={[0, 0.0019, 0]}>
            <cylinderGeometry args={[0.0034, 0.0034, 0.0002, 24]} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} material={p.hole} position={[Math.cos(i * 2.1 + 0.5) * 0.0062, 0.0019, Math.sin(i * 2.1 + 0.5) * 0.0062]}>
              <cylinderGeometry args={[0.0011, 0.0011, 0.0002, 12]} />
            </mesh>
          ))}
        </group>

        {JACKS.map(([x, y], i) => (
          <group key={i} {...onDeck(x, y)}>
            <mesh geometry={p.geo.jack} material={p.chrome} castShadow />
            <mesh material={p.hole} position={[0, 0.0031, 0]}>
              <cylinderGeometry args={[0.0031, 0.0031, 0.0002, 24]} />
            </mesh>
          </group>
        ))}
        {/* RCA monitor outs */}
        {[
          { at: [636, 212] as const, mat: p.rcaWhite },
          { at: [636, 273] as const, mat: p.rcaRed },
        ].map(({ at, mat }, i) => (
          <group key={i} {...onDeck(at[0], at[1])}>
            <mesh material={p.chrome} position={[0, 0.0012, 0]}>
              <cylinderGeometry args={[0.0062, 0.0062, 0.0024, 32]} />
            </mesh>
            <mesh material={mat} position={[0, 0.0028, 0]}>
              <cylinderGeometry args={[0.0046, 0.0046, 0.0008, 32]} />
            </mesh>
            <mesh material={p.chrome} position={[0, 0.0045, 0]} castShadow>
              <cylinderGeometry args={[0.0034, 0.0034, 0.0034, 24, 1, true]} />
            </mesh>
            <mesh material={p.hole} position={[0, 0.0055, 0]}>
              <cylinderGeometry args={[0.0013, 0.0013, 0.0002, 12]} />
            </mesh>
          </group>
        ))}
        {MINI_JACKS.map(([x, y], i) => (
          <group key={i} {...onDeck(x, y)}>
            <mesh material={p.black} position={[0, 0.0005, 0]}>
              <cylinderGeometry args={[0.0034, 0.0034, 0.001, 24]} />
            </mesh>
            <mesh material={p.hole} position={[0, 0.0011, 0]}>
              <cylinderGeometry args={[0.0018, 0.0018, 0.0002, 16]} />
            </mesh>
          </group>
        ))}

        {BUTTONS.map(({ at, red }, i) => (
          <group key={i} {...onDeck(at[0], at[1])}>
            <RoundedBox args={[0.0094, 0.0026, 0.0062]} radius={0.0012} smoothness={3} position={[0, 0.0013, 0]} material={red ? p.red : p.grey} castShadow />
          </group>
        ))}
        {LEDS.map(({ at }, i) => (
          <group key={i} {...onDeck(at[0], at[1])}>
            <mesh material={p.leds[i]} position={[0, 0.0002, 0]}>
              <sphereGeometry args={[0.0013, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
          </group>
        ))}

        {/* power rocker */}
        <group {...onDeck(712, 550)}>
          <RoundedBox args={[0.0138, 0.0018, 0.0082]} radius={0.0007} smoothness={2} position={[0, 0.0009, 0]} material={p.black} />
          <mesh material={p.knobWhite} position={[-0.0018, 0.0021, 0]} rotation={[0, 0, 0.12]}>
            <boxGeometry args={[0.0058, 0.0016, 0.0058]} />
          </mesh>
        </group>
        {/* streaming out slide switch */}
        <group {...onDeck(622, 752)}>
          <RoundedBox args={[0.0042, 0.0008, 0.0105]} radius={0.0003} smoothness={2} position={[0, 0.0004, 0]} material={p.black} />
          <RoundedBox args={[0.0034, 0.0026, 0.0034]} radius={0.0006} smoothness={2} position={[0, 0.0014, 0]} material={p.grey} />
        </group>
        {/* channel 1 fader cap */}
        <group {...onDeck(360, 845)}>
          <RoundedBox args={[0.0105, 0.0085, 0.0145]} radius={0.0012} smoothness={3} position={[0, 0.0062, 0]} material={p.dark} castShadow />
          {[-0.004, -0.0013, 0.0013, 0.004].map((z) => (
            <mesh key={z} material={p.grey} position={[0, 0.0106, z]}>
              <boxGeometry args={[0.0102, 0.0006, 0.0011]} />
            </mesh>
          ))}
          <mesh material={p.knobWhite} position={[0, 0.0062, 0.0073]}>
            <boxGeometry args={[0.0104, 0.0008, 0.0003]} />
          </mesh>
          <mesh material={p.black} position={[0, 0.001, 0]}>
            <boxGeometry args={[0.0014, 0.002, 0.003]} />
          </mesh>
        </group>

        {KNOBS.map(({ at, big, turn }, i) => {
          const g = big ? p.geo.big : p.geo.small
          const h = big ? 0.0105 : 0.0098
          const r = big ? 0.0072 : 0.0052
          return (
            <group key={i} {...onDeck(at[0], at[1])}>
              <group rotation={[0, -turn, 0]}>
                <mesh geometry={g.skirt} material={p.dark} castShadow />
                <mesh geometry={g.cap} material={p.knobWhite} castShadow />
                <mesh material={p.dark} position={[0, h * 1.52, -r * 0.42]}>
                  <boxGeometry args={[0.0007, 0.0003, r * 0.6]} />
                </mesh>
              </group>
            </group>
          )
        })}

        {SCREWS.map(([x, y], i) => (
          <group key={i} {...onDeck(x, y)}>
            <mesh material={p.chrome} position={[0, 0.0003, 0]}>
              <cylinderGeometry args={[0.0021, 0.0022, 0.0006, 20]} />
            </mesh>
            <mesh material={p.dark} position={[0, 0.00062, 0]}>
              <boxGeometry args={[0.0024, 0.0001, 0.0005]} />
            </mesh>
            <mesh material={p.dark} position={[0, 0.00062, 0]}>
              <boxGeometry args={[0.0005, 0.0001, 0.0024]} />
            </mesh>
          </group>
        ))}

        {[
          [-0.048, -0.085],
          [0.048, -0.085],
          [-0.048, 0.08],
          [0.048, 0.08],
        ].map(([x, z], i) => (
          <mesh key={i} material={p.feet} position={[x, FEET_H / 2, z]}>
            <cylinderGeometry args={[0.005, 0.005, FEET_H, 20]} />
          </mesh>
        ))}
      </group>
    </ModelOrFallback>
  )
}
