/** Joins the README and the evidence summary into one plain text file. */
import { readFileSync, writeFileSync } from 'node:fs'

const readme = readFileSync('README.md', 'utf8')
const summary = readFileSync('evidence/summary.json', 'utf8')
writeFileSync('llms-full.txt', `${readme}\n## evidence/summary.json\n\n${summary}`)
