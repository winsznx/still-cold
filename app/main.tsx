import { render } from 'preact'
import { Demo } from '../src/demo/demo.ts'
import { registerOffline } from '../src/offline.ts'
import { App } from '../src/screens/App.tsx'
import { deviceClock } from '../src/session/clock.ts'
import { Session } from '../src/session/session.ts'
import './style.css'

const root = document.querySelector('#app')
if (!root) throw new Error('App root is missing')

render(
  <App
    openReal={() => Session.open({ database: 'still-cold', clock: deviceClock, isDemo: false })}
    openDemo={() => Demo.open()}
  />,
  root,
)
registerOffline()
