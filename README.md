# dsh-crew-flow

> **Version 0.2.0.**

A plugin for DeepSeek Harness (dsh): a personal coding workbench. It gives you a
small library of expert agents, a per-project crew setting, and a shared,
project-level memory that every expert session reads and writes.

This release adds the **project crew**: a project-level setting that says which
of the shipped experts take part in building this project, plus expert
attribution on memory entries.

## What it is

- **Expert presets** — `ios-engineer`, `backend-python`, `web-frontend`. Each is
  a dsh agent preset with its own domain persona, built on dsh's `code` preset
  skeleton. They install globally into the dsh roster once, like a role library.
  Pick one when you start a session.
- **Project crew** — which experts work on *this* project, set per project in
  `<project-root>/.dsh-crew-flow/crew.yml`:
  - `crew_list` — the project's crew;
  - `crew_add(id)` — add a shipped expert (idempotent);
  - `crew_remove(id)` — remove one.
- **Project memory** — four tools every session can call:
  - `memory_read(kind[, topic])` — read one memory file (`progress` / `changes`
    / `bugs` / `decisions`), optionally filtered by topic;
  - `memory_append(kind, entry[, expert])` — append a timestamped line,
    optionally attributed to a crew expert as `[expert]`;
  - `memory_search(query)` — search across all four files;
  - `memory_status()` — which files exist and how many lines.
- Memory lives in `<project-root>/.dsh-memory/` — inside your working directory,
  so it stays with the project and travels with your repo. The crew config lives
  in `<project-root>/.dsh-crew-flow/crew.yml`, also inside the project.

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
crew_add backend-python
crew_list
memory_append bugs "login fails on iOS 17 with a 401" expert=ios-engineer
memory_read bugs
memory_search "401"
memory_status
```

Each `crew_add` writes the project's crew to `.dsh-crew-flow/crew.yml`. Each
`memory_append` writes one line `- <timestamp> [<expert>] <entry>` to the
matching file under `.dsh-memory/`. A second expert session in the same project
reads the same files — that is the shared, attributed memory.

## Configuration

Settings live in the profile's `cordis.patch.yml` rows `dsh-crew-flow-memory`
(change the memory folder name) and `dsh-crew-flow-presets` (turn preset
installation off). The crew config is per project: edit
`.dsh-crew-flow/crew.yml` directly, or use the `crew_*` tools.

## Development

Run the checks (core logic unit tests + preset structure + patch validation +
QA cases):

```sh
npm test
```

## License

MIT