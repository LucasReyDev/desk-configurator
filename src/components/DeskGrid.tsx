import { Grid } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../store/useSetupStore'

/** Metric grid on the plate: 5 cm cells, 10 cm sections. */
export function DeskGrid() {
  const { width, depth, height, showGrid } = useSetupStore(
    useShallow((s) => ({
      width: s.config.width,
      depth: s.config.depth,
      height: s.config.height,
      showGrid: s.config.showGrid,
    })),
  )
  if (!showGrid) return null
  return (
    <Grid
      position={[0, height + 0.0012, 0]}
      args={[width, depth]}
      cellSize={0.05}
      cellThickness={0.7}
      cellColor="#7d8794"
      sectionSize={0.1}
      sectionThickness={1.2}
      sectionColor="#2f8cff"
      fadeDistance={14}
      fadeStrength={1}
    />
  )
}
