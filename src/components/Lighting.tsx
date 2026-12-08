import { Suspense, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Environment } from '@react-three/drei'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'

// required once so MeshStandard/Physical materials respond to RectAreaLights
RectAreaLightUniformsLib.init()

/** Studio lighting: apartment HDR plus one soft shadow-casting key light. */
export function Lighting() {
  const { envIntensity, sunIntensity, height } = useSetupStore(
    useShallow((s) => ({
      envIntensity: s.config.envIntensity,
      sunIntensity: s.config.sunIntensity,
      height: s.config.height,
    })),
  )
  const key = useRef<THREE.DirectionalLight>(null)
  const target = useRef<THREE.Object3D>(null)

  useEffect(() => {
    if (key.current && target.current) key.current.target = target.current
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        <Environment preset="apartment" environmentIntensity={envIntensity} />
      </Suspense>
      <object3D ref={target} position={[0, height, 0]} />
      <directionalLight
        ref={key}
        position={[-1.8, 3.2, 2.4]}
        intensity={sunIntensity}
        color="#fff4e6"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-radius={5}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={1.6}
        shadow-camera-bottom={-1.6}
        shadow-camera-near={0.5}
        shadow-camera-far={8}
      />
      {/* faint cool fill from the camera side */}
      <hemisphereLight args={['#dfe7ff', '#3a2e24', 0.15]} />
    </>
  )
}
