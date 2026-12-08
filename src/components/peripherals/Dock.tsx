import { useEffect, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { useSetupStore } from '../../store/useSetupStore'
import { ModelOrFallback } from './ModelOrFallback'

const { w: W, d: D, h: H } = PERIPHERALS.dock.size
const RIBS = 14
/** Rubber base pad thickness in the upright pose. */
const PAD = 0.001
/**
 * Flat pose: gap between the bottom fin tips and the desk. The fins are shortened
 * by the same amount (half per side) so the whole envelope stays 40 mm tall.
 */
const FIN_LIFT = 0.001
const FIN_T = 0.0024
const FOOT_R = 0.0025
const FOOT_H = 0.004

/**
 * CalDigit TS3 Plus with vertical aluminium fins on both large faces. Built in
 * its upright frame; the flat pose rolls it 90 degrees about Z so the fins run
 * across the top and bottom and the port panel still faces +Z.
 */
export function Dock() {
  const m = getMaterials()
  const flat = useSetupStore((s) => s.config.dockOrientation === 'flat')
  const led = useMemo(() => {
    const mat = emissiveMaterial(null, '#ffffff', 2)
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [])
  // own copy so the polygon offset does not leak to other devices' ports
  const port = useMemo(() => {
    const mat = m.port.clone()
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [m.port])
  useEffect(() => () => led.dispose(), [led])
  useEffect(() => () => port.dispose(), [port])

  const ribPitch = (D - 0.016) / (RIBS - 1)
  // upright: the body sits on the rubber pad; flat: the pad is dropped and the body spans the full height
  const base = flat ? 0 : PAD
  // flat: fins trimmed on their outer edge only, inner edge stays buried in the body
  const finT = flat ? FIN_T - FIN_LIFT / 2 : FIN_T
  const finX = W / 2 - (flat ? FIN_LIFT / 2 : 0) - finT / 2

  const body = (
    <group>
      <RoundedBox
        args={[W - 0.003, H - base, D]}
        radius={0.005}
        smoothness={3}
        position={[0, (H + base) / 2, 0]}
        material={m.silverAlu}
        castShadow
        receiveShadow
      />
      {[-1, 1].map((side) =>
        Array.from({ length: RIBS }, (_, i) => (
          <mesh
            key={`${side}-${i}`}
            position={[side * finX, H / 2, -D / 2 + 0.008 + i * ribPitch]}
            material={m.silverAlu}
            castShadow
          >
            <boxGeometry args={[finT, H - 0.014, 0.0026]} />
          </mesh>
        )),
      )}
      {/* port inserts: 1.6 mm deep, embedded 0.5 mm, front faces 1.1 mm proud of the panel */}
      <group position={[0, 0, D / 2 + 0.0003]}>
        {[0.105, 0.088].map((y) => (
          <mesh key={y} position={[0, y, 0]} material={port}>
            <boxGeometry args={[0.013, 0.0055, 0.0016]} />
          </mesh>
        ))}
        <mesh position={[0, 0.072, 0]} material={port}>
          <boxGeometry args={[0.009, 0.0032, 0.0016]} />
        </mesh>
        <mesh position={[0, 0.056, 0]} material={port}>
          <boxGeometry args={[0.0245, 0.0022, 0.0016]} />
        </mesh>
        {[0.038, 0.026].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={port}>
            <cylinderGeometry args={[0.0028, 0.0028, 0.0016, 20]} />
          </mesh>
        ))}
        <mesh position={[0, 0.122, 0]} material={led}>
          <boxGeometry args={[0.004, 0.0012, 0.0016]} />
        </mesh>
      </group>
      {!flat && (
        <mesh position={[0, (PAD + 0.0002) / 2, 0]} material={m.rubber} receiveShadow>
          <boxGeometry args={[W - 0.006, PAD + 0.0002, D - 0.006]} />
        </mesh>
      )}
    </group>
  )

  if (!flat) {
    return (
      <ModelOrFallback name="caldigit-ts3-plus" size={PERIPHERALS.dock.size}>
        {body}
      </ModelOrFallback>
    )
  }

  // A GLB is authored upright (Y-up, facing +Z), so it goes inside the rolled
  // group with the upright size: it then lies flat exactly like the procedural body.
  return (
    <group>
      {/* local (x, y, z) maps to (-y, x, z): centered on X, upright width spans y = 0..W */}
      <group position={[H / 2, W / 2, 0]} rotation={[0, 0, Math.PI / 2]}>
        <ModelOrFallback name="caldigit-ts3-plus" size={PERIPHERALS.dock.size}>
          {/* local +X is world up: trimmed fins span y = FIN_LIFT..W */}
          <group position={[FIN_LIFT / 2, 0, 0]}>{body}</group>
        </ModelOrFallback>
      </group>
      {/* four feet in the fin-free end strips, tops buried in the body */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * (H / 2 - 0.0045), FOOT_H / 2, sz * (D / 2 - 0.016)]}
            material={m.rubber}
            castShadow
          >
            <cylinderGeometry args={[FOOT_R, FOOT_R, FOOT_H, 16]} />
          </mesh>
        )),
      )}
    </group>
  )
}
