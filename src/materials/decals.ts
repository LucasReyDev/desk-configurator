import * as THREE from 'three'
import { createCanvas } from './noise'

const cache = new Map<string, THREE.CanvasTexture>()

/**
 * Canvas-painted texture (printed labels, screens), drawn once and cached
 * for the session. Size is in pixels; the drawing callback paints on a
 * transparent canvas.
 */
export function canvasTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  let tex = cache.get(key)
  if (!tex) {
    const { canvas, ctx } = createCanvas(w, h)
    draw(ctx, w, h)
    tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    tex.needsUpdate = true
    cache.set(key, tex)
  }
  return tex
}

/** Material for a printed decal: transparent, pulled toward the camera so it wins over the surface it sits on. */
export function decalMaterial(map: THREE.Texture, roughness = 0.6) {
  return new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness,
    metalness: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}

/** Rounded rectangle path helper for canvas drawings. */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
