import { useEffect, useRef, useState } from 'react'
import { setVolume } from './audio/engine'
import { setVoiceEnabled, speak } from './audio/speech'
import { Bird } from './components/Bird'
import { BigButton } from './components/ui'
import { WakeAudio } from './components/WakeAudio'
import { Balloon } from './games/Balloon'
import { Ear } from './games/Ear'
import { Echo } from './games/Echo'
import { getProgress, updateProgress, useProgress } from './progress/store'
import { Calibration } from './screens/Calibration'
import { Home, type GameRoute } from './screens/Home'
import { Modal } from './screens/Modal'
import { Parents } from './screens/Parents'
import { Welcome } from './screens/Welcome'
import { T } from './texts'

type Route = 'welcome' | 'calibrate' | 'home' | 'parents' | 'recalibrate' | GameRoute

const BREAK_AFTER_MS = 15 * 60 * 1000

function initialRoute(): Route {
  const p = getProgress()
  if (!p.welcomed) return 'welcome'
  if (!p.range) return 'calibrate'
  return 'home'
}

export function App() {
  const progress = useProgress()
  const [route, setRoute] = useState<Route>(initialRoute)
  const [askWater, setAskWater] = useState<GameRoute | null>(null)
  const [showBreak, setShowBreak] = useState(false)
  const waterDone = useRef(false)
  const singingSince = useRef<number | null>(null)
  const breakAt = useRef(BREAK_AFTER_MS)
  const sungMs = useRef(0)

  // Settings saved on this phone.
  useEffect(() => {
    setVolume(progress.settings.volume)
    setVoiceEnabled(progress.settings.voice)
  }, [progress.settings.volume, progress.settings.voice])

  // If progress was reset, go back to calibration.
  useEffect(() => {
    if (progress.welcomed && !progress.range && route === 'home') setRoute('calibrate')
  }, [progress.welcomed, progress.range, route])

  // The phone's back button / swipe returns to the home screen.
  useEffect(() => {
    const onPop = () => setRoute((r) => (r === 'welcome' || r === 'calibrate' ? r : 'home'))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const go = (r: Route) => {
    if (r !== 'home' && route === 'home') history.pushState({ r }, '')
    if (r === 'home' && route !== 'home' && history.state?.r) {
      history.back() // popstate will set the route
      return
    }
    setRoute(r)
  }

  // Count singing time, and suggest a break after 15 minutes.
  const isGame = route === 'balloon' || route === 'echo' || route === 'ear'
  useEffect(() => {
    if (!isGame) return
    singingSince.current = Date.now()
    const id = setInterval(() => {
      const total = sungMs.current + (Date.now() - (singingSince.current ?? Date.now()))
      if (total >= breakAt.current) {
        setShowBreak(true)
        speak(T.rest.body)
        breakAt.current = total + 5 * 60 * 1000
      }
    }, 10_000)
    return () => {
      clearInterval(id)
      if (singingSince.current) sungMs.current += Date.now() - singingSince.current
      singingSince.current = null
    }
  }, [isGame])

  const openGame = (g: GameRoute) => {
    if (!waterDone.current) {
      setAskWater(g)
      speak(`${T.water.title} ${T.water.body}`)
      return
    }
    go(g)
  }

  let screen
  switch (route) {
    case 'welcome':
      screen = (
        <Welcome
          onStart={() => {
            updateProgress((p) => ({ ...p, welcomed: true }))
            setRoute(getProgress().range ? 'home' : 'calibrate')
          }}
        />
      )
      break
    case 'calibrate':
      screen = <Calibration onDone={() => setRoute('home')} />
      break
    case 'recalibrate':
      screen = <Calibration onDone={() => go('home')} onBack={() => go('home')} />
      break
    case 'parents':
      screen = <Parents onBack={() => go('home')} onRecalibrate={() => setRoute('recalibrate')} />
      break
    case 'balloon':
      screen = <Balloon onBack={() => go('home')} />
      break
    case 'echo':
      screen = <Echo onBack={() => go('home')} />
      break
    case 'ear':
      screen = <Ear onBack={() => go('home')} />
      break
    default:
      screen = <Home onOpen={openGame} onParents={() => go('parents')} />
  }

  return (
    <>
      {screen}
      <WakeAudio active={isGame || route === 'calibrate' || route === 'recalibrate'} />
      {askWater && (
        <Modal>
          <div className="modal__emoji">💧</div>
          <h2>{T.water.title}</h2>
          <p>{T.water.body}</p>
          <BigButton
            color="blue"
            onClick={() => {
              waterDone.current = true
              const g = askWater
              setAskWater(null)
              go(g)
            }}
          >
            {T.water.ok}
          </BigButton>
        </Modal>
      )}
      {showBreak && (
        <Modal>
          <Bird mood="happy" size={100} />
          <h2>{T.rest.title}</h2>
          <p>{T.rest.body}</p>
          <BigButton
            color="green"
            onClick={() => {
              setShowBreak(false)
              go('home')
            }}
          >
            {T.rest.ok}
          </BigButton>
          <BigButton color="white" small onClick={() => setShowBreak(false)}>
            {T.rest.more}
          </BigButton>
        </Modal>
      )}
    </>
  )
}
