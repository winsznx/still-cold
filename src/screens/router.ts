import { useEffect, useState } from 'preact/hooks'

export const SCREENS = ['now', 'cook', 'message', 'check', 'log', 'setup', 'credits'] as const
export type Screen = (typeof SCREENS)[number]

export interface Route {
  isDemo: boolean
  screen: Screen
}

export function parseRoute(hash: string): Route {
  const parts = hash
    .replace(/^#?\/?/, '')
    .split('/')
    .filter(Boolean)
  const isDemo = parts[0] === 'demo'
  const name = isDemo ? parts[1] : parts[0]
  return { isDemo, screen: SCREENS.find((screen) => screen === name) ?? 'now' }
}

export function navigate(route: string): void {
  location.hash = route
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(location.hash))
      scrollTo(0, 0)
    }
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])
  return route
}
