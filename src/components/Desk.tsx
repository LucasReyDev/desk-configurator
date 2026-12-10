import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import { isMetallicTop, useTopMaterial } from '../materials/deskMaterials'
import { Legs } from './Legs'
import { DeskGrid } from './DeskGrid'
import { reflectionMask } from '../store/reflectionMask'
import { useSceneRevision } from '../store/sceneRevision'
import { ContactShadowsOnChange } from './ContactShadowsOnChange'
import type { ThreeEvent } from '@react-three/fiber'
import type { DeskPart } from '../store/useSetupStore'
import { LITE } from '../utils/quality'
import { deskPartRegistry } from '../store/objectRegistry'
import { BAUHAUS_CORNER_R } from './legs/Bauhaus'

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
  const pending = useRef(2)
  // a change re-captures on the next two frames (effects may land one frame late); camera moves never do
  useEffect(() => useSceneRevision.subscribe(() => (pending.current = 2)), [])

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
    // six renders of the room: only when what it reflects has changed
    if (pending.current <= 0 || !plate.current) return
    pending.current--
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

/** Ref callback keeping a desk part in the registry the selection outline reads. */
function registerPart(part: DeskPart) {
  return (obj: THREE.Group | null) => {
    if (obj) deskPartRegistry.set(part, obj)
    else deskPartRegistry.delete(part)
  }
}

/** Click handlers that open the settings of a desk part (peripherals on top stop the event first). */
function focusHandlers(part: DeskPart) {
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (e.delta > 3) return
      useSetupStore.getState().setFocus(part)
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      document.body.style.cursor = ''
    },
  }
}

/**
 * Plate with rounded corners in plan, centered like the RoundedBoxGeometry it
 * replaces, with UVs spanning 0..1 over the plate so the material repeats hold.
 */
function roundedPlate(width: number, thickness: number, depth: number, r: number) {
  const w = width / 2
  const d = depth / 2
  const edge = Math.min(0.002, thickness / 4)
  const s = new THREE.Shape()
  s.moveTo(-w + r, -d)
  s.lineTo(w - r, -d)
  s.quadraticCurveTo(w, -d, w, -d + r)
  s.lineTo(w, d - r)
  s.quadraticCurveTo(w, d, w - r, d)
  s.lineTo(-w + r, d)
  s.quadraticCurveTo(-w, d, -w, d - r)
  s.lineTo(-w, -d + r)
  s.quadraticCurveTo(-w, -d, -w + r, -d)
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness - 2 * edge,
    bevelEnabled: true,
    bevelSize: edge,
    bevelThickness: edge,
    bevelSegments: 2,
    curveSegments: 10,
  })
  // shape (x, y) becomes plan (x, z); the extrusion becomes the thickness
  g.rotateX(Math.PI / 2)
  g.translate(0, thickness / 2 - edge, 0)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w) / width, (pos.getZ(i) + d) / depth)
  g.computeVertexNormals()
  return g
}

export function Desk() {
  const { width, depth, thickness, height, topMaterial, realtimeReflections, roundCorners } = useSetupStore(
    useShallow((s) => ({
      width: s.config.width,
      depth: s.config.depth,
      thickness: s.config.thickness,
      height: s.config.height,
      topMaterial: s.config.topMaterial,
      realtimeReflections: s.config.realtimeReflections,
      roundCorners: s.config.legStyle === 'bauhaus',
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
    () =>
      roundCorners
        ? roundedPlate(width, thickness, depth, BAUHAUS_CORNER_R)
        : new RoundedBoxGeometry(width, thickness, depth, 3, Math.min(0.003, thickness / 3)),
    [width, thickness, depth, roundCorners],
  )
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group>
      <group ref={registerPart('plate')} {...focusHandlers('plate')}>
        <mesh
          ref={plate}
          geometry={geometry}
          material={material}
          position={[0, height - thickness / 2, 0]}
          castShadow
          receiveShadow
        />
      </group>
      <group ref={registerPart('legs')} {...focusHandlers('legs')}>
        <Legs />
      </group>
      {/* soft contact occlusion under every object resting on the plate */}
      <ContactShadowsOnChange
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
      {realtimeReflections && !LITE && isMetallicTop(topMaterial) && (
        <PlateReflection material={material} plate={plate} y={height} />
      )}
    </group>
  )
}
