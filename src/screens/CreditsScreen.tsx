import { CREDITS } from '../content/credits.ts'

export function CreditsScreen() {
  return (
    <main class="screen credits">
      <h1 class="headline" data-testid="headline">
        Four things this builds on to save food.
      </h1>
      <ul>
        {CREDITS.map((credit) => (
          <li key={credit.name}>
            <h2>{credit.name}</h2>
            <p>
              <strong>Gave:</strong> {credit.gave}
            </p>
            <p>
              <strong>Still Cold adds:</strong> {credit.adds}
            </p>
            <p>
              {credit.links.map((link) => (
                <a key={link.href} href={link.href} rel="noreferrer">
                  {link.label}
                </a>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </main>
  )
}
