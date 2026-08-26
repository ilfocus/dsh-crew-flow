// Unit tests for lib/crew-core.mjs — the pure-function core of the project-crew
// tools. Run with: node tools/verify-crew-core.mjs
// Uses node's built-in assert and a fresh temp directory per run.

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  KNOWN_EXPERTS,
  crewFile,
  parseCrew,
  serializeCrew,
  readCrew,
  assertKnownExpert,
  addExpert,
  removeExpert,
} from '../lib/crew-core.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'dsh-crew-core-'))
const project = join(tmp, 'project')

function cleanup() {
  rmSync(tmp, { recursive: true, force: true })
}

try {
  // ── KNOWN_EXPERTS / crewFile ───────────────────────────────────────────────
  assert.deepEqual(KNOWN_EXPERTS, ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer'])
  assert.equal(crewFile('/a/b'), '/a/b/.dsh-crew-flow/crew.yml', 'crewFile pins the config path')
  assert.equal(crewFile('/a/b/'), '/a/b/.dsh-crew-flow/crew.yml', 'crewFile tolerates a trailing slash')
  assert.throws(() => crewFile(''), /non-empty/, 'crewFile rejects an empty cwd')

  // ── parseCrew / serializeCrew round-trip ───────────────────────────────────
  const text = '# dsh-crew-flow crew — the experts working on this project\n'
    + 'crew:\n'
    + '  - ios-engineer\n'
    + '  - backend-python\n'
  assert.deepEqual(parseCrew(text), ['ios-engineer', 'backend-python'], 'parseCrew reads the - items')
  assert.deepEqual(parseCrew('crew:\n'), [], 'parseCrew ignores the header and crew: key')
  assert.equal(
    serializeCrew(['ios-engineer']),
    '# dsh-crew-flow crew — the experts working on this project\ncrew:\n  - ios-engineer\n',
    'serializeCrew emits the subset',
  )
  assert.deepEqual(parseCrew(serializeCrew(['ios-engineer', 'web-frontend'])), ['ios-engineer', 'web-frontend'], 'round-trip preserves order')

  // ── readCrew on a missing file returns [] ──────────────────────────────────
  assert.deepEqual(readCrew(project), [], 'readCrew returns [] for a missing file')
  assert.equal(existsSync(crewFile(project)), false, 'no file is created by readCrew')

  // ── assertKnownExpert whitelist ────────────────────────────────────────────
  assert.throws(() => assertKnownExpert('nope'), /unknown expert/, 'rejects an unknown expert id')
  assert.throws(() => assertKnownExpert(undefined), /unknown expert/, 'rejects a missing id')
  assert.doesNotThrow(() => assertKnownExpert('ios-engineer'), 'accepts a shipped expert id')

  // ── addExpert creates the file and dedupes ─────────────────────────────────
  let result = addExpert(project, 'ios-engineer')
  assert.equal(result.added, true, 'addExpert reports a write')
  assert.deepEqual(result.ids, ['ios-engineer'], 'addExpert returns the crew')
  assert.equal(existsSync(crewFile(project)), true, 'crew.yml exists after addExpert')
  const onDisk = readFileSync(crewFile(project), 'utf8')
  assert.match(onDisk, /^# .+\ncrew:\n  - ios-engineer\n$/, 'file has header, crew key, one item')

  result = addExpert(project, 'ios-engineer')
  assert.equal(result.added, false, 'adding the same expert again is a no-op')
  assert.deepEqual(result.ids, ['ios-engineer'], 'no duplicate entry')

  result = addExpert(project, 'backend-python')
  assert.equal(result.added, true, 'a second expert appends')
  assert.deepEqual(result.ids, ['ios-engineer', 'backend-python'], 'crew keeps file order')
  assert.throws(() => addExpert(project, 'nope'), /unknown expert/, 'addExpert rejects an unknown id')

  // ── removeExpert ───────────────────────────────────────────────────────────
  result = removeExpert(project, 'ios-engineer')
  assert.equal(result.removed, true, 'removeExpert reports a removal')
  assert.deepEqual(result.ids, ['backend-python'], 'the other expert stays')

  result = removeExpert(project, 'ios-engineer')
  assert.equal(result.removed, false, 'removing an absent expert is a no-op')
  assert.deepEqual(result.ids, ['backend-python'], 'crew unchanged')
  assert.throws(() => removeExpert(project, 'nope'), /unknown expert/, 'removeExpert rejects an unknown id')

  console.log('verify-crew-core: all assertions passed')
} finally {
  cleanup()
}
