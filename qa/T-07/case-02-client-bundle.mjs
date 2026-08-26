// T-07 case 2: the expert-hub client plugin — bundle format, package.json
// dsh.client declaration, host stub, and cordis.patch.yml row — all present
// and structurally valid. This is a static check (no DSH runtime needed); a
// live render test requires a running dsh web shell.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')

// ── package.json ───────────────────────────────────────────────────────────
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
assert.equal(pkg.dsh?.client?.platform, 'web', 'dsh.client.platform must be "web"')
assert.deepEqual(
  pkg.dsh?.client?.inject,
  ['@deepseek-ai/dsh-client-ui-sidebar'],
  'dsh.client.inject must name the ui-sidebar client package (graph edge), not the cordis service name "slots"',
)
assert.equal(pkg.exports?.['./client'], './lib/client.js', 'exports["./client"] must point at ./lib/client.js')
assert.equal(pkg.exports?.['./host/expert-hub.js'], './host/expert-hub.js', 'must export the host stub')

// ── host stub ───────────────────────────────────────────────────────────────
const hostFile = join(ROOT, 'host', 'expert-hub.js')
assert.ok(existsSync(hostFile), 'host/expert-hub.js missing')
const hostText = readFileSync(hostFile, 'utf8')
assert.match(hostText, /export\s+const\s+name\s*=\s*['"]dsh-crew-flow-expert-hub['"]/, 'host stub must export name')
assert.match(hostText, /export\s+function\s+apply/, 'host stub must export apply')

// ── client bundle ───────────────────────────────────────────────────────────
const clientFile = join(ROOT, 'lib', 'client.js')
assert.ok(existsSync(clientFile), 'lib/client.js missing')
const clientText = readFileSync(clientFile, 'utf8')

// Module-loader handoff with the package name as id.
assert.match(
  clientText,
  /window\.__ModuleLoader__\.load\(\s*\{\s*id:\s*["']dsh-crew-flow["']/,
  'bundle must call window.__ModuleLoader__.load with id "dsh-crew-flow"',
)

// Cordis plugin contract: exports.apply + exports.inject.
assert.match(clientText, /exports\.apply\s*=/, 'bundle must export apply')
assert.match(clientText, /exports\.inject\s*=/, 'bundle must export inject')

// Registers the sidebar footer action slot.
assert.match(clientText, /sidebar\.footer\.action/, 'bundle must register sidebar.footer.action')

// Requires platform modules from the module table (not bare imports).
assert.match(clientText, /require\(\s*["']react["']\)/, 'bundle must require("react")')
assert.match(clientText, /require\(\s*["']react\/jsx-runtime["']\)/, 'bundle must require("react/jsx-runtime")')

// Embeds all shipped expert ids.
for (const id of ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']) {
  assert.ok(clientText.includes(id), `bundle must embed expert id "${id}"`)
}

// ── cordis.patch.yml row ─────────────────────────────────────────────────────
const patchText = readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8')
assert.match(patchText, /- id:\s*dsh-crew-flow-expert-hub\b/, 'patch must have a dsh-crew-flow-expert-hub row')
assert.match(
  patchText,
  /- id:\s*dsh-crew-flow-expert-hub\b[\s\S]*?name:\s*['"]dsh-crew-flow['"]/,
  'the expert-hub row must use the bare package name so the client-module registry can resolve dsh.client',
)
assert.match(patchText, /host\/expert-hub\.js/, 'patch comments must explain the host stub path')

console.log('T-07 QA: expert-hub client plugin structure OK (bundle, dsh.client, host stub, patch row)')
