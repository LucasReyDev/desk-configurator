import { create } from 'zustand'

/**
 * Counts changes to what the scene contains (a moved object, a new setting,
 * a model that finished loading), as opposed to camera moves. The costly
 * view-independent passes (shadow map, contact shadows, the plate's
 * reflection) re-render only when it changes, not on every frame.
 */
export const useSceneRevision = create<{ rev: number }>(() => ({ rev: 0 }))

/** Marks the scene as changed. */
export const bumpScene = () => useSceneRevision.setState((s) => ({ rev: s.rev + 1 }))
