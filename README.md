# dsh-crew-flow

> **Version 0.3.0.**

A plugin for DeepSeek Harness (dsh): a personal coding workbench. It gives you a
small library of expert agents, a per-project crew setting, and a per-expert
memory wiki — so each expert persists its project knowledge in files instead of
the LLM context window.

This release adds the **expert memory wiki**: a memory system per expert, modeled
on the crew project (`memory/<agent>/MEMORY.md` + project-notes + solved +
playbooks). The first conversation with an expert scaffolds it automatically.

## What it is

- **Expert presets** — `ios-engineer`, `backend-python`, `web-frontend`. Each is
  a dsh agent preset with its own domain persona, built on dsh's `code` preset
  skeleton. They install globally into the dsh roster once, like a role library.
  Pick one when you start a session.
- **Project crew** — which experts work on *this* project, set per project in
  `<project-root>/.dsh-crew-flow/crew.yml`:
  - `crew_list` — the project's crew;
  - `crew_add(id)` — add a shipped expert (idempotent; also scaffolds their
    memory wiki);
  - `crew_remove(id)` — remove one.
- **Expert memory wiki** — per-expert memory under
  `<project-root>/.dsh-memory/experts/<expert>/`, generated automatically on the
  first conversation with that expert:
  - `expert_memory_init(expert)` — scaffold a wiki ahead of time (idempotent);
  - `expert_memory_read(expert, doc)` — read one document;
  - `expert_memory_append(expert, doc, entry)` — append one timestamped line;
  - `expert_memory_search(query[, expert])` — search one wiki, or all of them;
  - `expert_memory_status()` — which wikis exist and their line counts.

  Each wiki is a set of markdown files linked from an index page:

  ```
  .dsh-memory/experts/<expert>/
  ├── MEMORY.md            # index — recall & distill rules, links to the rest
  ├── project-notes.md     # project architecture & function knowledge
  ├── conversations.md     # distilled conclusions from dev sessions
  ├── solved.md            # fixed problems (symptoms / root cause / fix)
  ├── playbooks.md         # reusable procedures (≥2 similar problems)
  └── progress.md          # the expert's project progress
  ```

  The expert's persona tells it to **recall** (read its index first, open the
  documents it links to) and **distill** (append new facts, solved entries,
  progress on wrap-up). Because everything persists in files, a new session
  remembers without the context window carrying it.

- **Legacy shared memory** — `memory_read` / `memory_append` / `memory_search` /
  `memory_status` for the flat `progress` / `changes` / `bugs` / `decisions`
  files under `.dsh-memory/`. Kept for compatibility; the expert memory wiki is
  the primary memory path.

## Install

```sh
dsh plugin --profile web add <path-to-this-package>
```

Restart dsh. Start a session and pick one of the expert presets
(**iOS 工程师**, **后端 Python**, **Web 前端**).

The three expert presets are copied into `$DSH_HOME/.agent-presets/` by the
plugin the first time dsh starts with it installed.

## Usage

In any expert session, with the session working directory set to the project
root:

```
crew_add ios-engineer
expert_memory_read ios-engineer index
expert_memory_append ios-engineer project-notes "技术栈: Swift + SwiftUI,登录模块在 auth/"
expert_memory_append ios-engineer solved "| 症状: iOS17 登录 401 | 根因: 证书过期 | 解法: 重签 | 关键词: 401"
expert_memory_append ios-engineer progress "| 阶段: 登录模块 | 状态: 进行中 | 下一步: OAuth2"
expert_memory_search 401
expert_memory_status
```

The first `expert_memory_read` scaffolds the wiki. `crew_add` scaffolds it even
earlier — the moment an expert joins the project. Entries are appended as
timestamped lines following each document's template in its header.

## Configuration

Settings live in the profile's `cordis.patch.yml` rows `dsh-crew-flow-memory`
(legacy memory folder name), `dsh-crew-flow-expert-memory` (same folder; keep
them matching) and `dsh-crew-flow-presets` (turn preset installation off). The
crew config is per project: edit `.dsh-crew-flow/crew.yml` directly, or use the
`crew_*` tools.

## Development

Run the checks (core logic unit tests + preset structure + patch validation +
QA cases):

```sh
npm test
```

## License

MIT
