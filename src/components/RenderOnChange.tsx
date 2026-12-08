import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useSetupStore } from '../store/useSetupStore'
import { bumpScene, useSceneRevision } from '../store/sceneRevision'

/** Frames a change keeps refreshing the view-independent passes: effects that mutate materials land a frame or two after the store. */
const SETTLE_FRAMES = 3
/** After load, models and the HDR stream in: keep refreshing for this long. */
const WARMUP_MS = 4000

/**
 * The canvas renders on demand. This keeps it fed: any store change or scene
 * revision schedules a few frames, and the shadow map, which is not updated
 * automatically, re-renders only on those frames (camera moves reuse it).
 */
export function RenderOnChange() {
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const shadowFrames = useRef(SETTLE_FRAMES)

  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])

  useEffect(() => {
    const unsubStore = useSetupStore.subscribe((s, prev) => {
      if (s.config !== prev.config || s.placements !== prev.placements) bumpScene()
      else invalidate(SETTLE_FRAMES)
    })
    const unsubRev = useSceneRevision.subscribe(() => {
      shadowFrames.current = SETTLE_FRAMES
      invalidate(SETTLE_FRAMES)
    })
    const start = performance.now()
    const warm = setInterval(() => {
      bumpScene()
      if (performance.now() - start > WARMUP_MS) clearInterval(warm)
    }, 250)
    return () => {
      unsubStore()
      unsubRev()
      clearInterval(warm)
    }
  }, [invalidate])

  useEffect(() => {
    // dev handles for scripted perf checks: frames rendered, and a way to request one
    if (import.meta.env.DEV) Object.assign(window, { __frames: 0, __invalidate: invalidate })
  }, [invalidate])

  useFrame(() => {
    if (import.meta.env.DEV) (window as unknown as { __frames: number }).__frames++
    if (shadowFrames.current > 0) {
      gl.shadowMap.needsUpdate = true
      shadowFrames.current--
    }
  }, -2)

  return null
}
