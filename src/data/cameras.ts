import type { CameraView, Placements, SetupConfig } from '../store/useSetupStore'
import { MONITOR_PANEL } from './catalog'
import { listenerPosition } from '../utils/listening'

type V3 = [number, number, number]

export const CAMERA_VIEWS: { view: CameraView; key: string; label: string; fov: number }[] = [
  { view: 'architect', key: '1', label: 'Vue 3/4 Architecte', fov: 40 },
  // closer to what the eye takes in when sitting at the desk
  { view: 'seated', key: '2', label: 'Vue Assise', fov: 62 },
  { view: 'top', key: '3', label: 'Vue Dessus', fov: 40 },
  { view: 'detail', key: '4', label: 'Détail Matériaux', fov: 40 },
]

export function viewFor(view: CameraView, c: SetupConfig, p: Placements): [V3, V3] {
  const H = c.height
  switch (view) {
    case 'architect':
      return [
        [1.7, H + 0.85, 1.8],
        [0, H + 0.12, -0.1],
      ]
    case 'seated': {
      // seated eyes at 1.20 m; a standing plate puts them about 48 cm above it
      const head = listenerPosition(c)
      const bottom = c.monitorMount === 'feet' ? MONITOR_PANEL.feetClearance : c.armHeight
      const m = p.monitor
      return [
        [m.x * 0.5, head.y, head.z],
        [m.x, H + bottom + MONITOR_PANEL.h / 2, m.z],
      ]
    }
    case 'top':
      return [
        [0, H + 2.7, 0.001],
        [0, H, 0],
      ]
    case 'detail':
      return [
        [0.62, H + 0.17, c.depth / 2 + 0.34],
        [0.22, H + 0.01, 0.04],
      ]
  }
}
