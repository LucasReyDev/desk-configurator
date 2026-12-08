/**
 * Shared flag so the Canvas onPointerMissed handler can ignore the click
 * that ends (or merely touches) a gizmo drag.
 */
export const gizmoState = { lastInteraction: 0 }
