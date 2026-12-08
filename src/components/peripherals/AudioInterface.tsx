import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { canvasTexture, decalMaterial, roundRect } from '../../materials/decals'
import { ModelOrFallback } from './ModelOrFallback'

/*
 * Yamaha URX44, modelled from Yamaha's product photos (245 x 182 mm, 78 mm
 * to the top of the big knob). Wedge chassis rising toward the back, 4.3"
 * touchscreen with four encoders under it, the big TOUCH AND TURN knob on
 * the right, headphone and headset jacks on the front, combo inputs and
 * TRS outputs on the back, a long grip recess low on each side.
 */

const { w: W, d: D } = PERIPHERALS.urx44.size
const FEET_H = 0.003
/** Chassis height at the front and back faces (above the feet). */
const FRONT_H = 0.05
const BACK_H = 0.068
const CORNER_R = 0.007
const BEVEL = 0.0012
const GAP = 0.0009

/** Height of the top surface above the floor at depth z, and its slope. */
const SLOPE = Math.atan((BACK_H - FRONT_H) / D)
const topY = (z: number) => FEET_H + FRONT_H + (D / 2 - z) * Math.tan(SLOPE)

function useChassis() {
  const geometry = useMemo(() => {
    // (z, y) side profile, inset by the bevel so the finished outline is the nominal one
    const b = BEVEL
    const zF = D / 2 - b
    const zB = -D / 2 + b
    const yF = FEET_H + FRONT_H - b / Math.cos(SLOPE)
    const yB = FEET_H + BACK_H - b / Math.cos(SLOPE)
    const y0 = FEET_H + b
    const r = CORNER_R
    const along = (t: number) => [zF - t * Math.cos(SLOPE), yF + t * Math.sin(SLOPE)] as const
    const s = new THREE.Shape()
    s.moveTo(zB, y0)
    s.lineTo(zF, y0)
    s.lineTo(zF, yF - r)
    const a = along(r)
    s.quadraticCurveTo(zF, yF, a[0], a[1])
    const len = Math.hypot(zF - zB, yB - yF)
    const c = along(len - r)
    s.lineTo(c[0], c[1])
    s.quadraticCurveTo(zB, yB, zB, yB - r)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, {
      depth: W - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 3,
      curveSegments: 10,
    })
    // shape x is world z; the extrusion runs along world x after this turn
    g.rotateY(-Math.PI / 2)
    g.translate(W / 2 - b, 0, 0)
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

/* ---------------------------------------------------------------- */
/* Printed graphics and the touchscreen                              */
/* ---------------------------------------------------------------- */

const PX = 2000 // canvas pixels per meter for the printed panels

/** Top panel print, laid out in millimeters from the top-left corner (back left) of the 245 x 182 panel. */
/** Print and finish colors of the black and the white URX44. */
const PALETTES = {
  black: { key: 'black', bg: '#111214', ink: 'rgba(232,232,232,0.92)', emblem: 'rgba(150,150,152,0.9)', shell: '#16171a', knob: '#141416', bigKnob: '#111113' },
  white: { key: 'white', bg: '#f0efec', ink: '#47484c', emblem: 'rgba(170,170,168,0.9)', shell: '#f0efec', knob: '#ebe9e3', bigKnob: '#efede8' },
}
type Palette = (typeof PALETTES)['black']

function topPrint(c: Palette) {
  return canvasTexture(`urx44-top-${c.key}`, Math.round(W * PX), Math.round(D * PX), (ctx) => {
    const mm = (v: number) => v * PX * 0.001
    ctx.fillStyle = c.ink
    ctx.strokeStyle = c.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // INPUT | OUTPUT pill on a long rule, back left
    ctx.lineWidth = mm(0.35)
    ctx.beginPath()
    ctx.moveTo(mm(24), mm(24.5))
    ctx.lineTo(mm(115), mm(24.5))
    ctx.stroke()
    ctx.fillStyle = c.bg
    roundRect(ctx, mm(57), mm(22), mm(27), mm(5), mm(1.2))
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = c.ink
    roundRect(ctx, mm(70.5), mm(22), mm(13.5), mm(5), mm(1.2))
    ctx.fill()
    ctx.font = `600 ${mm(2.6)}px Helvetica, Arial, sans-serif`
    ctx.fillText('INPUT', mm(63.8), mm(24.6))
    ctx.fillStyle = c.bg
    ctx.fillText('OUTPUT', mm(77.2), mm(24.6))
    ctx.fillStyle = c.ink
    ctx.font = `600 ${mm(2.6)}px Helvetica, Arial, sans-serif`
    ctx.fillText('SUB  USB  MAIN', mm(141.5), mm(24.6))
    ctx.fillText('microSD', mm(174), mm(24.6))
    // YAMAHA wordmark with the tuning-fork emblem, above the big knob
    ctx.font = `700 ${mm(5.6)}px Helvetica, Arial, sans-serif`
    ctx.fillText('YAMAHA', mm(203), mm(54))
    ctx.lineWidth = mm(0.5)
    ctx.beginPath()
    ctx.arc(mm(184.5), mm(54), mm(2.8), 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3
      ctx.beginPath()
      ctx.moveTo(mm(184.5), mm(54))
      ctx.lineTo(mm(184.5) + Math.cos(a) * mm(2.3), mm(54) + Math.sin(a) * mm(2.3))
      ctx.stroke()
    }
    ctx.font = `600 ${mm(2.4)}px Helvetica, Arial, sans-serif`
    ctx.fillText('TOUCH AND TURN', mm(197.5), mm(117))
    // URX44 logotype
    ctx.font = `800 ${mm(5.4)}px Helvetica, Arial, sans-serif`
    ctx.fillText('URX44', mm(197), mm(134))
    // separator rules between the four encoders
    ctx.lineWidth = mm(0.35)
    for (const x of [45.5, 66.8, 87.9, 109, 130.2]) {
      ctx.beginPath()
      ctx.moveTo(mm(x), mm(137))
      ctx.lineTo(mm(x), mm(156))
      ctx.stroke()
    }
  })
}

/** Front face print: jack labels and icons, laid out in millimeters on the 245 x 50 face. */
function frontPrint(c: Palette) {
  return canvasTexture(`urx44-front-${c.key}`, Math.round(W * PX), Math.round(FRONT_H * PX), (ctx) => {
    const mm = (v: number) => v * PX * 0.001
    ctx.fillStyle = c.ink
    ctx.strokeStyle = c.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${mm(2.8)}px Helvetica, Arial, sans-serif`
    ctx.fillText('PHONES', mm(61.5), mm(19))
    ctx.fillText('HEADSET', mm(103), mm(19))
    ctx.fillText('AUX', mm(128), mm(19))
    ctx.font = `600 ${mm(2.2)}px Helvetica, Arial, sans-serif`
    ctx.lineWidth = mm(0.45)
    const phonesIcon = (x: number, n?: string) => {
      ctx.beginPath()
      ctx.arc(x, mm(25.5), mm(1.4), Math.PI, 0)
      ctx.stroke()
      ctx.fillRect(x - mm(1.7), mm(25.3), mm(0.7), mm(1.5))
      ctx.fillRect(x + mm(1), mm(25.3), mm(0.7), mm(1.5))
      if (n) ctx.fillText(n, x + mm(3), mm(26))
    }
    phonesIcon(mm(52), '1')
    phonesIcon(mm(70), '2')
    phonesIcon(mm(94), '1')
    // mic and phone icons over the headset and aux jacks
    roundRect(ctx, mm(110.8), mm(23.8), mm(1.4), mm(2.6), mm(0.7))
    ctx.fill()
    ctx.fillRect(mm(111.3), mm(26.6), mm(0.4), mm(1))
    roundRect(ctx, mm(127.3), mm(23.8), mm(1.6), mm(3), mm(0.3))
    ctx.stroke()
  })
}

/** Yamaha DSP mixer home screen: scene bar and four channel strips. */
function screenTexture() {
  return canvasTexture('urx44-screen', 640, 354, (ctx, w, h) => {
    ctx.fillStyle = '#10141c'
    ctx.fillRect(0, 0, w, h)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // top bar: SCENE, INPUT and the shortcut icons
    ctx.fillStyle = '#3b6fb6'
    roundRect(ctx, 6, 6, 128, 40, 6)
    ctx.fill()
    ctx.fillStyle = '#e8eefc'
    ctx.font = '700 17px Helvetica, Arial, sans-serif'
    ctx.fillText('SCENE', 70, 27)
    ctx.fillStyle = '#3fae49'
    roundRect(ctx, 146, 6, 76, 40, 6)
    ctx.fill()
    ctx.fillStyle = '#e6f5e6'
    ctx.font = '700 13px Helvetica, Arial, sans-serif'
    ctx.fillText('INPUT', 184, 18)
    ctx.fillStyle = '#d7e85a'
    ctx.fillRect(156, 28, 56, 10)
    ctx.fillStyle = '#284a7a'
    roundRect(ctx, 234, 6, 400, 40, 6)
    ctx.fill()
    ctx.strokeStyle = '#dbe5f5'
    ctx.lineWidth = 2.5
    for (let i = 0; i < 5; i++) {
      const x = 262 + i * 62
      ctx.strokeRect(x - 9, 17, 18, 18)
    }
    const strips = [
      { name: 'Sample Vocal', ch: 'CH1', hue: '#8b5cf6', fx: ['HPF', 'GATE', 'COMP', 'EQ', 'FX INS'] },
      { name: 'E.Guitar', ch: 'CH2', hue: '#c084fc', fx: ['HPF', 'GATE', 'COMP', 'EQ', 'FX INS'] },
      { name: 'Piano', ch: 'CH3/4', hue: '#60a5fa', fx: ['', 'EQ', 'DUCKER', '', ''] },
      { name: 'Choir', ch: 'CH5/6', hue: '#5eead4', fx: ['', 'EQ', 'DUCKER', '', ''] },
    ]
    strips.forEach((st, i) => {
      const x = 6 + i * 136
      ctx.fillStyle = '#1d2533'
      roundRect(ctx, x, 54, 130, 294, 7)
      ctx.fill()
      ctx.strokeStyle = st.hue
      ctx.lineWidth = 3
      roundRect(ctx, x, 54, 130, 294, 7)
      ctx.stroke()
      ctx.fillStyle = st.hue
      ctx.beginPath()
      ctx.arc(x + 24, 80, 13, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#e8edf6'
      ctx.textAlign = 'right'
      ctx.font = '700 15px Helvetica, Arial, sans-serif'
      ctx.fillText(st.ch, x + 122, 72)
      ctx.font = '600 13px Helvetica, Arial, sans-serif'
      ctx.fillText(st.name, x + 122, 92)
      ctx.textAlign = 'left'
      ctx.font = '700 13px Helvetica, Arial, sans-serif'
      const colors = ['#f2f2f2', '#f87171', '#f87171', '#4ade80', '#f2f2f2']
      st.fx.forEach((f, k) => {
        if (!f) return
        ctx.fillStyle = f === 'DUCKER' ? '#fb923c' : colors[k]
        ctx.fillText(f, x + 10 + (k % 2) * 60, 120 + Math.floor(k / 2) * 22)
      })
      // ON / CUE buttons
      ctx.fillStyle = '#7dd3fc'
      roundRect(ctx, x + 8, 216, 54, 40, 5)
      ctx.fill()
      ctx.fillStyle = '#dfe6ef'
      roundRect(ctx, x + 68, 216, 54, 40, 5)
      ctx.fill()
      ctx.fillStyle = '#0f2a3d'
      ctx.textAlign = 'center'
      ctx.font = '700 14px Helvetica, Arial, sans-serif'
      ctx.fillText('ON', x + 35, 237)
      ctx.fillText('CUE', x + 95, 237)
      // level knob and value
      ctx.strokeStyle = '#7dd3fc'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(x + 32, 300, 18, Math.PI * 0.75, Math.PI * 2.1)
      ctx.stroke()
      ctx.fillStyle = '#e8edf6'
      ctx.font = '700 16px Helvetica, Arial, sans-serif'
      ctx.fillText('0.00', x + 92, 301)
    })
    ctx.textAlign = 'center'
  })
}

/** Yamaha tuning-fork emblem printed on each side wall. */
function sideEmblem(c: Palette) {
  return canvasTexture(`urx44-emblem-${c.key}`, 128, 128, (ctx) => {
    ctx.strokeStyle = c.emblem
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(64, 64, 56, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 7
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3
      const ex = 64 + Math.cos(a) * 44
      const ey = 64 + Math.sin(a) * 44
      ctx.beginPath()
      ctx.moveTo(64, 64)
      ctx.lineTo(ex, ey)
      ctx.stroke()
      // the fork's two tines
      const px = -Math.sin(a) * 7
      const py = Math.cos(a) * 7
      ctx.beginPath()
      ctx.moveTo(64 + Math.cos(a) * 24 + px, 64 + Math.sin(a) * 24 + py)
      ctx.lineTo(ex + px, ey + py)
      ctx.moveTo(64 + Math.cos(a) * 24 - px, 64 + Math.sin(a) * 24 - py)
      ctx.lineTo(ex - px, ey - py)
      ctx.stroke()
    }
  })
}

/* ---------------------------------------------------------------- */
/* Parts                                                              */
/* ---------------------------------------------------------------- */

/** Encoder: knurled black cap over a thin bright collar; origin on the panel. */
function Encoder({ x, z, mats }: { x: number; z: number; mats: Mats }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.001, 0]} material={mats.collar}>
        <cylinderGeometry args={[0.0082, 0.0086, 0.002, 32]} />
      </mesh>
      <mesh position={[0, 0.0075, 0]} material={mats.knob} castShadow>
        <cylinderGeometry args={[0.0074, 0.0078, 0.011, 24]} />
      </mesh>
    </group>
  )
}

/** Combo XLR / jack input seen from the back; origin on the rear face, facing out. */
function Combo({ x, y, mats }: { x: number; y: number; mats: Mats }) {
  const m = getMaterials()
  return (
    <group position={[x, y, 0]}>
      <mesh position={[0, 0, 0.0015]} rotation={[Math.PI / 2, 0, 0]} material={mats.comboRing}>
        <cylinderGeometry args={[0.0118, 0.0118, 0.003, 32]} />
      </mesh>
      <mesh position={[0, 0, 0.0031]} material={m.port}>
        <circleGeometry args={[0.0102, 32]} />
      </mesh>
      <mesh position={[0, -0.002, 0.0034]} material={mats.collar}>
        <circleGeometry args={[0.0034, 20]} />
      </mesh>
      <mesh position={[0, -0.002, 0.0036]} material={m.port}>
        <circleGeometry args={[0.0024, 20]} />
      </mesh>
    </group>
  )
}

/** Panel jack: bright nut around a dark hole; origin on the face, facing out. */
function Jack({ x, y, r, mats }: { x: number; y: number; r: number; mats: Mats }) {
  const m = getMaterials()
  return (
    <group position={[x, y, 0]}>
      <mesh position={[0, 0, 0.001]} rotation={[Math.PI / 2, 0, 0]} material={mats.nut}>
        <cylinderGeometry args={[r, r, 0.002, 6 * 4]} />
      </mesh>
      <mesh position={[0, 0, 0.0021]} material={m.port}>
        <circleGeometry args={[r * 0.55, 20]} />
      </mesh>
    </group>
  )
}

function useMats(white: boolean) {
  const mats = useMemo(() => {
    const c = white ? PALETTES.white : PALETTES.black
    const shell = white
      ? new THREE.MeshPhysicalMaterial({ color: c.shell, roughness: 0.5, metalness: 0, clearcoat: 0.2, clearcoatRoughness: 0.4 })
      : new THREE.MeshPhysicalMaterial({ color: c.shell, roughness: 0.62, metalness: 0.15, clearcoat: 0.08 })
    return {
      shell,
      knob: new THREE.MeshPhysicalMaterial({ color: c.knob, roughness: white ? 0.45 : 0.5, metalness: white ? 0 : 0.05 }),
      bigKnob: new THREE.MeshPhysicalMaterial({ color: c.bigKnob, roughness: white ? 0.6 : 0.78, metalness: 0 }),
      collar: new THREE.MeshPhysicalMaterial({ color: '#8f9296', roughness: 0.3, metalness: 1 }),
      nut: new THREE.MeshPhysicalMaterial({ color: '#a39b8b', roughness: 0.3, metalness: 1 }),
      comboRing: new THREE.MeshPhysicalMaterial({ color: '#2b2c2f', roughness: 0.4, metalness: 0.7 }),
      bezel: new THREE.MeshPhysicalMaterial({ color: '#08080a', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }),
      screw: new THREE.MeshPhysicalMaterial({ color: '#1b1b1d', roughness: 0.35, metalness: 0.8 }),
      screen: emissiveMaterial(screenTexture(), '#ffffff', 1.15),
      powerRing: emissiveMaterial(null, '#cfe4ff', 1.4),
      topPrint: decalMaterial(topPrint(c)),
      frontPrint: decalMaterial(frontPrint(c)),
      emblem: decalMaterial(sideEmblem(c)),
    }
  }, [white])
  useEffect(
    () => () => {
      for (const mat of Object.values(mats)) mat.dispose()
    },
    [mats],
  )
  return mats
}
type Mats = ReturnType<typeof useMats>

/** Yamaha URX44; origin at the desk under its center, front (jacks) facing +Z. */
export function AudioInterface({ white = false }: { white?: boolean }) {
  const chassis = useChassis()
  const mats = useMats(white)
  const m = getMaterials()
  // top panel frame: centered at z = 0, tilted down toward the front
  const y0 = topY(0)
  // millimeters on the 245 x 182 top panel (from its back-left corner) to panel-local x, z
  const tx = (mmX: number) => mmX / 1000 - W / 2
  const tz = (mmZ: number) => (mmZ / 1000 - D / 2) / Math.cos(SLOPE)
  return (
    <ModelOrFallback name="yamaha-urx44" size={PERIPHERALS.urx44.size}>
      <group>
        <mesh geometry={chassis} material={mats.shell} castShadow receiveShadow />

        {/* top panel */}
        <group position={[0, y0, 0]} rotation={[SLOPE, 0, 0]}>
          <mesh position={[0, GAP, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.topPrint}>
            <planeGeometry args={[W, D / Math.cos(SLOPE)]} />
          </mesh>
          {/* touchscreen: glossy bezel standing 2 mm proud, live screen inside */}
          <RoundedBox
            args={[0.118, 0.004, 0.082]}
            radius={0.0015}
            smoothness={2}
            position={[tx(93), 0.0008, tz(93)]}
            material={mats.bezel}
            castShadow
          />
          <mesh position={[tx(93), 0.0028 + GAP, tz(90.5)]} rotation={[-Math.PI / 2, 0, 0]} material={mats.screen}>
            <planeGeometry args={[0.105, 0.058]} />
          </mesh>
          {[56, 76.6, 97.6, 118.7].map((x) => (
            <Encoder key={x} x={tx(x)} z={tz(157)} mats={mats} />
          ))}
          {/* TOUCH AND TURN: cup-shaped rubber knob, wider at the top */}
          <group position={[tx(197.5), 0, tz(93)]}>
            <mesh position={[0, 0.0025, 0]} material={mats.collar}>
              <cylinderGeometry args={[0.0135, 0.0135, 0.001, 40]} />
            </mesh>
            <mesh position={[0, 0.0045, 0]} material={mats.bigKnob} castShadow>
              <cylinderGeometry args={[0.0162, 0.0136, 0.004, 48]} />
            </mesh>
            <mesh position={[0, 0.0102, 0]} material={mats.bigKnob} castShadow>
              <cylinderGeometry args={[0.0196, 0.0185, 0.0075, 48]} />
            </mesh>
          </group>
          {/* power key: pill with a lit ring */}
          <group position={[tx(203), 0, tz(23.5)]}>
            <RoundedBox args={[0.0195, 0.0016, 0.0066]} radius={0.0007} smoothness={2} position={[0, 0.0008, 0]} material={mats.powerRing} />
            <RoundedBox args={[0.0165, 0.0022, 0.0042]} radius={0.0009} smoothness={2} position={[0, 0.0011, 0]} material={mats.knob} />
          </group>
          {(
            [
              [12, 24],
              [233, 24],
              [12, 160],
              [233, 160],
            ] as [number, number][]
          ).map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[tx(x), 0.0004, tz(z)]} material={mats.screw}>
              <cylinderGeometry args={[0.0017, 0.0017, 0.0008, 12]} />
            </mesh>
          ))}
        </group>

        {/* front face: labels, two 6.35 mm phones jacks, three 3.5 mm jacks */}
        <group position={[0, FEET_H, D / 2]}>
          <mesh position={[0, FRONT_H / 2, GAP]} material={mats.frontPrint}>
            <planeGeometry args={[W, FRONT_H]} />
          </mesh>
          {[-0.0704, -0.0525].map((x) => (
            <Jack key={x} x={x} y={0.017} r={0.0058} mats={mats} />
          ))}
          {[-0.0282, -0.011, 0.0053].map((x) => (
            <Jack key={x} x={x} y={0.017} r={0.0036} mats={mats} />
          ))}
        </group>

        {/* back face (turned to face -Z): four combo inputs, four TRS outputs, USB-C and microSD */}
        <group position={[0, FEET_H, -D / 2]} rotation={[0, Math.PI, 0]}>
          {[0.0146, 0.0416, 0.0682, 0.0946].map((x) => (
            <Combo key={x} x={x} y={0.046} mats={mats} />
          ))}
          {[0.0389, 0.0565, 0.074, 0.0912].map((x) => (
            <Jack key={x} x={x} y={0.021} r={0.005} mats={mats} />
          ))}
          {[-0.071, -0.027, -0.0095].map((x) => (
            <RoundedBox key={x} args={[0.009, 0.0034, 0.002]} radius={0.0012} smoothness={2} position={[x, 0.044, 0.0006]} material={m.port} />
          ))}
          <mesh position={[-0.0495, 0.044, GAP]} material={m.port}>
            <planeGeometry args={[0.013, 0.0024]} />
          </mesh>
        </group>

        {/* sides: long grip recess low down, tuning-fork emblem toward the back */}
        {[-1, 1].map((side) => (
          <group key={side} position={[(side * W) / 2, 0, 0]} rotation={[0, (side * Math.PI) / 2, 0]}>
            <mesh position={[0, FEET_H + 0.011, GAP]} material={m.port}>
              <planeGeometry args={[0.122, 0.017]} />
            </mesh>
            <mesh position={[side * 0.069, FEET_H + 0.0445, GAP]} material={mats.emblem}>
              <planeGeometry args={[0.022, 0.022]} />
            </mesh>
          </group>
        ))}

        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * 0.1, FEET_H / 2, sz * 0.072]} material={m.rubber} receiveShadow>
              <cylinderGeometry args={[0.0075, 0.0075, FEET_H, 20]} />
            </mesh>
          )),
        )}
      </group>
    </ModelOrFallback>
  )
}
