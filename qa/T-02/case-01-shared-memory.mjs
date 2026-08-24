// QA case T-02: two expert sessions in one project share the same memory.
// Session A (an iOS engineer) records a bug; session B (a backend engineer)
// reads it, fixes it, and A can search the fix — all through the memory core.

import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { memoryDir, appendMemory, readMemory, searchMemory, memoryStatus } from '../../lib/memory-core.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t02-'))
const project = join(tmp, 'my-app') // the shared project root

try {
  // Session A: iOS engineer, records the bug it just saw.
  const memoryA = memoryDir(project) // A's view of the shared memory
  appendMemory(memoryA, 'bugs', 'login fails on iOS 17 with a 401')

  // Session B: backend engineer, same project — must see A's entry.
  const memoryB = memoryDir(project) // B's view of the shared memory
  const bugs = readMemory(memoryB, 'bugs')
  assert.ok(bugs.includes('login fails on iOS 17 with a 401'), 'B reads the bug A recorded')
  assert.equal(readMemory(memoryA, 'bugs'), bugs, 'A and B read the same bugs.md')

  // B fixes it and records the decision; A can search for it.
  appendMemory(memoryB, 'changes', 'auth client now retries once on 401')
  const hits = searchMemory(memoryA, '401')
  assert.equal(hits.length, 2, 'both the bug and the fix mention 401')
  assert.ok(hits.some((h) => h.file === 'bugs.md'), 'a hit names bugs.md')
  assert.ok(hits.some((h) => h.file === 'changes.md'), 'a hit names changes.md')

  // status agrees with what was written.
  const status = memoryStatus(memoryA)
  assert.deepEqual(
    status.map((s) => ({ kind: s.kind, lines: s.lines })),
    [
      { kind: 'progress', lines: 0 },
      { kind: 'changes', lines: 1 },
      { kind: 'bugs', lines: 1 },
      { kind: 'decisions', lines: 0 },
    ],
    'status reflects the shared files',
  )

  console.log('T-02 QA: shared project memory works across sessions')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}