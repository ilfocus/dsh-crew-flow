// Verify the structure of every shipped expert preset under preset/.
//
// Run with: node tools/verify-presets.mjs
// Uses node's built-in modules only — a minimal line-based YAML check instead
// of pulling a YAML dependency into a plugin that otherwise has none.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { KNOWN_EXPERTS } from '../lib/crew-core.mjs'

const PRESET_ROOT = join(import.meta.dirname, '..', 'preset')

/** All preset ids that must exist, mirroring package.json's dsh.desktop.presets. */
const EXPECTED = ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']

let failures = 0

function fail(file, reason) {
  failures++
  console.error(`FAIL  ${file}: ${reason}`)
}

function pass(file, detail) {
  console.log(`ok    ${file}${detail ? ` — ${detail}` : ''}`)
}

/** Extract a plain `key: value` scalar from YAML-ish text, or undefined. */
function scalar(text, key) {
  const re = new RegExp(`^${key}:\\s*(\\S.*)$`, 'm')
  const m = text.match(re)
  return m ? m[1].trim() : undefined
}

const entries = readdirSync(PRESET_ROOT, { withFileTypes: true })
const present = entries.filter((e) => e.isDirectory()).map((e) => e.name).sort()

// The crew whitelist and the shipped preset folders must agree: crew_add/remove
// and memory attribution only ever accept these ids.
const missingFromCrew = present.filter((name) => !KNOWN_EXPERTS.includes(name))
const missingFromPresets = EXPECTED.filter((id) => !present.includes(id))
if (missingFromCrew.length > 0) {
  fail('lib/crew-core.mjs', `KNOWN_EXPERTS is missing preset dir(s): ${missingFromCrew.join(', ')}`)
}
if (missingFromPresets.length > 0) {
  fail('lib/crew-core.mjs', `preset dir(s) missing that KNOWN_EXPERTS expects: ${missingFromPresets.join(', ')}`)
}

for (const expected of EXPECTED) {
  if (!present.includes(expected)) {
    fail(`preset/${expected}`, 'directory missing')
    continue
  }
}

for (const name of present) {
  const dir = join(PRESET_ROOT, name)

  const presetFile = join(dir, 'preset.yml')
  if (!existsSync(presetFile)) {
    fail(`preset/${name}/preset.yml`, 'missing')
  } else {
    const text = readFileSync(presetFile, 'utf8')
    const presetName = scalar(text, 'name')
    if (!presetName) fail(`preset/${name}/preset.yml`, 'no non-empty `name:`')
    const order = scalar(text, 'order')
    if (order === undefined || !/^\d+$/.test(order)) {
      fail(`preset/${name}/preset.yml`, `\`order\` must be a whole number (got ${String(order)})`)
    } else {
      pass(`preset/${name}/preset.yml`, `name=${presetName}, order=${order}`)
    }
  }

  const agentFile = join(dir, 'agent.cordis.yml')
  if (!existsSync(agentFile)) {
    fail(`preset/${name}/agent.cordis.yml`, 'missing')
    continue
  }
  const agentText = readFileSync(agentFile, 'utf8')
  if (!/- id: persona\b/.test(agentText)) {
    fail(`preset/${name}/agent.cordis.yml`, 'no `- id: persona` row')
  } else {
    pass(`preset/${name}/agent.cordis.yml`, 'has persona row')
  }

  // The persona must drive the per-expert memory wiki: recall on session start
  // and distill on wrap-up. The expert id inside the persona text must match
  // the preset folder name, so a mis-named copy is caught here.
  const expertMemoryOk = new RegExp(`expert_memory_read\\(${name}, index\\)`).test(agentText)
    && /expert_memory_append/.test(agentText)
    && /expert_memory_search/.test(agentText)
  if (!expertMemoryOk) {
    fail(`preset/${name}/agent.cordis.yml`, 'persona missing the expert_memory recall/distill conventions')
  } else {
    pass(`preset/${name}/agent.cordis.yml`, 'persona drives the expert memory wiki')
  }

  // Each preset ships at least one industry-knowledge skill under skills/.
  const skillsDir = join(dir, 'skills')
  if (!existsSync(skillsDir)) {
    fail(`preset/${name}/skills/`, 'directory missing')
  } else {
    const skillFolders = readdirSync(skillsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
    const withSkillMd = skillFolders.filter((e) => existsSync(join(skillsDir, e.name, 'SKILL.md')))
    if (withSkillMd.length === 0) {
      fail(`preset/${name}/skills/`, 'no skills/*/SKILL.md found')
    } else {
      const names = withSkillMd.map((e) => e.name).join(', ')
      pass(`preset/${name}/skills/`, `${withSkillMd.length} skill(s): ${names}`)
    }
  }
}

if (failures > 0) {
  console.error(`verify-presets: ${failures} failure(s)`)
  process.exit(1)
}
console.log('verify-presets: all presets OK')
