import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { TopMaterialId } from '../store/useSetupStore'
import { bamboo, brushedSteel, fineNoise, terrazzo, variant } from './textures'
import type { TextureSet } from './textures'

export const TOP_MATERIAL_OPTIONS: Record<string, TopMaterialId> = {
  'Inox brossé (Cuisine Pro)': 'inox',
  'Bambou naturel': 'bamboo',
  'Terrazzo clair / minéral': 'terrazzo',
  'Fenix Noir Mat': 'fenix',
  'Aluminium anodisé': 'alu',
  'Blanc mat (IKEA Lagkapten)': 'ikeaWhite',
}

interface TopRecipe {
  textures: () => TextureSet
  params: THREE.MeshPhysicalMaterialParameters
  bumpScale?: number
  /** True for metals: they get the realtime cube reflection. */
  metallic: boolean
}

// Roughness maps average around 0.8 to 0.95, so the scalar roughness is set
// slightly above the target value to land on the spec'd average.
const RECIPES: Record<TopMaterialId, TopRecipe> = {
  inox: {
    textures: brushedSteel,
    params: {
      color: '#c9ccd0',
      metalness: 0.9,
      roughness: 0.29,
      anisotropy: 0.65,
      anisotropyRotation: 0,
    },
    bumpScale: 0.15,
    metallic: true,
  },
  bamboo: {
    textures: bamboo,
    params: { color: '#ffffff', metalness: 0, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.4 },
    bumpScale: 0.6,
    metallic: false,
  },
  terrazzo: {
    textures: terrazzo,
    params: { color: '#ffffff', metalness: 0, roughness: 0.43, clearcoat: 0.25, clearcoatRoughness: 0.3 },
    metallic: false,
  },
  fenix: {
    textures: () => fineNoise('fenix', 61, 0.1),
    params: { color: '#141414', metalness: 0.05, roughness: 0.9 },
    bumpScale: 0.08,
    metallic: false,
  },
  alu: {
    textures: () => fineNoise('alu', 71, 0.15),
    params: { color: '#b9bcc1', metalness: 0.85, roughness: 0.325 },
    bumpScale: 0.05,
    metallic: true,
  },
  ikeaWhite: {
    textures: () => fineNoise('ikeaWhite', 113, 0.05),
    params: { color: '#f2f1ed', metalness: 0, roughness: 0.62 },
    bumpScale: 0.03,
    metallic: false,
  },
}

export function isMetallicTop(id: TopMaterialId) {
  return RECIPES[id].metallic
}

/** Plate material with texture repeats derived from the real plate size. */
export function useTopMaterial(id: TopMaterialId, width: number, depth: number) {
  const material = useMemo(() => {
    const recipe = RECIPES[id]
    const set = recipe.textures()
    const rx = width / set.tile[0]
    const ry = depth / set.tile[1]
    const mat = new THREE.MeshPhysicalMaterial({
      ...recipe.params,
      map: variant(set.map, rx, ry) ?? null,
      roughnessMap: variant(set.roughnessMap, rx, ry) ?? null,
      bumpMap: variant(set.bumpMap, rx, ry) ?? null,
      bumpScale: recipe.bumpScale ?? 0,
    })
    return mat
  }, [id, width, depth])

  useEffect(
    () => () => {
      material.map?.dispose()
      material.roughnessMap?.dispose()
      material.bumpMap?.dispose()
      material.dispose()
    },
    [material],
  )

  return material
}
