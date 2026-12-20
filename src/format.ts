import { HOUR, MINUTE } from './engine/limits.ts'

export function kg(value: number): string {
  return `${Number(value.toFixed(2))}\u00a0kg`
}

export function naira(value: number): string {
  return `₦${Math.round(value).toLocaleString('en-NG')}`
}

/** "6 h 12 min". Rounds down, so a clock never claims time it does not have. */
export function duration(ms: number): string {
  const minutes = Math.floor(ms / MINUTE)
  const hours = Math.floor(ms / HOUR)
  const rest = minutes % 60
  if (hours === 0) return minutes === 0 ? `${Math.floor(ms / 1000)} s` : `${minutes} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

/** A running clock: "3:59:07". */
export function ticking(ms: number): string {
  const total = Math.floor(ms / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(total / 3600)}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
}

/** "5:05pm" */
export function clockTime(at: number): string {
  const date = new Date(at)
  const hours = date.getHours()
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minutes}${hours < 12 ? 'am' : 'pm'}`
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "5:05pm" today, "tomorrow 5:05pm", "Tuesday 5:05pm" after that. */
export function dayTime(at: number, now: number): string {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  const days = Math.round((midnight(at) - midnight(now)) / (24 * HOUR))
  if (days === 0) return clockTime(at)
  if (days === 1) return `tomorrow ${clockTime(at)}`
  return `${WEEKDAYS[new Date(at).getDay()]} ${clockTime(at)}`
}

export function shortDate(at: number): string {
  return new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function celsius(value: number): string {
  const rounded = Number(value.toFixed(1))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded)} °C`
}

export function items(count: number): string {
  return count === 1 ? '1 item' : `${count} items`
}
