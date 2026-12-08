import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { useSetupStore } from '../../store/useSetupStore'
import { PERIPHERALS } from '../../data/catalog'
import type { PeripheralId } from '../../data/catalog'
import { reflectionMask } from '../../store/reflectionMask'
import { objectRegistry } from '../../store/objectRegistry'

/**
 * Wraps a movable item: click selects it, the root-level SelectionGizmo then
 * drives the registered group. Children are modeled with their origin at the
 * bottom center of the item. Plate items must be rendered inside the
 * plate-local group (y = 0 is the plate top); floor items in world space.
 */
export function Movable({ id, children }: { id: PeripheralId; children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const placement = useSetupStore((s) => s.placements[id])
  const select = useSetupStore((s) => s.select)

  useEffect(() => {
    const obj = group.current
    if (!obj) return
    objectRegistry.set(id, obj)
    // tall items reflect convincingly; small plate items would smear in the cube map
    const masked = PERIPHERALS[id].surface === 'plate' && id !== 'monitor'
    if (masked) reflectionMask.add(obj)
    return () => {
      if (objectRegistry.get(id) === obj) objectRegistry.delete(id)
      reflectionMask.delete(obj)
    }
  }, [id, placement.visible])

  if (!placement.visible) return null

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 3) return
    select(id)
  }

  return (
    <group
      ref={group}
      name={`movable:${id}`}
      position={[placement.x, 0, placement.z]}
      rotation={[0, placement.rotY, 0]}
      onClick={onClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      {children}
    </group>
  )
}
