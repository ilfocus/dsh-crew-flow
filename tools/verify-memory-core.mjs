// Unit tests for lib/memory-core.mjs — the pure-function core of the
// project-memory tools. Run with: node tools/verify-memory-core.mjs
// Uses node's built-in assert and a fresh temp directory per run.

import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  KINDS,
  memoryDir,
  kindFile,
  readMemory,
  appendMemory,
  searchMemory,
  memoryStatus,
} from '../lib/memory-core.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'dsh-memory-core-'))
const project = join(tmp, "project")
const root = memoryDir(project)

function cleanup() {
  rmSync(tmp, { recursive: true, force: true })
}

try {
  // ── memoryDir ──────────────────────────────────────────────────────────────
  assert.equal(memoryDir('/a/b'), '/a/b/.dsh-memory', 'memoryDir appends .dsh-memory')
  assert.equal(memoryDir('/a/b/'), '/a/b/.dsh-memory', 'memoryDir tolerates a trailing slash')
  assert.throws(() => memoryDir(''), /non-empty/, 'memoryDir rejects an empty cwd')
  assert.throws(() => memoryDir(42), /non-empty/, 'memoryDir rejects a non-string cwd')

  // ── kindFile / KINDS ───────────────────────────────────────────────────────
  assert.deepEqual(KINDS, ['progress', 'changes', 'bugs', 'decisions'])
  assert.equal(kindFile(root, 'bugs'), join(root, 'bugs.md'))
  assert.throws(() => kindFile(root, 'nope'), /unknown kind/, 'kindFile rejects an unknown kind')

  // ── readMemory on a missing file returns "" ────────────────────────────────
  assert.equal(readMemory(root, 'progress'), '', 'readMemory returns "" for a missing file')
  assert.equal(memoryStatus(root).every(s => !s.exists), true, 'status reports missing files')

  // ── appendMemory creates the directory and appends one line ───────────────
  const after1 = appendMemory(root, 'bugs', 'login fails with 401 on iOS 17')
  assert.ok(after1.includes('login fails with 401 on iOS 17'), 'append returns the file content')
  assert.ok(!after1.startsWith('- 401'), 'content is not just the entry line')
  const file = join(root, 'bugs.md')
  assert.equal(existsSync(file), true, 'bugs.md exists after append')
  const onDisk = readFileSync(file, 'utf8')
  assert.match(onDisk, /^\- \d{4}-\d{2}-\d{2}T.* login fails with 401 on iOS 17\n$/, 'one timestamped line on disk')

  // ── a second append stacks a line ─────────────────────────────────────────
  const after2 = appendMemory(root, 'bugs', 'fixed by adding retry')
  const lines2 = after2.trim().split('\n')
  assert.equal(lines2.length, 2, 'two appends give two lines')
  assert.match(lines2[1], /fixed by adding retry$/, 'second line is the new entry')

  // ── entry validation ───────────────────────────────────────────────────────
  assert.throws(() => appendMemory(root, 'bugs', ''), /entry/, 'append rejects an empty entry')
  assert.throws(() => appendMemory(root, 'bugs', 'a\nb'), /single line/, 'append rejects a multi-line entry')

  // ── expert attribution ─────────────────────────────────────────────────────
  const attributed = appendMemory(root, 'bugs', 'retry now covers the 401', undefined, 'ios-engineer')
  assert.match(attributed, /\[ios-engineer\] retry now covers the 401/, 'attributed entry carries [expert]')
  const attributedDisk = readFileSync(join(root, 'bugs.md'), 'utf8')
  assert.match(
    attributedDisk,
    /^\- \d{4}-\d{2}-\d{2}T.* \[ios-engineer\] retry now covers the 401\n$/m,
    'attributed line on disk is - <stamp> [expert] <entry>',
  )
  assert.throws(
    () => appendMemory(root, 'bugs', 'x', undefined, 'nope'),
    /unknown expert/,
    'append rejects an unknown expert id',
  )

  // ── searchMemory ───────────────────────────────────────────────────────────
  appendMemory(root, 'progress', 'phase 1 done — API contract agreed')
  const hits = searchMemory(root, '401')
  assert.equal(hits.length >= 1, true, 'search finds the 401 line')
  assert.equal(hits[0].file, 'bugs.md', 'search names the file')
  assert.ok(hits[0].line > 0, 'search names a 1-based line number')
  assert.ok(hits[0].text.includes('401'), 'search returns the matching text')
  assert.equal(searchMemory(root, 'PHASE 1').length >= 1, true, 'search is case-insensitive')
  assert.equal(searchMemory(root, 'nonexistent-term-xyz').length, 0, 'search misses return empty')
  assert.throws(() => searchMemory(root, ''), /query/, 'search rejects an empty query')

  // ── memoryStatus ───────────────────────────────────────────────────────────
  const status = memoryStatus(root)
  const bugs = status.find(s => s.kind === 'bugs')
  const progress = status.find(s => s.kind === 'progress')
  assert.equal(bugs.exists, true, 'status sees bugs.md')
  assert.equal(bugs.lines, 3, 'status counts non-empty lines of bugs.md')
  assert.equal(progress.exists, true, 'status sees progress.md')
  assert.equal(progress.lines, 1, 'status counts progress.md lines')
  assert.equal(status.length, 4, 'status lists all four kinds')

  console.log('verify-memory-core: all assertions passed')
} finally {
  cleanup()
}