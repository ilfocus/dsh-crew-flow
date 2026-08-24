// QA case T-02 (second): the host plugin registers the four memory tools and
// resolves the memory root from the calling agent's session cwd.
//
// The plugin imports @deepseek-ai/dsh-tools, which this package does not
// depend on at runtime outside dsh — so this case builds a minimal stub of
// that package in the (git-ignored) node_modules/ folder first, then loads
// the real host/memory.js against it. That keeps the tool layer testable with
// plain `npm test` on a fresh clone.

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')

// 1. Build the @deepseek-ai/dsh-tools stub.
const stubDir = join(ROOT, 'node_modules', '@deepseek-ai', 'dsh-tools')
mkdirSync(stubDir, { recursive: true })
writeFileSync(join(stubDir, 'package.json'), JSON.stringify({
  name: '@deepseek-ai/dsh-tools',
  type: 'module',
  exports: { '.': './index.mjs' },
}))
writeFileSync(join(stubDir, 'index.mjs'), 'export function defineTool(def) { return def }\n')

// 2. Load the real plugin (dynamic import, so the stub is in place first).
const { apply } = await import('../../host/memory.js')

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t02b-'))
const project = join(tmp, 'proj')
const cwdExec = { agent: { session: { header: { cwd: project } } } }

try {
  // 3. apply registers exactly the four tools.
  const registered = []
  apply({ tools: { register: (def) => registered.push(def) } }, {})
  const names = registered.map((t) => t.name).sort()
  assert.deepEqual(names, ['memory_append', 'memory_read', 'memory_search', 'memory_status'], 'four memory tools registered')

  // 4. memory_append writes under <cwd>/.dsh-memory/.
  const append = registered.find((t) => t.name === 'memory_append')
  await append.execute({ kind: 'bugs', entry: 'oops from the tool layer' }, cwdExec)
  const bugsFile = join(project, '.dsh-memory', 'bugs.md')
  assert.equal(existsSync(bugsFile), true, 'tool append creates bugs.md under <cwd>/.dsh-memory')
  assert.ok(readFileSync(bugsFile, 'utf8').includes('oops from the tool layer'), 'tool append writes the entry')

  // 5. memory_read reads it back.
  const read = registered.find((t) => t.name === 'memory_read')
  const readResult = await read.execute({ kind: 'bugs' }, cwdExec)
  assert.ok(readResult.content.includes('oops from the tool layer'), 'tool read returns the entry')

  // 6. memory_search finds it; memory_status lists it.
  const search = registered.find((t) => t.name === 'memory_search')
  const searchResult = await search.execute({ query: 'oops' }, cwdExec)
  assert.equal(searchResult.count, 1, 'tool search finds the entry')
  const status = registered.find((t) => t.name === 'memory_status')
  const statusResult = await status.execute({}, cwdExec)
  assert.equal(statusResult.memories.find((m) => m.kind === 'bugs').lines, 1, 'tool status counts the line')

  // 7. No session cwd: a clear error, never a silent write.
  await assert.rejects(
    () => append.execute({ kind: 'bugs', entry: 'nowhere' }, {}),
    /working directory/,
    'tool rejects an agent without a cwd',
  )
  await assert.rejects(
    () => read.execute({ kind: 'bugs' }, { agent: { session: { header: {} } } }),
    /working directory/,
    'tool rejects a session without a cwd header',
  )

  // 8. Unknown kind is refused by the schema layer of the registry; the tool
  //    itself must also refuse before touching disk.
  await assert.rejects(
    () => append.execute({ kind: 'nope', entry: 'x' }, cwdExec),
    /unknown kind/,
    'tool rejects an unknown kind',
  )

  console.log('T-02 QA: host tool layer works against a stubbed registry')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}