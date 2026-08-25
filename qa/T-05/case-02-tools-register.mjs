// QA case T-05 (second): the host crew plugin registers crew_list / crew_add /
// crew_remove and resolves the crew config from the calling agent's session cwd.
//
// Like T-02/case-02, this stubs @deepseek-ai/dsh-tools in node_modules first,
// then loads the real host/crew.js against it.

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
const { apply } = await import('../../host/crew.js')

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t05b-'))
const project = join(tmp, 'proj')
const cwdExec = { agent: { session: { header: { cwd: project } } } }

try {
  // 3. apply registers exactly the three crew tools.
  const registered = []
  apply({ tools: { register: (def) => registered.push(def) } })
  const names = registered.map((t) => t.name).sort()
  assert.deepEqual(names, ['crew_add', 'crew_list', 'crew_remove'], 'three crew tools registered')

  // 4. crew_add writes <cwd>/.dsh-crew-flow/crew.yml; crew_list reads it back.
  const add = registered.find((t) => t.name === 'crew_add')
  const addResult = await add.execute({ id: 'ios-engineer' }, cwdExec)
  assert.equal(addResult.added, true, 'tool crew_add reports a write')
  const crewFile = join(project, '.dsh-crew-flow', 'crew.yml')
  assert.equal(existsSync(crewFile), true, 'tool crew_add creates crew.yml under <cwd>/.dsh-crew-flow')
  assert.ok(readFileSync(crewFile, 'utf8').includes('ios-engineer'), 'tool crew_add writes the id')

  const list = registered.find((t) => t.name === 'crew_list')
  const listResult = await list.execute({}, cwdExec)
  assert.deepEqual(listResult.crew, [{ id: 'ios-engineer' }], 'tool crew_list returns the crew')

  // 5. crew_remove drops it.
  const remove = registered.find((t) => t.name === 'crew_remove')
  const removeResult = await remove.execute({ id: 'ios-engineer' }, cwdExec)
  assert.equal(removeResult.removed, true, 'tool crew_remove reports a removal')
  const listAfter = await list.execute({}, cwdExec)
  assert.deepEqual(listAfter.crew, [], 'tool crew_list reflects the removal')

  // 6. Unknown ids are refused by the tool before touching disk.
  await assert.rejects(
    () => add.execute({ id: 'nope' }, cwdExec),
    /unknown expert/,
    'tool crew_add rejects an unknown id',
  )

  // 7. No session cwd: a clear error, never a silent write.
  await assert.rejects(
    () => add.execute({ id: 'ios-engineer' }, {}),
    /working directory/,
    'tool rejects an agent without a cwd',
  )

  console.log('T-05 QA: host crew tool layer works against a stubbed registry')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
