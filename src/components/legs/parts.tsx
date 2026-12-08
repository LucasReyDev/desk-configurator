import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import type { LegMaterials } from '../../materials/legMaterials'

/** A box running from p0 to p1 in the YZ plane (x fixed), long axis on local Y. */
export function Strut({
  x,
  from,
  to,
  section,
  material,
}: {
  x: number
  from: [number, number]
  to: [number, number]
  section: [number, number]
  material: THREE.Material
}) {
  const [z0, y0] = from
  const [z1, y1] = to
  const dz = z1 - z0
  const dy = y1 - y0
  const len = Math.hypot(dz, dy)
  const angle = Math.atan2(dz, dy)
  return (
    <RoundedBox
      args={[section[0], len, section[1]]}
      radius={Math.min(section[0], section[1]) * 0.2}
      smoothness={2}
      position={[x, (y0 + y1) / 2, (z0 + z1) / 2]}
      rotation={[angle, 0, 0]}
      material={material}
      castShadow
      receiveShadow
    />
  )
}

export function Beam({
  size,
  position,
  material,
  radius = 0.004,
}: {
  size: [number, number, number]
  position: [number, number, number]
  material: THREE.Material
  radius?: number
}) {
  return (
    <RoundedBox
      args={size}
      radius={Math.min(radius, ...size.map((s) => s / 2.1))}
      smoothness={2}
      position={position}
      material={material}
      castShadow
      receiveShadow
    />
  )
}

export interface LegProps {
  width: number
  depth: number
  underside: number
  inset: number
  mats: LegMaterials
}
