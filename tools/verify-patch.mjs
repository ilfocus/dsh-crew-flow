// Verify cordis.patch.yml: every inserted row has a unique id, and every `name`
// points at a file that exists relative to the package root.
//
// Run with: node tools/verify-patch.mjs
// Uses node's built-in modules only — a minimal line-based YAML check.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const PATCH = join(ROOT, 'cordis.patch.yml')
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

const text = readFileSync(PATCH, 'utf8')
const lines = text.split('\n')

const rows = []
let inInsert = false
for (const line of lines) {
  if (/^-\s+insert:\s*$/.test(line)) {
    inInsert = true
    continue
  }
  if (!inInsert) continue
  if (/^\S/.test(line) && !/^-\s+insert/.test(line)) {
    inInsert = false // dedented out of the insert block (comment lines start with #)
    continue
  }
  const idMatch = line.match(/^(\s*)- id:\s+(\S+)\s*$/)
  if (idMatch) {
    rows.push({ id: idMatch[2], name: undefined, line: rows.length + 1 })
    continue
  }
  const nameMatch = line.match(/^\s+name:\s+['"]?([^'"]+)['"]?\s*$/)
  if (nameMatch && rows.length > 0 && rows[rows.length - 1].name === undefined) {
    rows[rows.length - 1].name = nameMatch[1]
  }
}

let failures = 0
const fail = (msg) => { failures++; console.error(`FAIL  ${msg}`) }

if (rows.length === 0) {
  fail('cordis.patch.yml: no inserted rows found under `- insert:`')
}

const seen = new Set()
for (const row of rows) {
  if (seen.has(row.id)) {
    fail(`duplicate row id "${row.id}"`)
  }
  seen.add(row.id)
  if (!row.name) {
    fail(`row "${row.id}" has no name:`)
    continue
  }
  // name is a package spec like 'dsh-crew-flow/host/memory.js'; the part after
  // the package name is the file path inside this package. A bare package name
  // (used by the expert-hub row) resolves through package.json exports["."].
  const pathPart = row.name.split('/').slice(1).join('/')
  const file = pathPart
    ? join(ROOT, pathPart)
    : join(ROOT, PKG.exports?.['.'] ?? '')
  if (!file.startsWith(join(ROOT) + '/') || !existsSync(file)) {
    fail(`row "${row.id}" name "${row.name}" -> missing file ${file}`)
    continue
  }
  // A referenced host plugin must declare its Cordis name, and must declare
  // the `tools` injection when it touches ctx.tools — forgetting `inject`
  // fails the whole profile at boot (dsh-crew-flow hit this in 0.1.0).
  const source = readFileSync(file, 'utf8')
  if (!/export\s+const\s+name\s*=/.test(source)) {
    fail(`row "${row.id}" -> ${row.name} declares no \`export const name\``)
  }
  if (/ctx\.tools/.test(source) && !/export\s+const\s+inject\s*=\s*\[[^\]]*'tools'/.test(source)) {
    fail(`row "${row.id}" -> ${row.name} uses ctx.tools but does not declare \`inject = ['tools']\``)
  }
  console.log(`ok    row "${row.id}" -> ${row.name}`)
}

if (failures > 0) {
  console.error(`verify-patch: ${failures} failure(s)`)
  process.exit(1)
}
console.log('verify-patch: patch OK')
