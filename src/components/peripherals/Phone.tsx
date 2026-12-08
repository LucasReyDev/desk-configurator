import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { PERIPHERALS } from '../../data/catalog'
import { getMaterials } from '../../materials/common'
import { useSetupStore } from '../../store/useSetupStore'
import { ModelOrFallback } from './ModelOrFallback'

const { w: W, d: D, h: H } = PERIPHERALS.iphone.size

/** The scanned model stands upright with its screen toward -Z: lay it flat, screen up, top away from the user. */
const LAY_FLAT: [number, number, number] = [Math.PI / 2, 0, Math.PI]

/**
 * The model's display is a wallpaper mesh under a nearly clear glass. Off, it
 * becomes deep glossy black (an OLED at rest); on, its wallpaper glows. The
 * shared GLB material is never mutated: the clone gets its own copy.
 */
function screenCustomizer(on: boolean) {
  return (root: THREE.Object3D) => {
    const made: THREE.Material[] = []
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material as THREE.MeshStandardMaterial
      // the model's cover glass is a grey metallic veil at 11% opacity: it
      // washes the screen out to a see-through brown, so it goes
      if (src?.name === 'Screen_Glass') {
        mesh.visible = false
        return
      }
      if (src?.name !== 'Wallpaper') return
      let mat: THREE.MeshStandardMaterial
      if (on) {
        mat = src.clone()
        mat.emissiveMap = src.map
        mat.emissive = new THREE.Color('#ffffff')
        mat.emissiveIntensity = 0.9
        mat.toneMapped = false
      } else {
        // black glass: a dim, sharp reflection on a near-black base
        mat = new THREE.MeshPhysicalMaterial({
          color: '#010102',
          roughness: 0.1,
          metalness: 0,
          clearcoat: 0.5,
          clearcoatRoughness: 0.05,
          envMapIntensity: 0.35,
        })
      }
      // the wallpaper sits a hair under the cover glass: win the depth test
      mat.polygonOffset = true
      mat.polygonOffsetFactor = -1
      mat.polygonOffsetUnits = -1
      mesh.material = mat
      made.push(mat)
    })
    return () => made.forEach((m) => m.dispose())
  }
}

/** iPhone 13 Pro in Graphite, lying flat. Origin at the bottom center. */
export function Phone() {
  const on = useSetupStore((s) => s.config.phoneScreenOn)
  const m = getMaterials()
  return (
    <ModelOrFallback
      name="iphone-13-pro"
      size={PERIPHERALS.iphone.size}
      rotation={LAY_FLAT}
      customize={screenCustomizer(on)}
      variant={on ? 'on' : 'off'}
    >
      <group>
        <RoundedBox args={[W, H, D]} radius={0.003} smoothness={3} position={[0, H / 2, 0]} material={m.graphite} castShadow receiveShadow />
        <mesh position={[0, H + 0.0008, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.glossBlack}>
          <planeGeometry args={[W - 0.004, D - 0.004]} />
        </mesh>
      </group>
    </ModelOrFallback>
  )
}
