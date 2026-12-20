export const BEAT_EVERY_MS = 15_000
/** Browsers slow hidden-tab timers to about one a minute, so a shorter threshold raises false questions. */
export const SILENCE_AFTER_MS = 3 * 60_000

export interface Beat {
  at: number
  charging: boolean | null
  visible: boolean
  screenLockHeld: boolean
}

export type BeatFinding =
  | { kind: 'missed-change'; charging: boolean; at: number }
  | { kind: 'silence'; from: number; to: number }
  | { kind: 'clock-back'; stepMs: number }

/**
 * Compares this beat with the last one stored.
 * A missed change is dated to the previous beat when the light went, so the count errs long,
 * and to this beat when it came back, for the same reason.
 */
export function readBeat(previous: Beat | null, current: Beat): BeatFinding[] {
  if (!previous) return []
  if (current.at < previous.at) {
    return [{ kind: 'clock-back', stepMs: previous.at - current.at }]
  }
  const findings: BeatFinding[] = []
  if (current.at - previous.at > SILENCE_AFTER_MS) {
    findings.push({ kind: 'silence', from: previous.at, to: current.at })
  }
  const changed =
    previous.charging !== null &&
    current.charging !== null &&
    previous.charging !== current.charging
  if (changed && current.charging !== null) {
    const silent = findings.length > 0
    const wentOff = !current.charging
    findings.push({
      kind: 'missed-change',
      charging: current.charging,
      at: wentOff && !silent ? previous.at : current.at,
    })
  }
  return findings
}
