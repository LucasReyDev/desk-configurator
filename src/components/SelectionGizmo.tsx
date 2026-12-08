import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { TransformControls } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import { clampPlacement, speakerPairPoses, useSetupStore } from '../store/useSetupStore'
import { PERIPHERALS } from '../data/catalog'
import { gizmoState } from '../store/gizmoState'
import { objectRegistry } from '../store/objectRegistry'
import { bumpScene } from '../store/sceneRevision'

const euler = new THREE.Euler()
const box = new THREE.Box3()
const tmp = new THREE.Vector3()

/** Yaw of an object that is only ever rotated about Y, over the full circle. */
function yawOf(obj: THREE.Object3D) {
  euler.setFromQuaternion(obj.quaternion, 'YXZ')
  return euler.y
}

/** Plate items get their gizmo at most this far above the plate (the LG is 57 cm tall). */
const PLATE_LIFT_MAX = 0.15

/**
 * The one TransformControls of the scene. It lives at the scene root (never
 * inside the plate group, which would offset the gizmo by the desk height a
 * second time) and drives a proxy that sits just above the selected item, in
 * the item's own parent frame; the item follows the proxy. Translation is
 * locked to the support plane and clamped to it, rotation to the Y axis.
 */
export function SelectionGizmo() {
  const { selectedId, mode, visible } = useSetupStore(
    useShallow((s) => ({
      selectedId: s.selectedId,
      mode: s.transformMode,
      visible: s.selectedId ? s.placements[s.selectedId].visible : false,
    })),
  )
  const placement = useSetupStore((s) => (s.selectedId ? s.placements[s.selectedId] : null))
  const speakersOn = useSetupStore((s) => s.config.speakersOn)
  const [resolved, setResolved] = useState<{ id: string; obj: THREE.Object3D } | null>(null)
  const proxy = useMemo(() => new THREE.Object3D(), [])
  const lift = useRef(0)

  // the registry fills in a commit after selection: resolve on the next frame
  useEffect(() => {
    if (!selectedId || !visible) return
    const raf = requestAnimationFrame(() => {
      const obj = objectRegistry.get(selectedId)
      setResolved(obj ? { id: selectedId, obj } : null)
    })
    return () => cancelAnimationFrame(raf)
  }, [selectedId, visible, speakersOn])

  // a stale or detached object never gets the gizmo
  const target =
    selectedId && visible && resolved?.id === selectedId && resolved.obj.parent ? resolved.obj : null

  // park the proxy just above the item, in the same parent frame. Layout
  // effects: the proxy must be in the scene in the same commit the gizmo
  // attaches to it, or TransformControls logs an error every frame between.
  useLayoutEffect(() => {
    const parent = target?.parent
    if (!target || !parent || !selectedId) return
    box.setFromObject(target)
    const parentY = parent.getWorldPosition(tmp).y
    const top = Math.max(0.02, box.max.y - parentY)
    const max = PERIPHERALS[selectedId].surface === 'plate' ? PLATE_LIFT_MAX : Infinity
    lift.current = Math.min(top, max) + 0.01
    proxy.position.set(target.position.x, lift.current, target.position.z)
    proxy.quaternion.copy(target.quaternion)
    parent.add(proxy)
    return () => {
      parent.remove(proxy)
    }
  }, [target, selectedId, proxy])

  // follow the store (undo, presets, panel edits) while selected
  useLayoutEffect(() => {
    if (!placement) return
    proxy.position.set(placement.x, lift.current, placement.z)
    proxy.rotation.set(0, placement.rotY, 0)
  }, [placement, target, proxy])

  if (!selectedId || !target) return null

  const constrain = () => {
    const s = useSetupStore.getState()
    const yaw = yawOf(proxy)
    const { x, z } = clampPlacement(selectedId, proxy.position.x, proxy.position.z, yaw, s.config)
    proxy.position.set(x, lift.current, z)
    proxy.rotation.set(0, yaw, 0)
    target.position.set(x, 0, z)
    target.rotation.set(0, yaw, 0)
    // live preview of the speaker pair rules (aim, mirror); the store applies them on release
    const poses = speakerPairPoses(selectedId, { x, z, rotY: yaw }, s.config)
    for (const [pid, pose] of Object.entries(poses)) {
      const obj = pid === selectedId ? target : objectRegistry.get(pid as typeof selectedId)
      if (!obj || !pose) continue
      obj.position.set(pose.x, 0, pose.z)
      obj.rotation.set(0, pose.rotY, 0)
    }
    // shadows and reflections follow the drag
    bumpScene()
  }

  const commit = () => {
    gizmoState.lastInteraction = performance.now()
    useSetupStore.getState().setPlacement(selectedId, { x: proxy.position.x, z: proxy.position.z, rotY: yawOf(proxy) })
  }

  return (
    <TransformControls
      object={proxy}
      mode={mode}
      space="world"
      size={0.9}
      showX={mode === 'translate'}
      showZ={mode === 'translate'}
      showY={mode === 'rotate'}
      translationSnap={null}
      rotationSnap={THREE.MathUtils.degToRad(5)}
      onMouseDown={() => {
        gizmoState.lastInteraction = performance.now()
      }}
      onObjectChange={constrain}
      onMouseUp={commit}
    />
  )
}
