import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { NODE75_SIZE } from '../../data/catalog'
import { canvasTexture, decalMaterial } from '../../materials/decals'
import { ModelOrFallback } from './ModelOrFallback'

/*
 * NuPhy Node75 (low profile), modelled from NuPhy's product renders:
 * 317.1 x 137.1 mm, 13.8 mm at the front and 22.4 mm at the back. A flat
 * case with a dotted band along the back edge and beside Esc, sitting on a
 * darker wedge base that sets the typing angle. 84 low-profile caps in the
 * case color, with three accents: a green Esc and a yellow and a red key
 * at the top right.
 */

const { w: W, d: D } = NODE75_SIZE
const U = 0.01905
/** Wedge base under the case: thickness at the front and back edges. */
const BASE_FRONT = 0.003
const BASE_BACK = 0.0115
const BASE_INSET = 0.0025
const CASE_T = 0.0065
/** Cap tops stand this far above the case top. */
const CAP_RISE = 0.0045
const CAP_H = 0.0062
const TILT = Math.atan((BASE_BACK - BASE_FRONT) / D)
/** Key field margins inside the case (back band carries the dots). */
const MARGIN_BACK = 0.015
const MARGIN_LEFT = (W - 16 * U) / 2
const GAP = 0.0006

type Tone = 'cap' | 'green' | 'yellow' | 'red'
type KeyDef = { u: number; legend: string; sub?: string; tone?: Tone; small?: boolean }

const keys = (labels: string[]): KeyDef[] => labels.map((l) => ({ u: 1, legend: l }))
const pair = (top: string, bottom: string): KeyDef => ({ u: 1, legend: bottom, sub: top })
const mod = (legend: string, u: number): KeyDef => ({ u, legend, small: true })

/** ANSI 75%, 16 units wide. */
const ROWS: KeyDef[][] = [
  [
    { u: 1, legend: '', tone: 'green' },
    ...Array.from({ length: 12 }, (_, i) => ({ u: 1, legend: `F${i + 1}`, small: true })),
    { u: 1, legend: '[ ]', small: true },
    { u: 1, legend: '', tone: 'yellow' },
    { u: 1, legend: '', tone: 'red' },
  ],
  [
    pair('~', '`'),
    pair('!', '1'),
    pair('@', '2'),
    pair('#', '3'),
    pair('$', '4'),
    pair('%', '5'),
    pair('^', '6'),
    pair('&', '7'),
    pair('*', '8'),
    pair('(', '9'),
    pair(')', '0'),
    pair('_', '-'),
    pair('+', '='),
    mod('BACKSPACE', 2),
    mod('HOME', 1),
  ],
  [mod('TAB', 1.5), ...keys(['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P']), pair('{', '['), pair('}', ']'), pair('|', '\\'), mod('END', 1)].map(
    (k, i) => (i === 13 ? { ...k, u: 1.5 } : k),
  ),
  [mod('CAPS', 1.75), ...keys(['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L']), pair(':', ';'), pair('"', "'"), mod('ENTER', 2.25), mod('PGUP', 1)],
  [mod('SHIFT', 2.25), ...keys(['Z', 'X', 'C', 'V', 'B', 'N', 'M']), pair('<', ','), pair('>', '.'), pair('?', '/'), mod('SHIFT', 1.75), mod('^', 1), mod('PGDN', 1)],
  [mod('CTRL', 1.25), mod('OPT', 1.25), mod('CMD', 1.25), { u: 6.25, legend: '' }, mod('CMD', 1), mod('FN', 1), mod('CTRL', 1), mod('<', 1), mod('v', 1), mod('>', 1)],
]

interface Palette {
  case: string
  base: string
  cap: string
  legend: string
  dots: string
  field: string
}

const PALETTES: Record<'white' | 'gray', Palette> = {
  white: { case: '#d8d5ce', base: '#55565a', cap: '#e5e2db', legend: '#56565b', dots: '#aba79f', field: '#c9c6bf' },
  gray: { case: '#2c2d30', base: '#1d1e20', cap: '#3c3d41', legend: '#cfcfd2', dots: '#4c4d52', field: '#232427' },
}
const ACCENTS: Record<Exclude<Tone, 'cap'>, string> = { green: '#3dbf8e', yellow: '#e6b62c', red: '#df523e' }

/** Every cap with its center in case-top coordinates (x right, z toward the user). */
function layout() {
  const out: (KeyDef & { x: number; z: number })[] = []
  ROWS.forEach((row, r) => {
    let x = -W / 2 + MARGIN_LEFT
    const z = -D / 2 + MARGIN_BACK + (r + 0.5) * U
    for (const k of row) {
      out.push({ ...k, x: x + (k.u * U) / 2, z })
      x += k.u * U
    }
  })
  return out
}
const LAYOUT = layout()

const PX = 4000 // canvas pixels per meter

/** Printed legends for every cap, laid out over the whole key field. */
function legendTexture(color: string, key: string) {
  return canvasTexture(`node75-legends-${key}`, Math.round(W * PX), Math.round(D * PX), (ctx) => {
    const toPx = (x: number, z: number) => [(x + W / 2) * PX, (z + D / 2) * PX] as const
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const k of LAYOUT) {
      const [cx, cy] = toPx(k.x, k.z)
      if (k.tone && k.tone !== 'cap') {
        // accent caps carry a round dimple instead of a legend
        ctx.save()
        ctx.fillStyle = 'rgba(255,255,255,0.22)'
        ctx.beginPath()
        ctx.arc(cx, cy, U * PX * 0.22, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        continue
      }
      if (!k.legend) continue
      if (k.sub) {
        ctx.font = `500 ${U * PX * 0.2}px Helvetica, Arial, sans-serif`
        ctx.fillText(k.sub, cx, cy - U * PX * 0.14)
        ctx.fillText(k.legend, cx, cy + U * PX * 0.14)
      } else if (k.small) {
        ctx.font = `600 ${U * PX * (k.legend.length > 6 ? 0.15 : 0.18)}px Helvetica, Arial, sans-serif`
        ctx.fillText(k.legend, cx, cy + (k.legend.startsWith('F') ? U * PX * 0.13 : 0))
        if (k.legend.startsWith('F') && k.legend.length <= 3) {
          // F-row: a small icon above the F number
          ctx.beginPath()
          ctx.arc(cx, cy - U * PX * 0.1, U * PX * 0.07, 0, Math.PI * 2)
          ctx.lineWidth = U * PX * 0.025
          ctx.strokeStyle = color
          ctx.stroke()
        }
      } else {
        ctx.font = `500 ${U * PX * 0.3}px Helvetica, Arial, sans-serif`
        ctx.fillText(k.legend, cx, cy)
      }
    }
  })
}

/** Dotted band along the back edge, and a patch of dots beside Esc. */
function dotsTexture(color: string, key: string) {
  return canvasTexture(`node75-dots-${key}`, Math.round(W * PX * 0.5), Math.round(D * PX * 0.5), (ctx, w) => {
    const s = PX * 0.5
    const step = 0.0016 * s
    const r = 0.00042 * s
    ctx.fillStyle = color
    const dot = (x: number, y: number) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let y = 0.0025 * s; y < (MARGIN_BACK - 0.002) * s; y += step) {
      for (let x = 0.003 * s; x < w - 0.003 * s; x += step) dot(x, y)
    }
    for (let y = MARGIN_BACK * s; y < (MARGIN_BACK + U * 1.6) * s; y += step) {
      for (let x = 0.0012 * s; x < (MARGIN_LEFT - 0.0012) * s; x += step) dot(x, y)
    }
  })
}

const capGeometries = new Map<number, THREE.BufferGeometry>()
function capGeometry(units: number) {
  let g = capGeometries.get(units)
  if (!g) {
    g = new RoundedBoxGeometry(units * U - 0.0017, CAP_H, U - 0.0017, 3, 0.0024)
    capGeometries.set(units, g)
  }
  return g
}

function useNodeMaterials(variant: 'white' | 'gray') {
  const mats = useMemo(() => {
    const p = PALETTES[variant]
    const pbt = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.72, metalness: 0, sheen: 0.2, sheenColor: new THREE.Color('#ffffff') })
    return {
      case: new THREE.MeshPhysicalMaterial({ color: p.case, roughness: 0.55, metalness: 0.08, clearcoat: 0.1 }),
      base: new THREE.MeshPhysicalMaterial({ color: p.base, roughness: 0.6, metalness: 0.1 }),
      field: (() => {
        const m = new THREE.MeshStandardMaterial({ color: p.field, roughness: 0.7 })
        m.polygonOffset = true
        m.polygonOffsetFactor = -1
        m.polygonOffsetUnits = -1
        return m
      })(),
      cap: pbt(p.cap),
      green: pbt(ACCENTS.green),
      yellow: pbt(ACCENTS.yellow),
      red: pbt(ACCENTS.red),
      legends: decalMaterial(legendTexture(p.legend, variant), 0.7),
      dots: decalMaterial(dotsTexture(p.dots, variant), 0.6),
    }
  }, [variant])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) m.dispose()
    },
    [mats],
  )
  return mats
}

/** NuPhy Node75; origin on the desk under its center, Esc at the back left. */
export function NuphyNode75({ variant }: { variant: 'white' | 'gray' }) {
  const mats = useNodeMaterials(variant)
  const base = useMemo(() => {
    // wedge profile (z, y) extruded across the width
    const s = new THREE.Shape()
    const d = D - 2 * BASE_INSET
    s.moveTo(d / 2, 0)
    s.lineTo(-d / 2, 0)
    s.lineTo(-d / 2, BASE_BACK)
    s.lineTo(d / 2, BASE_FRONT)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: W - 2 * BASE_INSET, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    g.translate(W / 2 - BASE_INSET, 0, 0)
    return g
  }, [])
  useEffect(() => () => base.dispose(), [base])
  // the case rides on the wedge: tilt it about its front bottom edge
  const capY = CASE_T + CAP_RISE - CAP_H / 2
  return (
    <ModelOrFallback name="nuphy-node75" size={NODE75_SIZE}>
      <group>
        <mesh geometry={base} material={mats.base} castShadow receiveShadow />
        <group position={[0, BASE_FRONT, D / 2]} rotation={[TILT, 0, 0]}>
          <group position={[0, 0, -D / 2]}>
            <RoundedBox args={[W, CASE_T, D]} radius={0.0022} smoothness={3} position={[0, CASE_T / 2, 0]} material={mats.case} castShadow receiveShadow />
            {/* key field: the switch plate seen between the caps */}
            <mesh
              position={[0, CASE_T + GAP, -D / 2 + MARGIN_BACK + 3 * U]}
              rotation={[-Math.PI / 2, 0, 0]}
              material={mats.field}
            >
              <planeGeometry args={[16 * U + 0.0008, 6 * U + 0.0008]} />
            </mesh>
            <mesh position={[0, CASE_T + GAP * 1.5, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.dots}>
              <planeGeometry args={[W, D]} />
            </mesh>
            {LAYOUT.map((k, i) => (
              <mesh
                key={i}
                geometry={capGeometry(k.u)}
                material={mats[k.tone ?? 'cap']}
                position={[k.x, capY, k.z]}
                castShadow
                receiveShadow
              />
            ))}
            <mesh position={[0, CASE_T + CAP_RISE + GAP, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.legends}>
              <planeGeometry args={[W, D]} />
            </mesh>
          </group>
        </group>
      </group>
    </ModelOrFallback>
  )
}
