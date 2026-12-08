import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { PERIPHERALS } from '../../data/catalog'
import { getMaterials } from '../../materials/common'
import { ModelOrFallback } from './ModelOrFallback'
import { NuphyNode75 } from './NuphyNode75'
import { useSetupStore } from '../../store/useSetupStore'

const { w: W, d: D, h: H } = PERIPHERALS.keyboard.size
const U = 0.019
const CASE_H = 0.021
const CAP_H = 0.0095
/** Plate clearance over the case top: stays clear of z-fighting and below the cap bottoms (H - CAP_H). */
const PLATE_GAP = 0.0009

type Tone = 'L' | 'D' | 'A' | 'gap'
type KeyDef = [width: number, tone: Tone]

const k = (n: number, tone: Tone, width = 1): KeyDef[] => Array.from({ length: n }, () => [width, tone] as KeyDef)

/** 75% layout, 16 units wide: light alphas, dark modifiers, orange accents. */
const ROWS: KeyDef[][] = [
  [[1, 'A'], [0.25, 'gap'], ...k(4, 'D'), [0.25, 'gap'], ...k(4, 'L'), [0.25, 'gap'], ...k(4, 'D'), [0.25, 'gap'], [1, 'D'], [1, 'D']],
  [...k(13, 'L'), [2, 'D'], [1, 'D']],
  [[1.5, 'D'], ...k(12, 'L'), [1.5, 'D'], [1, 'D']],
  [[1.75, 'D'], ...k(11, 'L'), [2.25, 'A'], [1, 'D']],
  [[2.25, 'D'], ...k(10, 'L'), [1.75, 'D'], [1, 'D'], [1, 'D']],
  [[1.25, 'D'], [1.25, 'D'], [1.25, 'D'], [6.25, 'L'], [1, 'D'], [1, 'D'], [1, 'D'], [1, 'D'], [1, 'D'], [1, 'D']],
]

const capGeometries = new Map<number, THREE.BufferGeometry>()
function capGeometry(units: number) {
  let g = capGeometries.get(units)
  if (!g) {
    g = new RoundedBoxGeometry(units * U - 0.0018, CAP_H, U - 0.0018, 2, 0.0022)
    capGeometries.set(units, g)
  }
  return g
}

/** The keyboard picked in the config. */
export function Keyboard() {
  const model = useSetupStore((s) => s.config.keyboardModel)
  if (model === 'node75White') return <NuphyNode75 variant="white" />
  if (model === 'node75Gray') return <NuphyNode75 variant="gray" />
  return <KeychronK8 />
}

function KeychronK8() {
  const m = getMaterials()
  const caps = useMemo(() => {
    const out: { units: number; tone: Tone; x: number; z: number }[] = []
    const startX = -(16 * U) / 2
    ROWS.forEach((row, r) => {
      let x = startX
      // F-row sits a little further back with a small gap before the number row
      const z = -D / 2 + 0.0115 + U / 2 + r * U + (r > 0 ? 0.004 : 0)
      for (const [units, tone] of row) {
        if (tone !== 'gap') out.push({ units, tone, x: x + (units * U) / 2, z })
        x += units * U
      }
    })
    return out
  }, [])
  const toneMat = { L: m.keyLight, D: m.keyDark, A: m.keyAccent, gap: m.keyDark }
  // Local clone so the thin plate overlay can take a polygon offset without touching the shared material
  const plateMat = useMemo(() => {
    const mat = m.blackMatte.clone()
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [m])
  useEffect(() => () => plateMat.dispose(), [plateMat])

  return (
    <ModelOrFallback name="keychron-k8" size={PERIPHERALS.keyboard.size}>
      <group>
        {/* machined aluminium case with a recessed plate */}
        <RoundedBox args={[W, CASE_H, D]} radius={0.004} smoothness={3} position={[0, CASE_H / 2, 0]} material={m.darkAlu} castShadow receiveShadow />
        <mesh position={[0, CASE_H + PLATE_GAP, 0.001]} rotation={[-Math.PI / 2, 0, 0]} material={plateMat}>
          <planeGeometry args={[16 * U + 0.002, D - 0.016]} />
        </mesh>
        {caps.map((c, i) => (
          <mesh
            key={i}
            geometry={capGeometry(c.units)}
            material={toneMat[c.tone]}
            position={[c.x, H - CAP_H / 2, c.z]}
            receiveShadow
          />
        ))}
        {/* rubber feet */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (W / 2 - 0.02), 0.0005, 0]} material={m.rubber}>
            <boxGeometry args={[0.02, 0.001, D - 0.03]} />
          </mesh>
        ))}
      </group>
    </ModelOrFallback>
  )
}
