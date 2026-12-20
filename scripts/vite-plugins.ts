import { createHash } from 'node:crypto'
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'
import { evidencePage } from '../src/evidence/page.ts'
import type { EvidenceSummary } from '../src/evidence/summary.ts'
import { landingPage } from '../src/landing/page.ts'

const PLACEHOLDER = '<!--content-->'

const readSummary = (): EvidenceSummary => JSON.parse(readFileSync('evidence/summary.json', 'utf8'))

/** Writes the landing and evidence pages from evidence/summary.json, the only source of numbers. */
export function contentPages(): Plugin {
  const pages: Record<string, (summary: EvidenceSummary) => string> = {
    '/index.html': landingPage,
    '/evidence/index.html': evidencePage,
  }
  return {
    name: 'still-cold:content-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        const render = pages[path]
        return render ? html.replace(PLACEHOLDER, () => render(readSummary())) : html
      },
    },
  }
}

function filesUnder(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

/** Publishes the evidence files, then writes a service worker that caches every built file. */
export function offlineSite(): Plugin {
  let outDir = 'dist'
  return {
    name: 'still-cold:offline-site',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      for (const name of readdirSync('evidence').filter((file) => file.endsWith('.json'))) {
        copyFileSync(join('evidence', name), join(outDir, 'evidence', name))
      }
      const files = filesUnder(outDir)
        .map((path) => relative(outDir, path))
        .filter((path) => path !== 'sw.js')
        .sort()
      const version = createHash('sha256')
      for (const file of files) version.update(file).update(readFileSync(join(outDir, file)))
      const worker = readFileSync('src/service-worker.js', 'utf8')
        .replace("'__VERSION__'", JSON.stringify(version.digest('hex').slice(0, 12)))
        .replace("['__FILES__']", JSON.stringify(files))
      writeFileSync(join(outDir, 'sw.js'), worker)
    },
  }
}
