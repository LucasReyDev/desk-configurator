import type { ChairModel, MacbookMode, SpeakerStandStyle } from '../store/useSetupStore'

/** Labels shared by the Leva panel and the per-item actions. */
export const MACBOOK_MODE_LABELS: Record<MacbookMode, string> = {
  stand: 'Ouvert sur support',
  closedFlat: 'Fermé à plat',
  closedVertical: 'Fermé debout',
}

export const SPEAKER_STAND_LABELS: Record<SpeakerStandStyle, string> = {
  twin: 'Double colonne acier',
  pillar: 'Colonne unique',
  tripod: 'Trépied studio',
  plinth: 'Socle bois massif',
  wire: 'Cadre fil minimaliste',
}

export const CHAIR_LABELS: Record<ChairModel, string> = {
  embody: 'Herman Miller Embody',
  freedom: 'Humanscale Freedom',
  aeron: 'Herman Miller Aeron',
  gesture: 'Steelcase Gesture',
  eames: 'Eames Aluminum Group',
}

/** Leva wants { label: value }. */
export function levaOptions<T extends string>(labels: Record<T, string>): Record<string, T> {
  return Object.fromEntries(Object.entries(labels).map(([v, l]) => [l, v])) as Record<string, T>
}
