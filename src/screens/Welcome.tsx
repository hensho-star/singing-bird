import { unlockAudio } from '../audio/engine'
import { speak } from '../audio/speech'
import { Bird, Bubble } from '../components/Bird'
import { BigButton, Screen } from '../components/ui'
import { T } from '../texts'

export function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <Screen className="screen--welcome">
      <div className="center-col">
        <h1 className="logo">{T.appName}</h1>
        <Bubble>
          {T.welcome.hello}
          <br />
          {T.welcome.intro}
        </Bubble>
        <Bird mood="happy" size={190} />
        <div className="card card--privacy">
          <h2>{T.privacy.title}</h2>
          <p>{T.privacy.body}</p>
        </div>
        <p className="hint">{T.welcome.headphones}</p>
        <BigButton
          color="pink"
          onClick={() => {
            unlockAudio()
            speak(`${T.welcome.hello} ${T.welcome.intro}`)
            onStart()
          }}
        >
          {T.welcome.start} 🎶
        </BigButton>
      </div>
    </Screen>
  )
}
