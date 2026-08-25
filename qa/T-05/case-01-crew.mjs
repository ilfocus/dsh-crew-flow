// QA case T-05: a project sets its own crew, and memory entries are attributed
// to crew experts.
//
// Session A (the project owner) picks the experts that work on this project
// (crew_add) and reads the roster back (crew_list). An expert session then
// records a bug attributed to its own role (memory_append with `expert`), and
// the on-disk memory line carries the [expert] tag. The whitelist keeps junk
// ids out of both the crew and the memory.

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  KNOWN_EXPERTS,
  crewFile,
  readCrew,
  addExpert,
  removeExpert,
} from '../../lib/crew-core.mjs'
import { memoryDir, appendMemory, readMemory } from '../../lib/memory-core.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t05-'))
const project = join(tmp, 'my-app') // the project root

try {
  // The project owner sets the crew: iOS + backend take part, web does not.
  const add1 = addExpert(project, 'ios-engineer')
  assert.equal(add1.added, true, 'first crew_add writes the config')
  const add2 = addExpert(project, 'backend-python')
  assert.equal(add2.added, true, 'second crew_add appends')

  assert.deepEqual(readCrew(project), ['ios-engineer', 'backend-python'], 'the project crew is set')
  assert.deepEqual(KNOWN_EXPERTS.includes('web-frontend'), true, 'web-frontend exists as a shipped expert')
  assert.deepEqual(readCrew(project).includes('web-frontend'), false, 'web-frontend is NOT on this project')

  // Adding again is idempotent; unknown ids never enter the config.
  assert.equal(addExpert(project, 'ios-engineer').added, false, 're-adding an expert is a no-op')
  assert.throws(() => addExpert(project, 'nope'), /unknown expert/, 'crew_add rejects an unknown id')

  // An iOS engineer session records a bug attributed to its own role.
  const memory = memoryDir(project)
  appendMemory(memory, 'bugs', 'login fails on iOS 17 with a 401', undefined, 'ios-engineer')
  const onDisk = readFileSync(join(project, '.dsh-memory', 'bugs.md'), 'utf8')
  assert.match(onDisk, /\[ios-engineer\] login fails on iOS 17 with a 401/, 'the memory line carries [expert]')
  assert.ok(readMemory(memory, 'bugs').includes('[ios-engineer]'), 'the shared memory shows who did it')
  assert.throws(
    () => appendMemory(memory, 'bugs', 'x', undefined, 'nope'),
    /unknown expert/,
    'memory attribution rejects an unknown expert',
  )

  // The crew config is a plain project file, right where the docs say.
  assert.ok(crewFile(project).startsWith(project), 'crew.yml lives inside the project root')

  // The owner can later shrink the crew.
  const remove = removeExpert(project, 'backend-python')
  assert.equal(remove.removed, true, 'crew_remove drops an expert')
  assert.deepEqual(readCrew(project), ['ios-engineer'], 'only the iOS expert remains')

  console.log('T-05 QA: project crew + attributed memory work')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
