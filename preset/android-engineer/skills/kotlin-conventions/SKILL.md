---
summary: "Kotlin conventions: null safety, coroutines, scope functions, and idiomatic API design."
---

# Kotlin Conventions

Concise rules for Kotlin code that ships. Load this when writing Kotlin,
reviewing coroutine usage, or designing APIs.

## Null safety

- Nullability is part of the type: model absence with `null`, not sentinel
  values like `-1` or empty strings. Platform types (`String!`) from Java get
  annotated or immediately normalized at the boundary.
- Prefer `?.let { }` / `?: default` over `if (x != null)` nesting; deep chains
  of `!!` mean the types are wrong — fix the types.
- `lateinit` only for framework-injected fields; everything else uses `lazy`
  or constructor injection.

## Coroutines

- Structured concurrency always: every launch has an owner scope that cancels
  it. `GlobalScope.launch` is a bug.
- ViewModels own `viewModelScope`; repositories take an injected scope or use
  `coroutineScope { }` internally; never pass dispatchers down as globals.
- Inject dispatchers (`Dispatchers.IO` etc.) so tests can swap them; never
  hardcode `withContext(Dispatchers.Main)` below the UI layer.
- `suspend fun` for single-shot, `Flow` for streams. Don't return `Deferred`
  from public APIs; expose `async` decisions to callers who need parallelism.
- Cancellation is cooperative: no blocking calls (`Thread.sleep`,
  `runBlocking`) inside coroutines on shared dispatchers; long loops check
  `isActive` or call suspending points.

## Flow

- Cold by design: construction does nothing until collected. Share hot state
  explicitly with `stateIn`/`shareIn` and a named scope.
- Exceptions: use `catch` + `retryWhen` deliberately; an unhandled flow
  exception crashing the app usually means missing operator boundaries.
- Don't leak intermediate flows from repositories — return the type you would
  want to mock: `Flow<T>` for reads, `suspend` for writes.

## Scope functions

- `let` for null-guarded transformation, `also` for side effects (logging),
  `apply` for object configuration, `run` for computed results, `with` for
  grouping calls on one receiver.
- More than two nested scopes or shadowed `it`/`this` — name things instead;
  readability beats cleverness.

## Idiomatic API design

- Immutability by default: `val`, read-only `List`/`Map` (`toList()` at the
  boundary — don't expose `MutableList`).
- Value classes (`@JvmInline value class`) for domain ids (`UserId`) instead
  of raw strings/integers everywhere.
- Sealed classes/interfaces for closed result hierarchies; exhaustive `when`
  without `else` so the compiler catches new cases.
- Extension functions for adapting foreign types, not as class dumping
  grounds; keep them in the package that owns the concept.
- Data classes for pure data; no behavior-heavy god objects.

## Naming and style

- Files may hold multiple related top-level declarations — name the file for
  what it contains (`UserRepository.kt`), not `Utils.kt`.
- Constants go in `companion object` or top-level `val`; avoid the Java
  `Consts` object pattern.
- Tests: backtick names describing behavior (`throws when token expired`),
  one arrange/act/assert per test.

## Interop

- Annotate public Kotlin APIs consumed by Java (`@Nullable`/`@NotNull` come
  free with types; expose `Companion` accessors sensibly).
- SAM conversions and lambda-friendly signatures for listener-style APIs.
