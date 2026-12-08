/*
 * Render quality, decided once at load.
 *
 * Lite mode is for modest computers (office laptops, integrated GPUs,
 * software rendering): pixel ratio 1, no MSAA, a small shadow map, no
 * post-processing and no realtime plate reflection. It is on with ?lite in
 * the URL, and on by itself when the browser reports that WebGL would run
 * with a major performance caveat (software rendering); ?full forces the
 * full quality back.
 */

function probe() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) return { webgl2: false, slow: true }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    const fast = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    fast?.getExtension('WEBGL_lose_context')?.loseContext()
    return { webgl2: true, slow: !fast }
  } catch {
    return { webgl2: false, slow: true }
  }
}

const params = new URLSearchParams(window.location.search)
const gpu = probe()

/** False when the browser has no WebGL 2 at all: the 3D view cannot start. */
export const WEBGL2 = gpu.webgl2

/** Lite rendering, from the URL or from a software-rendering browser. */
export const LITE = params.has('full') ? false : params.has('lite') || gpu.slow

/** True when lite mode was turned on by detection rather than by the link. */
export const LITE_AUTO = LITE && !params.has('lite')

/** The same page in the other quality mode. */
export function qualitySwitchUrl() {
  const next = new URLSearchParams(window.location.search)
  next.delete('lite')
  next.delete('full')
  next.set(LITE ? 'full' : 'lite', '')
  return `${window.location.pathname}?${next.toString().replace(/=(&|$)/g, '$1')}${window.location.hash}`
}
