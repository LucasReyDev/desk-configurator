import { Component, Suspense, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { bumpScene } from '../../store/sceneRevision'

/**
 * Optional .glb override: if /public/models/<name>.glb exists, it replaces the
 * procedural model, scaled to the real dimensions and seated at the origin
 * (bottom center). Otherwise, or on any load error, the procedural model shows.
 */

const probes = new Map<string, Promise<boolean>>()

/**
 * HEAD probe: static hosts answer 404 for a missing file, and the Vite dev
 * server answers unknown paths with index.html, hence the content-type test.
 * (A Range request used to read the magic bytes, but a CDN-cached partial
 * response then fed the GLB loader 4 bytes instead of the file.)
 */
function probeGlb(url: string): Promise<boolean> {
  let p = probes.get(url)
  if (!p) {
    p = fetch(url, { method: 'HEAD' })
      .then((res) => res.ok && !(res.headers.get('content-type') ?? '').includes('text/html'))
      .catch(() => false)
    probes.set(url, p)
  }
  return p
}

class GlbErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[models] GLB failed to load, using the procedural model.', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export interface GlbOptions {
  /** Euler rotation (radians) applied before measuring: fixes the authoring orientation. */
  rotation?: [number, number, number]
  /** 'bbox' centers the bounding box on X/Z (default); 'origin' keeps the model's own origin. */
  anchor?: 'bbox' | 'origin'
  /** Edits on the private clone (lid angle, screen material). May return a cleanup. */
  customize?: (root: THREE.Object3D) => void | (() => void)
  /** Rebuild key for customize: the clone is rebuilt only when it changes. */
  variant?: string
}

function FittedGlb({
  url,
  size,
  rotation,
  anchor = 'bbox',
  customize,
  variant = '',
}: { url: string; size: { w: number; d: number; h: number } } & GlbOptions) {
  const { scene } = useGLTF(url)
  const [rx, ry, rz] = rotation ?? [0, 0, 0]
  const built = useMemo(() => {
    const root = scene.clone(true)
    const cleanup = customize?.(root)
    // the orientation fix sits between the model and the fitted wrapper
    const oriented = new THREE.Group()
    oriented.rotation.set(rx, ry, rz)
    oriented.add(root)
    const fitted = new THREE.Group()
    fitted.add(oriented)
    fitted.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(fitted)
    const dims = box.getSize(new THREE.Vector3())
    // uniform scale on the largest real dimension keeps the model's proportions
    const ratios = [size.w / dims.x, size.h / dims.y, size.d / dims.z]
    const largest = Math.max(size.w, size.h, size.d)
    const axis = largest === size.w ? 0 : largest === size.h ? 1 : 2
    const scale = Number.isFinite(ratios[axis]) && ratios[axis] > 0 ? ratios[axis] : 1
    fitted.scale.setScalar(scale)
    const center = box.getCenter(new THREE.Vector3())
    if (anchor === 'origin') fitted.position.set(0, -box.min.y * scale, 0)
    else fitted.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    const wrapper = new THREE.Group()
    wrapper.add(fitted)
    return { object: wrapper, cleanup }
    // customize is keyed by variant: callers pass a fresh closure every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, size.w, size.d, size.h, rx, ry, rz, anchor, variant])
  useEffect(() => {
    // a model swapped in (or rebuilt): shadows and reflections must pick it up
    bumpScene()
    return () => built.cleanup?.()
  }, [built])
  return <primitive object={built.object} />
}

export function ModelOrFallback({
  name,
  size,
  children,
  ...options
}: {
  name: string
  size: { w: number; d: number; h: number }
  children: ReactNode
} & GlbOptions) {
  // BASE_URL keeps the path right when the site is served from a subfolder (GitHub Pages)
  const url = `${import.meta.env.BASE_URL}models/${name}.glb`
  const [hasGlb, setHasGlb] = useState(false)
  useEffect(() => {
    let alive = true
    probeGlb(url).then((ok) => alive && setHasGlb(ok))
    return () => {
      alive = false
    }
  }, [url])

  if (!hasGlb) return <>{children}</>
  return (
    <GlbErrorBoundary fallback={children}>
      <Suspense fallback={children}>
        <FittedGlb url={url} size={size} {...options} />
      </Suspense>
    </GlbErrorBoundary>
  )
}
