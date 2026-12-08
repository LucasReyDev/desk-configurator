import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import type { FloorType } from '../store/useSetupStore'
import { concrete, fineNoise, parquet, variant } from '../materials/textures'
import { createCanvas } from '../materials/noise'
import { roomBounds } from '../utils/room'

/** Real size of one wall noise tile (the old 10 m wall used 20 repeats). */
const WALL_NOISE_TILE = 0.5
const SKIRT_H = 0.08
const SKIRT_T = 0.012

/** Left wall thickness, shown by the window reveals. */
const WALL_T = 0.15
/** Windows keep this far from the corners; Decor lets tall items use the last 0.55 m of the left wall. */
const WIN_EDGE = 0.5
const FRAME_W = 0.06
const FRAME_D = 0.07
/** Frame plane, set back in the reveal toward the outside. */
const FRAME_Z = -0.1
/** The outdoor backdrop texture spans world Y from SKY_Y0 to SKY_Y0 + SKY_SPAN and repeats every SKY_TILE. */
const SKY_Y0 = -3
const SKY_SPAN = 9.6
const SKY_TILE = 8
const HORIZON_Y = 0.9

interface WindowLayout {
  sill: number
  height: number
  width: number
  /** world Z of each window center */
  centers: number[]
}

/**
 * Tall windows in the left wall, centered on the room depth: two when the
 * wall is long enough, else one, else none. The sill sits 0.45 to 0.6 m up
 * and the head keeps 25 cm under the ceiling.
 */
function windowLayout(zBack: number, zFront: number, H: number): WindowLayout | null {
  const D = zFront - zBack
  const cz = (zBack + zFront) / 2
  const topMax = H - 0.25
  const sill = Math.min(0.6, Math.max(0.45, topMax - 2.1))
  const height = Math.min(2.1, topMax - sill)
  if (height < 1) return null
  const gap = Math.min(1.4, Math.max(0.45, D * 0.15))
  const pairWidth = (D - 2 * WIN_EDGE - gap) / 2
  if (pairWidth >= 0.8) {
    const width = Math.min(1.05, pairWidth)
    const off = (width + gap) / 2
    return { sill, height, width, centers: [cz - off, cz + off] }
  }
  const single = D - 2 * WIN_EDGE
  if (single >= 0.7) return { sill, height, width: Math.min(1.05, single), centers: [cz] }
  return null
}

/**
 * Floor sized to the room. Repeats come from the real size, and the offset
 * anchors the pattern to the desk origin so planks do not slide when the
 * room is resized.
 */
function useFloorMaterial(type: FloorType, width: number, depth: number, cx: number, cz: number) {
  const mat = useMemo(() => {
    const set = type === 'parquet' ? parquet() : concrete()
    const [tx, ty] = set.tile
    const rx = width / tx
    const ry = depth / ty
    // plane local +Y points to world -Z once laid flat, hence the sign on cz
    const ox = cx / tx
    const oy = -cz / ty
    const tex = (t: THREE.Texture | undefined) => {
      const v = variant(t, rx, ry)
      v?.offset.set(ox, oy)
      return v ?? null
    }
    return new THREE.MeshPhysicalMaterial({
      map: tex(set.map),
      roughnessMap: tex(set.roughnessMap),
      bumpMap: tex(set.bumpMap),
      bumpScale: type === 'parquet' ? 0.5 : 0.15,
      roughness: type === 'parquet' ? 0.8 : 0.75,
      clearcoat: type === 'parquet' ? 0.25 : 0.4,
      clearcoatRoughness: type === 'parquet' ? 0.35 : 0.25,
    })
  }, [type, width, depth, cx, cz])
  useEffect(
    () => () => {
      mat.map?.dispose()
      mat.roughnessMap?.dispose()
      mat.bumpMap?.dispose()
      mat.dispose()
    },
    [mat],
  )
  return mat
}

/** Light plaster, with the bump noise repeated per real surface size. */
function useWallMaterial(width: number, height: number) {
  const mat = useMemo(() => {
    const n = fineNoise('wall', 121, 0.1)
    return new THREE.MeshStandardMaterial({
      color: '#e9e5de',
      roughness: 0.92,
      bumpMap: variant(n.bumpMap, width / WALL_NOISE_TILE, height / WALL_NOISE_TILE) ?? null,
      bumpScale: 0.25,
      side: THREE.FrontSide,
    })
  }, [width, height])
  useEffect(
    () => () => {
      mat.bumpMap?.dispose()
      mat.dispose()
    },
    [mat],
  )
  return mat
}

interface SkirtingProps {
  /** wall base point, at floor level */
  position: [number, number, number]
  /** Y rotation turning the plane's +Z normal toward the room interior */
  rotY: number
  /** length of the inward face */
  length: number
  /** length of the top strip (longer on back/front walls so corners do not overlap) */
  topLength: number
  material: THREE.Material
}

/**
 * Skirting board as two single-sided planes (inward face and top strip), so
 * the near walls' boards are culled like the walls when orbiting outside.
 */
function Skirting({ position, rotY, length, topLength, material }: SkirtingProps) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, SKIRT_H / 2, SKIRT_T]} material={material} receiveShadow>
        <planeGeometry args={[length, SKIRT_H]} />
      </mesh>
      <mesh position={[0, SKIRT_H, SKIRT_T / 2]} rotation={[-Math.PI / 2, 0, 0]} material={material} receiveShadow>
        <planeGeometry args={[topLength, SKIRT_T]} />
      </mesh>
    </group>
  )
}

/**
 * Left wall as a shape with the window openings cut out. Local axes match the
 * old plane (rotated +90 deg about Y): local x runs toward world -Z, local +Z
 * faces the room. UVs are remapped to 0..1 so the shared plaster bump repeat
 * stays in real size.
 */
function useLeftWallGeometry(D: number, H: number, cz: number, win: WindowLayout | null) {
  const geo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-D / 2, 0)
    shape.lineTo(D / 2, 0)
    shape.lineTo(D / 2, H)
    shape.lineTo(-D / 2, H)
    shape.closePath()
    if (win) {
      for (const wz of win.centers) {
        const u = cz - wz
        const hole = new THREE.Path()
        hole.moveTo(u - win.width / 2, win.sill)
        hole.lineTo(u - win.width / 2, win.sill + win.height)
        hole.lineTo(u + win.width / 2, win.sill + win.height)
        hole.lineTo(u + win.width / 2, win.sill)
        hole.closePath()
        shape.holes.push(hole)
      }
    }
    const g = new THREE.ShapeGeometry(shape)
    // ShapeGeometry UVs are in meters, the plaster material expects 0..1 like a plane
    const pos = g.getAttribute('position')
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + D / 2) / D, pos.getY(i) / H)
    uv.needsUpdate = true
    return g
  }, [D, H, cz, win])
  useEffect(() => () => geo.dispose(), [geo])
  return geo
}

/** Soft daylight sky over a hazy tree line, painted in world-height bands so the horizon sits at eye level. */
function paintSky() {
  const W = 1024
  const S = 1024
  const { canvas, ctx } = createCanvas(W, S)
  const py = (y: number) => (1 - (y - SKY_Y0) / SKY_SPAN) * S
  const sky = ctx.createLinearGradient(0, py(SKY_Y0 + SKY_SPAN), 0, py(HORIZON_Y - 0.2))
  sky.addColorStop(0, '#8db4dc')
  sky.addColorStop(0.45, '#bcd5eb')
  sky.addColorStop(0.85, '#e4edf0')
  sky.addColorStop(1, '#f1f0ea')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, S)
  // a few soft clouds
  const cloud = (x: number, y: number, r: number, a: number) => {
    for (const ox of [-W, 0, W]) {
      const g = ctx.createRadialGradient(x + ox, py(y), 0, x + ox, py(y), r)
      g.addColorStop(0, `rgba(255,255,255,${a})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(x + ox - r, py(y) - r, r * 2, r * 2)
    }
  }
  cloud(180, 3.6, 120, 0.55)
  cloud(300, 3.5, 90, 0.45)
  cloud(690, 4.4, 150, 0.4)
  cloud(860, 2.9, 80, 0.35)
  // tree lines: integer frequencies keep the silhouette seamless across the tile
  const ridge = (base: number, amps: [number, number, number][], color: string) => {
    ctx.beginPath()
    ctx.moveTo(0, S)
    for (let x = 0; x <= W; x += 4) {
      const t = x / W
      let y = base
      for (const [a, f, ph] of amps) y += a * Math.abs(Math.sin(Math.PI * (f * t + ph)))
      ctx.lineTo(x, py(y))
    }
    ctx.lineTo(W, S)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  ridge(
    HORIZON_Y,
    [
      [0.35, 5, 0.1],
      [0.18, 13, 0.3],
      [0.06, 41, 0.7],
    ],
    '#b9c6b4',
  )
  ridge(
    HORIZON_Y - 0.55,
    [
      [0.45, 7, 0.6],
      [0.2, 17, 0.2],
      [0.07, 53, 0.4],
    ],
    '#93a68c',
  )
  ridge(
    HORIZON_Y - 1.6,
    [
      [0.5, 4, 0.35],
      [0.25, 11, 0.8],
    ],
    '#7d9276',
  )
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

interface WindowKit {
  box: THREE.BoxGeometry
  plane: THREE.PlaneGeometry
  roll: THREE.CylinderGeometry
  frame: THREE.Material
  handle: THREE.Material
  glass: THREE.Material
  sill: THREE.Material
  reveal: THREE.Material
  blind: THREE.Material
}

interface WindowUnitProps {
  kit: WindowKit
  x: number
  z: number
  win: WindowLayout
}

/**
 * One window, authored in wall-local axes (x along the wall, y up from the
 * sill, +z into the room): reveals, stone sill, white frame with mullion and
 * transom, glass, and a roller blind pulled a third of the way down the fanlight.
 */
function WindowUnit({ kit, x, z, win }: WindowUnitProps) {
  const { width: w, height: h } = win
  const inner = w - 2 * FRAME_W
  const transomY = h > 1.5 ? h - 0.42 : h
  const handleY = Math.min(1.05 - win.sill, transomY - 0.2)
  return (
    <group position={[x, win.sill, z]} rotation={[0, Math.PI / 2, 0]}>
      {/* reveals: single-sided, facing into the opening */}
      <mesh
        geometry={kit.plane}
        material={kit.reveal}
        position={[-w / 2, h / 2, -WALL_T / 2]}
        rotation={[0, Math.PI / 2, 0]}
        scale={[WALL_T, h, 1]}
        receiveShadow
      />
      <mesh
        geometry={kit.plane}
        material={kit.reveal}
        position={[w / 2, h / 2, -WALL_T / 2]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={[WALL_T, h, 1]}
        receiveShadow
      />
      <mesh
        geometry={kit.plane}
        material={kit.reveal}
        position={[0, h, -WALL_T / 2]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[w, WALL_T, 1]}
      />
      {/* stone sill: fills the reveal bottom and lips 5 cm into the room */}
      <mesh
        geometry={kit.box}
        material={kit.sill}
        position={[0, -0.0125, -WALL_T / 2 + 0.025]}
        scale={[w + 0.08, 0.025, WALL_T + 0.05]}
        receiveShadow
      />
      {/* frame */}
      <mesh
        geometry={kit.box}
        material={kit.frame}
        position={[-w / 2 + FRAME_W / 2, h / 2, FRAME_Z]}
        scale={[FRAME_W, h, FRAME_D]}
      />
      <mesh
        geometry={kit.box}
        material={kit.frame}
        position={[w / 2 - FRAME_W / 2, h / 2, FRAME_Z]}
        scale={[FRAME_W, h, FRAME_D]}
      />
      <mesh
        geometry={kit.box}
        material={kit.frame}
        position={[0, h - FRAME_W / 2, FRAME_Z]}
        scale={[inner, FRAME_W, FRAME_D]}
      />
      <mesh
        geometry={kit.box}
        material={kit.frame}
        position={[0, FRAME_W / 2, FRAME_Z]}
        scale={[inner, FRAME_W, FRAME_D]}
      />
      {transomY < h && (
        <mesh
          geometry={kit.box}
          material={kit.frame}
          position={[0, transomY, FRAME_Z]}
          scale={[inner, 0.055, FRAME_D]}
        />
      )}
      <mesh
        geometry={kit.box}
        material={kit.frame}
        position={[0, (FRAME_W + transomY) / 2, FRAME_Z]}
        scale={[0.07, transomY - FRAME_W, FRAME_D + 0.01]}
      />
      <mesh
        geometry={kit.box}
        material={kit.handle}
        position={[0, handleY, FRAME_Z + (FRAME_D + 0.01) / 2 + 0.009]}
        scale={[0.018, 0.13, 0.018]}
      />
      <mesh
        geometry={kit.plane}
        material={kit.glass}
        position={[0, h / 2, FRAME_Z]}
        scale={[inner, h - 2 * FRAME_W, 1]}
      />
      {/* roller blind just inside the head, room side of the frame */}
      <mesh
        geometry={kit.roll}
        material={kit.blind}
        position={[0, h - 0.035, -0.035]}
        rotation={[0, 0, Math.PI / 2]}
        scale={[0.028, w - 0.03, 0.028]}
      />
      <mesh
        geometry={kit.plane}
        material={kit.blind}
        position={[0, h - 0.035 - 0.16, -0.03]}
        scale={[w - 0.05, 0.32, 1]}
      />
      <mesh
        geometry={kit.box}
        material={kit.handle}
        position={[0, h - 0.035 - 0.32, -0.03]}
        scale={[w - 0.05, 0.018, 0.012]}
      />
    </group>
  )
}

interface WindowsProps {
  win: WindowLayout
  xMin: number
  xMax: number
  zBack: number
  zFront: number
  H: number
}

/**
 * Window fittings and the outdoor backdrop. Like the walls, they disappear
 * when the camera is behind the left wall, and the backdrop only shows from
 * inside the room, where nothing but the openings can reveal it.
 */
function Windows({ win, xMin, xMax, zBack, zFront, H }: WindowsProps) {
  const group = useRef<THREE.Group>(null)
  const backdrop = useRef<THREE.Mesh>(null)
  const kit = useMemo<WindowKit & { skyTex: THREE.Texture; sky: THREE.MeshBasicMaterial }>(() => {
    const skyTex = paintSky()
    return {
      box: new THREE.BoxGeometry(1, 1, 1),
      plane: new THREE.PlaneGeometry(1, 1),
      roll: new THREE.CylinderGeometry(1, 1, 1, 12),
      frame: new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.45 }),
      handle: new THREE.MeshStandardMaterial({ color: '#c9cacc', metalness: 0.8, roughness: 0.35 }),
      glass: new THREE.MeshStandardMaterial({
        color: '#dbe8ea',
        roughness: 0.04,
        metalness: 0,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }),
      sill: new THREE.MeshStandardMaterial({ color: '#ecebe6', roughness: 0.35 }),
      reveal: new THREE.MeshStandardMaterial({ color: '#e9e5de', roughness: 0.92 }),
      blind: new THREE.MeshStandardMaterial({ color: '#eee9e0', roughness: 0.95 }),
      skyTex,
      // stays at or under 1.0 so bloom (threshold 1) does not flare the whole opening; fog would grey it out
      sky: new THREE.MeshBasicMaterial({ map: skyTex, fog: false }),
    }
  }, [])
  useEffect(
    () => () => {
      for (const v of Object.values(kit)) v.dispose()
    },
    [kit],
  )

  const D = zFront - zBack
  const cz = (zBack + zFront) / 2
  // backdrop far wider and taller than the wall so oblique views through the openings never reach its edges
  const skyW = D + 8
  const skyH = H + 6
  const skyGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(skyW, skyH)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (skyW / SKY_TILE), (uv.getY(i) * skyH + (H / 2 - skyH / 2 - SKY_Y0)) / SKY_SPAN)
    }
    uv.needsUpdate = true
    return g
  }, [skyW, skyH, H])
  useEffect(() => () => skyGeo.dispose(), [skyGeo])

  useFrame(({ camera }) => {
    const p = camera.position
    const inFront = p.x > xMin
    if (group.current) group.current.visible = inFront
    if (backdrop.current) {
      backdrop.current.visible = inFront && p.x < xMax && p.z > zBack && p.z < zFront && p.y > 0 && p.y < H
    }
  })

  return (
    <group ref={group}>
      {win.centers.map((z) => (
        <WindowUnit key={z} kit={kit} x={xMin} z={z} win={win} />
      ))}
      <mesh
        ref={backdrop}
        geometry={skyGeo}
        material={kit.sky}
        position={[xMin - WALL_T - 0.9, H / 2, cz]}
        rotation={[0, Math.PI / 2, 0]}
      />
    </group>
  )
}

interface DaylightProps {
  win: WindowLayout | null
  xMin: number
  cz: number
}

/**
 * One soft, non-shadowing area light filling the window openings. It stays
 * mounted (at zero intensity without windows) so toggling the windows does
 * not change the light count and recompile every shader.
 */
function Daylight({ win, xMin, cz }: DaylightProps) {
  const light = useRef<THREE.RectAreaLight>(null)
  const z0 = win ? win.centers[0] - win.width / 2 : cz - 0.5
  const z1 = win ? win.centers[win.centers.length - 1] + win.width / 2 : cz + 0.5
  const y = win ? win.sill + win.height / 2 : 1.4
  const zc = (z0 + z1) / 2
  useLayoutEffect(() => {
    // lights aim their -Z at the lookAt target: face the room interior (+X)
    light.current?.lookAt(xMin + 1, y, zc)
  }, [xMin, y, zc])
  return (
    <rectAreaLight
      ref={light}
      position={[xMin + 0.02, y, zc]}
      width={z1 - z0}
      height={win ? win.height : 1}
      color="#eef3ff"
      intensity={win ? 0.6 : 0}
    />
  )
}

/**
 * Room box sized from the config. Every surface is single-sided and faces the
 * interior, so walls and ceiling between the camera and the desk are culled
 * when orbiting outside. Walls never cast shadows, so the key light reaches
 * the desk wherever it sits.
 */
export function Room() {
  const c = useSetupStore(
    useShallow((s) => ({
      depth: s.config.depth,
      wallGap: s.config.wallGap,
      roomWidth: s.config.roomWidth,
      roomDepth: s.config.roomDepth,
      roomHeight: s.config.roomHeight,
      deskOffsetX: s.config.deskOffsetX,
      floorType: s.config.floorType,
      windowsOn: s.config.windowsOn,
    })),
  )
  const { xMin, xMax, zBack, zFront, height: H, centerX } = roomBounds(c)
  const W = xMax - xMin
  const D = zFront - zBack
  const cz = (zBack + zFront) / 2

  const floor = useFloorMaterial(c.floorType, W, D, centerX, cz)
  const wallWide = useWallMaterial(W, H)
  const wallSide = useWallMaterial(D, H)
  const ceiling = useWallMaterial(W, D)
  const win = useMemo(() => (c.windowsOn ? windowLayout(zBack, zFront, H) : null), [c.windowsOn, zBack, zFront, H])
  const leftWall = useLeftWallGeometry(D, H, cz, win)
  const skirt = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.6, side: THREE.FrontSide }),
    [],
  )
  useEffect(() => () => skirt.dispose(), [skirt])

  // side boards stop at the back/front boards' faces; top strips likewise
  const sideLen = D - 2 * SKIRT_T

  return (
    <group>
      <mesh position={[centerX, 0, cz]} rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>

      {/* back wall (behind the desk), faces +Z */}
      <mesh position={[centerX, H / 2, zBack]} material={wallWide} receiveShadow>
        <planeGeometry args={[W, H]} />
      </mesh>
      {/* front wall (behind the user), faces -Z */}
      <mesh position={[centerX, H / 2, zFront]} rotation={[0, Math.PI, 0]} material={wallWide} receiveShadow>
        <planeGeometry args={[W, H]} />
      </mesh>
      {/* left wall, faces +X, with the window openings cut out (origin at its base) */}
      <mesh
        position={[xMin, 0, cz]}
        rotation={[0, Math.PI / 2, 0]}
        geometry={leftWall}
        material={wallSide}
        receiveShadow
      />
      {/* right wall, faces -X */}
      <mesh position={[xMax, H / 2, cz]} rotation={[0, -Math.PI / 2, 0]} material={wallSide} receiveShadow>
        <planeGeometry args={[D, H]} />
      </mesh>
      {/* ceiling, faces down */}
      <mesh position={[centerX, H, cz]} rotation={[Math.PI / 2, 0, 0]} material={ceiling} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>

      <Skirting position={[centerX, 0, zBack]} rotY={0} length={W - 2 * SKIRT_T} topLength={W} material={skirt} />
      <Skirting
        position={[centerX, 0, zFront]}
        rotY={Math.PI}
        length={W - 2 * SKIRT_T}
        topLength={W}
        material={skirt}
      />
      <Skirting position={[xMin, 0, cz]} rotY={Math.PI / 2} length={sideLen} topLength={sideLen} material={skirt} />
      <Skirting position={[xMax, 0, cz]} rotY={-Math.PI / 2} length={sideLen} topLength={sideLen} material={skirt} />

      {win && <Windows win={win} xMin={xMin} xMax={xMax} zBack={zBack} zFront={zFront} H={H} />}
      <Daylight win={win} xMin={xMin} cz={cz} />

      {/* contact shadows over the whole floor (so decor shadows are not cut by the plane edge), just
          above the decor rug (top at 4 mm): the shadow camera starts at this plane, so the rug is not a caster */}
      <ContactShadows
        position={[centerX, 0.0065, cz]}
        scale={[W, D]}
        far={1.3}
        resolution={Math.min(1024, 128 * Math.ceil(Math.max(W, D)))}
        blur={2.4}
        opacity={0.6}
        color="#1a1410"
      />
    </group>
  )
}
