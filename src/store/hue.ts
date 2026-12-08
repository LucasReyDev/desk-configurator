import { useSetupStore } from './useSetupStore'
import type { HueBarState, HueId, HueLean } from './useSetupStore'

const HUE_BAR_IDS: HueId[] = ['hue1', 'hue2', 'hue3', 'hue4']

/** Changes one bar. Lighting a bar while the master switch is off turns the master back on. */
export function setHueBar(id: HueId, patch: Partial<HueBarState>) {
  const s = useSetupStore.getState()
  const hueBars = { ...s.config.hueBars, [id]: { ...s.config.hueBars[id], ...patch } }
  s.applyConfig(patch.on ? { hueBars, hueOn: true } : { hueBars })
}

/** Leans every bar the same way. */
export function leanAllHue(lean: HueLean) {
  const s = useSetupStore.getState()
  const hueBars = Object.fromEntries(HUE_BAR_IDS.map((id) => [id, { ...s.config.hueBars[id], lean }]))
  s.applyConfig({ hueBars: hueBars as Record<HueId, HueBarState> })
}

/** Master switch: lighting all also relights bars switched off one by one. */
export function setAllHueOn(on: boolean) {
  const s = useSetupStore.getState()
  const hueBars = on
    ? (Object.fromEntries(HUE_BAR_IDS.map((id) => [id, { ...s.config.hueBars[id], on: true }])) as Record<
        HueId,
        HueBarState
      >)
    : s.config.hueBars
  s.applyConfig({ hueOn: on, hueBars })
}
