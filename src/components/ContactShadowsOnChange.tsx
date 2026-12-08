import type { ComponentProps } from 'react'
import { ContactShadows } from '@react-three/drei'
import { useSceneRevision } from '../store/sceneRevision'

/**
 * drei's ContactShadows re-renders the scene from below on every frame. Here
 * it renders a few frames after each scene change, then stops: a re-render
 * of this component restarts drei's frame counter.
 */
export function ContactShadowsOnChange(props: ComponentProps<typeof ContactShadows>) {
  useSceneRevision((s) => s.rev)
  return <ContactShadows {...props} frames={3} />
}
