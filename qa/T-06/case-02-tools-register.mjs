// QA case T-06 (second): the host expert-memory plugin registers the five
// expert_memory_* tools and drives the wiki from the calling agent's session
// cwd. Adding an expert to the crew scaffolds its wiki in the same call.
//
// Like T-02/T-05, this stubs @deepseek-ai/dsh-tools in node_modules first,
// then loads the real host plugins against it.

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

// 2. Load the real plugins (dynamic import, so the stub is in place first).
const expertMemory = await import('../../host/expert-memory.js')
const crew = await import('../../host/crew.js')

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t06b-'))
const project = join(tmp, 'proj')
const cwdExec = { agent: { session: { header: { cwd: project } } } }

try {
  // 3. The expert-memory plugin registers exactly the five tools.
  const registered = []
  expertMemory.apply({ tools: { register: (def) => registered.push(def) } })
  const names = registered.map((t) => t.name).sort()
  assert.deepEqual(
    names,
    ['expert_memory_append', 'expert_memory_init', 'expert_memory_read', 'expert_memory_search', 'expert_memory_status'],
    'five expert_memory tools registered',
  )
  const byName = Object.fromEntries(registered.map((t) => [t.name, t]))

  // 4. crew_add scaffolds the expert's memory wiki in the same call.
  const crewAdd = []
  crew.apply({ tools: { register: (def) => crewAdd.push(def) } })
  const add = crewAdd.find((t) => t.name === 'crew_add')
  const addResult = await add.execute({ id: 'ios-engineer' }, cwdExec)
  assert.equal(addResult.added, true, 'crew_add adds the expert')
  const wikiHome = join(project, '.dsh-memory', 'experts', 'ios-engineer', 'MEMORY.md')
  assert.equal(existsSync(wikiHome), true, 'crew_add scaffolds the expert memory wiki')

  // 5. expert_memory_read returns the index; init is idempotent.
  const read = byName.expert_memory_read
  const readResult = await read.execute({ expert: 'ios-engineer', doc: 'index' }, cwdExec)
  assert.match(readResult.content, /# ios-engineer — 项目记忆/, 'read returns the index page')
  const init = byName.expert_memory_init
  assert.equal((await init.execute({ expert: 'ios-engineer' }, cwdExec)).created, false, 'init on an existing wiki is a no-op')

  // 6. append writes a timestamped line; read sees it back.
  const append = byName.expert_memory_append
  await append.execute({ expert: 'ios-engineer', doc: 'solved', entry: '| 症状: 崩溃 | 根因: 强解包 | 解法: 用 guard | 关键词: crash, optional' }, cwdExec)
  const solved = await read.execute({ expert: 'ios-engineer', doc: 'solved' }, cwdExec)
  assert.match(solved.content, /强解包/, 'appended line is readable')

  // 7. search finds it; status lists the wiki.
  const search = byName.expert_memory_search
  const searchResult = await search.execute({ query: '强解包' }, cwdExec)
  assert.equal(searchResult.count >= 1, true, 'search finds the entry')
  const status = byName.expert_memory_status
  const statusResult = await status.execute({}, cwdExec)
  assert.equal(statusResult.experts.length, 1, 'status lists the expert wiki')

  // 8. Whitelists and the cwd guard hold.
  await assert.rejects(
    () => read.execute({ expert: 'nope', doc: 'index' }, cwdExec),
    /unknown expert/,
    'tool rejects an unknown expert',
  )
  await assert.rejects(
    () => read.execute({ expert: 'ios-engineer', doc: 'secrets' }, cwdExec),
    /unknown doc/,
    'tool rejects an unknown doc',
  )
  await assert.rejects(
    () => read.execute({ expert: 'ios-engineer', doc: 'index' }, {}),
    /working directory/,
    'tool rejects an agent without a cwd',
  )

  console.log('T-06 QA: host expert-memory tool layer works against a stubbed registry')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
