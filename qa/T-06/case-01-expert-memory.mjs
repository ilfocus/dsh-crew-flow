// QA case T-06 (first): an expert gets its memory wiki the moment it starts
// working on a project — no manual setup, everything persists in files.
//
// Session A is the iOS engineer's first conversation in the project: the first
// read scaffolds its wiki under <project>/.dsh-memory/experts/ios-engineer/
// (lazy generation), it fills project-notes with architecture knowledge, logs a
// fixed problem into solved, and records progress. Session B (web frontend)
// searches the wiki and finds the entry. The whitelist keeps junk ids and
// documents out, and searching never creates a wiki.

import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  EXPERT_DOCS,
  expertDocFile,
  readExpertDoc,
  appendExpertDoc,
  searchExpertMemory,
  expertMemoryStatus,
} from '../../lib/expert-memory-core.mjs'
import { memoryDir } from '../../lib/memory-core.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'dsh-qa-t06-'))
const project = join(tmp, 'my-app')
const memory = memoryDir(project)

try {
  // iOS engineer's FIRST conversation: the first read scaffolds the wiki.
  const index = readExpertDoc(memory, 'ios-engineer', 'index')
  assert.match(index, /# ios-engineer — 项目记忆/, 'first read scaffolds the index page')
  assert.equal(existsSync(expertDocFile(memory, 'ios-engineer', 'solved')), true, 'the wiki files exist after the first read')
  for (const doc of EXPERT_DOCS) {
    assert.equal(existsSync(expertDocFile(memory, 'ios-engineer', doc)), true, `${doc} scaffolded`)
  }

  // It fills architecture knowledge and solves a problem.
  appendExpertDoc(memory, 'ios-engineer', 'project-notes', '技术栈: Swift + SwiftUI,登录模块在 auth/ 目录')
  appendExpertDoc(memory, 'ios-engineer', 'solved', '| 症状: iOS17 登录 401 | 根因: 证书签名过期 | 解法: 重签并刷新 token | 关键词: 401, login')
  appendExpertDoc(memory, 'ios-engineer', 'progress', '| 阶段: 登录模块 | 状态: 进行中 | 说明: 已修复 401 | 下一步: 接 OAuth2')

  // A second conversation of the SAME expert recalls it from files.
  const notes = readExpertDoc(memory, 'ios-engineer', 'project-notes')
  assert.ok(notes.includes('登录模块在 auth/ 目录'), 'second session reads the persisted architecture note')
  const solved = readExpertDoc(memory, 'ios-engineer', 'solved')
  assert.ok(solved.includes('证书签名过期'), 'second session recalls the root cause')

  // A different expert (web frontend) shares the project: searching finds it.
  const hits = searchExpertMemory(memory, '401')
  assert.equal(hits.length >= 1, true, 'cross-expert search finds the solved entry')
  assert.equal(hits[0].expert, 'ios-engineer', 'search names the owning expert')

  // Status reflects the wiki without scaffolding anything new.
  const status = expertMemoryStatus(memory)
  assert.equal(status.length, 1, 'only ios-engineer has a wiki')
  assert.equal(status[0].docs.length, 6, 'status lists the six documents')
  assert.equal(status[0].docs.find((d) => d.doc === 'solved').lines >= 2, true, 'status counts appended lines')

  // Whitelist: junk ids and documents never touch disk.
  assert.throws(() => readExpertDoc(memory, 'nope', 'index'), /unknown expert/, 'read rejects an unknown expert')
  assert.throws(() => readExpertDoc(memory, 'ios-engineer', 'secrets'), /unknown doc/, 'read rejects an unknown doc')

  // A bare project stays bare until an expert actually works there.
  const untouched = join(tmp, 'untouched')
  assert.equal(searchExpertMemory(memoryDir(untouched), 'anything').length, 0, 'search on a fresh project is empty')
  assert.equal(existsSync(join(memoryDir(untouched), 'experts')), false, 'search did not scaffold a wiki')

  console.log('T-06 QA: expert memory wiki lifecycle works end to end')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
