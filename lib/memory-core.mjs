// Pure-function core of the project-memory tools.
//
// No dsh runtime dependency: every function here takes the memory root (or a
// cwd to derive it) and can be unit-tested with plain node. All paths are
// pinned below the memory root — the model controls `kind` (a whitelist) and
// the entry text only, never a path.

import { appendFileSync, readFileSync, mkdirSync } from 'node:fs'

import { assertKnownExpert } from './crew-core.mjs'

/** The four memory kinds, in file order. */
export const KINDS = ['progress', 'changes', 'bugs', 'decisions']

/** File name of each kind, relative to the memory root. */
export const FILE_NAMES = Object.freeze({
  progress: 'progress.md',
  changes: 'changes.md',
  bugs: 'bugs.md',
  decisions: 'decisions.md',
})

/**
 * The memory root for a project: `<cwd>/.dsh-memory`.
 * @param {string} cwd - the project root (session working directory).
 * @param {string} [dirName] - the memory folder name.
 * @returns {string} the memory root, without a trailing slash.
 */
export function memoryDir(cwd, dirName = '.dsh-memory') {
  if (typeof cwd !== 'string' || cwd.length === 0) {
    throw new Error('memory: cwd must be a non-empty string')
  }
  if (typeof dirName !== 'string' || dirName.length === 0) {
    throw new Error('memory: dirName must be a non-empty string')
  }
  const base = cwd.replace(/\/+$/, '')
  return dirName.startsWith('/') ? `${base}${dirName}` : `${base}/${dirName}`
}

/**
 * Absolute path of one memory file. Throws on an unknown kind — the whitelist
 * is what keeps every memory path inside the memory root.
 * @param {string} memoryRoot - the memory root (see {@link memoryDir}).
 * @param {string} kind - one of {@link KINDS}.
 * @returns {string} the file path.
 */
export function kindFile(memoryRoot, kind) {
  if (!KINDS.includes(kind)) {
    throw new Error(`memory: unknown kind "${String(kind)}" — expected one of: ${KINDS.join(', ')}`)
  }
  return `${memoryRoot}/${FILE_NAMES[kind]}`
}

/**
 * The full text of one memory file, or "" when it does not exist yet.
 * @param {string} memoryRoot - memory root.
 * @param {string} kind - memory kind.
 * @returns {string} the file content.
 */
export function readMemory(memoryRoot, kind) {
  try {
    return readFileSync(kindFile(memoryRoot, kind), 'utf8')
  } catch {
    return ''
  }
}

/**
 * Append one timestamped line to a memory file, creating the directory and
 * file as needed. Returns the new file content.
 * @param {string} memoryRoot - memory root.
 * @param {string} kind - memory kind.
 * @param {string} entry - one line of text (a newline is rejected).
 * @param {string} [stamp] - ISO timestamp; defaults to now.
 * @param {string} [expert] - optional crew expert the entry is attributed to.
 * @returns {string} the file content after the append.
 */
export function appendMemory(memoryRoot, kind, entry, stamp = new Date().toISOString(), expert) {
  const file = kindFile(memoryRoot, kind)
  if (typeof entry !== 'string' || entry.length === 0) {
    throw new Error('memory: entry must be a non-empty string')
  }
  if (entry.includes('\n') || entry.includes('\r')) {
    throw new Error('memory: entry must be a single line')
  }
  if (expert !== undefined) assertKnownExpert(expert)
  mkdirSync(memoryRoot, { recursive: true })
  const tag = expert === undefined ? '' : ` [${expert}]`
  appendFileSync(file, `- ${stamp}${tag} ${entry}\n`, 'utf8')
  return readMemory(memoryRoot, kind)
}

/**
 * Case-insensitive substring search across all four memory files.
 * @param {string} memoryRoot - memory root.
 * @param {string} query - non-empty search text.
 * @returns {Array<{file: string, line: number, text: string}>} matches.
 */
export function searchMemory(memoryRoot, query) {
  if (typeof query !== 'string' || query.length === 0) {
    throw new Error('memory: query must be a non-empty string')
  }
  const needle = query.toLowerCase()
  const results = []
  for (const kind of KINDS) {
    const text = readMemory(memoryRoot, kind)
    const lines = text.split('\n')
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(needle)) {
        results.push({ file: FILE_NAMES[kind], line: i + 1, text: lines[i] })
      }
    }
  }
  return results
}

/**
 * Which memory files exist and how many non-empty lines each has.
 * @param {string} memoryRoot - memory root.
 * @returns {Array<{kind: string, file: string, exists: boolean, lines: number}>}
 */
export function memoryStatus(memoryRoot) {
  return KINDS.map((kind) => {
    const file = kindFile(memoryRoot, kind)
    let exists = false
    let lines = 0
    try {
      const text = readFileSync(file, 'utf8')
      exists = true
      lines = text.split('\n').filter((line) => line.length > 0).length
    } catch {
      // missing file: exists stays false, lines stays 0
    }
    return { kind, file: FILE_NAMES[kind], exists, lines }
  })
}