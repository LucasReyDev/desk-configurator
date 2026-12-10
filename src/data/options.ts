import type { AudioInterfaceModel, ChairModel, DeviceColor, KeyboardModel, LegStyle, MacbookMode, SpeakerStandStyle } from '../store/useSetupStore'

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
  stylum3: 'Norstone Stylum 3 (argent satin)',
  shelf: 'Sans pied (posées sur le Kallax)',
}

export const CHAIR_LABELS: Record<ChairModel, string> = {
  embody: 'Herman Miller Embody',
  freedom: 'Humanscale Freedom',
  aeron: 'Herman Miller Aeron',
  gesture: 'Steelcase Gesture',
  eames: 'Eames Aluminum Group',
}

export const KEYBOARD_LABELS: Record<KeyboardModel, string> = {
  k8: 'Keychron K8 (TKL)',
  node75White: 'NuPhy Node75 Lunar White',
  node75Gray: 'NuPhy Node75 Ink Gray',
}

export const AUDIO_INTERFACE_LABELS: Record<AudioInterfaceModel, string> = {
  urx44: 'Yamaha URX44',
  urx44White: 'Yamaha URX44 White',
  ag03White: 'Yamaha AG03MK2 White',
}

export const DEVICE_COLOR_LABELS: Record<DeviceColor, string> = { black: 'Noir', white: 'Blanc' }

/** Leva wants { label: value }. */
export function levaOptions<T extends string>(labels: Record<T, string>): Record<string, T> {
  return Object.fromEntries(Object.entries(labels).map(([v, l]) => [l, v])) as Record<string, T>
}

/** Leg styles, label to value (Leva order). */
export const LEG_STYLE_OPTIONS: Record<string, LegStyle> = {
  "Tréteaux d'architecte": 'trestle',
  'Pieds Trapèze / Cadre U': 'trapeze',
  '4 Pieds cylindriques fins': 'cylinder',
  'Motorisé colonnes fines': 'motor',
  'Pieds épingle (hairpin)': 'hairpin',
  'Pieds en X': 'xframe',
  'Panneaux pleins (waterfall)': 'panel',
  'Pieds luge (traîneau)': 'sled',
  'Chevalet en A métal': 'aframe',
  'Pieds compas (mid-century)': 'compass',
  'Kallax 2x2 (IKEA)': 'kallax',
  'Tube chromé, caisson et étagères (La Redoute)': 'bauhaus',
}
