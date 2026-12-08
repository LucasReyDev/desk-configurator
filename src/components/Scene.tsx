import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { useSetupStore } from '../store/useSetupStore'
import { Lighting } from './Lighting'
import { Room } from './Room'
import { Decor } from './Decor'
import { Desk } from './Desk'
import { Peripherals } from './peripherals/Peripherals'
import { Dimensions } from './Dimensions'
import { CameraRig } from './CameraRig'
import { PostFX } from './PostFX'
import { SelectionGizmo } from './SelectionGizmo'
import { gizmoState } from '../store/gizmoState'

const BACKGROUND = '#cdc8bf'

function onPointerMissed() {
  // the click that ends a gizmo drag lands on no selectable mesh: keep the selection
  if (performance.now() - gizmoState.lastInteraction < 400) return
  useSetupStore.getState().select(null)
}

export function Scene() {
  return (
    <Canvas
      // PCFSoftShadowMap was folded into PCFShadowMap in three r18x: PCF now
      // blurs with shadow.radius, which is what the key light uses
      shadows={{ enabled: true, type: THREE.PCFShadowMap }}
      dpr={[1, 2]}
      camera={{ fov: 40, near: 0.03, far: 60, position: [1.7, 1.6, 1.8] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
      onPointerMissed={onPointerMissed}
    >
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 6, 16]} />
      <Lighting />
      <Room />
      <Decor />
      <Desk />
      <Peripherals />
      <Dimensions />
      <SelectionGizmo />
      <CameraRig />
      <PostFX />
    </Canvas>
  )
}
