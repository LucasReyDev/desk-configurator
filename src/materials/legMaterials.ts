import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { LegMaterialId } from '../store/useSetupStore'
import { fineNoise, variant, wood } from './textures'
import type { TextureSet } from './textures'

export const LEG_MATERIAL_OPTIONS: Record<string, LegMaterialId> = {
  'Noyer américain sombre': 'walnut',
  'Chêne fumé': 'smokedOak',
  'Acier noir mat': 'blackSteel',
  'Chrome / Inox': 'chrome',
}

export const walnutTextures = () => wood('walnut', 81, { light: '#6e4b33', dark: '#3a2516', pore: '#1d120a' })
/** Lighter walnut veneer: the tubular desk's top, cabinet and shelves. */
export const walnutVeneer = () => wood('walnutTop', 87, { light: '#8d6243', dark: '#5c3c26', pore: '#2c1b0f' })
const smokedOakTextures = () => wood('smokedOak', 91, { light: '#8c7862', dark: '#574636', pore: '#2b2219' })

function woodMaterial(set: TextureSet, rotation: number, roughness: number) {
  // repeat 1 per ~25 cm across and 1 m along the grain is baked into the tile;
  // leg parts are small, so a single tile per face reads correctly
  return new THREE.MeshPhysicalMaterial({
    map: variant(set.map, 1, 1, rotation) ?? null,
    roughnessMap: variant(set.roughnessMap, 1, 1, rotation) ?? null,
    bumpMap: variant(set.bumpMap, 1, 1, rotation) ?? null,
    bumpScale: 0.4,
    roughness,
    metalness: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.45,
  })
}

export interface LegMaterials {
  /** For parts whose long axis is vertical. */
  vertical: THREE.Material
  /** For parts whose long axis is horizontal. */
  horizontal: THREE.Material
}

export function makeLegMaterials(id: LegMaterialId): LegMaterials {
  switch (id) {
    case 'walnut':
    case 'smokedOak': {
      const set = id === 'walnut' ? walnutTextures() : smokedOakTextures()
      return { vertical: woodMaterial(set, 0, 0.75), horizontal: woodMaterial(set, Math.PI / 2, 0.75) }
    }
    case 'blackSteel': {
      const set = fineNoise('powder', 101, 0.2)
      const m = new THREE.MeshPhysicalMaterial({
        color: '#1c1c1e',
        metalness: 0.75,
        roughness: 0.6,
        roughnessMap: variant(set.roughnessMap, 2, 2) ?? null,
        bumpMap: variant(set.bumpMap, 4, 4) ?? null,
        bumpScale: 0.05,
      })
      return { vertical: m, horizontal: m }
    }
    case 'chrome': {
      const m = new THREE.MeshPhysicalMaterial({ color: '#f2f3f5', metalness: 1, roughness: 0.08 })
      return { vertical: m, horizontal: m }
    }
  }
}

export function useLegMaterials(id: LegMaterialId) {
  const mats = useMemo(() => makeLegMaterials(id), [id])
  useEffect(
    () => () => {
      for (const m of new Set([mats.vertical, mats.horizontal])) {
        const pm = m as THREE.MeshPhysicalMaterial
        pm.map?.dispose()
        pm.roughnessMap?.dispose()
        pm.bumpMap?.dispose()
        pm.dispose()
      }
    },
    [mats],
  )
  return mats
}
