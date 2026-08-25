# Changelog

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