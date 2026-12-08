import { useEffect, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useSetupStore } from '../../store/useSetupStore'
import { emissiveMaterial, getMaterials } from '../../materials/common'
import { xeneonDashboard } from '../../materials/textures'

/** Corsair Xeneon Edge: 372 x 120 x 22 mm body, 14.5" 32:9 panel (about 355 x 100 mm active area). */
const BODY = { w: 0.372, h: 0.12, t: 0.022 }
const SCREEN = { w: 0.3546, h: 0.0997 }
/** Lean of the screen on its magnetic stand, back from vertical. */
const TILT = (20 * Math.PI) / 180
/** Base plate under the screen's bottom edge. */
const BASE = { w: 0.3, h: 0.005, d: 0.085 }
/** The bottom front edge of the body rests on the base this far ahead of the item center. */
const EDGE_Z = 0.03

/**
 * Corsair Xeneon Edge on its angled magnetic stand: a base plate on the desk
 * and a strut from its back to the screen's back. Origin at the bottom
 * center of the footprint, screen facing +Z (the user).
 */
export function Xeneon({ index }: { index: 0 | 1 }) {
  const m = getMaterials()
  const brightness = useSetupStore((s) => s.config.screenBrightness)
  const screen = useMemo(() => {
    // the LG slider drives both screens; this LCD tops out lower than the OLED
    const mat = emissiveMaterial(xeneonDashboard(index), '#ffffff', brightness * 0.6)
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
    return mat
  }, [index, brightness])
  useEffect(() => () => screen.dispose(), [screen])

  // strut: from the base's back edge up to the middle of the screen's back
  const backMid = {
    y: BASE.h + (BODY.h / 2) * Math.cos(TILT) - BODY.t * Math.sin(TILT),
    z: EDGE_Z - (BODY.h / 2) * Math.sin(TILT) - BODY.t * Math.cos(TILT),
  }
  const foot = { y: BASE.h, z: -BASE.d / 2 + 0.008 }
  const strutLen = Math.hypot(backMid.y - foot.y, backMid.z - foot.z)
  const strutAngle = Math.atan2(backMid.z - foot.z, backMid.y - foot.y)

  return (
    <group>
      <RoundedBox
        args={[BASE.w, BASE.h, BASE.d]}
        radius={0.002}
        smoothness={2}
        position={[0, BASE.h / 2, 0]}
        material={m.blackMatte}
        castShadow
        receiveShadow
      />
      <mesh
        position={[0, (foot.y + backMid.y) / 2, (foot.z + backMid.z) / 2]}
        rotation={[strutAngle, 0, 0]}
        material={m.blackMatte}
        castShadow
      >
        <boxGeometry args={[0.24, strutLen, 0.006]} />
      </mesh>

      {/* screen, pivoting back about its bottom front edge */}
      <group position={[0, BASE.h, EDGE_Z]} rotation={[-TILT, 0, 0]}>
        <RoundedBox
          args={[BODY.w, BODY.h, BODY.t]}
          radius={0.004}
          smoothness={3}
          position={[0, BODY.h / 2, -BODY.t / 2]}
          material={m.graphite}
          castShadow
          receiveShadow
        />
        {/* black cover glass, then the lit panel 0.8 mm in front of it */}
        <mesh position={[0, BODY.h / 2, 0.0004]} material={m.glossBlack}>
          <planeGeometry args={[BODY.w - 0.004, BODY.h - 0.004]} />
        </mesh>
        <mesh position={[0, BODY.h / 2, 0.0012]} material={screen}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        </mesh>
      </group>
    </group>
  )
}
