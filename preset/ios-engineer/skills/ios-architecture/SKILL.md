---
summary: "iOS app architecture: SwiftUI app structure, scene-based lifecycle, navigation, and state ownership."
---

# iOS Architecture

Concise architectural rules for SwiftUI apps. Load this when structuring a new
feature, deciding where state lives, or wiring navigation.

## App structure

- The `App` conformer is the composition root — declare scenes here, keep it
  thin. No business logic.
- One feature = one folder. A feature owns its views, view-models, and routes.
  Cross-feature reuse goes through a shared package, not through imports.
- `@main` lives on the `App` struct. Exactly one per target.

## Scene lifecycle

- `WindowGroup` is the default scene. Use `SettingsScene` for app preferences.
- `ScenePhase` (`.active` / `.inactive` / `.background`) drives lifecycle
  work (flush state, stop timers, resume). Put observers on the `App` or a
  dedicated `ObservableObject`, not on leaf views.
- `onChange(of: scenePhase)` is the modern hook; `.scenePhase` in
  `UIApplicationDelegate` is legacy.

## Navigation

- `NavigationStack` (iOS 16+) replaces `NavigationView`. Use `navigationDestination(for:)`
  for type-driven routing — one modifier per destination type on the stack root.
- Avoid hardcoded `String` paths; use typed `NavigationPath` when you need
  programmatic push/pop or deep linking.
- Sheets and full-screen covers take a binding; present from the nearest owner,
  not from a child buried three levels down.

## State ownership

- `@State` — view-local, value-typed, recreated on view reinit. Never pass it
  up.
- `@Binding` — a view receives a writable hole from its parent. The parent owns
  the source of truth.
- `@Environment` — read cross-cutting values (color scheme, locale, model
  container). Avoid as a data bus.
- `@Observable` (iOS 17+, Observation framework) is the modern replacement for
  `ObservableObject` / `@Published`. Prefer it for reference-typed models.
- Single source of truth: each piece of data has exactly one owner. Views
  derive; they don't duplicate.

## Data flow

- View-models are `@Observable` classes; views hold them via `@State` (owned)
  or `@Bindable` (borrowed from a parent).
- `@Bindable` lets a child create bindings into a parent's observable model
  without passing every property down.
- `@Query` (SwiftData) or a repository pattern keeps persistence out of views.

## Module boundaries

- A feature folder exports an entry view and a route type. Internal views are
  `fileprivate` or `internal` to the folder's module.
- Dependencies (network, persistence, logging) are protocols defined at the
  feature edge, injected from the composition root.
