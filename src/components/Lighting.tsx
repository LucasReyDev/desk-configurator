import { Component, Suspense, useEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Environment } from '@react-three/drei'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import { LITE } from '../utils/quality'

/** Served with the page: the drei preset would fetch it from a CDN that office networks often block. */
const HDR = `${import.meta.env.BASE_URL}hdri/lebombo_1k.hdr`

/** A failed HDR load leaves the scene without image lighting instead of taking the whole canvas down. */
class SkipOnError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// required once so MeshStandard/Physical materials respond to RectAreaLights
RectAreaLightUniformsLib.init()

/** Studio lighting: apartment HDR plus one soft shadow-casting key light. */
export function Lighting() {
  const { envIntensity, sunIntensity, height, night } = useSetupStore(
    useShallow((s) => ({
      envIntensity: s.config.envIntensity,
      sunIntensity: s.config.sunIntensity,
      height: s.config.height,
      night: s.config.timeOfDay === 'night',
    })),
  )
  const key = useRef<THREE.DirectionalLight>(null)
  const target = useRef<THREE.Object3D>(null)

  useEffect(() => {
    if (key.current && target.current) key.current.target = target.current
  }, [])

  return (
    <>
      <SkipOnError>
        <Suspense fallback={null}>
          {/* at night the HDR fill drops: the room is lit by the lamp, the screens and the Hue bars */}
          <Environment files={HDR} environmentIntensity={envIntensity * (night ? 0.12 : 1)} />
        </Suspense>
      </SkipOnError>
      <object3D ref={target} position={[0, height, 0]} />
      <directionalLight
        ref={key}
        // by night the key becomes a faint, cool moonlight from the window side
        position={night ? [-2.8, 2.6, 0.4] : [-1.8, 3.2, 2.4]}
        intensity={night ? sunIntensity * 0.3 : sunIntensity}
        color={night ? '#9fb3ff' : '#fff4e6'}
        castShadow
        shadow-mapSize={LITE ? [1024, 1024] : [4096, 4096]}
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
      <hemisphereLight
        color={night ? '#3a4766' : '#dfe7ff'}
        groundColor={night ? '#140f0b' : '#3a2e24'}
        intensity={night ? 0.1 : 0.15}
      />
    </>
  )
}
