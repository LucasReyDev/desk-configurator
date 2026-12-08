import { Leva } from 'leva'
import { Scene } from './components/Scene'
import { Controls } from './components/Controls'
import { Overlay } from './components/ui/Overlay'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { WEBGL2 } from './utils/quality'

/** Shown instead of the 3D view when the browser has no WebGL 2 (blocked GPU, remote desktop, old browser). */
function NoWebGL() {
  return (
    <div className="nowebgl">
      <h1>La vue 3D ne peut pas démarrer</h1>
      <p>
        Ce navigateur n'a pas accès à WebGL 2. Activez l'accélération matérielle dans les réglages du navigateur
        (Chrome : Réglages, Système, « Utiliser l'accélération graphique »), puis rechargez la page. Sur un poste
        d'entreprise ou un bureau à distance, le GPU est parfois bloqué par l'administrateur.
      </p>
    </div>
  )
}

export default function App() {
  useKeyboardShortcuts()
  if (!WEBGL2) return <NoWebGL />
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
