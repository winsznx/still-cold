import type { Item, ItemClass } from '../engine/types.ts'

export interface Preset extends Pick<Item, 'appliance' | 'name' | 'cls' | 'action'> {
  /** Null when the weight has to be typed, as for a seller's carton. */
  kg: number | null
}

const freezer = (
  name: string,
  cls: ItemClass,
  kg: number | null,
  action: Item['action'] = 'cook',
): Preset => ({ appliance: 'freezer', name, cls, kg, action })
const fridge = (
  name: string,
  cls: ItemClass,
  kg: number,
  action: Item['action'] = 'use',
): Preset => ({ appliance: 'fridge', name, cls, kg, action })

export const PRESETS: Preset[] = [
  freezer('Chicken', 'Z-A', 1),
  freezer('Turkey', 'Z-A', 1),
  freezer('Fish', 'Z-A', 1),
  freezer('Beef or goat meat', 'Z-A', 1),
  freezer('Minced meat', 'Z-A', 0.5),
  freezer('Stew or soup, frozen', 'Z-A', 1, 'eat'),
  freezer('Carton of fish or chicken', 'Z-A', null, 'sell'),
  freezer('Ice cream', 'Z-ICE', 1, 'eat'),
  freezer('Frozen vegetables', 'Z-VEG', 0.5),
  freezer('Bread', 'Z-KEEP', 0.5, 'eat'),
  fridge('Raw meat or fish', 'F-USE', 1, 'cook'),
  fridge('Cooked food and leftovers', 'F-USE', 1, 'eat'),
  fridge('Milk or yoghurt', 'F-USE', 1),
  fridge('Cut fruit or salad', 'F-USE', 0.5, 'eat'),
  fridge('Butter or margarine', 'F-KEEP', 0.25),
  fridge('Whole fruit and raw vegetables', 'F-KEEP', 1),
  fridge('Drinks and sauces', 'F-KEEP', 1),
]

export const STARTER_SETS: { name: string; items: Preset[] }[] = [
  {
    name: 'Household freezer',
    items: [
      freezer('Chicken', 'Z-A', 2),
      freezer('Fish', 'Z-A', 1),
      freezer('Beef or goat meat', 'Z-A', 1),
      freezer('Frozen vegetables', 'Z-VEG', 0.5),
      fridge('Cooked food and leftovers', 'F-USE', 1, 'eat'),
      fridge('Milk or yoghurt', 'F-USE', 1),
    ],
  },
  {
    name: 'Seller: cartons',
    items: [
      freezer('Carton of fish', 'Z-A', 20, 'sell'),
      freezer('Carton of chicken', 'Z-A', 10, 'sell'),
      freezer('Carton of turkey', 'Z-A', 10, 'sell'),
    ],
  },
]

export const CLASS_CHOICES: { cls: ItemClass; label: string }[] = [
  {
    cls: 'F-USE',
    label: 'Meat, fish, eggs, cooked food, milk, soft cheese, cut fruit or vegetables',
  },
  { cls: 'F-KEEP', label: 'Hard cheese, butter, whole fruit and vegetables, jam, sauces' },
  { cls: 'Z-A', label: 'Meat, fish, stews, soups, milk, prepared meals' },
  { cls: 'Z-ICE', label: 'Ice cream and frozen yoghurt' },
  { cls: 'Z-VEG', label: 'Vegetables and vegetable juice' },
  { cls: 'Z-KEEP', label: 'Bread, plain cakes, flour, nuts, hard cheese, fruit' },
]
