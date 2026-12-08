import { useMemo } from 'react'
import type * as THREE from 'three'
import { Outline } from '@react-three/postprocessing'
import { KernelSize } from 'postprocessing'
import { useSetupStore } from '../store/useSetupStore'
import { deskPartRegistry, objectRegistry } from '../store/objectRegistry'
import { useSceneRevision } from '../store/sceneRevision'

/** Meshes under an object: the outline effect tags meshes, not their groups. */
function meshesOf(root: THREE.Object3D | undefined) {
  const out: THREE.Object3D[] = []
  root?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.visible) out.push(o)
  })
  return out
}

/**
 * Soft accent-blue outline around the selected item, or the desk top or legs
 * when their settings are open. Stays mounted with an empty selection so
 * selecting does not rebuild the effect chain; the effect skips its passes
 * while nothing is selected.
 */
export function SelectionOutline() {
  const selectedId = useSetupStore((s) => s.selectedId)
  const focus = useSetupStore((s) => s.focus)
  // models load or rebuild after selection: re-collect their meshes on scene changes
  const rev = useSceneRevision((s) => s.rev)
  const selection = useMemo(() => {
    const root = selectedId ? objectRegistry.get(selectedId) : focus ? deskPartRegistry.get(focus) : undefined
    return meshesOf(root)
    // rev is the signal that the registered objects changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, focus, rev])
  return (
    <Outline
      selection={selection}
      visibleEdgeColor={0x2f8cff}
      hiddenEdgeColor={0x2f8cff}
      edgeStrength={4}
      blur
      kernelSize={KernelSize.VERY_SMALL}
      xRay={false}
    />
  )
}
