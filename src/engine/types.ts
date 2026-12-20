export type Appliance = 'fridge' | 'freezer'
export type ItemClass = 'F-USE' | 'F-KEEP' | 'Z-A' | 'Z-ICE' | 'Z-VEG' | 'Z-KEEP'
export type Fill = 'full' | 'half'
export type CutSource = 'battery' | 'poll' | 'gap' | 'button' | 'simulated' | 'replay'
export type Action = 'cook' | 'eat' | 'use' | 'sell'
export type Settlement = 'used' | 'sold' | 'binned' | 'used-late'
export type FeelAnswer = 'hard' | 'soft' | 'thawed'
/** Where a reading was taken. Only food or water counts as a reading of the food in a fridge. */
export type ReadingPlace = 'food' | 'water' | 'air'

export interface Item {
  id: string
  appliance: Appliance
  name: string
  cls: ItemClass
  action: Action
  kg: number
  naira: number | null
  addedAt: number
  clearedAt: number | null
  useBy: number | null
  settledAs: Settlement | null
  settledAt: number | null
}

export interface Cut {
  id: string
  start: number
  end: number | null
  sources: CutSource[]
  confirmed: boolean
  endUncertain: boolean
  /** When the end is uncertain, the earliest end the user may set: the last heartbeat. */
  endFloor: number | null
  /** How far the device clock jumped back during this cut, in ms. Zero when it never did. */
  clockSteppedBackMs: number
}

export interface Reading {
  id: string
  at: number
  appliance: Appliance
  celsius: number
  place: ReadingPlace
  lightOn: boolean
}

export interface FillChange {
  id: string
  at: number
  fill: Fill
}

export interface Check {
  id: string
  at: number
  appliance: Appliance
  feel: FeelAnswer | null
  readingId: string | null
  clearedItemIds: string[]
}

/** Everything the rules need. Times are epoch milliseconds. */
export interface World {
  items: Item[]
  cuts: Cut[]
  readings: Reading[]
  fills: FillChange[]
}
