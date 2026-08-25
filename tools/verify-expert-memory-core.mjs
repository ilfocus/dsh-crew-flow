// Unit tests for lib/expert-memory-core.mjs — the pure-function core of the
// per-expert memory wiki. Run with: node tools/verify-expert-memory-core.mjs
// Uses node's built-in assert and a fresh temp directory per run.

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  EXPERT_DOCS,
  EXPERT_DOC_FILES,
  expertDir,
  expertDocFile,
  initExpertMemory,
  readExpertDoc,
  appendExpertDoc,
  searchExpertMemory,
  expertMemoryStatus,
} from '../lib/expert-memory-core.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'dsh-expert-memory-core-'))
const project = join(tmp, 'project')
const root = join(project, '.dsh-memory')

function cleanup() {
  rmSync(tmp, { recursive: true, force: true })
}

try {
  // ── constants / paths ──────────────────────────────────────────────────────
  assert.deepEqual(EXPERT_DOCS, ['index', 'project-notes', 'conversations', 'solved', 'playbooks', 'progress'])
  assert.equal(EXPERT_DOC_FILES.index, 'MEMORY.md')
  assert.equal(EXPERT_DOC_FILES['project-notes'], 'project-notes.md')
  assert.equal(expertDir(root, 'ios-engineer'), join(root, 'experts', 'ios-engineer'))
  assert.equal(expertDocFile(root, 'ios-engineer', 'solved'), join(root, 'experts', 'ios-engineer', 'solved.md'))
  assert.throws(() => expertDir(root, 'nope'), /unknown expert/, 'expertDir rejects an unknown expert')
  assert.throws(() => expertDocFile(root, 'ios-engineer', 'nope'), /unknown doc/, 'expertDocFile rejects an unknown doc')
  assert.throws(() => expertDir('', 'ios-engineer'), /memoryRoot/, 'expertDir rejects an empty memoryRoot')

  // ── initExpertMemory scaffolds the wiki, idempotently ─────────────────────
  assert.equal(initExpertMemory(root, 'ios-engineer'), true, 'first init creates the wiki')
  assert.equal(initExpertMemory(root, 'ios-engineer'), false, 'second init is a no-op')
  const dir = expertDir(root, 'ios-engineer')
  for (const doc of EXPERT_DOCS) {
    assert.equal(existsSync(join(dir, EXPERT_DOC_FILES[doc])), true, `${doc} file exists after init`)
  }
  const home = readFileSync(join(dir, EXPERT_DOC_FILES.index), 'utf8')
  assert.match(home, /# ios-engineer — 项目记忆/, 'index page names the expert')
  for (const doc of ['project-notes', 'conversations', 'solved', 'playbooks', 'progress']) {
    assert.match(home, new RegExp(`\\(${EXPERT_DOC_FILES[doc]}\\)`), `index links to ${EXPERT_DOC_FILES[doc]}`)
  }
  assert.match(home, /开工召回/, 'index carries the recall rules')
  assert.match(home, /收工蒸馏/, 'index carries the distill rules')

  // ── readExpertDoc scaffolds lazily ─────────────────────────────────────────
  assert.equal(expertMemoryStatus(root).length, 1, 'only ios-engineer has a wiki so far')
  assert.equal(initExpertMemory(root, 'backend-python'), true, 'second expert can be created')
  const notes = readExpertDoc(root, 'backend-python', 'project-notes')
  assert.match(notes, /# project-notes/, 'read returns the scaffolded document')
  assert.match(notes, /技术栈/, 'project-notes skeleton guides the expert')
  assert.equal(readExpertDoc(root, 'backend-python', 'solved').includes('## 模板'), true, 'solved skeleton has a template')

  // ── appendExpertDoc appends one timestamped line ───────────────────────────
  const after = appendExpertDoc(root, 'ios-engineer', 'solved', '| 症状: iOS17 登录 401 | 根因: 证书过期 | 解法: 重签 | 关键词: 401, login')
  assert.ok(after.includes('症状: iOS17 登录 401'), 'append returns the document content')
  const solvedOnDisk = readFileSync(expertDocFile(root, 'ios-engineer', 'solved'), 'utf8')
  assert.match(
    solvedOnDisk,
    /^\- \d{4}-\d{2}-\d{2}T.* 症状: iOS17 登录 401.*\n$/m,
    'appended line on disk is - <stamp> <entry>',
  )
  assert.throws(() => appendExpertDoc(root, 'ios-engineer', 'solved', ''), /entry/, 'append rejects an empty entry')
  assert.throws(() => appendExpertDoc(root, 'ios-engineer', 'solved', 'a\nb'), /single line/, 'append rejects a multi-line entry')

  // ── searchExpertMemory ─────────────────────────────────────────────────────
  const hits = searchExpertMemory(root, '401', 'ios-engineer')
  assert.equal(hits.length >= 1, true, 'scoped search finds the solved line')
  assert.equal(hits[0].expert, 'ios-engineer', 'search names the expert')
  assert.equal(hits[0].doc, 'solved', 'search names the document')
  assert.equal(hits[0].file, 'solved.md', 'search names the file')
  const allHits = searchExpertMemory(root, '技术栈')
  assert.equal(allHits.length >= 1, true, 'search across wikis finds project-notes skeletons')
  assert.equal(searchExpertMemory(root, 'NO-SUCH-TERM-XYZ').length, 0, 'misses return empty')
  assert.throws(() => searchExpertMemory(root, ''), /query/, 'search rejects an empty query')
  assert.throws(() => searchExpertMemory(root, 'x', 'nope'), /unknown expert/, 'search rejects an unknown expert')

  // ── search never scaffolds ─────────────────────────────────────────────────
  const fresh = join(project, 'fresh')
  assert.equal(searchExpertMemory(fresh, 'anything').length, 0, 'search on a bare root returns empty')
  assert.equal(existsSync(join(fresh, 'experts')), false, 'search did not create the experts folder')

  // ── expertMemoryStatus ─────────────────────────────────────────────────────
  const status = expertMemoryStatus(root)
  assert.equal(status.length, 2, 'status lists both experts')
  const ios = status.find((s) => s.expert === 'ios-engineer')
  assert.equal(ios.docs.length, 6, 'status lists all six documents')
  const solved = ios.docs.find((d) => d.doc === 'solved')
  assert.equal(solved.exists, true, 'status sees solved.md')
  assert.ok(solved.lines >= 2, 'status counts solved lines (template + appended)')
  const home2 = ios.docs.find((d) => d.doc === 'index')
  assert.ok(home2.lines >= 10, 'status counts index lines')

  console.log('verify-expert-memory-core: all assertions passed')
} finally {
  cleanup()
}
