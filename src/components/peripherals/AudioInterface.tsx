import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { smallDisplay } from '../../materials/textures'
import { ModelOrFallback } from './ModelOrFallback'

const { w: W, d: D, h: H } = PERIPHERALS.urx44.size
const FRONT_H = 0.054
const BEVEL = 0.003
/** Minimum clearance between an overlay and the surface under it (z-fighting). */
const GAP = 0.0009

/** Clone of a shared material, pulled toward the camera so coplanar-ish overlays win. */
function offsetClone(src: THREE.Material) {
  const mat = src.clone()
  setOffset(mat)
  return mat
}

function setOffset(mat: THREE.Material) {
  mat.polygonOffset = true
  mat.polygonOffsetFactor = -1
  mat.polygonOffsetUnits = -1
}

/**
 * Wedge chassis: taller at the back, top panel sloping toward the user.
 * Also returns the real frame of the top face (height at z = 0 and slope),
 * read back from the built geometry: the bevel offsets the outline and
 * clamps the sharp back corner, so the nominal (H - FRONT_H) / D slope is
 * off by about 0.3 degrees, enough to push overlays into the chassis.
 */
function useChassis() {
  const chassis = useMemo(() => {
    const s = new THREE.Shape()
    const b = BEVEL
    s.moveTo(-D / 2 + b, b)
    s.lineTo(D / 2 - b, b)
    s.lineTo(D / 2 - b, H - b)
    s.lineTo(-D / 2 + b, FRONT_H - b)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, {
      depth: W - 0.006,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 3,
      curveSegments: 4,
    })
    g.translate(0, 0, -(W - 0.006) / 2)
    g.rotateY(Math.PI / 2)
    g.computeVertexNormals()

    // Top face corners: the two highest outline vertices on the flat side wall
    const pos = g.getAttribute('position')
    const edgeX = (W - 0.006) / 2
    let front = { y: -1, z: 0 }
    let back = { y: -1, z: 0 }
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(Math.abs(pos.getX(i)) - edgeX) > 1e-6) continue
      const y = pos.getY(i)
      const z = pos.getZ(i)
      if (z > 0 && y > front.y) front = { y, z }
      if (z < 0 && y > back.y) back = { y, z }
    }
    const tan = (back.y - front.y) / (front.z - back.z)
    return { geometry: g, topY: front.y + front.z * tan, slope: Math.atan(tan) }
  }, [])
  useEffect(() => () => chassis.geometry.dispose(), [chassis])
  return chassis
}

function Knob({
  r,
  h,
  position,
  markMat,
}: {
  r: number
  h: number
  position: [number, number, number]
  markMat: THREE.Material
}) {
  const m = getMaterials()
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} material={m.knob} castShadow>
        <cylinderGeometry args={[r, r * 1.04, h, 40]} />
      </mesh>
      {/* Indicator line: sunk 0.2 mm into the cap, top GAP above it */}
      <mesh position={[0, h + (GAP - 0.0002) / 2, -r * 0.6]} material={markMat}>
        <boxGeometry args={[r * 0.12, GAP + 0.0002, r * 0.6]} />
      </mesh>
    </group>
  )
}

export function AudioInterface() {
  const m = getMaterials()
  const chassis = useChassis()
  const lcd = useMemo(() => {
    const mat = emissiveMaterial(smallDisplay('lcd'), '#ffffff', 1.3)
    setOffset(mat)
    return mat
  }, [])
  const glowGreen = useMemo(() => emissiveMaterial(null, '#58e08f', 1.6), [])
  const glowWhite = useMemo(() => emissiveMaterial(null, '#f3f3f3', 1.2), [])
  const panel = useMemo(() => offsetClone(m.graphite), [m])
  const mark = useMemo(() => offsetClone(m.keyLight), [m])
  useEffect(
    () => () => {
      lcd.dispose()
      glowGreen.dispose()
      glowWhite.dispose()
      panel.dispose()
      mark.dispose()
    },
    [lcd, glowGreen, glowWhite, panel, mark],
  )
  return (
    <ModelOrFallback name="yamaha-urx44" size={PERIPHERALS.urx44.size}>
      <group>
        <mesh geometry={chassis.geometry} material={m.blackMatte} castShadow receiveShadow />
        {/* sloped control surface; local y = 0 lies exactly on the chassis top face */}
        <group position={[0, chassis.topY, 0]} rotation={[chassis.slope, 0, 0]}>
          <mesh position={[0, GAP, 0]} rotation={[-Math.PI / 2, 0, 0]} material={panel}>
            <planeGeometry args={[W - 0.012, D - 0.012]} />
          </mesh>
          <Knob r={0.021} h={0.017} position={[0.072, 0, 0.006]} markMat={mark} />
          {[-0.098, -0.07, -0.042, -0.014].map((x) => (
            <Knob key={x} r={0.0085} h={0.012} position={[x, 0, 0.034]} markMat={mark} />
          ))}
          {/* LCD sits GAP above the graphite panel, itself GAP above the chassis */}
          <mesh position={[-0.056, 2 * GAP, -0.03]} rotation={[-Math.PI / 2, 0, 0]} material={lcd}>
            <planeGeometry args={[0.052, 0.0195]} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh
              key={i}
              position={[-0.098 + i * 0.0165, 0.0012, -0.058]}
              material={i % 3 === 0 ? glowGreen : glowWhite}
            >
              <boxGeometry args={[0.009, 0.002, 0.006]} />
            </mesh>
          ))}
          {/* input meters: tops GAP above the graphite panel */}
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0.016 + i * 0.006, 0.0012, -0.03]} material={glowGreen}>
              <boxGeometry args={[0.003, 0.0012, 0.018 - i * 0.003]} />
            </mesh>
          ))}
        </group>
        {/* front panel: four combo inputs and two headphone outputs. Groups are
            rotated so local +Y points out of the face (world +Z): rings sink
            0.2 mm into the chassis, port discs sit 0.9 mm proud of the ring. */}
        {[-0.095, -0.065, -0.035, -0.005].map((x) => (
          <group key={x} position={[x, 0.027, D / 2 + 0.0008]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.knob}>
              <cylinderGeometry args={[0.0115, 0.0115, 0.002, 32]} />
            </mesh>
            <mesh position={[0, 0.0014, 0]} material={m.port}>
              <cylinderGeometry args={[0.0095, 0.0095, 0.001, 32]} />
            </mesh>
          </group>
        ))}
        {[0.06, 0.09].map((x) => (
          <group key={x} position={[x, 0.024, D / 2 + 0.0008]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.knob}>
              <cylinderGeometry args={[0.0062, 0.0062, 0.002, 24]} />
            </mesh>
            <mesh position={[0, 0.0014, 0]} material={m.port}>
              <cylinderGeometry args={[0.0035, 0.0035, 0.001, 24]} />
            </mesh>
          </group>
        ))}
      </group>
    </ModelOrFallback>
  )
}
