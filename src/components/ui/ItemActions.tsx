import type { ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../../store/useSetupStore'
import type { SetupConfig } from '../../store/useSetupStore'
import type { PeripheralId } from '../../data/catalog'
import { CHAIR_LABELS, MACBOOK_MODE_LABELS, SPEAKER_STAND_LABELS } from '../../data/options'
import { alignXeneon, dockUnderScreen, showXeneon } from '../../store/actions'
import { setAllHueOn, setHueBar } from '../../store/hue'
import type { HueId } from '../../store/useSetupStore'
import { cm } from '../../utils/format'
import { TOP_MATERIAL_OPTIONS } from '../../materials/deskMaterials'
import { LEG_MATERIAL_OPTIONS } from '../../materials/legMaterials'
import { AUDIO_INTERFACE_LABELS, DEVICE_COLOR_LABELS, KEYBOARD_LABELS, LEG_STYLE_OPTIONS } from '../../data/options'
import type { DeskPart } from '../../store/useSetupStore'

const apply = (patch: Partial<SetupConfig>) => useSetupStore.getState().applyConfig(patch)

function useConfig<K extends keyof SetupConfig>(keys: K[]): Pick<SetupConfig, K> {
  return useSetupStore(useShallow((s) => Object.fromEntries(keys.map((k) => [k, s.config[k]])) as Pick<SetupConfig, K>))
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="actions__row">
      <span className="actions__label">{label}</span>
      <div className="actions__control">{children}</div>
    </div>
  )
}

/** One-of-n buttons. */
function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: Record<T, string>
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented">
      {(Object.keys(options) as T[]).map((k) => (
        <button key={k} className={value === k ? 'is-active' : ''} onClick={() => onChange(k)}>
          {options[k]}
        </button>
      ))}
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="actions__toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

function Slider({
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  value: number
  min: number
  max: number
  step: number
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  return (
    <span className="actions__slider">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      <output>{format(value)}</output>
    </span>
  )
}

function Select<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: Record<T, string>
  onChange: (v: T) => void
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)}>
      {(Object.keys(options) as T[]).map((k) => (
        <option key={k} value={k}>
          {options[k]}
        </option>
      ))}
    </select>
  )
}

function MonitorActions() {
  const c = useConfig(['monitorMount', 'armHeight', 'screenBrightness'])
  return (
    <>
      <Row label="Fixation">
        <Segmented
          value={c.monitorMount}
          options={{ feet: 'Pieds LG', arm: 'Bras articulé' }}
          onChange={(v) => apply({ monitorMount: v })}
        />
      </Row>
      {c.monitorMount === 'arm' && (
        <Row label="Bas de dalle">
          <Slider value={c.armHeight} min={0.04} max={0.3} step={0.005} format={cm} onChange={(v) => apply({ armHeight: v })} />
        </Row>
      )}
      <Row label="Luminosité">
        <Slider
          value={c.screenBrightness}
          min={0}
          max={3}
          step={0.05}
          format={(v) => v.toFixed(2)}
          onChange={(v) => apply({ screenBrightness: v })}
        />
      </Row>
    </>
  )
}

function MacbookActions() {
  const c = useConfig(['macbookMode'])
  return (
    <Row label="Position">
      <Segmented value={c.macbookMode} options={MACBOOK_MODE_LABELS} onChange={(v) => apply({ macbookMode: v })} />
    </Row>
  )
}

function DockActions() {
  const c = useConfig(['dockOrientation'])
  return (
    <>
      <Row label="Orientation">
        <Segmented
          value={c.dockOrientation}
          options={{ upright: 'Debout', flat: 'À plat' }}
          onChange={(v) => apply({ dockOrientation: v })}
        />
      </Row>
      <Row label="">
        <button onClick={dockUnderScreen}>Glisser à plat sous l'écran</button>
      </Row>
    </>
  )
}

function SpeakerActions() {
  const c = useConfig(['speakerStandStyle', 'speakerMirror', 'speakerAutoAim', 'speakerAutoHeight', 'speakerStandHeight'])
  const s = useSetupStore.getState
  return (
    <>
      <Row label="Position">
        <div className="segmented">
          <button onClick={() => s().applySpeakerPreset('triangle')}>Triangle assis</button>
          <button onClick={() => s().applySpeakerPreset('sides')}>Côtés</button>
          <button onClick={() => s().applySpeakerPreset('behind')}>Derrière</button>
        </div>
      </Row>
      <Row label="Pieds">
        <Select value={c.speakerStandStyle} options={SPEAKER_STAND_LABELS} onChange={(v) => apply({ speakerStandStyle: v })} />
      </Row>
      <Row label="">
        <Toggle label="Symétrie" checked={c.speakerMirror} onChange={(v) => apply({ speakerMirror: v })} />
        <Toggle label="Vers l'auditeur" checked={c.speakerAutoAim} onChange={(v) => apply({ speakerAutoAim: v })} />
        <Toggle
          label="Hauteur oreille"
          checked={c.speakerAutoHeight}
          onChange={(v) => apply({ speakerAutoHeight: v })}
        />
      </Row>
      {!c.speakerAutoHeight && (
        <Row label="Hauteur pied">
          <Slider
            value={c.speakerStandHeight}
            min={0.4}
            max={1.2}
            step={0.01}
            format={cm}
            onChange={(v) => apply({ speakerStandHeight: v })}
          />
        </Row>
      )}
    </>
  )
}

function HueActions({ id }: { id: PeripheralId }) {
  const hueId = id as HueId
  const c = useConfig(['hueOn', 'hueColor', 'hueIntensity', 'hueBodyColor'])
  const bar = useSetupStore((s) => s.config.hueBars[hueId])
  return (
    <>
      <Row label="Cette barre">
        <Toggle label="Allumée" checked={c.hueOn && bar.on} onChange={(v) => setHueBar(hueId, { on: v })} />
      </Row>
      <Row label="Penchée vers">
        <Segmented value={bar.lean} options={{ wall: 'Le mur', room: 'La pièce' }} onChange={(v) => setHueBar(hueId, { lean: v })} />
      </Row>
      <Row label="Toutes">
        <Toggle label="Allumées" checked={c.hueOn} onChange={setAllHueOn} />
        <input type="color" value={c.hueColor} onChange={(e) => apply({ hueColor: e.target.value })} aria-label="Couleur" />
      </Row>
      <Row label="Intensité">
        <Slider
          value={c.hueIntensity}
          min={0}
          max={2.5}
          step={0.05}
          format={(v) => v.toFixed(2)}
          onChange={(v) => apply({ hueIntensity: v })}
        />
      </Row>
      <Row label="Boîtier">
        <Segmented value={c.hueBodyColor} options={DEVICE_COLOR_LABELS} onChange={(v) => apply({ hueBodyColor: v })} />
      </Row>
    </>
  )
}

function XeneonActions() {
  const count = useSetupStore((s) => (s.placements.xeneon1.visible ? 1 : 0) + (s.placements.xeneon2.visible ? 1 : 0))
  return (
    <Row label="Écrans">
      <Segmented
        value={String(count) as '1' | '2'}
        options={{ '1': '1 écran', '2': '2 écrans' }}
        onChange={(v) => showXeneon(v === '2' ? 2 : 1)}
      />
      <button onClick={alignXeneon}>Aligner sous le LG</button>
    </Row>
  )
}

function PhoneActions() {
  const c = useConfig(['phoneScreenOn'])
  return (
    <Row label="Écran">
      <Segmented
        value={c.phoneScreenOn ? 'on' : 'off'}
        options={{ off: 'Éteint', on: 'Allumé' }}
        onChange={(v) => apply({ phoneScreenOn: v === 'on' })}
      />
    </Row>
  )
}

function ChairActions() {
  const c = useConfig(['chairModel'])
  return (
    <Row label="Modèle">
      <Select value={c.chairModel} options={CHAIR_LABELS} onChange={(v) => apply({ chairModel: v })} />
    </Row>
  )
}

function StreamDeckActions() {
  const c = useConfig(['streamDeckColor'])
  return (
    <Row label="Couleur">
      <Segmented value={c.streamDeckColor} options={DEVICE_COLOR_LABELS} onChange={(v) => apply({ streamDeckColor: v })} />
    </Row>
  )
}

function AudioActions() {
  const c = useConfig(['audioInterface'])
  return (
    <Row label="Modèle">
      <Select value={c.audioInterface} options={AUDIO_INTERFACE_LABELS} onChange={(v) => apply({ audioInterface: v })} />
    </Row>
  )
}

function KeyboardActions() {
  const c = useConfig(['keyboardModel'])
  return (
    <Row label="Modèle">
      <Select value={c.keyboardModel} options={KEYBOARD_LABELS} onChange={(v) => apply({ keyboardModel: v })} />
    </Row>
  )
}

const ACTIONS: Partial<Record<PeripheralId, (props: { id: PeripheralId }) => ReactNode>> = {
  monitor: MonitorActions,
  macbook: MacbookActions,
  dock: DockActions,
  speakerL: SpeakerActions,
  speakerR: SpeakerActions,
  hue1: HueActions,
  hue2: HueActions,
  hue3: HueActions,
  hue4: HueActions,
  iphone: PhoneActions,
  xeneon1: XeneonActions,
  xeneon2: XeneonActions,
  chair: ChairActions,
  keyboard: KeyboardActions,
  streamdeck: StreamDeckActions,
  urx44: AudioActions,
}

/** Settings of the selected item, shown in the selection panel. */
export function ItemActions({ id }: { id: PeripheralId }) {
  const Actions = ACTIONS[id]
  const hide = () => {
    const s = useSetupStore.getState()
    s.setPlacement(id, { visible: false })
    s.select(null)
    // the Leva visibility checkboxes follow the store
    useSetupStore.setState((st) => ({ syncNonce: st.syncNonce + 1 }))
  }
  return (
    <div className="actions">
      {Actions && <Actions id={id} />}
      <div className="actions__footer">
        <button onClick={hide}>Masquer</button>
      </div>
    </div>
  )
}

/** Leva-style label to value maps, flipped for the Select control. */
const flip = <V extends string>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])) as Record<V, string>
const TOP_LABELS = flip(TOP_MATERIAL_OPTIONS)
const LEG_MATERIAL_LABELS = flip(LEG_MATERIAL_OPTIONS)
const LEG_STYLE_LABELS = flip(LEG_STYLE_OPTIONS)

const FORMATS: Record<string, [number, number]> = { '150x75': [1.5, 0.75], '160x80': [1.6, 0.8], '180x80': [1.8, 0.8] }

function PlateActions() {
  const c = useConfig(['width', 'depth', 'height', 'thickness', 'topMaterial'])
  const format = Object.keys(FORMATS).find((k) => FORMATS[k][0] === c.width && FORMATS[k][1] === c.depth) ?? ''
  return (
    <>
      <Row label="Format">
        <Segmented
          value={format}
          options={Object.fromEntries(Object.keys(FORMATS).map((k) => [k, k]))}
          onChange={(k) => apply({ width: FORMATS[k][0], depth: FORMATS[k][1] })}
        />
      </Row>
      <Row label="Largeur">
        <Slider value={c.width} min={1.4} max={2} step={0.01} format={cm} onChange={(v) => apply({ width: v })} />
      </Row>
      <Row label="Profondeur">
        <Slider value={c.depth} min={0.7} max={0.9} step={0.01} format={cm} onChange={(v) => apply({ depth: v })} />
      </Row>
      <Row label="Hauteur">
        <Slider value={c.height} min={0.7} max={1.15} step={0.005} format={cm} onChange={(v) => apply({ height: v })} />
      </Row>
      <Row label="Épaisseur">
        <Slider value={c.thickness} min={0.012} max={0.04} step={0.001} format={cm} onChange={(v) => apply({ thickness: v })} />
      </Row>
      <Row label="Matériau">
        <Select value={c.topMaterial} options={TOP_LABELS} onChange={(v) => apply({ topMaterial: v })} />
      </Row>
    </>
  )
}

function LegActions() {
  const c = useConfig(['legStyle', 'legMaterial', 'legInset'])
  return (
    <>
      <Row label="Style">
        <Select value={c.legStyle} options={LEG_STYLE_LABELS} onChange={(v) => apply({ legStyle: v })} />
      </Row>
      <Row label="Matériau">
        <Select value={c.legMaterial} options={LEG_MATERIAL_LABELS} onChange={(v) => apply({ legMaterial: v })} />
      </Row>
      <Row label="Retrait bords">
        <Slider value={c.legInset} min={0.05} max={0.35} step={0.005} format={cm} onChange={(v) => apply({ legInset: v })} />
      </Row>
    </>
  )
}

/** Settings of the desk top or legs, opened by clicking them. */
export function DeskPartPanel({ part }: { part: DeskPart }) {
  const close = () => useSetupStore.getState().setFocus(null)
  return (
    <div className="panel selection">
      <div className="selection__actions">
        <div className="selection__name" style={{ flex: 1 }}>
          {part === 'plate' ? 'Plateau' : 'Piètement'}
        </div>
        <button onClick={close}>
          <kbd>Esc</kbd>
        </button>
      </div>
      <div className="actions">{part === 'plate' ? <PlateActions /> : <LegActions />}</div>
    </div>
  )
}
