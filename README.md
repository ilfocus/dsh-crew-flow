# dsh-crew-flow

> **Version 0.1.0.**

A plugin for DeepSeek Harness (dsh): a personal coding workbench. It gives you a
small library of expert agents plus a shared, project-level memory that every
expert session reads and writes.

This is the base feature release: the plugin skeleton, three expert presets, and
the project-memory tools. No UI yet.

## What it is

- **Expert presets** — `ios-engineer`, `backend-python`, `web-frontend`. Each is
  a dsh agent preset with its own domain persona, built on dsh's `code` preset
  skeleton. Pick one when you start a session.
- **Project memory** — four tools every session can call:
  - `memory_read(kind[, topic])` — read one memory file (`progress` / `changes`
    / `bugs` / `decisions`), optionally filtered by topic;
  - `memory_append(kind, entry)` — append a timestamped line;
  - `memory_search(query)` — search across all four files;
  - `memory_status()` — which files exist and how many lines.
- Memory lives in `<project-root>/.dsh-memory/` — inside your working directory,
  so it stays with the project and travels with your repo.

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
memory_append bugs "login fails on iOS 17 with a 401"
memory_read bugs
memory_search "401"
memory_status
```

Each `memory_append` writes one line `- <timestamp> <entry>` to the matching
file under `.dsh-memory/`. A second expert session in the same project reads the
same files — that is the shared memory.

## Configuration

Settings live in the profile's `cordis.patch.yml` rows `dsh-crew-flow-memory`
(change the memory folder name) and `dsh-crew-flow-presets` (turn preset
installation off).

## Development

Run the checks (core logic unit tests + preset structure + patch validation +
QA cases):

```sh
npm test
```

## License

MIT