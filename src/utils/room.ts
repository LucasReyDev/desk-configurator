import type { SetupConfig } from '../store/useSetupStore'

/** Z of the back wall plane: the plate's back edge plus the wall gap. */
export function wallZ(depth: number, wallGap: number) {
  return -(depth / 2 + wallGap)
}

export interface RoomBounds {
  xMin: number
  xMax: number
  /** back wall (behind the desk) */
  zBack: number
  /** front wall (behind the user) */
  zFront: number
  height: number
  /** room center X in desk coordinates */
  centerX: number
}

/**
 * Room box in desk coordinates (desk centered at x = 0, z = 0). The desk sits
 * against the back wall and can slide sideways with deskOffsetX.
 */
export function roomBounds(
  c: Pick<SetupConfig, 'depth' | 'wallGap' | 'roomWidth' | 'roomDepth' | 'roomHeight' | 'deskOffsetX'>,
): RoomBounds {
  const zBack = wallZ(c.depth, c.wallGap)
  const centerX = -c.deskOffsetX
  return {
    xMin: centerX - c.roomWidth / 2,
    xMax: centerX + c.roomWidth / 2,
    zBack,
    zFront: zBack + c.roomDepth,
    height: c.roomHeight,
    centerX,
  }
}
