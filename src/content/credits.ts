export interface Credit {
  name: string
  links: { label: string; href: string }[]
  gave: string
  adds: string
}

export const CREDITS: Credit[] = [
  {
    name: 'The published food limits',
    links: [
      {
        label: 'FoodSafety.gov',
        href: 'https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage',
      },
      {
        label: 'CDC',
        href: 'https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html',
      },
    ],
    gave: '4 hours for a closed fridge, 48 for a full freezer, 24 for a half-full one, and the check: ice crystals, or 4 °C or below.',
    adds: 'The limits applied to each item by itself, and carried across repeated cuts.',
  },
  {
    name: 'The free Android charger-alarm apps',
    links: [{ label: 'OutagePing', href: 'https://outageping.com/power-outage-alarm-app' }],
    gave: 'Proof that a phone on charge can notice a power cut.',
    adds: 'What to do with the food once the cut is noticed, in a browser, with nothing to install.',
  },
  {
    name: 'Outage Ready’s Food Safety Timer',
    links: [
      { label: 'Outage Ready', href: 'https://www.beoutageready.com/tools/food-safety-timer' },
    ],
    gave: 'Hours without power turned into a keep-or-toss answer.',
    adds: 'A clock that starts itself, a cook-first order, the drafted message, the count.',
  },
  {
    name: 'ShelfLoop, built for this same event',
    links: [{ label: 'ShelfLoop', href: 'https://github.com/masomo88/DevPost' }],
    gave: 'A household food plan built around dates.',
    adds: 'A plan built around the hours a power cut leaves.',
  },
]
