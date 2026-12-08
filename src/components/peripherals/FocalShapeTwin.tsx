import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { SPEAKER_SIZE } from '../../data/catalog'
import { TWEETER_HEIGHT } from '../../utils/listening'
import { getMaterials } from '../../materials/common'
import { fineNoise, variant, wood } from '../../materials/textures'
import { canvasTexture, decalMaterial, roundRect } from '../../materials/decals'
import { ModelOrFallback } from './ModelOrFallback'

/*
 * Focal Shape Twin, modelled from Focal's product photos (478 x 211 x 279 mm
 * with feet). One bent sheet of grey oak makes the front and the top; the
 * sides and back are black textured paint. Front: two 5" flax woofers in
 * six-screw frames around a 1" inverted-dome tweeter on an oval plate.
 * Each side carries a 21 cm passive radiator; the back is the brushed
 * amplifier plate.
 */

const { w: SW, h: SH, d: SD } = SPEAKER_SIZE
const FEET_H = 0.006
/** Front sheet and top board thickness, and the outer radius of the bend between them. */
const TF = 0.016
const TT = 0.014
const BEND_R = 0.04
/** The top board runs this far past the back panel. */
const OVERHANG = 0.006
const Z_FRONT = SD / 2
const Z_BACK = -SD / 2 + OVERHANG

/** Driver centers from the floor, measured on the front photo. */
const WOOFER_Y = [SH * 0.724, SH * 0.239]
const TWEETER_Y = TWEETER_HEIGHT
const WOOFER_CUT = 0.066
const TWEETER_CUT = 0.02
/** Passive radiators: center height, distance behind the front face. */
const RADIATOR_Y = SH * 0.49
const RADIATOR_Z = Z_FRONT - 0.147

const GAP = 0.0008

/** Lathe around the driver axis (+Z); points run from the rim inward so faces point out. */
function revolve(points: [number, number][], segments = 64) {
  const g = new THREE.LatheGeometry(
    points.map(([r, z]) => new THREE.Vector2(r, z)),
    segments,
  )
  g.rotateX(Math.PI / 2)
  return g
}

function buildParts() {
  // front sheet: full width, floor to the start of the bend, with the driver cut-outs
  const panelH = SH - BEND_R - FEET_H
  const front = new THREE.Shape()
  front.moveTo(-SW / 2, 0)
  front.lineTo(SW / 2, 0)
  front.lineTo(SW / 2, panelH)
  front.lineTo(-SW / 2, panelH)
  front.closePath()
  const cut = (y: number, r: number) => {
    const p = new THREE.Path()
    p.absarc(0, y - FEET_H, r, 0, Math.PI * 2, true)
    return p
  }
  front.holes.push(...WOOFER_Y.map((y) => cut(y, WOOFER_CUT)), cut(TWEETER_Y, TWEETER_CUT))
  const frontSheet = new THREE.ExtrudeGeometry(front, { depth: TF, bevelEnabled: false, curveSegments: 48 })
  frontSheet.translate(0, FEET_H, Z_FRONT - TF)

  // bend and top board: a (z, y) profile extruded across the width
  const zc = Z_FRONT - BEND_R
  const yc = SH - BEND_R
  const top = new THREE.Shape()
  top.moveTo(Z_FRONT, yc)
  top.absarc(zc, yc, BEND_R, 0, Math.PI / 2, false)
  top.lineTo(-SD / 2, SH)
  top.lineTo(-SD / 2, SH - TT)
  top.lineTo(zc, SH - TT)
  top.absellipse(zc, yc, BEND_R - TF, BEND_R - TT, Math.PI / 2, 0, true, 0)
  top.closePath()
  const topBoard = new THREE.ExtrudeGeometry(top, { depth: SW, bevelEnabled: false, curveSegments: 24 })
  // shape x is world z; the extrusion runs along world x after this turn
  topBoard.rotateY(-Math.PI / 2)
  topBoard.translate(SW / 2, 0, 0)

  // woofer: six-screw frame, rubber roll, flax cone, phase plug
  const wooferFrame = revolve([
    [0.08, 0],
    [0.0796, 0.0028],
    [0.0775, 0.0034],
    [0.0645, 0.0034],
    [0.0625, 0.0012],
    [0.0615, -0.003],
  ])
  const conePts: [number, number][] = []
  for (let i = 0; i <= 16; i++) {
    const t = 1 - i / 16
    conePts.push([0.019 + t * 0.031, -0.004 - 0.016 * (1 - t) ** 1.25])
  }
  const cone = revolve(conePts)
  const plugPts: [number, number][] = []
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2)
    plugPts.push([0.0175 * Math.cos(a), -0.02 + 0.0135 * Math.sin(a)])
  }
  const phasePlug = revolve(plugPts, 48)

  // tweeter: oval plate with a round recess, inverted dome
  const plateShape = new THREE.Shape()
  plateShape.absellipse(0, 0, 0.049, 0.028, 0, Math.PI * 2, false, 0)
  const recess = new THREE.Path()
  recess.absarc(0, 0, 0.0185, 0, Math.PI * 2, true)
  plateShape.holes.push(recess)
  const tweeterPlate = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.003,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.0015,
    bevelSegments: 3,
    curveSegments: 48,
  })
  const waveguide = revolve([
    [0.0186, 0.003],
    [0.0175, -0.001],
    [0.0145, -0.004],
  ])
  const domePts: [number, number][] = []
  for (let i = 0; i <= 10; i++) {
    const a = (1 - i / 10) * (Math.PI / 2)
    domePts.push([0.0128 * Math.sin(a), -0.004 - 0.004 * Math.cos(a)])
  }
  const dome = revolve(domePts, 48)

  // passive radiator: flat frame, deep roll, flat diaphragm
  const radiatorFrame = revolve([
    [0.105, 0],
    [0.1045, 0.0025],
    [0.1025, 0.003],
    [0.0905, 0.003],
    [0.0895, 0.0008],
  ])

  return { frontSheet, topBoard, wooferFrame, cone, phasePlug, tweeterPlate, waveguide, dome, radiatorFrame }
}

function buildMaterials() {
  const oak = wood('greyOak', 131, { light: '#57534e', dark: '#3e3b37', pore: '#272523' })
  const fine = fineNoise('crinkle', 141, 0.35)
  // shape UVs are in meters and the oak tile is 25 cm x 1 m: a denser repeat gives oak's finer figure
  const oakMat = (rotation: number) =>
    new THREE.MeshPhysicalMaterial({
      map: variant(oak.map, 7, 1.6, rotation) ?? null,
      roughnessMap: variant(oak.roughnessMap, 7, 1.6, rotation) ?? null,
      bumpMap: variant(oak.bumpMap, 7, 1.6, rotation) ?? null,
      bumpScale: 0.35,
      roughness: 0.62,
      clearcoat: 0.12,
      clearcoatRoughness: 0.5,
    })
  const badge = canvasTexture('focal-badge', 256, 80, (ctx, w, h) => {
    ctx.fillStyle = '#0d0d0e'
    roundRect(ctx, 2, 2, w - 4, h - 4, 10)
    ctx.fill()
    ctx.strokeStyle = 'rgba(235,235,235,0.75)'
    ctx.lineWidth = 3
    roundRect(ctx, 8, 8, w - 16, h - 16, 7)
    ctx.stroke()
    ctx.fillStyle = '#f2f2f2'
    ctx.font = '600 44px Helvetica, Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.letterSpacing = '6px'
    ctx.fillText('FOCAL', w / 2 + 3, h / 2 + 2)
  })
  const rearLabel = canvasTexture('focal-rear', 256, 128, (ctx, w) => {
    ctx.fillStyle = 'rgba(225,225,225,0.85)'
    ctx.textAlign = 'center'
    ctx.font = '700 34px Helvetica, Arial, sans-serif'
    ctx.letterSpacing = '4px'
    ctx.fillText('FOCAL', w / 2, 44)
    ctx.letterSpacing = '1px'
    ctx.font = '600 15px Helvetica, Arial, sans-serif'
    ctx.fillText('SHAPE TWIN', w / 2, 78)
    ctx.font = '500 11px Helvetica, Arial, sans-serif'
    ctx.fillText('PROFESSIONAL MONITORING SYSTEM', w / 2, 98)
  })
  return {
    oakFront: oakMat(0),
    // the top board's side-wall UVs run the grain across the width
    oakTop: oakMat(Math.PI / 2),
    crinkle: new THREE.MeshPhysicalMaterial({
      color: '#1e1e20',
      roughness: 0.88,
      metalness: 0.05,
      bumpMap: variant(fine.bumpMap, 10, 10) ?? null,
      bumpScale: 0.5,
    }),
    frame: new THREE.MeshPhysicalMaterial({ color: '#131314', roughness: 0.55, metalness: 0.1 }),
    roll: new THREE.MeshPhysicalMaterial({ color: '#2e2e30', roughness: 0.7, metalness: 0 }),
    diaphragm: new THREE.MeshPhysicalMaterial({ color: '#28282a', roughness: 0.6, metalness: 0.1, clearcoat: 0.2 }),
    plug: new THREE.MeshPhysicalMaterial({ color: '#2a2b2e', roughness: 0.4, metalness: 0.3 }),
    screw: new THREE.MeshPhysicalMaterial({ color: '#1a1a1b', roughness: 0.35, metalness: 0.8 }),
    ampPlate: new THREE.MeshPhysicalMaterial({
      color: '#2e2f32',
      metalness: 0.6,
      roughness: 0.5,
      anisotropy: 0.6,
    }),
    badge: decalMaterial(badge, 0.4),
    rearLabel: decalMaterial(rearLabel, 0.5),
  }
}

let shared: { parts: ReturnType<typeof buildParts>; mats: ReturnType<typeof buildMaterials> } | null = null
/** Geometry and materials shared by both speakers, built once for the session. */
function focal() {
  if (!shared) shared = { parts: buildParts(), mats: buildMaterials() }
  return shared
}

/** Small screw heads on a circle, in the XY plane of the parent (facing +Z). */
function ScrewRing({ radius, count, z, start = 0 }: { radius: number; count: number; z: number; start?: number }) {
  const { mats } = focal()
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const a = start + (i / count) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * radius, Math.sin(a) * radius, z]} rotation={[Math.PI / 2, 0, 0]} material={mats.screw}>
            <cylinderGeometry args={[0.0022, 0.0024, 0.0016, 12]} />
          </mesh>
        )
      })}
    </>
  )
}

/** Origin on the front face at the driver center. */
function Woofer({ y }: { y: number }) {
  const { parts, mats } = focal()
  const m = getMaterials()
  return (
    <group position={[0, y, Z_FRONT]}>
      <mesh position={[0, 0, -TF + GAP]} material={m.port}>
        <circleGeometry args={[WOOFER_CUT + 0.002, 48]} />
      </mesh>
      <mesh geometry={parts.wooferFrame} material={mats.frame} castShadow />
      <ScrewRing radius={0.0722} count={6} z={0.0042} />
      <mesh position={[0, 0, -0.0035]} material={mats.roll}>
        <torusGeometry args={[0.0555, 0.0055, 16, 64]} />
      </mesh>
      <mesh geometry={parts.cone} material={m.flax} />
      <mesh geometry={parts.phasePlug} material={mats.plug} />
    </group>
  )
}

function Tweeter() {
  const { parts, mats } = focal()
  const m = getMaterials()
  return (
    <group position={[0, TWEETER_Y, Z_FRONT]}>
      <mesh position={[0, 0, -TF + GAP]} material={m.port}>
        <circleGeometry args={[TWEETER_CUT + 0.002, 48]} />
      </mesh>
      <mesh geometry={parts.tweeterPlate} position={[0, 0, 0.0012]} material={mats.frame} castShadow />
      <mesh geometry={parts.waveguide} material={mats.plug} />
      <mesh position={[0, 0, -0.0042]} material={mats.roll}>
        <ringGeometry args={[0.0126, 0.0146, 48]} />
      </mesh>
      <mesh geometry={parts.dome} material={m.tweeter} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.0385, 0, 0.0062]} rotation={[Math.PI / 2, 0, 0]} material={mats.screw}>
          <cylinderGeometry args={[0.0019, 0.0021, 0.0012, 12]} />
        </mesh>
      ))}
    </group>
  )
}

/** Passive radiator on one side wall; origin on the wall, facing out (+Z before the turn). */
function Radiator({ side }: { side: 1 | -1 }) {
  const { parts, mats } = focal()
  return (
    <group position={[(side * SW) / 2, RADIATOR_Y, RADIATOR_Z]} rotation={[0, (side * Math.PI) / 2, 0]}>
      <mesh geometry={parts.radiatorFrame} material={mats.frame} castShadow />
      <ScrewRing radius={0.0975} count={6} z={0.0036} start={Math.PI / 6} />
      <mesh position={[0, 0, 0.001]} material={mats.roll}>
        <torusGeometry args={[0.0785, 0.0105, 20, 72]} />
      </mesh>
      <mesh position={[0, 0, 0.0045]} material={mats.diaphragm}>
        <circleGeometry args={[0.069, 64]} />
      </mesh>
    </group>
  )
}

/** Brushed amplifier plate on the back: inputs, settings knobs, power switch, mains socket. */
function RearPanel() {
  const { mats } = focal()
  const m = getMaterials()
  const plateH = 0.4
  const plateW = 0.168
  const y0 = FEET_H + 0.04 + plateH / 2
  const z = Z_BACK - 0.0015
  const screws: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const yy = -plateH / 2 + 0.012 + (i * (plateH - 0.024)) / 5
    screws.push([-plateW / 2 + 0.007, yy], [plateW / 2 - 0.007, yy])
  }
  return (
    <group position={[0, y0, z]} rotation={[0, Math.PI, 0]}>
      <mesh material={mats.ampPlate} receiveShadow>
        <boxGeometry args={[plateW, plateH, 0.003]} />
      </mesh>
      {screws.map(([x, yy]) => (
        <mesh key={`${x}${yy}`} position={[x, yy, 0.0018]} rotation={[Math.PI / 2, 0, 0]} material={mats.screw}>
          <cylinderGeometry args={[0.0025, 0.0025, 0.0012, 12]} />
        </mesh>
      ))}
      {/* XLR input, top left */}
      <group position={[-0.058, plateH / 2 - 0.035, 0.0015]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={m.silverAlu}>
          <cylinderGeometry args={[0.0115, 0.0115, 0.004, 32]} />
        </mesh>
        <mesh position={[0, 0, 0.0021]} material={m.port}>
          <circleGeometry args={[0.0088, 32]} />
        </mesh>
      </group>
      {/* settings knobs: one in the input row, three below */}
      {(
        [
          [0.0, plateH / 2 - 0.035],
          [-0.042, plateH / 2 - 0.075],
          [0.0, plateH / 2 - 0.075],
          [0.042, plateH / 2 - 0.075],
        ] as [number, number][]
      ).map(([x, yy]) => (
        <mesh key={`${x}${yy}`} position={[x, yy, 0.007]} rotation={[Math.PI / 2, 0, 0]} material={mats.frame} castShadow>
          <cylinderGeometry args={[0.0075, 0.0085, 0.011, 24]} />
        </mesh>
      ))}
      {/* power rocker */}
      <RoundedBox args={[0.011, 0.016, 0.006]} radius={0.0015} smoothness={2} position={[0.058, plateH / 2 - 0.035, 0.003]} material={mats.frame} />
      <mesh position={[0, 0.03, 0.0016]} material={mats.rearLabel}>
        <planeGeometry args={[0.07, 0.035]} />
      </mesh>
      {/* IEC mains socket, bottom right */}
      <RoundedBox args={[0.03, 0.022, 0.006]} radius={0.002} smoothness={2} position={[0.03, -plateH / 2 + 0.03, 0.002]} material={m.port} />
    </group>
  )
}

/** Focal Shape Twin standing upright; origin at the floor under its center, front facing +Z. */
export function FocalShapeTwin() {
  const { parts, mats } = focal()
  const m = getMaterials()
  return (
    <ModelOrFallback name="focal-shape-twin" size={{ w: SW, d: SD, h: SH }}>
      <group>
        {/* black textured shell (sides and back) behind the oak sheet */}
        <mesh
          position={[0, (FEET_H + SH - TT) / 2, (Z_BACK + Z_FRONT - TF) / 2]}
          material={mats.crinkle}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[SW - 0.0004, SH - TT - FEET_H, Z_FRONT - TF - Z_BACK]} />
        </mesh>
        <mesh geometry={parts.frontSheet} material={mats.oakFront} castShadow receiveShadow />
        <mesh geometry={parts.topBoard} material={mats.oakTop} castShadow receiveShadow />
        {WOOFER_Y.map((y) => (
          <Woofer key={y} y={y} />
        ))}
        <Tweeter />
        <Radiator side={1} />
        <Radiator side={-1} />
        <RearPanel />
        {/* FOCAL badge and power LED at the foot of the front */}
        <mesh position={[0, FEET_H + 0.0105, Z_FRONT + 0.0006]} material={mats.badge}>
          <planeGeometry args={[0.036, 0.0113]} />
        </mesh>
        <mesh position={[0.082, FEET_H + 0.0105, Z_FRONT + 0.0004]} material={m.glossBlack}>
          <circleGeometry args={[0.0014, 16]} />
        </mesh>
        {/* Focal emblem on the top */}
        <mesh position={[0, SH + 0.0004, Z_FRONT - 0.1]} rotation={[-Math.PI / 2, 0, 0]} material={m.darkAlu}>
          <circleGeometry args={[0.0085, 32]} />
        </mesh>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * 0.08, FEET_H / 2, sz * 0.105]} material={m.rubber} receiveShadow>
              <cylinderGeometry args={[0.011, 0.012, FEET_H, 20]} />
            </mesh>
          )),
        )}
      </group>
    </ModelOrFallback>
  )
}
