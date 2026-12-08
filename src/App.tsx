import { Leva } from 'leva'
import { Scene } from './components/Scene'
import { Controls } from './components/Controls'
import { Overlay } from './components/ui/Overlay'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'

export default function App() {
  useKeyboardShortcuts()
  return (
    <div className="app">
      <Scene />
      <Controls />
      <Overlay />
      <Leva
        titleBar={{ title: 'Configuration', filter: false }}
        theme={{
          sizes: { rootWidth: '330px', controlWidth: '170px' },
          colors: { accent1: '#2f8cff', accent2: '#4c9dff', accent3: '#80b8ff' },
          radii: { xs: '3px', sm: '5px', lg: '10px' },
        }}
      />
    </div>
  )
}
