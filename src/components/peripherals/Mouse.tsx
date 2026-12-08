import { useMemo } from 'react'
import * as THREE from 'three'
import { PERIPHERALS } from '../../data/catalog'
import { getMaterials } from '../../materials/common'
import { ModelOrFallback } from './ModelOrFallback'

const { w: W, d: L, h: H } = PERIPHERALS.mouse.size

/**
 * Ergonomic shell: a half ellipsoid sculpted so the thumb side (left) stands
 * taller than the pinky side and the hump sits toward the palm.
 */
function useShellGeometry() {
  return useMemo(() => {
    const g = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      const z = p.getZ(i)
      const tilt = 1 - 0.32 * x // x = +1 is the right (pinky) side
      const palm = 1 + 0.12 * z // z = -1 is the button end (away from the user), a bit lower
      p.setXYZ(i, (x * W) / 2, y * H * tilt * palm, (z * L) / 2)
    }
    g.computeVertexNormals()
    return g
  }, [])
}

export function Mouse() {
  const m = getMaterials()
  const shell = useShellGeometry()
  return (
    <ModelOrFallback name="logitech-g502-x" size={PERIPHERALS.mouse.size}>
      <group>
        <mesh geometry={shell} material={m.graphite} position={[0, 0.003, 0]} castShadow receiveShadow />
        {/* base skirt */}
        <mesh position={[0, 0.0015, 0]} scale={[W / 2, 1, L / 2]} material={m.blackMatte} receiveShadow>
          <cylinderGeometry args={[1, 1, 0.003, 64]} />
        </mesh>
        {/* button split and scroll wheel */}
        <mesh position={[-0.004, H * 0.88, -0.026]} rotation={[0.35, 0, 0.08]} material={m.port}>
          <boxGeometry args={[0.0012, 0.004, 0.05]} />
        </mesh>
        <mesh position={[-0.004, H * 0.8, -0.03]} rotation={[0, 0, Math.PI / 2]} material={m.rubber}>
          <cylinderGeometry args={[0.0085, 0.0085, 0.006, 32]} />
        </mesh>
        {/* thumb rest */}
        <mesh position={[-W / 2 + 0.002, 0.011, -0.004]} scale={[0.012, 0.004, 0.034]} material={m.softTouch} castShadow>
          <sphereGeometry args={[1, 24, 12]} />
        </mesh>
      </group>
    </ModelOrFallback>
  )
}
