// QA case T-04: the two verify scripts run green against the current tree.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')

function run(script) {
  return execFileSync('node', [join(ROOT, 'tools', script)], { encoding: 'utf8' })
}

const presetsOut = run('verify-presets.mjs')
assert.ok(presetsOut.includes('all presets OK'), 'verify-presets reports all presets OK')
assert.match(presetsOut, /ios-engineer/, 'verify-presets covers ios-engineer')

const patchOut = run('verify-patch.mjs')
assert.ok(patchOut.includes('patch OK'), 'verify-patch reports patch OK')
assert.match(patchOut, /dsh-crew-flow\/host\/memory\.js/, 'verify-patch checks the memory row')
assert.match(patchOut, /dsh-crew-flow\/host\/presets\.js/, 'verify-patch checks the presets row')

console.log('T-04 QA: verify scripts green')
