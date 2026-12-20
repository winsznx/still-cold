import { ClockPanel } from './ClockPanel.tsx'
import { SensorStrip } from './SensorStrip.tsx'

export function NowScreen() {
  return (
    <main class="screen now-screen">
      <ClockPanel />
      <SensorStrip />
    </main>
  )
}
