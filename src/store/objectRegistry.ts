import type { Object3D } from 'three'
import type { PeripheralId } from '../data/catalog'

/** Scene objects of the movable items, so a single root-level gizmo can drive them. */
export const objectRegistry = new Map<PeripheralId, Object3D>()

/** The desk top and leg groups, for the selection outline. */
export const deskPartRegistry = new Map<'plate' | 'legs', Object3D>()

// dev-only handle for inspecting the scene from the browser console
if (import.meta.env.DEV) {
  ;(window as unknown as { __objects: typeof objectRegistry }).__objects = objectRegistry
}
