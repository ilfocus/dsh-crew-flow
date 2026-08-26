// T-07 case 1: preset skills/ directories ship SKILL.md files.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')
const PRESET_ROOT = join(ROOT, 'preset')
const EXPERTS = ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']

let total = 0
for (const expert of EXPERTS) {
  const skillsDir = join(PRESET_ROOT, expert, 'skills')
  assert.ok(existsSync(skillsDir), `${expert}/skills/ directory missing`)

  const skillFolders = readdirSync(skillsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
  assert.ok(skillFolders.length >= 1, `${expert} must ship at least one skill folder`)

  for (const folder of skillFolders) {
    const skillFile = join(skillsDir, folder.name, 'SKILL.md')
    assert.ok(existsSync(skillFile), `${expert}/skills/${folder.name}/SKILL.md missing`)

    const text = readFileSync(skillFile, 'utf8')
    // SKILL.md must have a summary front-matter line (the skill loader keys on it).
    assert.ok(/^---\s*$/m.test(text), `${expert}/skills/${folder.name}/SKILL.md missing front-matter open`)
    assert.ok(/summary:\s*["']/.test(text), `${expert}/skills/${folder.name}/SKILL.md missing a summary field`)
    // Must have a heading after the front matter.
    assert.ok(/^#\s/m.test(text), `${expert}/skills/${folder.name}/SKILL.md missing a top-level heading`)
    total++
  }
}

console.log(`T-07 QA: ${total} skill(s) across ${EXPERTS.length} experts, all carry SKILL.md with front-matter summary`)
