import { useEffect, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../../store/useSetupStore'
import { MONITOR_PANEL, PERIPHERALS } from '../../data/catalog'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { wallpaper } from '../../materials/textures'
import { ModelOrFallback } from './ModelOrFallback'

const { w: PW, h: PH, feetClearance: FEET_CLEARANCE } = MONITOR_PANEL
/** Panel is set slightly forward of the stand so the feet blades meet its back. */
const PANEL_Z = 0.03

/*
 * Panel depth stack (local z, panel group origin):
 *   screen plane   +0.0034          (0.9 mm in front of the glass, no z-fight)
 *   glass box      -0.0025..+0.0025
 *   rear shell     -0.0065..-0.0020 (front face buried inside the glass)
 *   electronics    -0.0385..-0.0060 (front face buried inside the shell)
 * Glass front to module back is 41 mm, the real C3 42 depth.
 */
const GLASS_D = 0.005
const SCREEN_Z = GLASS_D / 2 + 0.0009
const SHELL_BACK = -0.0065
const SHELL_FRONT = -0.002
const MODULE_BACK = -0.0385
const MODULE_FRONT = -0.006

function Panel({ brightness }: { brightness: number }) {
  const m = getMaterials()
  const screen = useMemo(() => {
    const mat = emissiveMaterial(wallpaper('c3', 1600, 928, ['#1f3b73', '#5b2a6e', '#0f5c5c']), '#ffffff', brightness)
    // pull the thin emissive plane toward the camera in the depth test
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [brightness])
  useEffect(() => () => screen.dispose(), [screen])
  return (
    <group>
      {/* front glass with ultra thin bezels */}
      <RoundedBox args={[PW, PH, GLASS_D]} radius={0.0015} smoothness={2} material={m.glossBlack} castShadow />
      <mesh position={[0, 0.003, SCREEN_Z]} material={screen}>
        <planeGeometry args={[PW - 0.01, PH - 0.016]} />
      </mesh>
      {/* thin rear shell over the whole panel, overlapping the glass volume instead of touching it */}
      <mesh position={[0, 0, (SHELL_BACK + SHELL_FRONT) / 2]} material={m.graphite} castShadow>
        <boxGeometry args={[PW - 0.002, PH - 0.002, SHELL_FRONT - SHELL_BACK]} />
      </mesh>
      {/* electronics module on the lower back: brings the depth to 41 mm */}
      <RoundedBox
        args={[0.6, 0.3, MODULE_FRONT - MODULE_BACK]}
        radius={0.008}
        smoothness={3}
        position={[0, -0.09, (MODULE_BACK + MODULE_FRONT) / 2]}
        material={m.graphite}
        castShadow
      />
      {/* tiny status LED: rooted inside the glass, front face 0.9 mm proud of it */}
      <mesh position={[0, -PH / 2 + 0.002, SCREEN_Z - 0.001]}>
        <boxGeometry args={[0.006, 0.0015, 0.002]} />
        <meshStandardMaterial color="#000" emissive="#ff3b30" emissiveIntensity={0.6} toneMapped={false} />
      </mesh>
    </group>
  )
}

/*
 * LG C3 42 stand: two thin metal blades standing on edge, 719 mm apart and
 * 170 mm deep (spec). The panel rests on their top edge, a little behind
 * their middle, so most of each blade shows in front of the screen.
 */
const FOOT_X = MONITOR_PANEL.feetSpan / 2
const BLADE_T = 0.009
const BLADE_D = MONITOR_PANEL.feetDepth
/** Blade centered on the item origin; the glass front sits 5 cm behind its front tip. */
const BLADE_Z = 0
const PAD_H = 0.0015

function Foot({ x }: { x: number }) {
  const m = getMaterials()
  // top edge 0.5 mm into the panel so no seam shows between blade and bezel
  const bladeH = FEET_CLEARANCE + 0.0005 - PAD_H + 0.0001
  return (
    <group position={[x, 0, BLADE_Z]}>
      <RoundedBox
        args={[BLADE_T, bladeH, BLADE_D]}
        radius={0.0025}
        smoothness={3}
        position={[0, PAD_H - 0.0001 + bladeH / 2, 0]}
        material={m.darkAlu}
        castShadow
        receiveShadow
      />
      {/* rubber strip along the bottom edge */}
      <mesh position={[0, PAD_H / 2, 0]} material={m.rubber} receiveShadow>
        <boxGeometry args={[BLADE_T - 0.002, PAD_H, BLADE_D - 0.01]} />
      </mesh>
    </group>
  )
}

function FeetStand() {
  return (
    <group>
      <Foot x={-FOOT_X} />
      <Foot x={FOOT_X} />
    </group>
  )
}

function ArmStand({ panelCenterY }: { panelCenterY: number }) {
  const m = getMaterials()
  const poleZ = -0.11
  const poleH = panelCenterY + 0.12
  const vesaZ = PANEL_Z - 0.04
  return (
    <group>
      <mesh position={[0, 0.006, poleZ]} material={m.darkAlu} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.08, 0.012, 48]} />
      </mesh>
      <mesh position={[0, poleH / 2, poleZ]} material={m.darkAlu} castShadow>
        <cylinderGeometry args={[0.016, 0.016, poleH, 24]} />
      </mesh>
      {/* gas spring arm down to the VESA plate */}
      <RoundedBox
        args={[0.04, 0.03, Math.abs(vesaZ - poleZ) + 0.04]}
        radius={0.008}
        smoothness={2}
        position={[0, panelCenterY + 0.03, (poleZ + vesaZ) / 2]}
        material={m.darkAlu}
        castShadow
      />
      <RoundedBox args={[0.12, 0.12, 0.012]} radius={0.004} smoothness={2} position={[0, panelCenterY - 0.06, vesaZ + 0.006]} material={m.darkAlu} castShadow />
    </group>
  )
}

export function Monitor() {
  const { mount, armHeight, brightness } = useSetupStore(
    useShallow((s) => ({
      mount: s.config.monitorMount,
      armHeight: s.config.armHeight,
      brightness: s.config.screenBrightness,
    })),
  )
  const bottom = mount === 'feet' ? FEET_CLEARANCE : armHeight
  const centerY = bottom + PH / 2

  return (
    <ModelOrFallback name="lg-c3-42" size={PERIPHERALS.monitor.size}>
      <group>
        {mount === 'feet' ? <FeetStand /> : <ArmStand panelCenterY={centerY} />}
        <group position={[0, centerY, PANEL_Z]}>
          <Panel brightness={brightness} />
        </group>
      </group>
    </ModelOrFallback>
  )
}
