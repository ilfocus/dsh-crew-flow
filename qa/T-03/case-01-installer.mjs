// QA case T-03: the preset installer copies the three expert presets into a
// pointed-at $DSH_HOME, is idempotent, and never touches a folder it did not
// write.

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { apply } = await import('../../host/presets.js')

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t03-'))
const dshHome = join(tmp, 'dsh-home')

try {
  process.env.DSH_HOME = dshHome

  // First apply: installs all shipped presets.
  apply({}, {})
  for (const id of ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']) {
    const presetDir = join(dshHome, '.agent-presets', id)
    assert.equal(existsSync(join(presetDir, 'preset.yml')), true, `${id}: preset.yml installed`)
    assert.equal(existsSync(join(presetDir, 'agent.cordis.yml')), true, `${id}: agent.cordis.yml installed`)
    assert.equal(existsSync(join(presetDir, '.installed-by-dsh-crew-flow')), true, `${id}: stamp written`)
  }

  // Idempotent: a second apply leaves everything in place and does not error.
  apply({}, {})
  for (const id of ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']) {
    assert.equal(existsSync(join(dshHome, '.agent-presets', id, 'preset.yml')), true, `${id}: still installed after second apply`)
  }

  // A folder this plugin did not write is left alone.
  const foreign = join(dshHome, '.agent-presets', 'web-frontend')
  rmSync(foreign, { recursive: true, force: true })
  mkdirSync(foreign, { recursive: true })
  writeFileSync(join(foreign, 'marker.txt'), 'mine\n')
  apply({}, {})
  assert.equal(readFileSync(join(foreign, 'marker.txt'), 'utf8'), 'mine\n', 'foreign preset folder untouched')
  assert.equal(existsSync(join(foreign, '.installed-by-dsh-crew-flow')), false, 'no stamp written into a foreign folder')

  // installPresets: false turns the pass off entirely.
  rmSync(join(dshHome, '.agent-presets', 'ios-engineer'), { recursive: true, force: true })
  apply({}, { installPresets: false })
  assert.equal(existsSync(join(dshHome, '.agent-presets', 'ios-engineer')), false, 'installPresets: false installs nothing')

  console.log('T-03 QA: preset installer works')
} finally {
  delete process.env.DSH_HOME
  rmSync(tmp, { recursive: true, force: true })
}