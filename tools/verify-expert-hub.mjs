// Verify the expert-hub client plugin: the browser bundle format, the
// package.json dsh.client declaration, the host stub, and the patch row.
//
// Run with: node tools/verify-expert-hub.mjs
// Uses node's built-in modules only.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')

let failures = 0

function fail(file, reason) {
  failures++
  console.error(`FAIL  ${file}: ${reason}`)
}

function pass(file, detail) {
  console.log(`ok    ${file}${detail ? ` — ${detail}` : ''}`)
}

// ── 1. package.json: dsh.client + ./client export ───────────────────────────
const pkgPath = join(ROOT, 'package.json')
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))

if (pkg.dsh?.client?.platform !== 'web') {
  fail('package.json', `dsh.client.platform must be "web" (got ${JSON.stringify(pkg.dsh?.client?.platform)})`)
} else {
  pass('package.json', `dsh.client.platform = "${pkg.dsh.client.platform}"`)
}

const clientExport = pkg.exports?.['./client']
if (clientExport !== './lib/client.js') {
  fail('package.json', `exports["./client"] must be "./lib/client.js" (got ${JSON.stringify(clientExport)})`)
} else {
  pass('package.json', `exports["./client"] = "${clientExport}"`)
}

// The package root export must point at the host stub: the patch row for the
// expert-hub loads the bare package name, and the client-module registry
// resolves loader entry names as packages.
const rootExport = pkg.exports?.['.']
if (rootExport !== './host/expert-hub.js') {
  fail('package.json', `exports["."] must be "./host/expert-hub.js" (got ${JSON.stringify(rootExport)})`)
} else {
  pass('package.json', 'exports["."] = "./host/expert-hub.js" (bare-package-name patch row)')
}

// dsh.client.inject is a list of client-plugin PACKAGE names (graph edges),
// not cordis service names. The bundle registers into a slot declared by
// ui-sidebar, so it must wait on that package's entry.
const dshClientInject = pkg.dsh?.client?.inject
if (!Array.isArray(dshClientInject) || !dshClientInject.includes('@deepseek-ai/dsh-client-ui-sidebar')) {
  fail('package.json', `dsh.client.inject must include "@deepseek-ai/dsh-client-ui-sidebar" (got ${JSON.stringify(dshClientInject)})`)
} else {
  pass('package.json', 'dsh.client.inject waits on the ui-sidebar package')
}

// ── 2. host stub exists and is a valid ESM plugin ──────────────────────────
const hostPath = join(ROOT, 'host', 'expert-hub.js')
if (!existsSync(hostPath)) {
  fail('host/expert-hub.js', 'missing')
} else {
  const hostText = readFileSync(hostPath, 'utf8')
  if (!/export\s+const\s+name\s*=/.test(hostText)) {
    fail('host/expert-hub.js', 'no `export const name`')
  } else if (!/export\s+function\s+apply/.test(hostText)) {
    fail('host/expert-hub.js', 'no `export function apply`')
  } else {
    pass('host/expert-hub.js', 'has name + apply')
  }
}

// ── 3. lib/client.js: the closure contract ──────────────────────────────────
const clientPath = join(ROOT, 'lib', 'client.js')
if (!existsSync(clientPath)) {
  fail('lib/client.js', 'missing')
} else {
  const clientText = readFileSync(clientPath, 'utf8')

  // The module-loader handoff wrapper.
  if (!/window\.__ModuleLoader__\.load\(\s*\{\s*id:\s*["']dsh-crew-flow["']/.test(clientText)) {
    fail('lib/client.js', 'missing window.__ModuleLoader__.load({ id: "dsh-crew-flow", ... })')
  } else {
    pass('lib/client.js', 'has __ModuleLoader__.load handoff with id "dsh-crew-flow"')
  }

  // Must export apply + inject for the Cordis loader.
  if (!/exports\.apply\s*=/.test(clientText)) {
    fail('lib/client.js', 'no `exports.apply =`')
  } else {
    pass('lib/client.js', 'exports apply')
  }
  if (!/exports\.inject\s*=/.test(clientText)) {
    fail('lib/client.js', 'no `exports.inject =`')
  } else {
    pass('lib/client.js', 'exports inject')
  }

  // Must register the sidebar footer action through ctx.slots.inject — the
  // slot is declared by ui-sidebar (another package), so registration has to
  // wait for the declaring entry, not race it.
  if (!/ctx\.slots\.inject\(\s*["']sidebar\.footer\.action["']/.test(clientText)) {
    fail('lib/client.js', 'no `ctx.slots.inject("sidebar.footer.action", ...)` — the slot is declared by ui-sidebar, registration must wait for it')
  } else {
    pass('lib/client.js', 'registers sidebar.footer.action via ctx.slots.inject')
  }

  // Must require react and react/jsx-runtime from the module table.
  if (!/require\(\s*["']react["']/.test(clientText)) {
    fail('lib/client.js', 'no require("react")')
  } else {
    pass('lib/client.js', 'requires react from the module table')
  }
  if (!/require\(\s*["']react\/jsx-runtime["']/.test(clientText)) {
    fail('lib/client.js', 'no require("react/jsx-runtime")')
  } else {
    pass('lib/client.js', 'requires react/jsx-runtime')
  }

  // Must embed the shipped expert ids.
  for (const id of ['ios-engineer', 'backend-python', 'web-frontend', 'android-engineer', 'node-engineer']) {
    if (!clientText.includes(id)) {
      fail('lib/client.js', `expert id "${id}" not embedded`)
    }
  }
  if (failures === 0) {
    pass('lib/client.js', 'embeds all shipped expert ids')
  }
}

// ── 4. cordis.patch.yml: the expert-hub row ─────────────────────────────────
const patchPath = join(ROOT, 'cordis.patch.yml')
const patchText = readFileSync(patchPath, 'utf8')
const hubRow = /- id:\s*dsh-crew-flow-expert-hub\b[\s\S]*?(?=\n\s+- id:|\n?$)/.exec(patchText)
if (hubRow === null) {
  fail('cordis.patch.yml', 'no `dsh-crew-flow-expert-hub` row')
} else if (!/name:\s*['"]dsh-crew-flow['"]/.test(hubRow[0])) {
  fail('cordis.patch.yml', "the expert-hub row's name must be the bare package name 'dsh-crew-flow' — the client-module registry resolves loader entry names as packages, so a subpath name means the browser half is never served")
} else {
  pass('cordis.patch.yml', "expert-hub row name = 'dsh-crew-flow' (bare package name)")
}

if (failures > 0) {
  console.error(`verify-expert-hub: ${failures} failure(s)`)
  process.exit(1)
}
console.log('verify-expert-hub: expert-hub client plugin OK')
