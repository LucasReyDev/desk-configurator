import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useSetupStore } from '../store/useSetupStore'
import { CAMERA_VIEWS, viewFor } from '../data/cameras'

export function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const request = useSetupStore((s) => s.cameraRequest)
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    const controls = ref.current
    if (!controls) return
    const { config, placements } = useSetupStore.getState()
    const [pos, target] = viewFor(request.view, config, placements)
    const fov = CAMERA_VIEWS.find((v) => v.view === request.view)?.fov ?? 40
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    // first placement is instant, later ones animate
    void controls.setLookAt(...pos, ...target, request.nonce > 0)
  }, [request, camera])

  // dev handle for scripted close-ups: window.__cam.setLookAt(...)
  useEffect(() => {
    if (import.meta.env.DEV && ref.current) (window as unknown as { __cam: CameraControls }).__cam = ref.current
  }, [])

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={0.12}
      maxDistance={7}
      smoothTime={0.35}
      dollySpeed={0.6}
      maxPolarAngle={Math.PI * 0.495}
    />
  )
}
