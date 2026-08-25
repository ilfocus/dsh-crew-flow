# Changelog

## 0.4.0 — 2026-08-25

Expert-hub client panel + preset skills:

- New **expert-hub** browser panel. The package now declares `dsh.client`
  (`platform: "web"`) and ships `./lib/client.js` — a hand-written bundle in
  the `window.__ModuleLoader__.load({ id, factory })` closure contract. The
  host stub (`host/expert-hub.js`) gives the Cordis Loader a row so the
  client-module system scans this package and serves the bundle at
  `/plugins/dsh-crew-flow/client.js`. The bundle registers a
  `sidebar.footer.action` entry: a "专家库" button that opens a modal listing
  the three shipped experts and their descriptions, with a hint about the
  `crew_*` / `expert_memory_*` tools. Expert metadata is static (embedded
  in the bundle); no host RPC is needed for the v1 panel.
- New **preset skills/** directories. Each expert preset now ships two
  `skills/*/SKILL.md` files (front-matter summary + markdown body):
  `ios-engineer` (ios-architecture, swift-conventions), `backend-python`
  (python-backend, api-design), `web-frontend` (react-patterns,
  frontend-conventions). The preset installer (`host/presets.js`) already
  copies the whole preset folder recursively, so skills land in
  `$DSH_HOME/.agent-presets/<id>/skills/` and are discovered by
  `skill-filesystem` for that preset's sessions.
- Checks: `tools/verify-expert-hub.mjs` (new) checks the bundle format,
  `dsh.client` declaration, host stub, and patch row. `verify-presets.mjs`
  now checks each preset ships at least one `skills/*/SKILL.md`. QA gains
  T-07 (skills structure + client-bundle structure). `npm test` chain
  includes the new verify step.

## 0.3.0 — 2026-08-25

Per-expert memory wiki, modeled on the crew project's per-agent memory:

- Each expert gets a memory wiki at `<project-root>/.dsh-memory/experts/<id>/`,
  scaffolded lazily by the first memory call from that expert's session (and
  immediately by `crew_add`): `MEMORY.md` index (recall/distill rules + links),
  `project-notes` (architecture/function knowledge), `conversations`
  (distilled session conclusions), `solved` (fixed problems), `playbooks`
  (reusable procedures, ≥2 occurrences), `progress`. Knowledge persists in
  files, not in the LLM context window.
- New tools (new HOST plugin `dsh-crew-flow-expert-memory`): `expert_memory_init`,
  `expert_memory_read`, `expert_memory_append`, `expert_memory_search`,
  `expert_memory_status`. `expert` and `doc` are both whitelisted; paths are
  derived from the session cwd. Searching never scaffolds a wiki.
- The three preset personas now drive the wiki: recall (read own index first)
  and distill (append facts / solved / progress on wrap-up).
- The flat shared `memory_*` tools stay, marked as legacy compatibility.
- Checks: `tools/verify-expert-memory-core.mjs` (new), `verify-presets.mjs`
  now checks each persona drives the expert memory wiki, and QA gains T-06
  (wiki lifecycle + host tool layer + crew_add scaffolding).

## 0.2.0 — 2026-08-25

Project crew + attributed memory:

- New project-level crew setting: `<project-root>/.dsh-crew-flow/crew.yml`
  declares which shipped experts take part in building the project.
- New tools: `crew_list`, `crew_add`, `crew_remove` (new HOST plugin
  `dsh-crew-flow-crew`). Expert ids are whitelisted against the shipped
  presets, so junk ids can never enter the config.
- `memory_append` now takes an optional `expert`; an attributed entry is
  written as `- <timestamp> [<expert>] <entry>`. Unknown experts are rejected.
- Global preset installation (`dsh-crew-flow-presets`) is unchanged — it is
  the role library; the crew config is the per-project roster.
- Checks: `tools/verify-crew-core.mjs` (new), `verify-presets.mjs` now checks
  `KNOWN_EXPERTS` against the preset folders, `verify-memory-core.mjs` covers
  attribution, and QA gains T-05 (project crew + attributed memory).

## 0.1.0 — 2026-08-24

First release (base features):

- Three expert agent presets: `ios-engineer`, `backend-python`, `web-frontend`
  (plain configuration, no code).
- Project-memory tools: `memory_read`, `memory_append`, `memory_search`,
  `memory_status`, backed by `<project-root>/.dsh-memory/`.
- Plugin skeleton installable with `dsh plugin --profile web add <path>`, and an
  `npm test` check pipeline (unit tests + preset structure + patch validation +
  QA cases).