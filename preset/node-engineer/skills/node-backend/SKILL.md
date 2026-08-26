---
summary: "Node backend patterns: async discipline, streams, error handling, process health, and observability."
---

# Node Backend Patterns

Concise rules for Node.js services that ship. Load this when writing servers,
handling async work, or debugging production behavior.

## Async discipline

- Never mix callback and promise styles in one path. Wrap legacy callbacks
  with `util.promisify` at the edge, then stay promise-native inside.
- Independent awaits are parallel awaits: start both promises, then
  `Promise.all`. Sequential `await` chains serialize what could be concurrent.
- `Promise.allSettled` when partial success is acceptable; `all` when one
  failure must abort. Unhandled rejections crash the process (Node ≥15) —
  every promise chain has a catcher.
- Long CPU work blocks the event loop: move to worker threads (`worker_threads`)
  or a queue. A >10ms synchronous loop in a request handler is a latency bug.
- Timeouts on everything external — fetch, DB, Redis. No client call without
  an explicit deadline; default socket timeouts are not a strategy.

## Streams

- Streams for anything bigger than memory: files, HTTP bodies, ETL pipes.
  Buffering "temporarily" is how OOMs happen.
- Use pipeline (`stream.pipeline`) instead of `.pipe()` — it propagates errors
  and cleans up all stages.
- Backpressure is real: never ignore `drain`; transform streams should honor
  highWaterMark instead of accumulating.

## Error handling

- Errors carry context: wrap with the cause and operation
  (`new Error('load user', { cause: err })`), don't just rethrow.
- Distinguish operational errors (retry/log/4xx) from programmer errors
  (crash loudly). Swallowing the latter hides bugs until data corrupts.
- Central error middleware owns responses; route handlers throw or pass to
  `next(err)` — no try/catch noise per route sending ad-hoc JSON.
- Process-level safety nets (`uncaughtException`, `unhandledRejection`)
  log-and-exit; a process in unknown state is worse than a restart.

## HTTP services

- Validate at the boundary with a schema (zod/valibot): parsed input in,
  typed value out. `req.body` types are claims, not guarantees.
- Stateless handlers; state lives in the store. Sticky sessions are a smell.
- Graceful shutdown: stop accepting connections, drain in-flight requests,
  close DB pools — wired to SIGTERM with a hard timeout.
- Idempotency for retried writes (idempotency keys or upserts); POST that
  mutates twice on retry is a distributed bug generator.

## Data access

- One pool per database per process, sized deliberately; connection errors
  reconnect with backoff, not tight loops.
- Queries parameterized always; string-concatenated SQL is a security bug.
- Migrations versioned and forward-only; schema changes ship before code
  that needs them.
- Transactions scope as narrowly as possible — never hold one across an
  external HTTP call.

## Configuration and secrets

- Config from environment, validated at boot (fail fast, list all missing).
- No secrets in code or logs; redact tokens in any serialized request dump.
- Feature flags over branches; kill-switches for risky paths.

## Observability

- Structured logs (JSON) with request ids threaded through every layer;
  console.log-with-string-interp is undebuggable at scale.
- Metrics on the golden signals per endpoint: latency, traffic, errors,
  saturation. Export Prometheus-format by default.
- Health endpoints separate liveness ("process up") from readiness
  ("dependencies reachable").

## Tooling

- `"type": "module"` for new packages; TypeScript strict mode; build output
  committed only via CI artifacts, never by hand.
- Lockfile committed; dependencies pinned to ranges the lockfile resolves;
  audit in CI, patch promptly.
- Tests run in CI on PRs: unit fast, integration against real stores via
  containers, contract tests at service edges.
