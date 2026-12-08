import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import { isMetallicTop, useTopMaterial } from '../materials/deskMaterials'
import { Legs } from './Legs'
import { DeskGrid } from './DeskGrid'
import { reflectionMask } from '../store/reflectionMask'

/**
 * Realtime reflections for metallic plates: a cube camera renders the scene
 * from just above the plate and its cube map replaces the static HDR on the
 * plate material, so the Hue glow on the wall and the screens show up in it.
 */
function PlateReflection({
  material,
  plate,
  y,
}: {
  material: THREE.MeshPhysicalMaterial
  plate: RefObject<THREE.Mesh | null>
  y: number
}) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const { target, camera } = useMemo(() => {
    // no mipmaps: the renderer prefilters the cube into a PMREM for roughness
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType })
    const cam = new THREE.CubeCamera(0.02, 30, rt)
    return { target: rt, camera: cam }
  }, [])
  const frame = useRef(0)

  useEffect(() => {
    material.envMap = target.texture
    material.envMapIntensity = 1.15
    material.needsUpdate = true
    return () => {
      material.envMap = null
      material.envMapIntensity = 1
      material.needsUpdate = true
    }
  }, [material, target])

  useEffect(() => () => target.dispose(), [target])

  useFrame(() => {
    // refresh every other frame: plenty for dragging peripherals around
    frame.current = (frame.current + 1) % 2
    if (frame.current !== 0 || !plate.current) return
    camera.position.set(0, y + 0.18, 0.1)
    camera.updateMatrixWorld()
    const autoShadow = gl.shadowMap.autoUpdate
    gl.shadowMap.autoUpdate = false
    plate.current.visible = false
    for (const o of reflectionMask) o.visible = false
    camera.update(gl, scene)
    // without this the renderer keeps the PMREM built from the first capture,
    // and moved objects leave a frozen imprint in the reflection
    target.texture.needsPMREMUpdate = true
    for (const o of reflectionMask) o.visible = true
    plate.current.visible = true
    gl.shadowMap.autoUpdate = autoShadow
  })

  return null
}

export function Desk() {
  const { width, depth, thickness, height, topMaterial, realtimeReflections } = useSetupStore(
    useShallow((s) => ({
      width: s.config.width,
      depth: s.config.depth,
      thickness: s.config.thickness,
      height: s.config.height,
      topMaterial: s.config.topMaterial,
      realtimeReflections: s.config.realtimeReflections,
    })),
  )
  const material = useTopMaterial(topMaterial, width, depth)
  const plate = useRef<THREE.Mesh>(null)
  const contact = useRef<THREE.Group>(null)
  // the plate's contact shadow must not end up in the plate's own reflection
  useEffect(() => {
    const g = contact.current
    if (!g) return
    reflectionMask.add(g)
    return () => {
      reflectionMask.delete(g)
    }
  }, [])
  const geometry = useMemo(
    () => new RoundedBoxGeometry(width, thickness, depth, 3, Math.min(0.003, thickness / 3)),
    [width, thickness, depth],
  )
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group>
      <mesh
        ref={plate}
        geometry={geometry}
        material={material}
        position={[0, height - thickness / 2, 0]}
        castShadow
        receiveShadow
      />
      <Legs />
      {/* soft contact occlusion under every object resting on the plate */}
      <ContactShadows
        ref={contact}
        position={[0, height + 0.0006, 0]}
        scale={[width, depth]}
        far={0.25}
        resolution={512}
        blur={1.6}
        opacity={0.55}
        color="#000000"
      />
      <DeskGrid />
      {realtimeReflections && isMetallicTop(topMaterial) && (
        <PlateReflection material={material} plate={plate} y={height} />
      )}
    </group>
  )
}
