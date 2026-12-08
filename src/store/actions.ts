import { useSetupStore } from './useSetupStore'

/** Lays the dock flat, centered under the LG panel and aligned with it. */
export function dockUnderScreen() {
  const s = useSetupStore.getState()
  const m = s.placements.monitor
  s.applyConfig({ dockOrientation: 'flat' })
  useSetupStore.getState().setPlacement('dock', { x: m.x, z: m.z, rotY: m.rotY, visible: true })
}
