// dsh-crew-flow preset installer (HOST plane).
//
// Copies the shipped expert presets into $DSH_HOME/.agent-presets/ so
// dsh's roster offers them. The pattern follows dsh-crew's installPreset
// (https://github.com/stuarthu/dsh-crew, MIT):
//   - idempotent: a stamp file records which version of this package wrote a
//     folder, so an unchanged version copies nothing and an upgrade refreshes it;
//   - an upgrade REPLACES the folder, but any file the user edited is first
//     saved beside the new one as `<name>.bak` and named in the boot log;
//   - a preset folder this plugin did not write is never touched, and is
//     reported instead.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-crew-flow-presets'

/** The preset ids this package ships, and the folder names they take under `.agent-presets`. */
const PRESET_IDS = ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']

/** Stamp file recording which version of this package wrote a preset folder. */
const STAMP_FILE = '.installed-by-dsh-crew-flow'

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** `~` in a configured path is expanded by hand; `$DSH_HOME` is not touched. */
function expandHome(path) {
  if (path === '~') return process.env.HOME ?? path
  if (path.startsWith('~/')) return join(process.env.HOME ?? '', path.slice(2))
  return path
}

/** The harness home: `$DSH_HOME` when set, `~/.dsh` otherwise. */
function home() {
  return process.env.DSH_HOME ?? expandHome('~/.dsh')
}

/**
 * The installed files that differ from the copy this package shipped — in other
 * words, the user's own edits. Kept so an upgrade does not silently throw them
 * away.
 * @param {string} target - the installed preset folder
 * @param {string} source - the copy shipped in this package
 * @param {string} prefix - sub-path, used when walking folders
 * @returns {Array<[string, string]>} pairs of [path relative to the folder, file contents]
 */
function editedFiles(target, source, prefix = '') {
  const edits = []
  let entries
  try {
    entries = readdirSync(join(target, prefix), { withFileTypes: true })
  } catch {
    return edits // unreadable: nothing we can save, and not worth failing boot
  }
  for (const entry of entries) {
    const rel = prefix ? join(prefix, entry.name) : entry.name
    if (rel === STAMP_FILE) continue // ours, and rewritten every time
    if (entry.isDirectory()) {
      edits.push(...editedFiles(target, source, rel))
      continue
    }
    if (!entry.isFile()) continue
    let mine
    try {
      mine = readFileSync(join(target, rel), 'utf8')
    } catch {
      continue // binary or unreadable; the shipped presets hold neither
    }
    let shipped
    try {
      shipped = readFileSync(join(source, rel), 'utf8')
    } catch {
      shipped = undefined // a file the user added
    }
    if (mine !== shipped) edits.push([rel, mine])
  }
  return edits
}

/**
 * Copy one shipped preset into the harness home. Idempotent; see the header
 * comment for the rules. Returns a boot-log line, or `undefined` when nothing
 * happened.
 * @param {string} id - preset id (also the folder name).
 * @param {string} version - this package's version, written into the stamp.
 * @returns {string | undefined} what happened, for the boot log.
 */
function installPreset(id, version) {
  const target = join(home(), '.agent-presets', id)
  const stamp = join(target, STAMP_FILE)
  const source = join(PACKAGE_ROOT, 'preset', id)

  if (!existsSync(source)) throw new Error(`dsh-crew-flow: shipped preset missing at ${source}`)

  let edits = []
  if (existsSync(target)) {
    if (!existsSync(stamp)) return `dsh-crew-flow: left the existing "${id}" preset alone (not written by dsh-crew-flow)`
    if (readFileSync(stamp, 'utf8').trim() === version) return undefined // already current
    edits = editedFiles(target, source)
    rmSync(target, { recursive: true, force: true })
  }

  mkdirSync(dirname(target), { recursive: true })
  cpSync(source, target, { recursive: true })
  writeFileSync(stamp, `${version}\n`)

  const lines = [`dsh-crew-flow: installed the "${id}" agent preset (${version})`]
  const kept = []
  for (const [rel, contents] of edits) {
    const backup = join(target, `${rel}.bak`)
    try {
      mkdirSync(dirname(backup), { recursive: true })
      writeFileSync(backup, contents)
      kept.push(`${rel}.bak`)
    } catch {
      lines.push(`dsh-crew-flow: WARNING — could not keep a copy of your edited ${rel}; the upgrade replaced it.`)
    }
  }
  if (kept.length > 0) {
    lines.push(
      `dsh-crew-flow: the upgrade replaced files you had edited in "${id}". Your versions are kept as ${kept.join(', ')} in ${target}.`,
    )
  }
  return lines.join('\n')
}

/**
 * Install every shipped preset, once per apply. `installPresets: false` in the
 * plugin config turns the whole pass off.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{installPresets?: boolean}} [config]
 */
export function apply(ctx, config) {
  if (config?.installPresets === false) return
  const { version } = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8'))
  const lines = []
  for (const id of PRESET_IDS) {
    const note = installPreset(id, version)
    if (note !== undefined) lines.push(note)
  }
  if (lines.length === 0) return
  const logger = typeof ctx?.logger === 'function' ? ctx.logger('dsh-crew-flow') : undefined
  if (typeof logger?.info === 'function') logger.info(lines.join('\n'))
  else console.log(lines.join('\n'))
}