import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { PERIPHERALS, PERIPHERAL_IDS, SPEAKER_IDS, getFootprint } from '../data/catalog'
import type { PeripheralId } from '../data/catalog'
import { roomBounds } from '../utils/room'
import { aimYaw, listenerPosition, speakerPreset } from '../utils/listening'
import type { SpeakerPresetId } from '../utils/listening'
import { OWNER_PRESET, SHIPPED_PRESETS, isShippedPreset } from '../data/ownerPreset'

export type TopMaterialId = 'inox' | 'bamboo' | 'terrazzo' | 'fenix' | 'alu' | 'ikeaWhite' | 'walnut'
export type LegStyle =
  | 'trestle'
  | 'trapeze'
  | 'cylinder'
  | 'motor'
  | 'hairpin'
  | 'xframe'
  | 'panel'
  | 'sled'
  | 'aframe'
  | 'compass'
  | 'kallax'
  | 'bauhaus'
export type LegMaterialId = 'walnut' | 'smokedOak' | 'blackSteel' | 'chrome'
export type FloorType = 'parquet' | 'concrete'
export type MonitorMount = 'feet' | 'arm'
export type MacbookMode = 'stand' | 'closedFlat' | 'closedVertical'
export type DockOrientation = 'upright' | 'flat'
/** Which of its two bottom facets a Hue Play bar rests on. */
export type HueLean = 'wall' | 'room'
export type HueId = 'hue1' | 'hue2' | 'hue3' | 'hue4'
/** Settings of one Hue Play bar; color and intensity stay shared, like a Hue scene. */
export interface HueBarState {
  on: boolean
  lean: HueLean
}
export type SpeakerStandStyle = 'twin' | 'pillar' | 'tripod' | 'plinth' | 'wire' | 'stylum3' | 'shelf'
export type ChairModel = 'embody' | 'freedom' | 'aeron' | 'gesture' | 'eames'
export type KeyboardModel = 'k8' | 'node75White' | 'node75Gray'
export type DeviceColor = 'black' | 'white'
export type AudioInterfaceModel = 'urx44' | 'urx44White' | 'ag03White'
export type TransformMode = 'translate' | 'rotate'
export type CameraView = 'architect' | 'seated' | 'top' | 'detail'

export interface SetupConfig {
  // plate
  width: number
  depth: number
  thickness: number
  height: number
  topMaterial: TopMaterialId
  // legs
  legStyle: LegStyle
  legInset: number
  legMaterial: LegMaterialId
  // monitor
  monitorMount: MonitorMount
  armHeight: number
  screenBrightness: number
  // devices
  macbookMode: MacbookMode
  dockOrientation: DockOrientation
  /** iPhone screen lit (lock screen) or off. */
  phoneScreenOn: boolean
  // chair (position lives in placements.chair)
  chairModel: ChairModel
  keyboardModel: KeyboardModel
  streamDeckColor: DeviceColor
  audioInterface: AudioInterfaceModel
  // speakers (positions live in placements.speakerL / speakerR)
  speakersOn: boolean
  speakerAutoHeight: boolean
  speakerStandHeight: number
  speakerStandStyle: SpeakerStandStyle
  /** Moving one speaker mirrors the other across the listener's axis. */
  speakerMirror: boolean
  /** Speakers always face the seated listener. */
  speakerAutoAim: boolean
  // hue
  /** Master switch for all bars. */
  hueOn: boolean
  hueColor: string
  hueIntensity: number
  /** Housing color of the Hue Play bars. */
  hueBodyColor: DeviceColor
  /** Per bar: lit, and which bottom facet it rests on. */
  hueBars: Record<HueId, HueBarState>
  // room
  roomWidth: number
  roomDepth: number
  roomHeight: number
  /** Desk center offset from the room center, along X. */
  deskOffsetX: number
  floorType: FloorType
  wallGap: number
  /** Low-poly furnishing: plants, sofa, rug, shelf, lamp. */
  decorOn: boolean
  /** Two tall windows in the left wall. */
  windowsOn: boolean
  /** Daylight, or evening: night sky outside, the arc lamp lit, moonlight through the windows. */
  timeOfDay: TimeOfDay
  // rendering
  envIntensity: number
  sunIntensity: number
  realtimeReflections: boolean
  postFX: boolean
  ambientOcclusion: boolean
  showGrid: boolean
  showDimensions: boolean
}

export type TimeOfDay = 'day' | 'night'

/** Parts of the desk itself that open their settings on click. */
export type DeskPart = 'plate' | 'legs'

export interface Placement {
  x: number
  z: number
  rotY: number
  visible: boolean
}

export type Placements = Record<PeripheralId, Placement>

export interface Snapshot {
  config: SetupConfig
  placements: Placements
}

export interface SavedPreset extends Snapshot {
  name: string
  savedAt: number
}

export const DEFAULT_CONFIG: SetupConfig = {
  width: 1.6,
  depth: 0.8,
  thickness: 0.019,
  height: 0.74,
  topMaterial: 'inox',
  legStyle: 'trestle',
  legInset: 0.15,
  legMaterial: 'walnut',
  monitorMount: 'feet',
  armHeight: 0.12,
  screenBrightness: 2.2,
  macbookMode: 'stand',
  dockOrientation: 'upright',
  phoneScreenOn: false,
  chairModel: 'embody',
  keyboardModel: 'k8',
  streamDeckColor: 'black',
  audioInterface: 'urx44',
  speakersOn: true,
  speakerAutoHeight: true,
  speakerStandHeight: 0.85,
  speakerStandStyle: 'twin',
  speakerMirror: true,
  speakerAutoAim: true,
  hueOn: true,
  hueColor: '#ff7b3a',
  hueIntensity: 1,
  hueBodyColor: 'black',
  hueBars: {
    hue1: { on: true, lean: 'wall' },
    hue2: { on: true, lean: 'wall' },
    hue3: { on: true, lean: 'wall' },
    hue4: { on: true, lean: 'wall' },
  },
  roomWidth: 3.6,
  roomDepth: 3.4,
  roomHeight: 2.6,
  deskOffsetX: 0,
  floorType: 'parquet',
  wallGap: 0.45,
  decorOn: true,
  windowsOn: true,
  timeOfDay: 'day',
  envIntensity: 0.55,
  sunIntensity: 1.6,
  realtimeReflections: true,
  postFX: true,
  ambientOcclusion: true,
  showGrid: false,
  showDimensions: false,
}

const p = (x: number, z: number, rotY = 0): Placement => ({ x, z, rotY, visible: true })

const DEFAULT_SPEAKERS = speakerPreset('triangle', DEFAULT_CONFIG)

/** Xeneon Edge center, in the LG's frame: just ahead of the tips of its feet. */
const XENEON_AHEAD = 0.14
const XENEON_GAP = 0.008

/** One or two Xeneon Edge screens centered under the LG, side by side, turned like it. */
export function xeneonSlots(monitor: Pick<Placement, 'x' | 'z' | 'rotY'>, count: 1 | 2) {
  const half = PERIPHERALS.xeneon1.size.w / 2 + XENEON_GAP / 2
  const offsets = count === 1 ? [0] : [-half, half]
  const cos = Math.cos(monitor.rotY)
  const sin = Math.sin(monitor.rotY)
  return offsets.map((lx) => ({
    x: monitor.x + cos * lx + sin * XENEON_AHEAD,
    z: monitor.z - sin * lx + cos * XENEON_AHEAD,
    rotY: monitor.rotY,
  }))
}

const DEFAULT_XENEON = xeneonSlots({ x: 0, z: -0.2, rotY: 0 }, 2)

export const DEFAULT_PLACEMENTS: Placements = {
  monitor: p(0, -0.2),
  macbook: p(0.6, -0.1, -0.45),
  urx44: p(-0.56, -0.06, 0.25),
  streamdeck: p(-0.3, 0.2, 0.12),
  keyboard: p(0, 0.2),
  mouse: p(0.27, 0.22, -0.08),
  dock: p(-0.72, -0.3),
  iphone: p(0.47, 0.27, -0.2),
  // optional screens, shown from the panel or the item actions
  xeneon1: { ...DEFAULT_XENEON[0], visible: false },
  xeneon2: { ...DEFAULT_XENEON[1], visible: false },
  // four Hue Play bars lying behind the panel, aimed at the wall
  hue1: p(-0.48, -0.365),
  hue2: p(-0.16, -0.365),
  hue3: p(0.16, -0.365),
  hue4: p(0.48, -0.365),
  speakerL: { ...DEFAULT_SPEAKERS.speakerL, visible: true },
  speakerR: { ...DEFAULT_SPEAKERS.speakerR, visible: true },
  // seated position, turned toward the desk
  chair: p(0, DEFAULT_CONFIG.depth / 2 + 0.3, Math.PI),
  // shown from the visibility list or the presets
  ps5: { ...p(-0.74, -0.25), visible: false },
}

/**
 * Where the MacBook goes when its mode changes. Standing closed, it moves out
 * of the way: back right corner, spine along the plate's right edge.
 */
export function macbookSpot(mode: MacbookMode, c: SetupConfig): Omit<Placement, 'visible'> {
  if (mode === 'closedVertical') return { x: c.width / 2 - 0.07, z: -c.depth / 2 + 0.17, rotY: Math.PI / 2 }
  return { x: DEFAULT_PLACEMENTS.macbook.x, z: DEFAULT_PLACEMENTS.macbook.z, rotY: DEFAULT_PLACEMENTS.macbook.rotY }
}

const SPEAKER_PARTNER: Partial<Record<PeripheralId, PeripheralId>> = { speakerL: 'speakerR', speakerR: 'speakerL' }

/**
 * Speaker pair rules: aim at the listener and mirror the partner across the
 * listener's axis (x = 0), as the config asks. Returns the poses to apply.
 */
export function speakerPairPoses(
  id: PeripheralId,
  pose: { x: number; z: number; rotY: number },
  c: SetupConfig,
): Partial<Record<PeripheralId, { x: number; z: number; rotY: number }>> {
  const partner = SPEAKER_PARTNER[id]
  if (!partner) return { [id]: pose }
  const L = listenerPosition(c)
  const rotY = c.speakerAutoAim ? aimYaw(pose.x, pose.z, L) : pose.rotY
  const out: Partial<Record<PeripheralId, { x: number; z: number; rotY: number }>> = { [id]: { ...pose, rotY } }
  if (c.speakerMirror) {
    const px = -pose.x
    const { x, z } = clampPlacement(partner, px, pose.z, -rotY, c)
    out[partner] = { x, z, rotY: c.speakerAutoAim ? aimYaw(x, z, L) : -rotY }
  }
  return out
}

/** Keeps an item's rotated footprint on its surface: the plate, or the room floor. */
export function clampPlacement(
  id: PeripheralId,
  x: number,
  z: number,
  rotY: number,
  c: SetupConfig,
): { x: number; z: number } {
  const { hx, hz } = getFootprint(id, c)
  const cos = Math.abs(Math.cos(rotY))
  const sin = Math.abs(Math.sin(rotY))
  const ex = cos * hx + sin * hz
  const ez = sin * hx + cos * hz
  let xMin: number
  let xMax: number
  let zMin: number
  let zMax: number
  if (PERIPHERALS[id].surface === 'plate') {
    xMin = -c.width / 2 + ex
    xMax = c.width / 2 - ex
    zMin = -c.depth / 2 + ez
    zMax = c.depth / 2 - ez
  } else {
    const b = roomBounds(c)
    xMin = b.xMin + ex
    xMax = b.xMax - ex
    zMin = b.zBack + ez
    zMax = b.zFront - ez
  }
  const fit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)))
  return { x: fit(x, xMin, xMax), z: fit(z, zMin, zMax) }
}

function reclampAll(placements: Placements, c: SetupConfig): Placements {
  const next = { ...placements }
  for (const id of PERIPHERAL_IDS) {
    const pl = next[id]
    const { x, z } = clampPlacement(id, pl.x, pl.z, pl.rotY, c)
    if (x !== pl.x || z !== pl.z) next[id] = { ...pl, x, z }
  }
  return next
}

/** Config keys that change a footprint or a surface boundary. */
const BOUNDARY_KEYS: (keyof SetupConfig)[] = [
  'width',
  'depth',
  'wallGap',
  'roomWidth',
  'roomDepth',
  'deskOffsetX',
  'monitorMount',
  'macbookMode',
  'dockOrientation',
]

/** Config keys after which speakers re-aim at the (moved) listener. */
const LISTENER_KEYS: (keyof SetupConfig)[] = ['depth', 'height', 'speakerAutoAim']

const PRESETS_KEY = 'desk-configurator:presets'

function readPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY)
    // stored copies of the page's presets are dropped: the code holds their current version
    const own = raw ? (JSON.parse(raw) as SavedPreset[]).filter((p) => !isShippedPreset(p)) : []
    // the page's own presets are always listed (after the visitor's), unless one of theirs has the same name
    return [...own, ...SHIPPED_PRESETS.filter((p) => !own.some((o) => o.name === p.name))]
  } catch {
    return []
  }
}

function writePresets(presets: SavedPreset[]) {
  // the page's own presets come from the code, so an update to them reaches every visitor
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets.filter((p) => !isShippedPreset(p))))
}

/** Brings configs saved by older versions up to date. */
function sanitizeConfig(raw: Partial<SetupConfig> | undefined): SetupConfig {
  const c = { ...DEFAULT_CONFIG, ...raw } as SetupConfig & Record<string, unknown>
  if ((c.monitorMount as string) === 'stand') c.monitorMount = 'feet'
  // the bars used to share one lean: carry it over to each bar
  const legacyLean = c.hueLean
  if (legacyLean === 'wall' || legacyLean === 'room') {
    c.hueBars = Object.fromEntries(
      Object.entries(c.hueBars).map(([id, b]) => [id, { ...b, lean: legacyLean }]),
    ) as SetupConfig['hueBars']
  }
  c.hueBars = { ...DEFAULT_CONFIG.hueBars, ...c.hueBars }
  for (const legacy of ['speakerFollowHeight', 'speakerSpacing', 'speakerToeIn', 'hueTilt', 'hueLean']) delete c[legacy]
  return c
}

function restore(raw: Partial<Snapshot>): Snapshot {
  const config = sanitizeConfig(raw.config)
  const placements = reclampAll({ ...DEFAULT_PLACEMENTS, ...raw.placements }, config)
  return { config, placements }
}

/* ------------------------------------------------------------------ */
/* Undo history                                                        */
/* ------------------------------------------------------------------ */

const HISTORY_LIMIT = 100
/** Edits of the same kind closer than this merge into one undo step (slider drags). */
const COALESCE_MS = 700
let lastRecord = { key: '', at: 0 }

interface SetupState extends Snapshot {
  focus: DeskPart | null
  selectedId: PeripheralId | null
  transformMode: TransformMode
  /** Bumped whenever config changes from outside Leva, so the panel re-syncs. */
  syncNonce: number
  cameraRequest: { view: CameraView; nonce: number }
  presets: SavedPreset[]
  past: Snapshot[]
  future: Snapshot[]

  setConfig: (patch: Partial<SetupConfig>) => void
  /** setConfig + ask the Leva panel to reflect the new values. */
  applyConfig: (patch: Partial<SetupConfig>) => void
  setPlacement: (id: PeripheralId, patch: Partial<Placement>) => void
  applySpeakerPreset: (kind: SpeakerPresetId) => void
  aimSpeakers: () => void
  select: (id: PeripheralId | null) => void
  /** Shows the desk top or leg settings in the selection panel. */
  setFocus: (focus: DeskPart | null) => void
  setTransformMode: (mode: TransformMode) => void
  requestCamera: (view: CameraView) => void
  savePreset: (name: string) => void
  loadPreset: (name: string) => void
  deletePreset: (name: string) => void
  resetAll: () => void
  undo: () => void
  redo: () => void
}

export const useSetupStore = create<SetupState>()(
  persist(
    (set, get) => {
      /** Pushes the current state on the undo stack (merging rapid edits of one kind). */
      const record = (key: string, force = false) => {
        const now = performance.now()
        const merge = !force && key === lastRecord.key && now - lastRecord.at < COALESCE_MS
        lastRecord = { key, at: now }
        if (merge) return
        const { config, placements, past } = get()
        set({ past: [...past, { config, placements }].slice(-HISTORY_LIMIT), future: [] })
      }

      const commit = (key: string, next: Partial<Snapshot>, extra: Partial<SetupState> = {}, force = false) => {
        record(key, force)
        set({ ...next, ...extra })
      }

      return {
        config: DEFAULT_CONFIG,
        placements: DEFAULT_PLACEMENTS,
        selectedId: null,
        focus: null,
        transformMode: 'translate',
        syncNonce: 0,
        cameraRequest: { view: 'architect', nonce: 0 },
        presets: readPresets(),
        past: [],
        future: [],

        setConfig: (patch) => {
          const s = get()
          const changed = (Object.keys(patch) as (keyof SetupConfig)[]).filter((k) => patch[k] !== s.config[k])
          if (changed.length === 0) return
          const config = { ...s.config, ...patch }
          const reclamp = changed.some((k) => BOUNDARY_KEYS.includes(k))
          let placements = reclamp ? reclampAll(s.placements, config) : s.placements
          if (changed.includes('macbookMode')) {
            const spot = macbookSpot(config.macbookMode, config)
            const { x, z } = clampPlacement('macbook', spot.x, spot.z, spot.rotY, config)
            placements = { ...placements, macbook: { ...placements.macbook, x, z, rotY: spot.rotY } }
          }
          if (config.speakerAutoAim && changed.some((k) => LISTENER_KEYS.includes(k))) {
            const L = listenerPosition(config)
            placements = { ...placements }
            for (const sid of SPEAKER_IDS) {
              const sp = placements[sid]
              placements[sid] = { ...sp, rotY: aimYaw(sp.x, sp.z, L) }
            }
          }
          commit(`config:${changed.sort().join(',')}`, { config, placements })
        },

        applyConfig: (patch) => {
          get().setConfig(patch)
          set((s) => ({ syncNonce: s.syncNonce + 1 }))
        },

        setPlacement: (id, patch) => {
          const s = get()
          const cur = s.placements[id]
          const next = { ...cur, ...patch }
          if (next.x === cur.x && next.z === cur.z && next.rotY === cur.rotY && next.visible === cur.visible) return
          const placements = { ...s.placements, [id]: next }
          // a moved speaker drags its partner along (mirror) and both keep facing the listener
          if (patch.x !== undefined || patch.z !== undefined || patch.rotY !== undefined) {
            const poses = speakerPairPoses(id, next, s.config)
            for (const [pid, pose] of Object.entries(poses) as [PeripheralId, Placement][])
              placements[pid] = { ...placements[pid], x: pose.x, z: pose.z, rotY: pose.rotY }
          }
          // each drag is its own undo step
          commit(`place:${id}`, { placements }, {}, true)
        },

        applySpeakerPreset: (kind) => {
          const s = get()
          const poses = speakerPreset(kind, s.config)
          const placements = { ...s.placements }
          for (const id of ['speakerL', 'speakerR'] as const) {
            const pose = poses[id]
            const { x, z } = clampPlacement(id, pose.x, pose.z, pose.rotY, s.config)
            placements[id] = { ...placements[id], x, z, rotY: pose.rotY }
          }
          commit('speakers:preset', { placements }, {}, true)
        },

        aimSpeakers: () => {
          const s = get()
          const L = listenerPosition(s.config)
          const placements = { ...s.placements }
          for (const id of ['speakerL', 'speakerR'] as const) {
            const pl = placements[id]
            placements[id] = { ...pl, rotY: aimYaw(pl.x, pl.z, L) }
          }
          commit('speakers:aim', { placements }, {}, true)
        },

        select: (id) => set({ selectedId: id, focus: null }),
        setFocus: (focus) => set({ focus, selectedId: null }),
        setTransformMode: (mode) => set({ transformMode: mode }),
        requestCamera: (view) => set((s) => ({ cameraRequest: { view, nonce: s.cameraRequest.nonce + 1 } })),

        savePreset: (name) => {
          const { config, placements, presets } = get()
          const entry: SavedPreset = { name, savedAt: Date.now(), config, placements }
          const next = [entry, ...presets.filter((pr) => pr.name !== name)]
          writePresets(next)
          set({ presets: next })
        },

        loadPreset: (name) => {
          const preset = get().presets.find((pr) => pr.name === name)
          if (!preset) return
          commit('preset', restore(preset), { selectedId: null, syncNonce: get().syncNonce + 1 }, true)
        },

        deletePreset: (name) => {
          const next = get().presets.filter((pr) => pr.name !== name)
          writePresets(next)
          set({ presets: next })
        },

        resetAll: () =>
          commit(
            'reset',
            { config: DEFAULT_CONFIG, placements: DEFAULT_PLACEMENTS },
            { selectedId: null, syncNonce: get().syncNonce + 1 },
            true,
          ),

        undo: () => {
          const s = get()
          const prev = s.past[s.past.length - 1]
          if (!prev) return
          lastRecord = { key: '', at: 0 }
          set({
            ...prev,
            past: s.past.slice(0, -1),
            future: [{ config: s.config, placements: s.placements }, ...s.future].slice(0, HISTORY_LIMIT),
            syncNonce: s.syncNonce + 1,
            selectedId: prev.placements[s.selectedId ?? 'monitor']?.visible ? s.selectedId : null,
          })
        },

        redo: () => {
          const s = get()
          const next = s.future[0]
          if (!next) return
          lastRecord = { key: '', at: 0 }
          set({
            ...next,
            past: [...s.past, { config: s.config, placements: s.placements }].slice(-HISTORY_LIMIT),
            future: s.future.slice(1),
            syncNonce: s.syncNonce + 1,
          })
        },
      }
    },
    {
      name: 'desk-configurator:session',
      version: 2,
      // older sessions are passed through as-is and repaired by restore() in merge
      migrate: (persisted) => persisted as Snapshot,
      partialize: (s) => ({ config: s.config, placements: s.placements }),
      // first visit (nothing saved yet): open on the owner's setup
      merge: (persisted, current) => ({ ...current, ...restore((persisted ?? OWNER_PRESET) as Partial<Snapshot>) }),
    },
  ),
)

// dev-only handle for inspecting state from the browser console
if (import.meta.env.DEV) {
  ;(window as unknown as { __setup: typeof useSetupStore }).__setup = useSetupStore
}

/** True in the night mode. */
export const useNight = () => useSetupStore((s) => s.config.timeOfDay === 'night')
