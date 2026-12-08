import * as THREE from 'three'
import { LITE } from '../utils/quality'
import { clamp01, createCanvas, makeFbm, makeValueNoise, mulberry32 } from './noise'

/**
 * Procedural, tileable PBR textures painted on canvases.
 * Each set is generated lazily once and cached for the whole session.
 * Every set also records the real-world size (meters) of one tile so
 * callers can compute repeats from physical dimensions.
 */

export interface TextureSet {
  map?: THREE.Texture
  roughnessMap?: THREE.Texture
  bumpMap?: THREE.Texture
  /** Real-world size of one tile in meters (x, y in texture space). */
  tile: [number, number]
}

const cache = new Map<string, TextureSet>()

function cached(key: string, build: () => TextureSet): TextureSet {
  let set = cache.get(key)
  if (!set) {
    set = build()
    cache.set(key, set)
  }
  return set
}

function toTexture(canvas: HTMLCanvasElement, color: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

/**
 * Paints three canvases (color, roughness, height) in a single pixel pass.
 * Lite mode paints them at half resolution: a quarter of the work, sampling
 * every other pixel so the pattern and its tiling stay the same.
 */
function paint(
  fullW: number,
  fullH: number,
  pixel: (x: number, y: number) => { r: number; g: number; b: number; rough: number; height: number },
  wants: { color?: boolean; rough?: boolean; height?: boolean } = { color: true, rough: true, height: true },
) {
  const step = LITE ? 2 : 1
  const w = fullW / step
  const h = fullH / step
  const color = createCanvas(w, h)
  const rough = createCanvas(w, h)
  const height = createCanvas(w, h)
  const ci = color.ctx.createImageData(w, h)
  const ri = rough.ctx.createImageData(w, h)
  const hi = height.ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = pixel(x * step, y * step)
      const i = (y * w + x) * 4
      ci.data[i] = clamp01(p.r) * 255
      ci.data[i + 1] = clamp01(p.g) * 255
      ci.data[i + 2] = clamp01(p.b) * 255
      ci.data[i + 3] = 255
      const rv = clamp01(p.rough) * 255
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rv
      ri.data[i + 3] = 255
      const hv = clamp01(p.height) * 255
      hi.data[i] = hi.data[i + 1] = hi.data[i + 2] = hv
      hi.data[i + 3] = 255
    }
  }
  color.ctx.putImageData(ci, 0, 0)
  rough.ctx.putImageData(ri, 0, 0)
  height.ctx.putImageData(hi, 0, 0)
  return {
    map: wants.color ? toTexture(color.canvas, true) : undefined,
    roughnessMap: wants.rough ? toTexture(rough.canvas, false) : undefined,
    bumpMap: wants.height ? toTexture(height.canvas, false) : undefined,
  }
}

// canvas data is sRGB, so mix in sRGB space using the raw hex components
const srgb = (c: string) => {
  const n = parseInt(c.slice(1), 16)
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}
const mix = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }, t: number) => ({
  r: a.r + (b.r - a.r) * t,
  g: a.g + (b.g - a.g) * t,
  b: a.b + (b.b - a.b) * t,
})

/* ------------------------------------------------------------------ */
/* Plate textures                                                      */
/* ------------------------------------------------------------------ */

/** Brushed stainless: fine streaks along X in the roughness channel. */
export function brushedSteel(): TextureSet {
  return cached('brushedSteel', () => {
    const W = 1024
    const H = 1024
    const streaks = makeValueNoise(11, 4, 512)
    const streaks2 = makeValueNoise(12, 16, 1024)
    const blotch = makeFbm(13, 3, 3)
    const set = paint(
      W,
      H,
      (x, y) => {
        const u = x / W
        const v = y / H
        const s = streaks(u * 4, v * 512) * 0.6 + streaks2(u * 16, v * 1024) * 0.4
        const b = blotch(u, v)
        return { r: 0, g: 0, b: 0, rough: 0.72 + s * 0.22 + b * 0.08, height: 0.5 + (s - 0.5) * 0.6 }
      },
      { rough: true, height: true },
    )
    return { ...set, tile: [0.6, 0.6] }
  })
}

/** Natural bamboo: horizontally laminated strips with grain and nodes. */
export function bamboo(): TextureSet {
  return cached('bamboo', () => {
    const W = 2048
    const H = 1024
    const strips = 24
    const sh = H / strips
    const rand = mulberry32(21)
    const stripTone = Array.from({ length: strips }, () => rand())
    const nodes = Array.from({ length: strips }, () => [rand() * W, rand() * W])
    const grain = makeValueNoise(22, 12, 512)
    const fiber = makeValueNoise(23, 64, 1024)
    const light = srgb('#e2c18c')
    const mid = srgb('#c99e62')
    const dark = srgb('#8a6435')
    const set = paint(W, H, (x, y) => {
      const strip = Math.min(strips - 1, Math.floor(y / sh))
      const t = (y - strip * sh) / sh
      const u = x / W
      const v = y / H
      const g = grain(u * 12, v * 512)
      const f = fiber(u * 64, v * 1024)
      let c = mix(light, mid, stripTone[strip] * 0.7 + g * 0.3)
      c = mix(c, dark, Math.max(0, f - 0.62) * 0.9)
      // node bands
      let node = 0
      for (const nx of nodes[strip]) {
        let dx = Math.abs(x - nx)
        dx = Math.min(dx, W - dx)
        node = Math.max(node, Math.exp(-((dx / 7) ** 2)) * (0.6 + 0.4 * Math.sin(t * Math.PI)))
      }
      c = mix(c, dark, node * 0.55)
      // glue seam between strips
      const seam = Math.min(t, 1 - t) < 0.035 ? 1 : 0
      c = mix(c, dark, seam * 0.45)
      return {
        ...c,
        rough: 0.82 + (f - 0.5) * 0.12 + seam * 0.1,
        height: 0.55 + (g - 0.5) * 0.15 + node * 0.25 - seam * 0.35,
      }
    })
    return { ...set, tile: [1.0, 0.5] }
  })
}

/** Light mineral terrazzo with scattered stone chips. */
export function terrazzo(): TextureSet {
  return cached('terrazzo', () => {
    const S = 1024
    const tileMeters = 0.6
    const pxPerMm = S / (tileMeters * 1000)
    const base = createCanvas(S, S)
    const rough = createCanvas(S, S)
    const speck = makeFbm(31, 32, 3)
    const img = base.ctx.createImageData(S, S)
    const rimg = rough.ctx.createImageData(S, S)
    const cream = srgb('#ebe5d9')
    const shade = srgb('#d6cebf')
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const n = speck(x / S, y / S)
        const c = mix(cream, shade, n * 0.8)
        const i = (y * S + x) * 4
        img.data[i] = c.r * 255
        img.data[i + 1] = c.g * 255
        img.data[i + 2] = c.b * 255
        img.data[i + 3] = 255
        const r = (0.82 + (n - 0.5) * 0.1) * 255
        rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = r
        rimg.data[i + 3] = 255
      }
    }
    base.ctx.putImageData(img, 0, 0)
    rough.ctx.putImageData(rimg, 0, 0)

    const rand = mulberry32(32)
    const palette = ['#8f8b85', '#b9b3aa', '#c27a57', '#2f2d2b', '#f7f5f0', '#9aa68e', '#d8b78e', '#6d6862']
    const chip = (cx: number, cy: number, r: number, color: string, roughVal: number) => {
      const sides = 5 + Math.floor(rand() * 4)
      const rot = rand() * Math.PI * 2
      const pts: [number, number][] = []
      for (let k = 0; k < sides; k++) {
        const a = rot + (k / sides) * Math.PI * 2
        const rr = r * (0.6 + rand() * 0.5)
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr * (0.6 + rand() * 0.4)])
      }
      // draw wrapped copies so the tile stays seamless
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          const x0 = cx + ox
          const y0 = cy + oy
          if (x0 < -r * 2 || x0 > S + r * 2 || y0 < -r * 2 || y0 > S + r * 2) continue
          for (const [ctx, fill] of [
            [base.ctx, color],
            [rough.ctx, `rgb(${roughVal},${roughVal},${roughVal})`],
          ] as const) {
            ctx.beginPath()
            pts.forEach(([px, py], k) => (k ? ctx.lineTo(x0 + px, y0 + py) : ctx.moveTo(x0 + px, y0 + py)))
            ctx.closePath()
            ctx.fillStyle = fill
            ctx.fill()
          }
        }
      }
    }
    // larger chips first, then a dense layer of small grit
    for (let k = 0; k < 260; k++) {
      const color = palette[Math.floor(rand() * palette.length)]
      chip(rand() * S, rand() * S, (4 + rand() * 9) * pxPerMm, color, 150 + rand() * 40)
    }
    for (let k = 0; k < 2600; k++) {
      const color = palette[Math.floor(rand() * palette.length)]
      chip(rand() * S, rand() * S, (0.8 + rand() * 2.2) * pxPerMm, color, 170 + rand() * 40)
    }
    return {
      map: toTexture(base.canvas, true),
      roughnessMap: toTexture(rough.canvas, false),
      tile: [tileMeters, tileMeters],
    }
  })
}

/** Very fine noise for matte laminates (Fenix) and bead-blasted aluminium. */
export function fineNoise(key: string, seed: number, amplitude: number): TextureSet {
  return cached(`fine-${key}`, () => {
    const S = 512
    const n1 = makeValueNoise(seed, 256)
    const n2 = makeFbm(seed + 7, 4, 3)
    const set = paint(
      S,
      S,
      (x, y) => {
        const u = x / S
        const v = y / S
        const n = n1(u * 256, v * 256) * 0.6 + n2(u, v) * 0.4
        return { r: 0, g: 0, b: 0, rough: 1 - amplitude + n * amplitude, height: 0.5 + (n - 0.5) * 0.5 }
      },
      { rough: true, height: true },
    )
    return { ...set, tile: [0.25, 0.25] }
  })
}

/* ------------------------------------------------------------------ */
/* Wood for the legs                                                   */
/* ------------------------------------------------------------------ */

export interface WoodTones {
  light: string
  dark: string
  pore: string
}

/** Straight-grain wood with the grain running along texture Y. */
export function wood(key: string, seed: number, tones: WoodTones): TextureSet {
  return cached(`wood-${key}`, () => {
    const W = 512
    const H = 2048
    const warp = makeFbm(seed, 3, 4)
    const streak = makeValueNoise(seed + 1, 48, 6)
    const pores = makeValueNoise(seed + 2, 256, 96)
    const light = srgb(tones.light)
    const dark = srgb(tones.dark)
    const pore = srgb(tones.pore)
    const set = paint(W, H, (x, y) => {
      const u = x / W
      const v = y / H
      const w = warp(u, v)
      const ring = 0.5 + 0.5 * Math.sin((u * 9 + w * 2.2) * Math.PI * 2)
      const s = streak(u * 48, v * 6)
      const p = pores(u * 256, v * 96)
      let c = mix(light, dark, ring * 0.55 + s * 0.35)
      const poreMask = p > 0.78 ? (p - 0.78) * 4 : 0
      c = mix(c, pore, poreMask * 0.6)
      return { ...c, rough: 0.7 + poreMask * 0.25 + (s - 0.5) * 0.1, height: 0.6 - poreMask * 0.5 + ring * 0.1 }
    })
    return { ...set, tile: [0.25, 1.0] }
  })
}

/* ------------------------------------------------------------------ */
/* Room                                                                */
/* ------------------------------------------------------------------ */

/** Oak strip parquet, planks running along X. Tile is 2.4 m by 1.2 m. */
export function parquet(): TextureSet {
  return cached('parquet', () => {
    const W = 2048
    const H = 1024
    const tile: [number, number] = [2.4, 1.2]
    const plankW = 0.15
    const plankL = 1.2
    const rows = Math.round(tile[1] / plankW)
    const rand = mulberry32(41)
    const offsets = Array.from({ length: rows }, () => rand())
    const tones = Array.from({ length: rows * 4 }, () => rand())
    const grain = makeValueNoise(42, 24, 256)
    const ring = makeFbm(43, 4, 3)
    const light = srgb('#c8a275')
    const dark = srgb('#8e6a45')
    const set = paint(W, H, (x, y) => {
      const mx = (x / W) * tile[0]
      const my = (y / H) * tile[1]
      const row = Math.min(rows - 1, Math.floor(my / plankW))
      const ty = (my - row * plankW) / plankW
      const shifted = mx + offsets[row] * plankL
      const col = Math.floor(shifted / plankL)
      const tx = shifted / plankL - col
      const tone = tones[(row * 4 + (((col % 4) + 4) % 4)) % tones.length]
      const g = grain((x / W) * 24, (y / H) * 256)
      const r = ring(x / W, y / H)
      const rings = 0.5 + 0.5 * Math.sin((ty * 3 + r * 4 + tone * 5) * Math.PI)
      let c = mix(light, dark, tone * 0.5 + rings * 0.25 + g * 0.2)
      const gap = Math.min(ty, 1 - ty) < 0.012 || Math.min(tx, 1 - tx) < 0.0025 ? 1 : 0
      c = mix(c, srgb('#3d2c1c'), gap * 0.7)
      return { ...c, rough: 0.55 + g * 0.15 + gap * 0.3, height: 0.6 + g * 0.1 - gap * 0.6 }
    })
    return { ...set, tile }
  })
}

/** Polished concrete (beton cire) with soft clouding and trowel marks. */
export function concrete(): TextureSet {
  return cached('concrete', () => {
    const S = 1024
    const cloud = makeFbm(51, 3, 5)
    const fine = makeValueNoise(52, 256)
    const trowel = makeFbm(53, 6, 2)
    const light = srgb('#c4beb4')
    const dark = srgb('#8f8981')
    const set = paint(S, S, (x, y) => {
      const u = x / S
      const v = y / S
      const c0 = cloud(u, v)
      const f = fine(u * 256, v * 256)
      const t = 0.5 + 0.5 * Math.sin((u + v * 0.6 + trowel(u, v) * 1.5) * Math.PI * 14)
      const c = mix(light, dark, c0 * 0.7 + f * 0.1 + t * 0.06)
      return { ...c, rough: 0.5 + c0 * 0.25 + t * 0.08, height: 0.5 + (f - 0.5) * 0.2 }
    })
    return { ...set, tile: [2.0, 2.0] }
  })
}

/* ------------------------------------------------------------------ */
/* Screens                                                             */
/* ------------------------------------------------------------------ */

/** Dark, minimal wallpaper for an emissive screen. */
export function wallpaper(key: string, w: number, h: number, hues: [string, string, string]): THREE.Texture {
  const set = cached(`wall-${key}`, () => {
    const { canvas, ctx } = createCanvas(w, h)
    const bg = ctx.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#07080c')
    bg.addColorStop(1, '#0d0f16')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    const orb = (x: number, y: number, r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, color)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = alpha
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
    }
    orb(w * 0.28, h * 0.72, w * 0.5, hues[0], 0.8)
    orb(w * 0.74, h * 0.3, w * 0.42, hues[1], 0.65)
    orb(w * 0.55, h * 0.95, w * 0.34, hues[2], 0.5)
    // menu bar style strip at the top
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fillRect(0, 0, w, h * 0.022)
    return { map: toTexture(canvas, true), tile: [1, 1] }
  })
  return set.map as THREE.Texture
}

/** Generic glyph icons for the Stream Deck LCD keys. */
export function deckKeyIcon(index: number): THREE.Texture {
  const set = cached(`deck-${index}`, () => {
    const S = 128
    const { canvas, ctx } = createCanvas(S, S)
    const palettes = [
      ['#ff5f6d', '#ffc371'],
      ['#36d1dc', '#5b86e5'],
      ['#a18cd1', '#fbc2eb'],
      ['#43e97b', '#38f9d7'],
      ['#f7971e', '#ffd200'],
      ['#e0e0e0', '#7f8c8d'],
      ['#fc466b', '#3f5efb'],
      ['#11998e', '#38ef7d'],
    ]
    const [a, b] = palettes[index % palettes.length]
    const g = ctx.createLinearGradient(0, 0, S, S)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    ctx.fillStyle = '#0b0b0d'
    ctx.fillRect(0, 0, S, S)
    ctx.fillStyle = g
    ctx.globalAlpha = 0.9
    ctx.beginPath()
    ctx.roundRect(14, 14, S - 28, S - 28, 22)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 7
    const c = S / 2
    switch (index % 8) {
      case 0: // mic
        ctx.beginPath()
        ctx.roundRect(c - 10, c - 26, 20, 34, 10)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(c, c, 20, 0, Math.PI)
        ctx.stroke()
        break
      case 1: // play
        ctx.beginPath()
        ctx.moveTo(c - 14, c - 20)
        ctx.lineTo(c + 20, c)
        ctx.lineTo(c - 14, c + 20)
        ctx.fill()
        break
      case 2: // grid
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) ctx.fillRect(c - 22 + i * 26, c - 22 + j * 26, 18, 18)
        break
      case 3: // camera
        ctx.beginPath()
        ctx.roundRect(c - 26, c - 16, 36, 32, 6)
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(c + 12, c)
        ctx.lineTo(c + 28, c - 12)
        ctx.lineTo(c + 28, c + 12)
        ctx.fill()
        break
      case 4: // sun
        ctx.beginPath()
        ctx.arc(c, c, 12, 0, Math.PI * 2)
        ctx.fill()
        for (let k = 0; k < 8; k++) {
          const an = (k / 8) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(c + Math.cos(an) * 19, c + Math.sin(an) * 19)
          ctx.lineTo(c + Math.cos(an) * 28, c + Math.sin(an) * 28)
          ctx.stroke()
        }
        break
      case 5: // gear-ish
        ctx.beginPath()
        ctx.arc(c, c, 20, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(c, c, 7, 0, Math.PI * 2)
        ctx.fill()
        break
      case 6: // volume
        ctx.fillRect(c - 24, c - 8, 12, 16)
        ctx.beginPath()
        ctx.moveTo(c - 12, c - 8)
        ctx.lineTo(c + 2, c - 20)
        ctx.lineTo(c + 2, c + 20)
        ctx.lineTo(c - 12, c + 8)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(c + 6, c, 16, -0.8, 0.8)
        ctx.stroke()
        break
      default: // check
        ctx.beginPath()
        ctx.moveTo(c - 20, c)
        ctx.lineTo(c - 5, c + 16)
        ctx.lineTo(c + 22, c - 16)
        ctx.stroke()
    }
    return { map: toTexture(canvas, true), tile: [1, 1] }
  })
  return set.map as THREE.Texture
}

/** Stream Deck + touch strip and the URX44 LCD share this small display painter. */
export function smallDisplay(key: 'strip' | 'lcd'): THREE.Texture {
  const set = cached(`display-${key}`, () => {
    const W = key === 'strip' ? 512 : 256
    const H = key === 'strip' ? 64 : 96
    const { canvas, ctx } = createCanvas(W, H)
    if (key === 'strip') {
      const g = ctx.createLinearGradient(0, 0, W, 0)
      g.addColorStop(0, '#1b2735')
      g.addColorStop(0.5, '#273b5c')
      g.addColorStop(1, '#1b2735')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      const labels = ['VOL 62', 'MIC 48', 'CAM', 'FX 3']
      ctx.font = 'bold 22px -apple-system, Helvetica, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      labels.forEach((l, i) => {
        ctx.fillStyle = 'rgba(255,255,255,0.85)'
        ctx.fillText(l, (i + 0.5) * (W / 4), H / 2)
      })
    } else {
      ctx.fillStyle = '#0c1a14'
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = '#9fe7c4'
      ctx.font = 'bold 18px Menlo, monospace'
      ctx.fillText('IN1  -12dB', 12, 26)
      ctx.fillText('48kHz  32bit', 12, 52)
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < 3 ? '#4fe08f' : '#e0c84f'
        ctx.fillRect(12 + i * 58, 66, 44 - i * 6, 14)
      }
    }
    return { map: toTexture(canvas, true), tile: [1, 1] }
  })
  return set.map as THREE.Texture
}

/** iCUE-style widget dashboard for the Corsair Xeneon Edge (2560 x 720 panel, drawn at half size). */
export function xeneonDashboard(index: number): THREE.Texture {
  const set = cached(`xeneon-${index}`, () => {
    const W = 1280
    const H = 360
    const { canvas, ctx } = createCanvas(W, H)
    // full-bleed wallpaper so the image reads right up to the thin bezel
    const bg = ctx.createLinearGradient(0, 0, W, H)
    const stops = index === 0 ? ['#2b1d6b', '#7b3fa0', '#e06c8c'] : ['#14375e', '#2f6fa8', '#7cc6d6']
    stops.forEach((c, i) => bg.addColorStop(i / (stops.length - 1), c))
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    const glow = ctx.createRadialGradient(W * 0.7, H * 0.2, 10, W * 0.7, H * 0.2, W * 0.5)
    glow.addColorStop(0, 'rgba(255,255,255,0.25)')
    glow.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
    const card = (x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = 'rgba(8,10,20,0.45)'
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 18)
      ctx.fill()
    }
    const label = (text: string, x: number, y: number, size: number, color = 'rgba(255,255,255,0.9)') => {
      ctx.fillStyle = color
      ctx.font = `600 ${size}px -apple-system, Helvetica, sans-serif`
      ctx.fillText(text, x, y)
    }
    const gauge = (cx: number, cy: number, r: number, value: number, color: string, text: string, name: string) => {
      ctx.lineWidth = 14
      ctx.lineCap = 'round'
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'
      ctx.beginPath()
      ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25)
      ctx.stroke()
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * value))
      ctx.stroke()
      ctx.textAlign = 'center'
      label(text, cx, cy + 12, 34)
      label(name, cx, cy + r + 16, 20, 'rgba(255,255,255,0.55)')
      ctx.textAlign = 'left'
    }
    const pad = 12
    if (index === 0) {
      // system monitor: clock, CPU / GPU gauges, network graph
      card(pad, pad, 300, H - 2 * pad)
      label('14:32', pad + 34, 150, 84)
      label('Mardi 8 décembre', pad + 36, 200, 24, 'rgba(255,255,255,0.6)')
      label('Paris  6°', pad + 36, 290, 26, 'rgba(255,255,255,0.75)')
      card(340, pad, 520, H - 2 * pad)
      gauge(470, 170, 82, 0.42, '#f5c242', '42°', 'CPU')
      gauge(730, 170, 82, 0.63, '#ff6b4a', '63°', 'GPU')
      card(880, pad, W - 880 - pad, H - 2 * pad)
      label('Réseau', 905, 70, 24, 'rgba(255,255,255,0.6)')
      ctx.strokeStyle = '#4fd1ff'
      ctx.lineWidth = 4
      ctx.beginPath()
      for (let i = 0; i <= 30; i++) {
        const x = 905 + i * 11.5
        const y = 250 - 70 * (0.5 + 0.5 * Math.sin(i * 0.7) * Math.cos(i * 0.23))
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      label('312 Mb/s', 905, 310, 30)
    } else {
      // media and audio: now playing, volume sliders
      card(pad, pad, 560, H - 2 * pad)
      const art = ctx.createLinearGradient(50, 50, 260, 260)
      art.addColorStop(0, '#ff5f6d')
      art.addColorStop(1, '#5b2a86')
      ctx.fillStyle = art
      ctx.beginPath()
      ctx.roundRect(50, 50, 240, 240, 16)
      ctx.fill()
      label('En lecture', 320, 90, 22, 'rgba(255,255,255,0.55)')
      label('Midnight City', 320, 140, 36)
      label('M83', 320, 182, 26, 'rgba(255,255,255,0.7)')
      ctx.fillStyle = 'rgba(255,255,255,0.15)'
      ctx.fillRect(320, 240, 230, 6)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(320, 240, 140, 6)
      card(600, pad, W - 600 - pad, H - 2 * pad)
      const mixes: [string, number, string][] = [
        ['Système', 0.72, '#4fd1ff'],
        ['Musique', 0.55, '#9b7bff'],
        ['Discord', 0.38, '#5865f2'],
        ['Micro', 0.8, '#43e97b'],
      ]
      mixes.forEach(([name, v, color], i) => {
        const y = 85 + i * 70
        label(name, 630, y + 8, 24, 'rgba(255,255,255,0.75)')
        ctx.fillStyle = 'rgba(255,255,255,0.12)'
        ctx.fillRect(790, y - 6, 420, 12)
        ctx.fillStyle = color
        ctx.fillRect(790, y - 6, 420 * v, 12)
      })
    }
    return { map: toTexture(canvas, true), tile: [1, 1] }
  })
  return set.map as THREE.Texture
}

/** Returns a clone that shares the image but has its own repeat/rotation. */
export function variant(tex: THREE.Texture | undefined, repeatX: number, repeatY: number, rotation = 0) {
  if (!tex) return undefined
  const t = tex.clone()
  t.repeat.set(repeatX, repeatY)
  t.rotation = rotation
  t.center.set(0.5, 0.5)
  t.needsUpdate = true
  return t
}
