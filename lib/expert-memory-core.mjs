// Pure-function core of the per-expert memory wiki.
//
// Modeled on the crew project's memory system (memory/<agent>/MEMORY.md +
// project-notes + solved/ + playbooks/): each expert gets a folder under
// <project>/.dsh-memory/experts/<id>/ with a MEMORY.md index page that links to
// the per-document pages the expert reads and appends to. Everything persists
// in files, so an expert does not depend on the LLM context window to remember
// a project — the index is recalled on every session, the details are read on
// demand.
//
// No dsh runtime dependency: every function takes the memory root and can be
// unit-tested with plain node. All paths are pinned below the memory root — the
// model controls `expert` (a whitelist) and `doc` (a whitelist) only, never a
// path.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { KNOWN_EXPERTS, assertKnownExpert } from './crew-core.mjs'

/** The per-expert memory documents, in file order. `index` is the wiki home. */
export const EXPERT_DOCS = Object.freeze(['index', 'project-notes', 'conversations', 'solved', 'playbooks', 'progress'])

/** File name of each expert memory document, relative to the expert's folder. */
export const EXPERT_DOC_FILES = Object.freeze({
  index: 'MEMORY.md',
  'project-notes': 'project-notes.md',
  conversations: 'conversations.md',
  solved: 'solved.md',
  playbooks: 'playbooks.md',
  progress: 'progress.md',
})

/**
 * Absolute path of one expert's memory folder.
 * @param {string} memoryRoot - the memory root (see memory-core's memoryDir).
 * @param {string} expert - a shipped expert id (whitelisted).
 * @returns {string} the folder path, without a trailing slash.
 */
export function expertDir(memoryRoot, expert) {
  if (typeof memoryRoot !== 'string' || memoryRoot.length === 0) {
    throw new Error('expert-memory: memoryRoot must be a non-empty string')
  }
  assertKnownExpert(expert)
  return `${memoryRoot.replace(/\/+$/, '')}/experts/${expert}`
}

/**
 * Absolute path of one expert memory document. Throws on an unknown doc — the
 * whitelist is what keeps every path inside the expert's folder.
 * @param {string} memoryRoot - memory root.
 * @param {string} expert - a shipped expert id.
 * @param {string} doc - one of {@link EXPERT_DOCS}.
 * @returns {string} the file path.
 */
export function expertDocFile(memoryRoot, expert, doc) {
  if (!EXPERT_DOCS.includes(doc)) {
    throw new Error(`expert-memory: unknown doc "${String(doc)}" — expected one of: ${EXPERT_DOCS.join(', ')}`)
  }
  return join(expertDir(memoryRoot, expert), EXPERT_DOC_FILES[doc])
}

/**
 * The index page skeleton for an expert — the wiki home. Holds the recall /
 * distill rules and links to every document, mirroring crew's MEMORY.md.
 * @param {string} expert - a shipped expert id.
 * @returns {string} the file content.
 */
function indexSkeleton(expert) {
  return `# ${expert} — 项目记忆(wiki 首页)

> 本记忆目录由 dsh-crew-flow 自动生成,落在项目内。所有知识都在这些文件里,
> 不依赖会话上下文——每次开工先读本页,再按需打开链接的文档。

## 开工召回

1. 先读本文件(MEMORY.md),了解记忆结构。
2. 项目架构与功能知识见 [project-notes](project-notes.md)。
3. 历次对话的结论见 [conversations](conversations.md)。
4. 遇到问题时,用**症状关键词**搜 [solved](solved.md),找相似问题记录;
   再读 [playbooks](playbooks.md),看是否有现成套路可直接执行。
5. 项目进度与当前焦点见 [progress](progress.md)。
6. 命中即复用/秒解;未命中再动手排查。

## 记忆结构

- [project-notes](project-notes.md) — 项目架构/功能知识(技术栈、模块、关键文件)
- [conversations](conversations.md) — 开发过程对话的结论蒸馏
- [solved](solved.md) — 解决过的问题(症状/根因/解法)
- [playbooks](playbooks.md) — 套路模板(同类问题 ≥2 次提炼)
- [progress](progress.md) — 项目进度与当前焦点

## 收工蒸馏

1. 新事实(技术栈变更、目录调整、接口约定)写入 project-notes。
2. 新问题解决后,按 solved 模板追加一条记录。
3. 某类问题出现 ≥2 次,提炼一条 playbook 到 playbooks。
4. 有价值的对话结论写入 conversations。
5. 更新 progress 一行,记录当前进度。
6. 过时或错误的记忆及时改或删。
`
}

/** The project-notes skeleton — semantic memory, to be filled in by the expert. */
function projectNotesSkeleton() {
  return `# project-notes — 项目架构与功能知识

> 首次参与本项目时,用文件检索/阅读工具分析仓库,填写下列骨架(不适用的小节删掉)。
> 之后有新事实(技术栈变更、目录调整、约定)时继续追加/更新。

## 角色与关联目录

<本专家在这个项目的职责,以及主要负责的代码目录>

## 技术栈 / SDK

- <语言 / 框架>
- <关键三方库>

## 模块结构

- <模块 / 目录> — <职责>

## 关键文件

- \`<路径>\` — <用途>

## 重难点

- <难点及应对>

## 数据流

<核心数据流说明>
`
}

/** The conversations skeleton — distilled conclusions from dev sessions. */
function conversationsSkeleton() {
  return `# conversations — 对话结论蒸馏

> 记录历次开发对话中有价值的结论(方案选择、接口约定、踩坑共识)。
> 每条一行,开头是 ISO 时间戳。

## 模板

- <时间戳> <结论内容>

例:

- 2026-08-25T10:00:00.000Z 登录改用 OAuth2,旧 Basic Auth 不再维护
`
}

/** The solved skeleton — episodic memory, one problem per line. */
function solvedSkeleton() {
  return `# solved — 解决过的问题(情景记忆)

> 遇到并解决的问题,按模板追加一条。之后同症状问题直接用关键词搜这里。
> 某类问题出现 ≥2 次时,提炼一条 playbook 到 playbooks.md。

## 模板

- <时间戳> | 症状: <问题表现/报错> | 根因: <根本原因> | 解法: <解决步骤> | 关键词: <grep用,逗号分隔> | 关联: <相关文件/playbook>

例:

- 2026-08-25T10:00:00.000Z | 症状: iOS17 登录返回 401 | 根因: 证书签名过期 | 解法: 重签并刷新 token | 关键词: 401, login, sign | 关联: auth/Login.swift
`
}

/** The playbooks skeleton — procedural memory, distilled from solved. */
function playbooksSkeleton() {
  return `# playbooks — 套路模板(程序记忆)

> 某类问题在 solved 中出现 ≥2 次时,提炼为一条可复用套路。排查时先看这里。

## 模板

- <时间戳> | 套路: <名称> | 何时用: <触发条件/症状> | 步骤: <1. ... 2. ...> | 来自: <solved 记录关键词>

例:

- 2026-08-25T10:00:00.000Z | 套路: 排查模拟器启动卡顿 | 何时用: 模拟器启动慢/卡 | 步骤: 1. 清理 DerivedData 2. 重启模拟器 | 来自: simulator-stall
`
}

/** The progress skeleton — per-expert project progress. */
function progressSkeleton() {
  return `# progress — 项目进度

> 记录本专家负责部分的进度状态。建议每次收工追加一行。

## 模板

- <时间戳> | 阶段: <阶段/任务> | 状态: 进行中/完成/阻塞 | 说明: <细节> | 下一步: <TODO>

例:

- 2026-08-25T10:00:00.000Z | 阶段: 登录模块 | 状态: 进行中 | 说明: 已实现密码登录 | 下一步: 接 OAuth2
`
}

/** The skeleton text of one document. */
function skeletonFor(doc) {
  switch (doc) {
    case 'project-notes': return projectNotesSkeleton()
    case 'conversations': return conversationsSkeleton()
    case 'solved': return solvedSkeleton()
    case 'playbooks': return playbooksSkeleton()
    case 'progress': return progressSkeleton()
    case 'index': return undefined // handled separately, needs the expert id
    default: throw new Error(`expert-memory: unknown doc "${doc}"`)
  }
}

/**
 * Create the memory wiki for one expert: the index page plus all document
 * skeletons, in `<memoryRoot>/experts/<expert>/`. Idempotent — an existing
 * index means the wiki is already there and nothing is overwritten, so the
 * expert's own memory survives regenerations.
 * @param {string} memoryRoot - memory root.
 * @param {string} expert - a shipped expert id.
 * @returns {boolean} true when the skeleton was created, false when it already
 *   existed (no-op).
 */
export function initExpertMemory(memoryRoot, expert) {
  assertKnownExpert(expert)
  const dir = expertDir(memoryRoot, expert)
  const home = join(dir, EXPERT_DOC_FILES.index)
  if (existsSync(home)) return false
  mkdirSync(dir, { recursive: true })
  writeFileSync(home, indexSkeleton(expert), 'utf8')
  for (const doc of EXPERT_DOCS) {
    if (doc === 'index') continue
    writeFileSync(join(dir, EXPERT_DOC_FILES[doc]), skeletonFor(doc), 'utf8')
  }
  return true
}

/** Read a file, "" when it does not exist. */
function readRaw(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

/**
 * Read one expert memory document. The wiki is scaffolded lazily — a first call
 * from a session that has never touched this expert creates the skeleton, so
 * "the first conversation with an expert gets the memory system for free".
 * @param {string} memoryRoot - memory root.
 * @param {string} expert - a shipped expert id.
 * @param {string} doc - one of {@link EXPERT_DOCS}.
 * @returns {string} the file content.
 */
export function readExpertDoc(memoryRoot, expert, doc) {
  initExpertMemory(memoryRoot, expert)
  return readRaw(expertDocFile(memoryRoot, expert, doc))
}

/**
 * Append one timestamped line to an expert memory document (scaffolding first).
 * Returns the new file content.
 * @param {string} memoryRoot - memory root.
 * @param {string} expert - a shipped expert id.
 * @param {string} doc - one of {@link EXPERT_DOCS}.
 * @param {string} entry - one line of text (a newline is rejected).
 * @param {string} [stamp] - ISO timestamp; defaults to now.
 * @returns {string} the file content after the append.
 */
export function appendExpertDoc(memoryRoot, expert, doc, entry, stamp = new Date().toISOString()) {
  if (typeof entry !== 'string' || entry.length === 0) {
    throw new Error('expert-memory: entry must be a non-empty string')
  }
  if (entry.includes('\n') || entry.includes('\r')) {
    throw new Error('expert-memory: entry must be a single line')
  }
  initExpertMemory(memoryRoot, expert)
  appendFileSync(expertDocFile(memoryRoot, expert, doc), `- ${stamp} ${entry}\n`, 'utf8')
  return readRaw(expertDocFile(memoryRoot, expert, doc))
}

/** The expert ids that already have a memory folder, sorted. */
function listExperts(memoryRoot) {
  try {
    return readdirSync(join(memoryRoot, 'experts'), { withFileTypes: true })
      .filter((e) => e.isDirectory() && KNOWN_EXPERTS.includes(e.name))
      .map((e) => e.name)
      .sort()
  } catch {
    return []
  }
}

/**
 * Case-insensitive substring search across expert memory documents. Scans one
 * expert's wiki when `expert` is given, otherwise every wiki that exists. This
 * never scaffolds — searching must not create folders.
 * @param {string} memoryRoot - memory root.
 * @param {string} query - non-empty search text.
 * @param {string} [expert] - optional expert id to limit the search to.
 * @returns {Array<{expert: string, doc: string, file: string, line: number, text: string}>}
 */
export function searchExpertMemory(memoryRoot, query, expert) {
  if (typeof query !== 'string' || query.length === 0) {
    throw new Error('expert-memory: query must be a non-empty string')
  }
  if (expert !== undefined) assertKnownExpert(expert)
  const needle = query.toLowerCase()
  const ids = expert === undefined ? listExperts(memoryRoot) : [expert]
  const results = []
  for (const id of ids) {
    for (const doc of EXPERT_DOCS) {
      const file = expertDocFile(memoryRoot, id, doc)
      const lines = readRaw(file).split('\n')
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(needle)) {
          results.push({ expert: id, doc, file: EXPERT_DOC_FILES[doc], line: i + 1, text: lines[i] })
        }
      }
    }
  }
  return results
}

/**
 * Which expert memory wikis exist and how many non-empty lines each document
 * has. Does not scaffold.
 * @param {string} memoryRoot - memory root.
 * @returns {Array<{expert: string, docs: Array<{doc: string, file: string, exists: boolean, lines: number}>}>}
 */
export function expertMemoryStatus(memoryRoot) {
  return listExperts(memoryRoot).map((id) => ({
    expert: id,
    docs: EXPERT_DOCS.map((doc) => {
      const file = expertDocFile(memoryRoot, id, doc)
      let exists = false
      let lines = 0
      try {
        const text = readFileSync(file, 'utf8')
        exists = true
        lines = text.split('\n').filter((line) => line.length > 0).length
      } catch {
        // missing file: exists stays false, lines stays 0
      }
      return { doc, file: EXPERT_DOC_FILES[doc], exists, lines }
    }),
  }))
}
