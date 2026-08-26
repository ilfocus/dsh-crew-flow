// QA case T-01: the plugin skeleton is a valid, installable dsh plugin package.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

assert.equal(pkg.name, 'dsh-crew-flow', 'package name is dsh-crew-flow')
assert.equal(pkg.type, 'module', 'package is ESM')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml', 'bundle patch points at cordis.patch.yml')

const presetIds = pkg.dsh.desktop.presets.map((p) => p.id).sort()
assert.deepEqual(presetIds, ['android-engineer', 'backend-python', 'ios-engineer', 'node-engineer', 'web-frontend'], 'desktop presets declared')

assert.ok(pkg.scripts.test.includes('verify-memory-core.mjs'), 'test script runs the memory-core unit tests')
assert.ok(pkg.scripts.test.includes('verify-presets.mjs'), 'test script runs preset verification')
assert.ok(pkg.scripts.test.includes('verify-patch.mjs'), 'test script runs patch verification')
assert.ok(pkg.scripts.test.includes('qa/run-all.sh'), 'test script runs the QA cases')

for (const file of ['README.md', 'README-zh.md', 'CHANGELOG.md', 'cordis.patch.yml', 'LICENSE']) {
  assert.equal(existsSync(join(ROOT, file)), true, `${file} exists`)
}

const changelog = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8')
assert.match(changelog, /^## 0\.1\.0/m, 'CHANGELOG has a 0.1.0 entry first')

const readme = readFileSync(join(ROOT, 'README.md'), 'utf8')
assert.ok(readme.includes('dsh plugin --profile web add'), 'README documents the install command')
const readmeZh = readFileSync(join(ROOT, 'README-zh.md'), 'utf8')
assert.ok(readmeZh.includes('dsh plugin --profile web add'), 'Chinese README documents the install command too')

console.log('T-01 QA: skeleton OK')
