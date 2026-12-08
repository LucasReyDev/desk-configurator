import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../../store/useSetupStore'
import { peripheralSpec } from '../../data/catalog'
import { CAMERA_VIEWS } from '../../data/cameras'
import { cm } from '../../utils/format'
import { MONITOR_PANEL } from '../../data/catalog'
import { CC_BY, MODEL_CREDITS } from '../../data/modelCredits'
import { DeskPartPanel, ItemActions } from './ItemActions'
import { isShippedPreset } from '../../data/ownerPreset'
import { LITE, LITE_AUTO, qualitySwitchUrl } from '../../utils/quality'

function PresetPanel() {
  const { presets, savePreset, loadPreset, deletePreset, resetAll, width, depth } = useSetupStore(
    useShallow((s) => ({
      presets: s.presets,
      savePreset: s.savePreset,
      loadPreset: s.loadPreset,
      deletePreset: s.deletePreset,
      resetAll: s.resetAll,
      width: s.config.width,
      depth: s.config.depth,
    })),
  )
  const [name, setName] = useState('')
  const suggested = `${Math.round(width * 100)}x${Math.round(depth * 100)}`
  const save = () => {
    savePreset(name.trim() || suggested)
    setName('')
  }
  return (
    <section className="panel presets">
      <header className="panel__title">Presets</header>
      <form
        className="presets__form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Nom (ex. ${suggested} inox)`}
          aria-label="Nom du preset"
        />
        <button type="submit">Sauvegarder</button>
      </form>
      {presets.length === 0 ? (
        <p className="presets__empty">Aucun preset. Sauvegardez une disposition pour la comparer en un clic.</p>
      ) : (
        <ul className="presets__list">
          {presets.map((p) => (
            <li key={p.name}>
              <button className="presets__load" onClick={() => loadPreset(p.name)} title="Charger">
                <span>{p.name}</span>
                <small>
                  {Math.round(p.config.width * 100)}x{Math.round(p.config.depth * 100)} · h {Math.round(p.config.height * 100)}
                </small>
              </button>
              {isShippedPreset(p) ? (
                <span className="presets__delete" title="Preset de la page" aria-hidden />
              ) : (
                <button className="presets__delete" onClick={() => deletePreset(p.name)} aria-label={`Supprimer ${p.name}`}>
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <button className="presets__reset" onClick={resetAll}>
        Réinitialiser la configuration
      </button>
    </section>
  )
}

function CameraBar() {
  const requestCamera = useSetupStore((s) => s.requestCamera)
  const current = useSetupStore((s) => s.cameraRequest.view)
  return (
    <nav className="panel cameras" aria-label="Caméras">
      {CAMERA_VIEWS.map((v) => (
        <button key={v.view} className={current === v.view ? 'is-active' : ''} onClick={() => requestCamera(v.view)}>
          <kbd>{v.key}</kbd>
          {v.label}
        </button>
      ))}
    </nav>
  )
}

function SelectionHint() {
  const { selectedId, focus, keyboardModel, audioInterface, mode, setMode, select, placement } = useSetupStore(
    useShallow((s) => ({
      selectedId: s.selectedId,
      focus: s.focus,
      keyboardModel: s.config.keyboardModel,
      audioInterface: s.config.audioInterface,
      mode: s.transformMode,
      setMode: s.setTransformMode,
      select: s.select,
      placement: s.selectedId ? s.placements[s.selectedId] : null,
    })),
  )
  if (focus) return <DeskPartPanel part={focus} />
  if (!selectedId || !placement) {
    return (
      <div className="panel hint">
        Cliquez un périphérique pour le déplacer, ou le plateau et les pieds pour leurs réglages. <kbd>G</kbd> grille, <kbd>M</kbd> cotes.
      </div>
    )
  }
  const spec = peripheralSpec(selectedId, { keyboardModel, audioInterface })
  const deg = Math.round(((placement.rotY * 180) / Math.PI + 360) % 360)
  return (
    <div className="panel selection">
      <div className="selection__name">{spec.label}</div>
      <div className="selection__meta">
        {cm(spec.size.w)} x {cm(spec.size.d)} x {cm(spec.size.h)} · x {cm(placement.x)} · z {cm(placement.z)} · {deg}°
      </div>
      <div className="selection__actions">
        <button className={mode === 'translate' ? 'is-active' : ''} onClick={() => setMode('translate')}>
          <kbd>T</kbd> Déplacer
        </button>
        <button className={mode === 'rotate' ? 'is-active' : ''} onClick={() => setMode('rotate')}>
          <kbd>R</kbd> Pivoter
        </button>
        <button onClick={() => select(null)}>
          <kbd>Esc</kbd>
        </button>
      </div>
      <ItemActions id={selectedId} />
    </div>
  )
}

/** Day / night switch, next to undo and redo. */
function TimeBar() {
  const time = useSetupStore((s) => s.config.timeOfDay)
  const setTime = (timeOfDay: 'day' | 'night') => useSetupStore.getState().applyConfig({ timeOfDay })
  return (
    <div className="panel history" role="group" aria-label="Moment de la journée">
      <button className={time === 'day' ? 'is-active' : ''} onClick={() => setTime('day')}>
        Jour
      </button>
      <button className={time === 'night' ? 'is-active' : ''} onClick={() => setTime('night')}>
        <kbd>N</kbd>
        Nuit
      </button>
    </div>
  )
}

/** Link to the same page in lite or full quality. */
function QualityLink() {
  const title = LITE
    ? LITE_AUTO
      ? 'Mode léger activé automatiquement (rendu logiciel détecté). Cliquer pour la qualité max.'
      : 'Mode léger : sans post-traitement, ombres réduites. Cliquer pour la qualité max.'
    : 'Pour les ordinateurs modestes : moins d\'effets, rendu plus rapide.'
  return (
    <div className="panel history">
      <a className={LITE ? 'button-link is-active' : 'button-link'} href={qualitySwitchUrl()} title={title}>
        {LITE ? 'Mode léger' : 'Mode léger ?'}
      </a>
    </div>
  )
}

function HistoryBar() {
  const { canUndo, canRedo, undo, redo } = useSetupStore(
    useShallow((s) => ({ canUndo: s.past.length > 0, canRedo: s.future.length > 0, undo: s.undo, redo: s.redo })),
  )
  const mod = navigator.platform.toLowerCase().includes('mac') ? '⌘' : 'Ctrl'
  return (
    <div className="panel history">
      <button onClick={undo} disabled={!canUndo} title={`Annuler (${mod}+Z)`}>
        <kbd>{mod}Z</kbd>Annuler
      </button>
      <button onClick={redo} disabled={!canRedo} title={`Rétablir (${mod}+Shift+Z)`}>
        Rétablir
      </button>
    </div>
  )
}

/** Flags a flat dock that would not fit under the panel on its LG feet. */
function DockClearanceWarning() {
  const warn = useSetupStore((s) => {
    const c = s.config
    const d = s.placements.dock
    const m = s.placements.monitor
    if (c.dockOrientation !== 'flat' || !d.visible || !m.visible) return null
    const clearance = c.monitorMount === 'feet' ? MONITOR_PANEL.feetClearance : c.armHeight
    // dock center in monitor-local coordinates
    const dx = d.x - m.x
    const dz = d.z - m.z
    const lx = Math.cos(m.rotY) * dx - Math.sin(m.rotY) * dz
    const lz = Math.sin(m.rotY) * dx + Math.cos(m.rotY) * dz
    const under = Math.abs(lx) < MONITOR_PANEL.w / 2 + 0.06 && Math.abs(lz) < 0.1
    const DOCK_FLAT_H = 0.04
    // primitive result keeps the zustand selector stable between renders
    return under && clearance < DOCK_FLAT_H ? clearance : null
  })
  if (warn === null) return null
  const over = 0.04 - warn
  return (
    <div className="panel warning">
      Le dock à plat (4 cm) dépasse de {cm(over)} la garde sous la dalle ({cm(warn)}). Le bras articulé
      permet de remonter l'écran.
    </div>
  )
}

/** CC BY 4.0 attribution for the third-party models. */
function Credits() {
  return (
    <details className="panel credits">
      <summary>Crédits 3D</summary>
      <ul>
        {MODEL_CREDITS.map((c) => (
          <li key={c.file}>
            <a href={c.source} target="_blank" rel="noreferrer">
              {c.title}
            </a>{' '}
            par {c.author},{' '}
            <a href={CC_BY} target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            {c.changes ? ` (${c.changes})` : ''}
          </li>
        ))}
      </ul>
    </details>
  )
}

export function Overlay() {
  const night = useSetupStore((s) => s.config.timeOfDay === 'night')
  return (
    <div className={night ? 'overlay overlay--night' : 'overlay'}>
      <div className="overlay__top">
        <h1 className="brand">
          Desk Setup <span>Configurator</span>
        </h1>
        <div className="overlay__row">
          <HistoryBar />
          <TimeBar />
          <QualityLink />
        </div>
        <SelectionHint />
        <DockClearanceWarning />
        <Credits />
      </div>
      <PresetPanel />
      <CameraBar />
    </div>
  )
}
