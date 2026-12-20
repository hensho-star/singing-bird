import { createRoot } from 'react-dom/client'
import '@fontsource/varela-round/hebrew-400.css'
import '@fontsource/varela-round/latin-400.css'
import './styles.css'
import { App } from './App'
import { unlockAudio } from './audio/engine'

// iPhone: sound may only start after a touch, so every touch "unlocks" it.
document.addEventListener('pointerdown', unlockAudio, { passive: true })

createRoot(document.getElementById('root')!).render(
  <App />,
)
