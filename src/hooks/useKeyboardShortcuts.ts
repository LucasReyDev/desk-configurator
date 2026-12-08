import { useEffect } from 'react'
import { useSetupStore } from '../store/useSetupStore'
import { CAMERA_VIEWS } from '../data/cameras'

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

/**
 * Cmd/Ctrl+Z undo, Shift+Cmd/Ctrl+Z redo, 1-4 camera presets, T translate, R rotate, Esc deselect,
 * G metric grid, M ruler / dimensions.
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        const s = useSetupStore.getState()
        if (e.shiftKey) s.redo()
        else s.undo()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const s = useSetupStore.getState()
      const view = CAMERA_VIEWS.find((v) => v.key === e.key)
      if (view) {
        s.requestCamera(view.view)
        return
      }
      switch (e.key.toLowerCase()) {
        case 't':
          s.setTransformMode('translate')
          break
        case 'r':
          s.setTransformMode('rotate')
          break
        case 'escape':
          s.select(null)
          break
        case 'g':
          s.applyConfig({ showGrid: !s.config.showGrid })
          break
        case 'm':
          s.applyConfig({ showDimensions: !s.config.showDimensions })
          break
        case 'n':
          s.applyConfig({ timeOfDay: s.config.timeOfDay === 'night' ? 'day' : 'night' })
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
