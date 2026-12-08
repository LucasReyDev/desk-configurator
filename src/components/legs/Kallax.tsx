import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { fineNoise, variant } from '../../materials/textures'
import { Beam } from './parts'
import type { LegProps } from './parts'

/** IKEA Kallax 2x2: 77 x 77 x 39 cm, 40 mm outer frame, 15 mm dividers. */
export const KALLAX = { w: 0.77, h: 0.77, d: 0.39, frame: 0.04, divider: 0.015 }

/** White foil finish shared by both units (Kallax is sold in that finish only here). */
function useKallaxMaterial() {
  const material = useMemo(() => {
    const set = fineNoise('kallax', 127, 0.06)
    return new THREE.MeshPhysicalMaterial({
      color: '#f1f0ec',
      roughness: 0.55,
      metalness: 0,
      roughnessMap: variant(set.roughnessMap, 2, 2) ?? null,
      bumpMap: variant(set.bumpMap, 3, 3) ?? null,
      bumpScale: 0.03,
    })
  }, [])
  useEffect(
    () => () => {
      material.roughnessMap?.dispose()
      material.bumpMap?.dispose()
      material.dispose()
    },
    [material],
  )
  return material
}

/** One open 2x2 unit, cubes facing +Z, origin at the floor center. Its height follows the plate's underside. */
function KallaxUnit({ height, material }: { height: number; material: THREE.Material }) {
  const { w, d, frame: t, divider: s } = KALLAX
  const inner = height - 2 * t
  return (
    <group>
      <Beam size={[w, t, d]} position={[0, height - t / 2, 0]} material={material} radius={0.002} />
      <Beam size={[w, t, d]} position={[0, t / 2, 0]} material={material} radius={0.002} />
      {[-1, 1].map((side) => (
        <Beam key={side} size={[t, inner, d]} position={[side * (w / 2 - t / 2), height / 2, 0]} material={material} radius={0.002} />
      ))}
      <Beam size={[s, inner, d - 0.002]} position={[0, height / 2, 0]} material={material} radius={0.001} />
      <Beam size={[w - 2 * t, s, d - 0.002]} position={[0, height / 2, 0]} material={material} radius={0.001} />
    </group>
  )
}

/**
 * A Kallax under each end of the plate, turned so its 77 cm run front to back
 * (flush with the back edge) and its cubes open sideways. The inset setting
 * is how much of its 39 cm carries the plate; the rest sticks out as a
 * speaker shelf.
 */
export function KallaxLegs({ width, depth, underside, inset }: LegProps) {
  const material = useKallaxMaterial()
  const under = Math.min(KALLAX.d - 0.05, Math.max(0.05, inset))
  const z = -depth / 2 + KALLAX.w / 2
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (width / 2 - under + KALLAX.d / 2), 0, z]} rotation={[0, (side * Math.PI) / 2, 0]}>
          <KallaxUnit height={underside} material={material} />
        </group>
      ))}
    </group>
  )
}
