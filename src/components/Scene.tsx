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
import { RenderOnChange } from './RenderOnChange'
import { LITE } from '../utils/quality'

const BACKGROUND = { day: '#cdc8bf', night: '#14161d' }

/** Background and fog behind the room, darker at night. */
function Atmosphere() {
  const color = BACKGROUND[useSetupStore((st) => st.config.timeOfDay)]
  return (
    <>
      <color attach="background" args={[color]} />
      <fog attach="fog" args={[color, 6, 16]} />
    </>
  )
}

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
      dpr={LITE ? 1 : [1, 2]}
      // nothing animates on its own: render only when something changes (see RenderOnChange)
      frameloop="demand"
      camera={{ fov: 40, near: 0.03, far: 60, position: [1.7, 1.6, 1.8] }}
      gl={{ antialias: !LITE, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
      onPointerMissed={onPointerMissed}
    >
      <Atmosphere />
      <RenderOnChange />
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
