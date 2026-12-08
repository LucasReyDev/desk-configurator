// Real-world dimensions of every movable item, in meters.
// Convention: w = along X (width), d = along Z (depth), h = along Y (height).
import type { AudioInterfaceModel, DockOrientation, KeyboardModel, MacbookMode, MonitorMount } from '../store/useSetupStore'

export type PeripheralId =
  | 'monitor'
  | 'macbook'
  | 'urx44'
  | 'streamdeck'
  | 'keyboard'
  | 'mouse'
  | 'dock'
  | 'iphone'
  | 'xeneon1'
  | 'xeneon2'
  | 'hue1'
  | 'hue2'
  | 'hue3'
  | 'hue4'
  | 'speakerL'
  | 'speakerR'
  | 'chair'
  | 'ps5'

/** Plate items live in plate-local space (y = 0 is the top); floor items in world space. */
export type Surface = 'plate' | 'floor'

export interface PeripheralSpec {
  id: PeripheralId
  label: string
  surface: Surface
  /** Overall size used for labels and GLB fitting. */
  size: { w: number; d: number; h: number }
  /** Half extents of the footprint, used for edge clamping (default modes). */
  footprint: { hx: number; hz: number }
  /** Listed in the Leva visibility toggles. */
  listed: boolean
}

const hue = (n: 1 | 2 | 3 | 4): PeripheralSpec => ({
  id: `hue${n}` as PeripheralId,
  label: `Hue Play ${n}`,
  surface: 'plate',
  // resting on one bottom facet: 44 mm face tipped about 15 deg
  size: { w: 0.253, d: 0.046, h: 0.04 },
  footprint: { hx: 0.127, hz: 0.025 },
  listed: true,
})

/**
 * Corsair Xeneon Edge 14.5" touchscreen: 372 x 120 x 22 mm (Corsair), on its
 * desk stand, reclined. The footprint includes the stand.
 */
const xeneon = (n: 1 | 2): PeripheralSpec => ({
  id: `xeneon${n}` as PeripheralId,
  label: `Corsair Xeneon Edge ${n}`,
  surface: 'plate',
  // the stand hides behind the screen; reclined 30 deg it stands 11.5 cm tall, 9.4 cm deep
  size: { w: 0.372, d: 0.094, h: 0.115 },
  footprint: { hx: 0.186, hz: 0.047 },
  listed: true,
})

const speaker = (side: 'L' | 'R'): PeripheralSpec => ({
  id: `speaker${side}` as PeripheralId,
  label: side === 'L' ? 'Enceinte gauche (Focal Shape Twin)' : 'Enceinte droite (Focal Shape Twin)',
  surface: 'floor',
  size: { w: 0.211, d: 0.279, h: 0.478 },
  // the floor stand base (26 x 30 cm) is what has to stay inside the room
  footprint: { hx: 0.13, hz: 0.15 },
  listed: false,
})

export const PERIPHERALS: Record<PeripheralId, PeripheralSpec> = {
  monitor: {
    id: 'monitor',
    label: 'LG OLED C3 42"',
    surface: 'plate',
    size: { w: 0.932, d: 0.041, h: 0.541 },
    // the two feet sit near the panel ends; their outer edges bound the footprint
    footprint: { hx: 0.39, hz: 0.11 },
    listed: true,
  },
  macbook: {
    id: 'macbook',
    label: 'MacBook Pro 14"',
    surface: 'plate',
    size: { w: 0.3126, d: 0.2212, h: 0.0155 },
    footprint: { hx: 0.157, hz: 0.12 },
    listed: true,
  },
  urx44: {
    id: 'urx44',
    label: 'Yamaha URX44',
    surface: 'plate',
    size: { w: 0.245, d: 0.182, h: 0.078 },
    footprint: { hx: 0.1225, hz: 0.091 },
    listed: true,
  },
  streamdeck: {
    id: 'streamdeck',
    label: 'Elgato Stream Deck +',
    surface: 'plate',
    size: { w: 0.14, d: 0.138, h: 0.11 },
    footprint: { hx: 0.07, hz: 0.069 },
    listed: true,
  },
  keyboard: {
    id: 'keyboard',
    label: 'Keychron K8 (TKL)',
    surface: 'plate',
    // 358 mm wide, proportions of the scanned model: 130 mm deep, 43 mm at the back row
    size: { w: 0.358, d: 0.13, h: 0.043 },
    footprint: { hx: 0.179, hz: 0.065 },
    listed: true,
  },
  mouse: {
    id: 'mouse',
    label: 'Logitech G502 X Lightspeed',
    surface: 'plate',
    // 131.4 x 79.2 x 41.1 mm (Logitech)
    size: { w: 0.0792, d: 0.1314, h: 0.0411 },
    footprint: { hx: 0.0396, hz: 0.0657 },
    listed: true,
  },
  dock: {
    id: 'dock',
    label: 'CalDigit TS3 Plus',
    surface: 'plate',
    // upright dock: 131 mm tall, 40 mm wide, 98 mm deep
    size: { w: 0.04, d: 0.098, h: 0.131 },
    footprint: { hx: 0.02, hz: 0.049 },
    listed: true,
  },
  iphone: {
    id: 'iphone',
    label: 'iPhone 13 Pro',
    surface: 'plate',
    // lying flat, screen up: 71.5 x 146.7 x 7.65 mm
    size: { w: 0.0715, d: 0.1467, h: 0.0077 },
    footprint: { hx: 0.036, hz: 0.074 },
    listed: true,
  },
  xeneon1: xeneon(1),
  xeneon2: xeneon(2),
  hue1: hue(1),
  hue2: hue(2),
  hue3: hue(3),
  hue4: hue(4),
  speakerL: speaker('L'),
  speakerR: speaker('R'),
  chair: {
    id: 'chair',
    label: 'Chaise de bureau',
    surface: 'floor',
    // five-star base about 70 cm across; the model is picked in the config
    size: { w: 0.7, d: 0.7, h: 1.15 },
    footprint: { hx: 0.34, hz: 0.34 },
    listed: true,
  },
  ps5: {
    id: 'ps5',
    label: 'Sony PlayStation 5 (2020)',
    surface: 'plate',
    // 390 x 104 x 260 mm standing (Sony), on its round vertical stand
    size: { w: 0.104, d: 0.26, h: 0.402 },
    footprint: { hx: 0.072, hz: 0.13 },
    listed: true,
  },
}

export const PERIPHERAL_IDS = Object.keys(PERIPHERALS) as PeripheralId[]
export const HUE_IDS: PeripheralId[] = ['hue1', 'hue2', 'hue3', 'hue4']
export const SPEAKER_IDS: PeripheralId[] = ['speakerL', 'speakerR']

export interface FootprintContext {
  monitorMount: MonitorMount
  macbookMode: MacbookMode
  dockOrientation: DockOrientation
  keyboardModel: KeyboardModel
  audioInterface: AudioInterfaceModel
}

/** Yamaha AG03MK2: 126 x 63 x 201 mm (Yamaha manual, general specifications). */
export const AG03_SIZE = { w: 0.126, d: 0.201, h: 0.063 }

/** NuPhy Node75 (low profile): 317.1 x 137.1 mm, 13.8 mm at the front, 22.4 mm at the back. */
export const NODE75_SIZE = { w: 0.3171, d: 0.1371, h: 0.0224 }

/** Size and label of an item as configured (the keyboard has several models). */
export function peripheralSpec(id: PeripheralId, c: Pick<FootprintContext, 'keyboardModel' | 'audioInterface'>) {
  const spec = PERIPHERALS[id]
  if (id === 'urx44' && c.audioInterface === 'ag03White') return { ...spec, label: 'Yamaha AG03MK2 White', size: AG03_SIZE }
  if (id === 'urx44' && c.audioInterface === 'urx44White') return { ...spec, label: 'Yamaha URX44 White' }
  if (id === 'keyboard' && c.keyboardModel !== 'k8') {
    const label = c.keyboardModel === 'node75White' ? 'NuPhy Node75 Lunar White' : 'NuPhy Node75 Ink Gray'
    return { ...spec, label, size: NODE75_SIZE }
  }
  return spec
}

/** Footprint for the item's current mode (MacBook closed, dock flat, monitor on arm...). */
export function getFootprint(id: PeripheralId, c: FootprintContext): { hx: number; hz: number } {
  switch (id) {
    case 'monitor':
      return c.monitorMount === 'arm' ? { hx: 0.09, hz: 0.19 } : PERIPHERALS.monitor.footprint
    case 'macbook':
      if (c.macbookMode === 'closedFlat') return { hx: 0.157, hz: 0.111 }
      if (c.macbookMode === 'closedVertical') return { hx: 0.157, hz: 0.03 }
      return PERIPHERALS.macbook.footprint
    case 'dock':
      return c.dockOrientation === 'flat' ? { hx: 0.0655, hz: 0.049 } : PERIPHERALS.dock.footprint
    case 'urx44':
      return c.audioInterface === 'ag03White' ? { hx: AG03_SIZE.w / 2, hz: AG03_SIZE.d / 2 } : PERIPHERALS.urx44.footprint
    case 'keyboard':
      return c.keyboardModel === 'k8' ? PERIPHERALS.keyboard.footprint : { hx: NODE75_SIZE.w / 2, hz: NODE75_SIZE.d / 2 }
    default:
      return PERIPHERALS[id].footprint
  }
}

/** Focal Shape Twin, used vertically: 211 mm wide, 478 mm tall, 279 mm deep. */
export const SPEAKER_SIZE = { w: 0.211, h: 0.478, d: 0.279 }

/** Philips Hue Play light bar. */
/**
 * Philips Hue Play light bar: 253 x 44 x 36 mm (Philips spec sheet). The
 * light face is 44 mm wide; the back is a shallow ridge, two facets that let
 * the bar rest tipped to one side or the other.
 */
export const HUE_BAR_SIZE = { length: 0.253, width: 0.044, depth: 0.036 }

/**
 * LG OLED42C3: panel 932 x 541 x 41 mm, feet 719 mm apart and 170 mm deep
 * (LG spec sheet). The sheet's 577 mm overall height gives 36 mm under the
 * panel, but a 40 mm CalDigit TS3 Plus lying flat slides under the real
 * panel, so the clearance is set to 41 mm.
 */
export const MONITOR_PANEL = { w: 0.932, h: 0.541, d: 0.041, feetClearance: 0.041, feetSpan: 0.719, feetDepth: 0.17 }
