import { useEffect, useRef, useState } from 'preact/hooks'
import type { Demo } from '../demo/demo.ts'
import type { Session } from '../session/session.ts'
import { CheckScreen } from './CheckScreen.tsx'
import { CookScreen } from './CookScreen.tsx'
import { CreditsScreen } from './CreditsScreen.tsx'
import { buildView, useTicking, useView, type View, ViewContext } from './context.ts'
import { DemoScreen } from './DemoScreen.tsx'
import { LogScreen } from './LogScreen.tsx'
import { MessageScreen } from './MessageScreen.tsx'
import { NowScreen } from './NowScreen.tsx'
import { navigate, type Screen, useRoute } from './router.ts'
import { SetupScreen } from './SetupScreen.tsx'

const IDLE_AFTER_MS = 60_000

/** True once nobody has touched the device for a minute, so a watching screen can dim for the night. */
function useIdle(): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = setTimeout(() => setIdle(true), IDLE_AFTER_MS)
    }
    wake()
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const
    for (const name of events) addEventListener(name, wake, { passive: true })
    return () => {
      clearTimeout(timer)
      for (const name of events) removeEventListener(name, wake)
    }
  }, [])
  return idle
}

/** Opens the power-back check by itself when the light returns, once per cut. */
function useOpenCheck({ session, go }: View): void {
  const pending = session.saved.settings.pendingCheck
  const seen = useRef(pending)
  useEffect(() => {
    if (pending !== null && pending !== seen.current) go('/check')
    seen.current = pending
  }, [pending])
}

function Banners({ view }: { view: View }) {
  const { demo, record } = view
  if (!demo) return null
  const isSimulated = record.openCut?.sources.includes('simulated')
  return (
    <div class="banners" role="status">
      <p>
        <strong>DEMO</strong> Sample food. Nothing here is your freezer.
      </p>
      {isSimulated && <p data-kind="simulated">SIMULATED cut. The light did not really go.</p>}
      {demo.replaying && <p data-kind="replay">{demo.replaying.banner}</p>}
      {demo.speed > 1 && <p data-kind="speed">TIME SPED UP ×{demo.speed}</p>}
    </div>
  )
}

const DESTINATIONS: { screen: Screen; path: string; label: string }[] = [
  { screen: 'now', path: '', label: 'Now' },
  { screen: 'cook', path: '/cook', label: 'Cook first' },
  { screen: 'log', path: '/log', label: 'Log' },
]

function Navigation({ view, screen }: { view: View; screen: Screen }) {
  return (
    <nav class="nav" aria-label="Main">
      <a class="brand" href="../">
        Still Cold
      </a>
      {DESTINATIONS.map((destination) => (
        <a
          key={destination.screen}
          class="nav-link"
          href={view.href(destination.path || '/')}
          aria-current={screen === destination.screen ? 'page' : undefined}
        >
          {destination.label}
        </a>
      ))}
      <a class="nav-link" href="../evidence/">
        Evidence
      </a>
      <details class="menu nav-menu" key={location.hash}>
        <summary>More</summary>
        <div class="menu-items">
          <a href={view.href('/setup')}>{view.demo ? 'Demo contents' : 'Setup'}</a>
          {view.demo ? <a href="#/">My freezer</a> : <a href="#/demo">Demo</a>}
          <a href={view.href('/credits')}>Credits</a>
        </div>
      </details>
    </nav>
  )
}

const SCREEN_COMPONENTS = {
  now: NowScreen,
  cook: CookScreen,
  message: MessageScreen,
  check: CheckScreen,
  log: LogScreen,
  setup: SetupScreen,
  credits: CreditsScreen,
}

function CheckBar() {
  const { session, href } = useView()
  if (session.saved.settings.pendingCheck === null) return null
  return (
    <a class="check-bar" href={href('/check')}>
      Light is back. <strong>Check the food</strong> to settle this cut.
    </a>
  )
}

function Running({
  session,
  demo,
  screen,
}: {
  session: Session
  demo: Demo | null
  screen: Screen
}) {
  useTicking(session, (demo?.speed ?? 1) > 1)
  const idle = useIdle()
  const view = buildView(session, demo, navigate)
  useOpenCheck(view)
  useEffect(() => {
    if (session.isDemo || session.saved.settings.setupDone) void session.watch()
  }, [session])

  const firstRun = !session.saved.settings.setupDone && screen !== 'credits'
  const shown: Screen = firstRun ? 'setup' : screen
  const isNight = view.record.openCut !== null
  const isResting = idle && !isNight && !demo && shown === 'now'
  useEffect(() => {
    document.documentElement.dataset.light = isNight ? 'gone' : isResting ? 'resting' : 'on'
  }, [isNight, isResting])

  const Shown = demo && shown === 'now' ? DemoScreen : SCREEN_COMPONENTS[shown]
  return (
    <ViewContext.Provider value={view}>
      <div class="shell">
        <Banners view={view} />
        <Navigation view={view} screen={shown} />
        {shown !== 'check' && <CheckBar />}
        <Shown />
      </div>
    </ViewContext.Provider>
  )
}

export function App({
  openReal,
  openDemo,
}: {
  openReal: () => Promise<Session>
  openDemo: () => Promise<Demo>
}) {
  const route = useRoute()
  const [real, setReal] = useState<Session | null>(null)
  const [demo, setDemo] = useState<Demo | null>(null)
  useEffect(() => {
    if (route.isDemo && !demo) void openDemo().then(setDemo)
    if (!route.isDemo && !real) void openReal().then(setReal)
  }, [route.isDemo])
  const session = route.isDemo ? demo?.session : real
  if (!session) return null
  return (
    <Running
      key={route.isDemo ? 'demo' : 'real'}
      session={session}
      demo={route.isDemo ? demo : null}
      screen={route.screen}
    />
  )
}
