import type { SetupConfig } from '../store/useSetupStore'
import { SPEAKER_SIZE } from '../data/catalog'

export interface Point3 {
  x: number
  y: number
  z: number
}

/**
 * Seated head position: eyes and ears at 1.20 m, about 28 cm behind the
 * plate's front edge. A standing plate (above 90 cm) puts them 48 cm above it.
 */
export function listenerPosition(c: Pick<SetupConfig, 'height' | 'depth'>): Point3 {
  const y = c.height <= 0.9 ? 1.2 : c.height + 0.48
  return { x: 0, y, z: c.depth / 2 + 0.28 }
}

/** Tweeter center, measured from the bottom of the cabinet. */
export const TWEETER_HEIGHT = SPEAKER_SIZE.h * 0.479

/** Stand height: automatic puts the tweeter at ear height. */
export function speakerStandHeight(
  c: Pick<
    SetupConfig,
    'height' | 'depth' | 'thickness' | 'legStyle' | 'speakerAutoHeight' | 'speakerStandHeight' | 'speakerStandStyle'
  >,
) {
  // no stand: the speakers rest on the Kallax tops (the plate's underside), or on the floor without them
  if (c.speakerStandStyle === 'shelf') return c.legStyle === 'kallax' ? c.height - c.thickness : 0
  if (!c.speakerAutoHeight) return c.speakerStandHeight
  return Math.max(0.3, listenerPosition(c).y - TWEETER_HEIGHT)
}

/** Yaw that points a speaker's front (+Z) at the target. */
export function aimYaw(x: number, z: number, target: { x: number; z: number }) {
  return Math.atan2(target.x - x, target.z - z)
}

export type SpeakerPresetId = 'behind' | 'triangle' | 'sides'

export interface SpeakerPose {
  x: number
  z: number
  rotY: number
}

/**
 * Speaker layouts on floor stands.
 * - behind: 1.30 m apart right behind the plate (the original layout)
 * - triangle: equilateral triangle with the seated head, stands just behind
 *   the plate, clear of the 42" panel, aimed at the ears
 * - sides: beside the plate ends, aimed at the ears
 */
export function speakerPreset(kind: SpeakerPresetId, c: SetupConfig): { speakerL: SpeakerPose; speakerR: SpeakerPose } {
  const L = listenerPosition(c)
  // stand base is 30 cm deep: center it 17 cm behind the back edge
  const zBehind = -c.depth / 2 - 0.17
  let x: number
  let z: number
  switch (kind) {
    case 'behind':
      x = 0.65
      z = zBehind
      break
    case 'triangle':
      z = zBehind
      // equilateral: speaker spacing equals speaker-to-head distance
      x = (L.z - z) / Math.sqrt(3)
      break
    case 'sides':
      x = c.width / 2 + 0.2
      z = -c.depth / 2 + 0.1
      break
  }
  const pose = (sx: number): SpeakerPose => ({ x: sx, z, rotY: aimYaw(sx, z, L) })
  return { speakerL: pose(-x), speakerR: pose(x) }
}

/** Distances that describe the listening triangle (for the dimensions overlay). */
export function listeningTriangle(c: SetupConfig, l: { x: number; z: number }, r: { x: number; z: number }) {
  const L = listenerPosition(c)
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
  return { listener: L, spacing: dist(l, r), left: dist(l, L), right: dist(r, L) }
}
