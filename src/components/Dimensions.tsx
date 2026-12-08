import { Html, Line } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import type { SetupConfig, Placement } from '../store/useSetupStore'
import { PERIPHERALS, peripheralSpec } from '../data/catalog'
import { listenerPosition, listeningTriangle, speakerStandHeight } from '../utils/listening'
import { cm } from '../utils/format'

type V3 = [number, number, number]
type Tone = 'blue' | 'dark' | 'amber'

const COLOR = '#2f8cff'
/** Listening triangle color, kept apart from the blue plate dimensions. */
const AMBER = '#f5a524'
/** The panel front face sits this far in front of the monitor origin (PANEL_Z + glass). */
const MONITOR_FRONT = 0.035

const meters = (m: number) => `${m.toFixed(2)} m`

function Label({ position, children, tone = 'blue' }: { position: V3; children: string; tone?: Tone }) {
  // index.css only styles blue and dark, so amber is inline
  const style = tone === 'amber' ? { background: AMBER, color: '#1d1405' } : undefined
  return (
    <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`dim-label dim-label--${tone === 'amber' ? 'dark' : tone}`} style={style}>
        {children}
      </div>
    </Html>
  )
}

/** Overlay line drawn on top of the scene. */
function Seg({ points, color = COLOR, width = 1.6 }: { points: V3[]; color?: string; width?: number }) {
  return <Line points={points} color={color} lineWidth={width} depthTest={false} renderOrder={10} />
}

/** Unit vector perpendicular to a-b in the horizontal plane, for end ticks of floor lines. */
function flatNormal(a: V3, b: V3): V3 {
  const dx = b[0] - a[0]
  const dz = b[2] - a[2]
  const len = Math.hypot(dx, dz) || 1
  return [-dz / len, 0, dx / len]
}

/** A dimension line with end ticks perpendicular to `tickDir`. */
function DimLine({
  a,
  b,
  tickDir,
  label,
  labelOffset,
  color = COLOR,
  tone = 'blue',
}: {
  a: V3
  b: V3
  tickDir: V3
  label: string
  labelOffset?: V3
  color?: string
  tone?: Tone
}) {
  const t = 0.015
  const tick = (p: V3): V3[] => [
    [p[0] - tickDir[0] * t, p[1] - tickDir[1] * t, p[2] - tickDir[2] * t],
    [p[0] + tickDir[0] * t, p[1] + tickDir[1] * t, p[2] + tickDir[2] * t],
  ]
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const off = labelOffset ?? [0, 0, 0]
  return (
    <group>
      <Seg points={[a, b]} color={color} />
      <Seg points={tick(a)} color={color} />
      <Seg points={tick(b)} color={color} />
      <Label position={[mid[0] + off[0], mid[1] + off[1], mid[2] + off[2]]} tone={tone}>
        {label}
      </Label>
    </group>
  )
}

/**
 * Listening triangle in the horizontal plane at ear height: speaker to
 * listener on each side, speaker to speaker, and the angle the pair spans as
 * seen from the listener (60 degrees is the stereo ideal).
 */
function ListeningTriangle({ config, left, right }: { config: SetupConfig; left: Placement; right: Placement }) {
  const head = listenerPosition(config)
  const tri = listeningTriangle(config, left, right)
  const y = head.y
  const L: V3 = [left.x, y, left.z]
  const R: V3 = [right.x, y, right.z]
  const H: V3 = [head.x, y, head.z]

  // law of cosines on the triangle sides, clamped against rounding
  const cos = tri.left > 1e-6 && tri.right > 1e-6
    ? (tri.left ** 2 + tri.right ** 2 - tri.spacing ** 2) / (2 * tri.left * tri.right)
    : 1
  const angle = (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI

  // angle arc around the head, from the left speaker direction to the right one
  const aL = Math.atan2(L[2] - H[2], L[0] - H[0])
  const aR = Math.atan2(R[2] - H[2], R[0] - H[0])
  let sweep = aR - aL
  while (sweep > Math.PI) sweep -= Math.PI * 2
  while (sweep < -Math.PI) sweep += Math.PI * 2
  const arcR = Math.min(0.22, 0.35 * Math.min(tri.left, tri.right))
  const arc: V3[] = []
  for (let i = 0; i <= 24; i++) {
    const a = aL + (sweep * i) / 24
    arc.push([H[0] + Math.cos(a) * arcR, y, H[2] + Math.sin(a) * arcR])
  }
  // angle label on the bisector, just beyond the arc (in front of a seated camera)
  const bis = aL + sweep / 2
  const angleAt: V3 = [H[0] + Math.cos(bis) * (arcR + 0.1), y, H[2] + Math.sin(bis) * (arcR + 0.1)]

  // per-side labels pushed outward, away from the triangle centroid
  const cx = (L[0] + R[0] + H[0]) / 3
  const cz = (L[2] + R[2] + H[2]) / 3
  const outward = (a: V3, b: V3): V3 => {
    const n = flatNormal(a, b)
    const away = n[0] * ((a[0] + b[0]) / 2 - cx) + n[2] * ((a[2] + b[2]) / 2 - cz)
    const s = away >= 0 ? 0.07 : -0.07
    return [n[0] * s, 0.03, n[2] * s]
  }

  return (
    <group>
      <DimLine
        a={L}
        b={R}
        tickDir={flatNormal(L, R)}
        label={`Écart ${meters(tri.spacing)}`}
        labelOffset={[0, 0.045, 0]}
        color={AMBER}
        tone="amber"
      />
      <DimLine
        a={L}
        b={H}
        tickDir={flatNormal(L, H)}
        label={`Gauche ${meters(tri.left)}`}
        labelOffset={outward(L, H)}
        color={AMBER}
        tone="amber"
      />
      <DimLine
        a={R}
        b={H}
        tickDir={flatNormal(R, H)}
        label={`Droite ${meters(tri.right)}`}
        labelOffset={outward(R, H)}
        color={AMBER}
        tone="amber"
      />
      <Seg points={arc} color={AMBER} width={1.2} />
      <Label position={angleAt} tone="amber">{`Angle ${Math.round(angle)}°`}</Label>
    </group>
  )
}

/** "Règle / Cotes" mode: plate, height, screen distance, listening triangle and the selected item. */
export function Dimensions() {
  const { config, monitor, speakerL, speakerR, selectedId, selected } = useSetupStore(
    useShallow((s) => ({
      config: s.config,
      monitor: s.placements.monitor,
      speakerL: s.placements.speakerL,
      speakerR: s.placements.speakerR,
      selectedId: s.selectedId,
      selected: s.selectedId ? s.placements[s.selectedId] : null,
    })),
  )
  if (!config.showDimensions) return null
  const { width: W, depth: D, height: H, thickness: T } = config
  const y = H + 0.004
  const off = 0.06

  // panel face center, then its distance from the front edge measured along Z
  const panelX = monitor.x + Math.sin(monitor.rotY) * MONITOR_FRONT
  const panelZ = monitor.z + Math.cos(monitor.rotY) * MONITOR_FRONT
  const recul = D / 2 - panelZ

  return (
    <group>
      <DimLine
        a={[-W / 2, y, D / 2 + off]}
        b={[W / 2, y, D / 2 + off]}
        tickDir={[0, 0, 1]}
        label={`Largeur ${cm(W)}`}
      />
      <DimLine
        a={[W / 2 + off, y, -D / 2]}
        b={[W / 2 + off, y, D / 2]}
        tickDir={[1, 0, 0]}
        label={`Profondeur ${cm(D)}`}
      />
      <DimLine
        a={[W / 2 + off, 0, D / 2 + off]}
        b={[W / 2 + off, H, D / 2 + off]}
        tickDir={[1, 0, 0]}
        label={`Hauteur ${cm(H)}`}
        labelOffset={[0.05, 0, 0]}
      />
      <Label position={[W / 2 + 0.02, H - T / 2, D / 2 + 0.02]} tone="dark">{`Ép. ${cm(T)}`}</Label>
      {monitor.visible && (
        <DimLine
          a={[panelX, y + 0.002, D / 2]}
          b={[panelX, y + 0.002, panelZ]}
          tickDir={[1, 0, 0]}
          label={`Recul écran ${cm(recul)}`}
          labelOffset={[0.09, 0, 0]}
        />
      )}
      {config.speakersOn && <ListeningTriangle config={config} left={speakerL} right={speakerR} />}
      {selectedId && selected && (
        <Label
          position={[
            selected.x,
            // floor items (speakers) stand on their stands, not on the plate
            (PERIPHERALS[selectedId].surface === 'floor' ? speakerStandHeight(config) : H) +
              peripheralSpec(selectedId, config).size.h +
              0.12,
            selected.z,
          ]}
          tone="dark"
        >
          {(() => {
            const spec = peripheralSpec(selectedId, config)
            return `${spec.label}: ${cm(spec.size.w)} x ${cm(spec.size.d)} x ${cm(spec.size.h)}`
          })()}
        </Label>
      )}
    </group>
  )
}
