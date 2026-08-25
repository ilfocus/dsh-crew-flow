---
summary: "Swift conventions: naming, concurrency, optionals, memory. Follow Swift API Design Guidelines."
---

# Swift Conventions

Concise rules for Swift code that ships. Load this when writing or reviewing
Swift — naming, concurrency, optionals, and memory are where bugs cluster.

## Naming

- Follow Swift API Design Guidelines: clear at the point of use, not at the
  point of declaration.
- Methods read as imperative phrases: `fetchUser(id:)`, `invalidateToken()`.
- Boolean properties read as assertions: `isEmpty`, `canRetry`, `hasPendingWork`.
- Avoid abbreviations except established ones (`url`, `id`, `db`). `vm` for
  view-model is fine; `cfg` is not.
- `@discardableResult` on functions whose return value the caller often
  ignores. Not on functions where ignoring the result is a bug.

## Optionals

- `guard let` to early-exit; `if let` to branch. Reserve `guard` for
  preconditions, `if` for optional business logic.
- Never force-unwrap (`!`) in app code. `!` asserts "crash if wrong" — only
  acceptable for `@IBOutlets` and known-safe cases the type system can't prove.
- `try?` flattens to `nil`; use only when the error detail is genuinely
  irrelevant. Otherwise `do { try ... } catch { ... }`.
- `optionalMap` / `??` for defaults; `flatMap` to chain optionals.

## Concurrency

- `async throws` is the default for I/O. `Task { }` to bridge from sync; await
  it from `@MainActor`-bound call sites.
- `@MainActor` on UI-bound types (views, view-models, anything touching
  SwiftUI state). Mark the type, not every method.
- `Actor` for shared mutable reference state. Don't share a class across
  threads; make it an `actor` or scope it to a `@MainActor` owner.
- `nonisolated` for pure, thread-safe methods on actors (value computations).
- `Sendable` conformance for values crossing concurrency domains. Structs of
  `Sendable` values are `Sendable`; classes are not unless explicitly marked.
- Prefer `AsyncSequence` / `AsyncStream` over delegates and closures for
  streaming data.
- `Task` is structured only when its parent awaits cancellation. Detached
  tasks (`Task.detached`) break structured concurrency — use sparingly.

## Memory

- Use `weak self` in long-lived closures (stored, repeated) to break retain
  cycles. `[weak self]` in escaping closures stored on a property.
- `unowned` only when the lifetime is provably bounded (same scope). When in
  doubt, `weak`.
- `@StateObject` (pre-Observation) / `@State` (Observable) owns the model
  lifetime; `@ObservedObject` / `@Bindable` borrows. Confusing them leaks or
  resets state.
- Avoid capturing large values in closures; capture an identifier and fetch.

## Patterns

- `some` for opaque return types (hide concrete types behind a protocol
  shape). `any` only when you need existential storage (a collection of
  heterogeneous types).
- `associatedtype` on protocols; generic `func` otherwise.
- `Result<Success, Failure>` for sync callbacks where error channels need
  explicitness; `async throws` otherwise (no manual `Result` wrapping).
- `withCheckedThrowingContinuation` to bridge callback APIs; validate exactly
  one resume.
