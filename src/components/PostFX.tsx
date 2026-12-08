import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'
import { LITE } from '../utils/quality'
import { SelectionOutline } from './SelectionOutline'

/**
 * Ambient occlusion, bloom on emissive screens / Hue bars, then ACES Filmic.
 * EffectComposer forces the renderer to NoToneMapping while mounted, so the
 * ACES curve is applied here; with post FX off the renderer's ACES applies.
 */
/**
 * The composer turns renderer.autoClear off for good. Offscreen passes that
 * run earlier in the frame (drei ContactShadows, the plate's CubeCamera) rely
 * on it and would accumulate every frame into their targets: a moved object
 * left a permanent imprint on the plate. Auto clear is on for those passes and
 * off again right before the composer renders (priority 1).
 */
function AutoClearScope() {
  useFrame(({ gl }) => {
    gl.autoClear = true
  }, -1)
  useFrame(({ gl }) => {
    gl.autoClear = false
  }, 0.5)
  return null
}

export function PostFX() {
  const { postFX, ao } = useSetupStore(
    useShallow((s) => ({
      postFX: s.config.postFX,
      ao: s.config.ambientOcclusion,
    })),
  )
  // on retina screens the image is already supersampled: MSAA would quadruple a 4x buffer for little gain
  const dpr = useThree((st) => st.viewport.dpr)
  if (!postFX || LITE) return null
  return (
    <>
      <AutoClearScope />
      {/* autoClear off: required by Outline; AutoClearScope already handles the renderer's clears */}
      <EffectComposer multisampling={dpr >= 1.5 ? 0 : 4} autoClear={false}>
        <N8AO enabled={ao} aoRadius={0.12} distanceFalloff={0.5} intensity={1.6} quality="medium" halfRes />
        <SelectionOutline />
        <Bloom luminanceThreshold={1} luminanceSmoothing={0.25} intensity={0.5} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  )
}
