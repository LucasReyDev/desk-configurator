import { useEffect } from 'react'
import { button, buttonGroup, useControls } from 'leva'
import { useSetupStore } from '../store/useSetupStore'
import type { SetupConfig } from '../store/useSetupStore'
import { TOP_MATERIAL_OPTIONS } from '../materials/deskMaterials'
import { LEG_MATERIAL_OPTIONS } from '../materials/legMaterials'
import { PERIPHERALS, PERIPHERAL_IDS } from '../data/catalog'
import { AUDIO_INTERFACE_LABELS, CHAIR_LABELS, DEVICE_COLOR_LABELS, KEYBOARD_LABELS, LEG_STYLE_OPTIONS, MACBOOK_MODE_LABELS, SPEAKER_STAND_LABELS, levaOptions } from '../data/options'
import { alignXeneon, dockUnderScreen, showXeneon } from '../store/actions'
import { leanAllHue, setAllHueOn } from '../store/hue'

type LevaSet = (values: Record<string, unknown>) => void

const store = () => useSetupStore.getState()
const initial = () => store().config

/** Leva input bound to one config key: edits go straight into the store. */
function bound<K extends keyof SetupConfig>(key: K, extra: Record<string, unknown> = {}) {
  return {
    value: initial()[key],
    onChange: (v: SetupConfig[K]) => {
      if (store().config[key] !== v) store().setConfig({ [key]: v } as Partial<SetupConfig>)
    },
    ...extra,
  }
}

function pick(keys: (keyof SetupConfig)[]) {
  const c = store().config
  return Object.fromEntries(keys.map((k) => [k, c[k]]))
}

/** Re-applies store values to a Leva folder whenever a preset, undo or shortcut changes them. */
function useResync(set: LevaSet, keys: (keyof SetupConfig)[]) {
  const nonce = useSetupStore((s) => s.syncNonce)
  useEffect(() => {
    if (nonce > 0) set(pick(keys))
    // keys is a static list per folder
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce, set])
}

type Getter = (path: string) => unknown


const PLATE_KEYS: (keyof SetupConfig)[] = ['width', 'depth', 'thickness', 'height', 'topMaterial']
const LEG_KEYS: (keyof SetupConfig)[] = ['legStyle', 'legInset', 'legMaterial']
const MONITOR_KEYS: (keyof SetupConfig)[] = ['monitorMount', 'armHeight', 'screenBrightness']
const DEVICE_KEYS: (keyof SetupConfig)[] = ['macbookMode', 'dockOrientation', 'phoneScreenOn']
const CHAIR_KEYS: (keyof SetupConfig)[] = ['chairModel']
const KEYBOARD_KEYS: (keyof SetupConfig)[] = ['keyboardModel', 'audioInterface']
const SPEAKER_KEYS: (keyof SetupConfig)[] = [
  'speakersOn',
  'speakerStandStyle',
  'speakerMirror',
  'speakerAutoAim',
  'speakerAutoHeight',
  'speakerStandHeight',
]
const HUE_KEYS: (keyof SetupConfig)[] = ['hueOn', 'hueColor', 'hueIntensity', 'hueBodyColor']
const ROOM_KEYS: (keyof SetupConfig)[] = [
  'roomWidth',
  'roomDepth',
  'roomHeight',
  'deskOffsetX',
  'wallGap',
  'floorType',
  'decorOn',
  'windowsOn',
  'timeOfDay',
]
const RENDER_KEYS: (keyof SetupConfig)[] = [
  'envIntensity',
  'sunIntensity',
  'realtimeReflections',
  'postFX',
  'ambientOcclusion',
]
const VIEW_KEYS: (keyof SetupConfig)[] = ['showGrid', 'showDimensions']

const LISTED_IDS = PERIPHERAL_IDS.filter((id) => PERIPHERALS[id].listed)

export function Controls() {
  const [, setPlate] = useControls(
    'Plateau',
    () => ({
      presets: buttonGroup({
        label: 'Formats',
        opts: {
          '150x75': () => store().applyConfig({ width: 1.5, depth: 0.75 }),
          '160x80': () => store().applyConfig({ width: 1.6, depth: 0.8 }),
          '180x80': () => store().applyConfig({ width: 1.8, depth: 0.8 }),
          // the La Redoute tubular desk as sold: walnut top, chrome loops, cabinet and shelves
          'Tube 155x60': () =>
            store().applyConfig({ width: 1.55, depth: 0.6, height: 0.73, thickness: 0.022, topMaterial: 'walnut', legStyle: 'bauhaus' }),
        },
      }),
      width: bound('width', { label: 'Largeur (m)', min: 1.4, max: 2.0, step: 0.01 }),
      depth: bound('depth', { label: 'Profondeur (m)', min: 0.55, max: 0.9, step: 0.01 }),
      thickness: bound('thickness', { label: 'Épaisseur (m)', min: 0.012, max: 0.04, step: 0.001 }),
      height: bound('height', { label: 'Hauteur (m)', min: 0.7, max: 1.15, step: 0.005 }),
      topMaterial: bound('topMaterial', { label: 'Matériau', options: TOP_MATERIAL_OPTIONS }),
    }),
    { order: 0 },
  )
  useResync(setPlate as LevaSet, PLATE_KEYS)

  const [, setLegs] = useControls(
    'Piètement',
    () => ({
      legStyle: bound('legStyle', { label: 'Style', options: LEG_STYLE_OPTIONS }),
      legInset: bound('legInset', { label: 'Retrait bords (m)', min: 0.05, max: 0.35, step: 0.005 }),
      legMaterial: bound('legMaterial', { label: 'Matériau', options: LEG_MATERIAL_OPTIONS }),
    }),
    { order: 1 },
  )
  useResync(setLegs as LevaSet, LEG_KEYS)

  const [, setMonitor] = useControls(
    'Écran LG C3',
    () => ({
      monitorMount: bound('monitorMount', {
        label: 'Fixation',
        options: { 'Pieds LG (2 pieds fins)': 'feet', 'Bras articulé': 'arm' },
      }),
      armHeight: bound('armHeight', {
        label: 'Bas de dalle (m)',
        min: 0.04,
        max: 0.3,
        step: 0.005,
        render: (get: Getter) => get('Écran LG C3.monitorMount') === 'arm',
      }),
      screenBrightness: bound('screenBrightness', { label: 'Luminosité', min: 0, max: 3, step: 0.05 }),
    }),
    { order: 2 },
  )
  useResync(setMonitor as LevaSet, MONITOR_KEYS)

  const [, setDevices] = useControls(
    'MacBook & Dock',
    () => ({
      macbookMode: bound('macbookMode', {
        label: 'MacBook',
        options: levaOptions(MACBOOK_MODE_LABELS),
      }),
      dockOrientation: bound('dockOrientation', {
        label: 'CalDigit',
        options: { Debout: 'upright', 'À plat': 'flat' },
      }),
      "Dock à plat sous l'écran": button(dockUnderScreen),
      phoneScreenOn: bound('phoneScreenOn', { label: 'Écran iPhone allumé' }),
    }),
    { order: 3, collapsed: true },
  )
  useResync(setDevices as LevaSet, DEVICE_KEYS)

  useControls(
    'Corsair Xeneon Edge',
    () => ({
      count: buttonGroup({
        label: 'Écrans',
        opts: { Aucun: () => showXeneon(0), '1 écran': () => showXeneon(1), '2 écrans': () => showXeneon(2) },
      }),
      'Aligner sous le LG': button(alignXeneon),
    }),
    { order: 2.5, collapsed: true },
  )

  const [, setChair] = useControls(
    'Chaise',
    () => ({
      chairModel: bound('chairModel', { label: 'Modèle', options: levaOptions(CHAIR_LABELS) }),
    }),
    { order: 5.5, collapsed: true },
  )
  useResync(setChair as LevaSet, CHAIR_KEYS)

  const [, setKeyboard] = useControls(
    'Clavier et interface',
    () => ({
      keyboardModel: bound('keyboardModel', { label: 'Clavier', options: levaOptions(KEYBOARD_LABELS) }),
      audioInterface: bound('audioInterface', { label: 'Interface', options: levaOptions(AUDIO_INTERFACE_LABELS) }),
    }),
    { order: 5.6, collapsed: true },
  )
  useResync(setKeyboard as LevaSet, KEYBOARD_KEYS)

  const [, setVisibility] = useControls(
    'Visibilité',
    () =>
      Object.fromEntries(
        LISTED_IDS.map((id) => [
          id,
          {
            label: PERIPHERALS[id].label,
            value: store().placements[id].visible,
            onChange: (v: boolean) => {
              if (store().placements[id].visible !== v) store().setPlacement(id, { visible: v })
              if (!v && store().selectedId === id) store().select(null)
            },
          },
        ]),
      ),
    { order: 4, collapsed: true },
  )
  const nonce = useSetupStore((s) => s.syncNonce)
  useEffect(() => {
    if (nonce === 0) return
    const p = store().placements
    ;(setVisibility as LevaSet)(Object.fromEntries(LISTED_IDS.map((id) => [id, p[id].visible])))
  }, [nonce, setVisibility])

  const [, setSpeakers] = useControls(
    'Enceintes Focal',
    () => ({
      speakersOn: bound('speakersOn', { label: 'Afficher' }),
      layout: buttonGroup({
        label: 'Position',
        opts: {
          'Triangle assis': () => store().applySpeakerPreset('triangle'),
          'Côtés bureau': () => store().applySpeakerPreset('sides'),
          Derrière: () => store().applySpeakerPreset('behind'),
        },
      }),
      "Orienter vers l'auditeur": button(() => store().aimSpeakers()),
      speakerStandStyle: bound('speakerStandStyle', { label: 'Pieds', options: levaOptions(SPEAKER_STAND_LABELS) }),
      speakerMirror: bound('speakerMirror', { label: 'Déplacement symétrique' }),
      speakerAutoAim: bound('speakerAutoAim', { label: "Toujours vers l'auditeur" }),
      speakerAutoHeight: bound('speakerAutoHeight', { label: "Tweeter à hauteur d'oreille" }),
      speakerStandHeight: bound('speakerStandHeight', {
        label: 'Hauteur pieds (m)',
        min: 0.4,
        max: 1.2,
        step: 0.01,
        render: (get: Getter) => !get('Enceintes Focal.speakerAutoHeight'),
      }),
    }),
    { order: 5, collapsed: true },
  )
  useResync(setSpeakers as LevaSet, SPEAKER_KEYS)

  const [, setHue] = useControls(
    'Hue Play Bars',
    () => ({
      hueOn: {
        value: initial().hueOn,
        label: 'Allumées (toutes)',
        onChange: (v: boolean) => {
          if (store().config.hueOn !== v) setAllHueOn(v)
        },
      },
      hueColor: bound('hueColor', { label: 'Couleur' }),
      hueIntensity: bound('hueIntensity', { label: 'Intensité', min: 0, max: 2.5, step: 0.05 }),
      hueBodyColor: bound('hueBodyColor', { label: 'Boîtier', options: levaOptions(DEVICE_COLOR_LABELS) }),
      lean: buttonGroup({
        label: 'Toutes vers',
        opts: { 'Le mur': () => leanAllHue('wall'), 'La pièce': () => leanAllHue('room') },
      }),
    }),
    { order: 6 },
  )
  useResync(setHue as LevaSet, HUE_KEYS)

  const [, setRoom] = useControls(
    'Pièce',
    () => ({
      roomWidth: bound('roomWidth', { label: 'Largeur (m)', min: 2.2, max: 8, step: 0.05 }),
      roomDepth: bound('roomDepth', { label: 'Profondeur (m)', min: 2.2, max: 8, step: 0.05 }),
      roomHeight: bound('roomHeight', { label: 'Hauteur (m)', min: 2.2, max: 3.6, step: 0.05 }),
      deskOffsetX: bound('deskOffsetX', { label: 'Bureau gauche/droite (m)', min: -3, max: 3, step: 0.01 }),
      wallGap: bound('wallGap', { label: 'Distance au mur (m)', min: 0.05, max: 1.5, step: 0.01 }),
      floorType: bound('floorType', { label: 'Sol', options: { 'Parquet chêne': 'parquet', 'Béton ciré': 'concrete' } }),
      timeOfDay: bound('timeOfDay', { label: 'Moment', options: { Jour: 'day', Nuit: 'night' } }),
      windowsOn: bound('windowsOn', { label: 'Fenêtres (mur gauche)' }),
      decorOn: bound('decorOn', { label: 'Mobilier et plantes' }),
    }),
    { order: 7, collapsed: true },
  )
  useResync(setRoom as LevaSet, ROOM_KEYS)

  const [, setRender] = useControls(
    'Rendu',
    () => ({
      envIntensity: bound('envIntensity', { label: 'Ambiance HDR', min: 0, max: 1.5, step: 0.05 }),
      sunIntensity: bound('sunIntensity', { label: 'Lumière clé', min: 0, max: 4, step: 0.05 }),
      realtimeReflections: bound('realtimeReflections', { label: 'Reflets temps réel' }),
      postFX: bound('postFX', { label: 'Post-traitement' }),
      ambientOcclusion: bound('ambientOcclusion', { label: 'Occlusion (N8AO)' }),
    }),
    { order: 8, collapsed: true },
  )
  useResync(setRender as LevaSet, RENDER_KEYS)

  const [, setView] = useControls(
    'Affichage',
    () => ({
      showGrid: bound('showGrid', { label: 'Grille métrique' }),
      showDimensions: bound('showDimensions', { label: 'Règle / Cotes' }),
    }),
    { order: 9 },
  )
  useResync(setView as LevaSet, VIEW_KEYS)

  return null
}
