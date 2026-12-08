import type { Object3D } from 'three'

/**
 * Objects hidden while the plate's cube reflection is rendered. Small devices
 * sitting on the plate are too close to the cube camera: without parallax
 * correction their reflection smears across the plate, so they are skipped.
 */
export const reflectionMask = new Set<Object3D>()
