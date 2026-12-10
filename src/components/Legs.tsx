import type { ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import { useLegMaterials } from '../materials/legMaterials'
import { Beam, Strut } from './legs/parts'
import type { LegProps } from './legs/parts'
import { Hairpin, XFrame, SidePanels } from './legs/LegsExtraA'
import { Sled, AFrame, Compass } from './legs/LegsExtraB'
import { getMaterials } from '../materials/common'
import { KallaxLegs } from './legs/Kallax'
import { Bauhaus } from './legs/Bauhaus'

/** Architect trestles: an A-frame per side, splayed front to back. */
function Trestles({ width, depth, underside, inset, mats }: LegProps) {
  const xs = [-(width / 2 - inset), width / 2 - inset]
  const beamH = 0.035
  const topY = underside - beamH
  const spreadFloor = depth * 0.4
  const spreadTop = depth * 0.1
  const stretcherY = Math.min(0.3, underside * 0.4)
  // z of the slanted legs at the stretcher height
  const zAt = (y: number) => spreadFloor + (spreadTop - spreadFloor) * (y / topY)
  return (
    <group>
      {xs.map((x) => (
        <group key={x}>
          <Beam size={[0.05, beamH, depth * 0.84]} position={[x, underside - beamH / 2, 0]} material={mats.horizontal} />
          <Strut x={x} from={[-spreadFloor, 0]} to={[-spreadTop, topY]} section={[0.045, 0.028]} material={mats.vertical} />
          <Strut x={x} from={[spreadFloor, 0]} to={[spreadTop, topY]} section={[0.045, 0.028]} material={mats.vertical} />
          <Beam
            size={[0.03, 0.03, zAt(stretcherY) * 2 + 0.04]}
            position={[x, stretcherY, 0]}
            material={mats.horizontal}
          />
          {/* height adjustment pins */}
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[x, topY * 0.72, s * zAt(topY * 0.72)]}
              rotation={[0, 0, Math.PI / 2]}
              material={getMaterials().brushedAlu}
              castShadow
            >
              <cylinderGeometry args={[0.005, 0.005, 0.07, 12]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** Trapezoid U-frames joined by a rear rail. */
function Trapeze({ width, depth, underside, inset, mats }: LegProps) {
  const xs = [-(width / 2 - inset), width / 2 - inset]
  const barH = 0.03
  const topZ = depth * 0.32
  const footZ = depth * 0.43
  return (
    <group>
      {xs.map((x) => (
        <group key={x}>
          <Beam size={[0.06, barH, depth * 0.78]} position={[x, underside - barH / 2, 0]} material={mats.horizontal} />
          <Beam size={[0.06, barH, depth * 0.92]} position={[x, barH / 2 + 0.006, 0]} material={mats.horizontal} />
          <Strut x={x} from={[-footZ, barH]} to={[-topZ, underside - barH]} section={[0.06, 0.03]} material={mats.vertical} />
          <Strut x={x} from={[footZ, barH]} to={[topZ, underside - barH]} section={[0.06, 0.03]} material={mats.vertical} />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[x, 0.003, s * depth * 0.42]} material={getMaterials().rubber} receiveShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.006, 16]} />
            </mesh>
          ))}
        </group>
      ))}
      <Beam
        size={[width - 2 * inset, 0.04, 0.02]}
        position={[0, underside - 0.04, -depth * 0.3]}
        material={mats.horizontal}
      />
    </group>
  )
}

/** Four slim tapered cylinders. */
function Cylinders({ width, depth, underside, inset, mats }: LegProps) {
  const xs = [-(width / 2 - inset), width / 2 - inset]
  const zs = [-(depth / 2 - 0.07), depth / 2 - 0.07]
  const plate = getMaterials().blackMatte
  return (
    <group>
      {xs.flatMap((x) =>
        zs.map((z) => (
          <group key={`${x}:${z}`} position={[x, 0, z]}>
            <mesh position={[0, (underside - 0.006) / 2, 0]} material={mats.vertical} castShadow receiveShadow>
              <cylinderGeometry args={[0.019, 0.015, underside - 0.006, 32]} />
            </mesh>
            <mesh position={[0, underside - 0.003, 0]} material={plate} castShadow>
              <boxGeometry args={[0.08, 0.006, 0.08]} />
            </mesh>
            <mesh position={[0, 0.002, 0]} material={getMaterials().rubber}>
              <cylinderGeometry args={[0.015, 0.015, 0.004, 24]} />
            </mesh>
          </group>
        )),
      )}
    </group>
  )
}

/** Sit-stand frame: two telescopic columns, feet, top frame and control box. */
function Motorized({ width, depth, underside, inset, mats }: LegProps) {
  const xs = [-(width / 2 - inset), width / 2 - inset]
  const frame = getMaterials().standSteel
  const footH = 0.035
  const frameH = 0.028
  const colTop = underside - frameH
  const span = colTop - footH
  // three stages with fixed proportions; they visibly extend with the plate height
  const s1 = footH + span * 0.42
  const s2 = s1 + span * 0.3
  const stages: { y0: number; y1: number; w: number; d: number }[] = [
    { y0: footH, y1: s1, w: 0.08, d: 0.06 },
    { y0: s1 - 0.01, y1: s2, w: 0.071, d: 0.051 },
    { y0: s2 - 0.01, y1: colTop, w: 0.062, d: 0.042 },
  ]
  const footLen = Math.min(depth * 0.9, 0.72)
  return (
    <group>
      {xs.map((x) => (
        <group key={x}>
          <Beam size={[0.07, footH, footLen]} position={[x, footH / 2 + 0.004, 0]} material={mats.horizontal} radius={0.012} />
          {stages.map((st, i) => (
            <Beam
              key={i}
              size={[st.w, st.y1 - st.y0, st.d]}
              position={[x, (st.y0 + st.y1) / 2, 0]}
              material={mats.vertical}
              radius={0.006}
            />
          ))}
          <Beam size={[0.05, frameH, depth * 0.75]} position={[x, underside - frameH / 2, 0]} material={frame} />
        </group>
      ))}
      <Beam
        size={[width - 2 * inset, 0.04, 0.05]}
        position={[0, underside - 0.022, 0]}
        material={frame}
      />
      {/* control box with a small display under the front right edge */}
      <group position={[width / 2 - 0.22, underside - 0.012, depth / 2 - 0.035]}>
        <Beam size={[0.12, 0.022, 0.05]} position={[0, 0, 0]} material={getMaterials().blackMatte} />
        <mesh position={[-0.025, 0, 0.0255]}>
          <planeGeometry args={[0.03, 0.012]} />
          <meshStandardMaterial color="#000" emissive="#79d4ff" emissiveIntensity={2} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

export function Legs() {
  const { width, depth, thickness, height, legStyle, legInset, legMaterial } = useSetupStore(
    useShallow((s) => ({
      width: s.config.width,
      depth: s.config.depth,
      thickness: s.config.thickness,
      height: s.config.height,
      legStyle: s.config.legStyle,
      legInset: s.config.legInset,
      legMaterial: s.config.legMaterial,
    })),
  )
  const mats = useLegMaterials(legMaterial)
  const props: LegProps = { width, depth, underside: height - thickness, inset: legInset, mats }
  let content: ReactNode
  switch (legStyle) {
    case 'trestle':
      content = <Trestles {...props} />
      break
    case 'trapeze':
      content = <Trapeze {...props} />
      break
    case 'cylinder':
      content = <Cylinders {...props} />
      break
    case 'motor':
      content = <Motorized {...props} />
      break
    case 'hairpin':
      content = <Hairpin {...props} />
      break
    case 'xframe':
      content = <XFrame {...props} />
      break
    case 'panel':
      content = <SidePanels {...props} />
      break
    case 'sled':
      content = <Sled {...props} />
      break
    case 'aframe':
      content = <AFrame {...props} />
      break
    case 'compass':
      content = <Compass {...props} />
      break
    case 'kallax':
      content = <KallaxLegs {...props} />
      break
    case 'bauhaus':
      content = <Bauhaus {...props} />
      break
  }
  return <group>{content}</group>
}
