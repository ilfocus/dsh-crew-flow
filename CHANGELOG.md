# Changelog

## 0.1.0 — 2026-08-24

First release (base features):

- Three expert agent presets: `ios-engineer`, `backend-python`, `web-frontend`
  (plain configuration, no code).
- Project-memory tools: `memory_read`, `memory_append`, `memory_search`,
  `memory_status`, backed by `<project-root>/.dsh-memory/`.
- Plugin skeleton installable with `dsh plugin --profile web add <path>`, and an
  `npm test` check pipeline (unit tests + preset structure + patch validation +
  QA cases).