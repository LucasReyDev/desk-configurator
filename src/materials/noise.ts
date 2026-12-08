/** Small deterministic helpers for procedural canvas textures. */

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Tileable 2D value noise on a periodic lattice (px by py cells).
 * Sample with x in [0, px) and y in [0, py) for one seamless tile.
 */
export function makeValueNoise(seed: number, px: number, py: number = px) {
  const rand = mulberry32(seed)
  const grid = new Float32Array(px * py)
  for (let i = 0; i < grid.length; i++) grid[i] = rand()
  const at = (x: number, y: number) => grid[(((y % py) + py) % py) * px + (((x % px) + px) % px)]
  const smooth = (t: number) => t * t * (3 - 2 * t)
  return (x: number, y: number) => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = smooth(x - x0)
    const fy = smooth(y - y0)
    const a = at(x0, y0)
    const b = at(x0 + 1, y0)
    const c = at(x0, y0 + 1)
    const d = at(x0 + 1, y0 + 1)
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
}

/** Fractal noise built from tileable octaves; u, v in [0, 1). */
export function makeFbm(seed: number, basePeriod: number, octaves: number) {
  const layers = Array.from({ length: octaves }, (_, i) => ({
    noise: makeValueNoise(seed + i * 101, basePeriod * 2 ** i),
    period: basePeriod * 2 ** i,
    amp: 0.5 ** i,
  }))
  const norm = layers.reduce((s, l) => s + l.amp, 0)
  return (u: number, v: number) => {
    let sum = 0
    for (const l of layers) sum += l.noise(u * l.period, v * l.period) * l.amp
    return sum / norm
  }
}

export function createCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  return { canvas, ctx }
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
