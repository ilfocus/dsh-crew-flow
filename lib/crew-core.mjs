// Pure-function core of the project-crew tools.
//
// No dsh runtime dependency: every function here takes the project root and can
// be unit-tested with plain node. The crew config lives in a small YAML subset
// (a flat list under `crew:`) that this file parses and serializes by hand — no
// YAML dependency in a plugin that otherwise has none.
//
// Crew is a project-level setting: which of the shipped experts take part in
// building THIS project. The preset installation (host/presets.js) stays
// global — it is the role library; the crew config is the per-project roster.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** The expert ids this package ships, mirroring the folders under preset/. */
export const KNOWN_EXPERTS = Object.freeze(['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer'])

const CREW_DIR_NAME = '.dsh-crew-flow'
const CREW_FILE_NAME = 'crew.yml'

/**
 * The crew config path for a project: `<projectRoot>/.dsh-crew-flow/crew.yml`.
 * @param {string} projectRoot - the project root (session working directory).
 * @returns {string} the crew config path.
 */
export function crewFile(projectRoot) {
  if (typeof projectRoot !== 'string' || projectRoot.length === 0) {
    throw new Error('crew: cwd must be a non-empty string')
  }
  const base = projectRoot.replace(/\/+$/, '')
  return `${base}/${CREW_DIR_NAME}/${CREW_FILE_NAME}`
}

/**
 * Parse the crew config text (YAML subset) into the expert ids it lists.
 * Lines that are not `- item` entries — the header, comments, the `crew:` key —
 * are ignored. @param {string} text - the file content.
 * @returns {string[]} the expert ids, in file order.
 */
export function parseCrew(text) {
  const ids = []
  for (const line of text.split('\n')) {
    const m = /^\s*-\s+([^\s#]+)/.exec(line)
    if (m) ids.push(m[1])
  }
  return ids
}

/**
 * Serialize a crew back to the YAML subset. An empty crew still writes a file
 * with the header and `crew:` so the config stays visible in the project.
 * @param {string[]} ids - the expert ids.
 * @returns {string} the file content.
 */
export function serializeCrew(ids) {
  const lines = ['# dsh-crew-flow crew — the experts working on this project', 'crew:']
  for (const id of ids) lines.push(`  - ${id}`)
  return `${lines.join('\n')}\n`
}

/**
 * The crew of a project, or [] when the file does not exist yet.
 * @param {string} projectRoot - the project root.
 * @returns {string[]} the expert ids.
 */
export function readCrew(projectRoot) {
  try {
    return parseCrew(readFileSync(crewFile(projectRoot), 'utf8'))
  } catch {
    return []
  }
}

/**
 * Throw unless `id` names a shipped expert. The whitelist is what keeps the
 * crew config aligned with the presets the plugin can actually install.
 * @param {string} id - an expert id.
 */
export function assertKnownExpert(id) {
  if (!KNOWN_EXPERTS.includes(id)) {
    throw new Error(`crew: unknown expert "${String(id)}" — expected one of: ${KNOWN_EXPERTS.join(', ')}`)
  }
}

/**
 * Add an expert to a project's crew. Creates the config file as needed.
 * @param {string} projectRoot - the project root.
 * @param {string} id - a shipped expert id.
 * @returns {{ids: string[], added: boolean}} the crew after the call, and
 *   whether an entry was written.
 */
export function addExpert(projectRoot, id) {
  assertKnownExpert(id)
  const ids = readCrew(projectRoot)
  if (ids.includes(id)) return { ids: [...ids], added: false }
  ids.push(id)
  writeCrew(projectRoot, ids)
  return { ids: [...ids], added: true }
}

/**
 * Remove an expert from a project's crew. A no-op when it was not on the crew.
 * @param {string} projectRoot - the project root.
 * @param {string} id - a shipped expert id.
 * @returns {{ids: string[], removed: boolean}} the crew after the call, and
 *   whether an entry was removed.
 */
export function removeExpert(projectRoot, id) {
  assertKnownExpert(id)
  const before = readCrew(projectRoot)
  const ids = before.filter((x) => x !== id)
  if (ids.length === before.length) return { ids: [...ids], removed: false }
  writeCrew(projectRoot, ids)
  return { ids: [...ids], removed: true }
}

function writeCrew(projectRoot, ids) {
  const file = crewFile(projectRoot)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, serializeCrew(ids), 'utf8')
}
