---
summary: "Android architecture: app modules, lifecycle, Compose structure, and background work."
---

# Android Architecture

Concise rules for Android apps that ship. Load this when structuring an app,
wiring screens, or reasoning about lifecycle and background work.

## Module layout

- Single-module until the build or team hurts; then split by feature
  (`:feature:login`) plus `:core:` for shared data/design. Never split by
  layer alone (`:models`, `:utils`) — features change together.
- `app/` is a thin shell: the `Application` class, navigation graph,
  DI wiring. No business logic in it.
- Each feature module owns its data contract; cross-feature calls go through
  interfaces, not concrete implementations.

## Layers

- UI (Compose) → ViewModel → repository → data sources. The ViewModel never
  touches `Context`, network clients, or databases directly.
- Repositories expose suspend functions / Flows, not callbacks. Data-source
  details (Retrofit, Room, DataStore) stay behind them.
- Models are not shared across layers — map at boundaries. A network DTO is
  not a domain entity is not a UI state.

## State and Compose

- One source of truth per screen state: a single immutable UiState exposed as
  `StateFlow` from the ViewModel. Collect with `collectAsStateWithLifecycle()`.
- Composables stay stateless where practical; hoist state up. Side effects
  (`LaunchedEffect`, `DisposableEffect`) handle one-shot events, not state.
- Navigation arguments carry ids, not objects. Screens re-read from the
  repository instead of trusting parcelized payloads.

## Lifecycle

- Process death is real: save restore-able UI state in `SavedStateHandle`,
  not in companion objects or singletons.
- Configuration changes: survive them via ViewModel + state hoisting; do not
  lock orientation as a "fix".
- Observe lifecycle-aware: `repeatOnLifecycle` for Flow collection in Views;
  `collectAsStateWithLifecycle` in Compose. Never collect in `onCreate`
  forever.

## Background work

- WorkManager for deferrable, guaranteed work (sync, upload); foreground
  service only for user-visible ongoing work; coroutines die with the scope —
  they are not a background-work strategy.
- Alarms and JobScheduler directly are rarely right; WorkManager wraps them.
- Respect Doze and app standby: batch network, use constraints (charging,
  unmetered) instead of polling.

## Performance

- Measure with Macrobenchmark and Perfetto before optimizing; systrace
  guesses are not evidence.
- Keep startup under budget: lazy-init heavy dependencies, defer non-critical
  work to post-first-frame.
- Images: load with Coil/Glide sized to the target view; never decode full-
  resolution bitmaps on the main thread.
- Watch overdraw and recomposition storms: stable lambda references, `key()`
  in lazy lists, avoid unstable collections in Compose signatures.

## Build

- Versions live in a version catalog (`libs.versions.toml`), not scattered
  across build files.
- Release builds: minify + resource shrinking on, proguard rules minimal and
  reviewed; debug signing never ships.
- CI runs lint + unit tests on every PR; instrumentation tests target the
  lowest API you support and a recent one.
