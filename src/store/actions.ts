import { clampPlacement, useSetupStore, xeneonSlots } from './useSetupStore'

/** Lays the dock flat, centered under the LG panel and aligned with it. */
export function dockUnderScreen() {
  const s = useSetupStore.getState()
  const m = s.placements.monitor
  s.applyConfig({ dockOrientation: 'flat' })
  useSetupStore.getState().setPlacement('dock', { x: m.x, z: m.z, rotY: m.rotY, visible: true })
}

/**
 * Shows 0, 1 or 2 Xeneon Edge screens, lined up under the LG. Both changes
 * land in the history as one step per screen.
 */
export function showXeneon(count: 0 | 1 | 2) {
  const s = useSetupStore.getState()
  const slots = count === 0 ? [] : xeneonSlots(s.placements.monitor, count)
  const ids = ['xeneon1', 'xeneon2'] as const
  ids.forEach((id, i) => {
    const slot = slots[i]
    if (!slot) {
      useSetupStore.getState().setPlacement(id, { visible: false })
      return
    }
    const { x, z } = clampPlacement(id, slot.x, slot.z, slot.rotY, s.config)
    useSetupStore.getState().setPlacement(id, { x, z, rotY: slot.rotY, visible: true })
  })
  // the Leva visibility checkboxes follow the store
  useSetupStore.setState((st) => ({ syncNonce: st.syncNonce + 1 }))
}

/** Re-aligns the visible Xeneon screens under the LG (after moving the LG). */
export function alignXeneon() {
  const p = useSetupStore.getState().placements
  const count = (p.xeneon1.visible ? 1 : 0) + (p.xeneon2.visible ? 1 : 0)
  if (count === 1 && p.xeneon2.visible && !p.xeneon1.visible) {
    // a lone second screen: bring the first one back instead
    showXeneon(1)
    return
  }
  showXeneon(count as 0 | 1 | 2)
}
