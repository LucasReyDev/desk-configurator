import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { deckKeyIcon, smallDisplay } from '../../materials/textures'
import { ModelOrFallback } from './ModelOrFallback'

const BODY_W = 0.14
const FACE_H = 0.112
const BODY_T = 0.03
/** Lean back from vertical; gives the 110 mm overall height of the real unit. */
const LEAN = THREE.MathUtils.degToRad(30)
/** Minimum clearance between an overlay and the surface under it (z-fighting). */
const GAP = 0.0009
/** Key cap: 2 mm glass box whose back is sunk 0.5 mm into the face, front at KEY_T - 0.0005. */
const KEY_T = 0.002

function setOffset(mat: THREE.Material) {
  mat.polygonOffset = true
  mat.polygonOffsetFactor = -1
  mat.polygonOffsetUnits = -1
  return mat
}

export function StreamDeck() {
  const m = getMaterials()
  const keys = useMemo(() => Array.from({ length: 8 }, (_, i) => setOffset(emissiveMaterial(deckKeyIcon(i), '#ffffff', 1.5))), [])
  const strip = useMemo(() => setOffset(emissiveMaterial(smallDisplay('strip'), '#ffffff', 1.3)), [])
  const dialCap = useMemo(() => setOffset(m.knob.clone()), [m])
  useEffect(
    () => () => {
      keys.forEach((k) => k.dispose())
      strip.dispose()
      dialCap.dispose()
    },
    [keys, strip, dialCap],
  )
  const footD = PERIPHERALS.streamdeck.size.d
  return (
    <ModelOrFallback name="stream-deck-plus" size={PERIPHERALS.streamdeck.size}>
      <group>
        {/* stand: foot plate and a rear brace */}
        <RoundedBox args={[0.13, 0.008, footD]} radius={0.003} smoothness={2} position={[0, 0.004, 0]} material={m.blackMatte} castShadow receiveShadow />
        <RoundedBox
          args={[0.1, 0.07, 0.008]}
          radius={0.003}
          smoothness={2}
          position={[0, 0.042, -0.008]}
          rotation={[-LEAN - 0.15, 0, 0]}
          material={m.blackMatte}
          castShadow
        />
        {/* body hinged at its front bottom edge */}
        <group position={[0, 0.016, footD / 2 - 0.012]} rotation={[-LEAN, 0, 0]}>
          <RoundedBox
            args={[BODY_W, FACE_H, BODY_T]}
            radius={0.006}
            smoothness={3}
            position={[0, FACE_H / 2, -BODY_T / 2]}
            material={m.softTouch}
            castShadow
            receiveShadow
          />
          {/* 8 LCD keys, 4 by 2 */}
          {keys.map((mat, i) => {
            const col = i % 4
            const row = Math.floor(i / 4)
            const x = (col - 1.5) * 0.029
            const y = 0.094 - row * 0.029
            return (
              <group key={i} position={[x, y, KEY_T / 2 - 0.0005]}>
                <mesh material={m.glossBlack}>
                  <boxGeometry args={[0.025, 0.025, KEY_T]} />
                </mesh>
                {/* LCD icon GAP in front of the key face */}
                <mesh position={[0, 0, KEY_T / 2 + GAP]} material={mat}>
                  <planeGeometry args={[0.02, 0.02]} />
                </mesh>
              </group>
            )
          })}
          {/* touch strip */}
          <mesh position={[0, 0.04, GAP]} material={strip}>
            <planeGeometry args={[0.112, 0.014]} />
          </mesh>
          {/* 4 rotary encoders */}
          {[0, 1, 2, 3].map((i) => (
            <group key={i} position={[(i - 1.5) * 0.029, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh position={[0, 0.006, 0]} material={m.graphite} castShadow>
                <cylinderGeometry args={[0.0088, 0.0092, 0.012, 32]} />
              </mesh>
              {/* Aluminium top disc: sunk 0.2 mm into the dial, face GAP above the dial top (0.012) */}
              <mesh position={[0, 0.012 + (GAP - 0.0002) / 2, 0]} material={dialCap}>
                <cylinderGeometry args={[0.0075, 0.0075, GAP + 0.0002, 32]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </ModelOrFallback>
  )
}
