---
summary: "JavaScript/TypeScript conventions: modules, typing discipline, async style, and testing hygiene."
---

# JavaScript / TypeScript Conventions

Concise rules for JS/TS code that ships. Load this when writing modules,
typing APIs, or reviewing for maintainability.

## Modules

- ESM everywhere (`import`/`export`); CommonJS only at interop boundaries.
- Named exports preferred; one default export per package surface at most.
- Deep imports of other packages' internals are forbidden — import the public
  entry or add an exports map entry upstream.
- Import order stable and grouped (node built-ins, deps, local); cycles are a
  design bug — break them with a shared third module, not lazy requires.

## Typing

- Strict mode on. `any` is a bug; `unknown` plus narrowing is the honest form.
- Types describe intent: discriminated unions over boolean-flag objects,
  branded/opaque types for ids crossing boundaries.
- Don't type what inference already knows; do type exported function
  signatures explicitly.
- Generics when they remove duplication with precision kept; a generic with
  one usage site is speculative machinery.
- Type predicates (`x is Foo`) over casts; `as unknown as T` means the model
  is wrong — fix the model.

## Language style

- `const` default, `let` only for reassigned bindings, `var` never.
- Prefer pure functions; classes only where mutation/state genuinely models
  the domain (or framework demands it).
- Array methods over manual loops when declarative stays readable; early
  return over nesting; guard clauses first.
- Equality: `===` always; `== null` acceptable only as deliberate
  null-or-undefined shorthand, commented if non-obvious.
- Optional chaining + nullish coalescing over deep ternaries; don't chain
  past the point where absence is meaningful.

## Async style

- `async` functions return promises — never return a naked promise from a
  mixed API; `await` inside conditionals beats `.then` pyramids.
- Errors typed as part of signatures where it matters (Result-style unions)
  instead of thrown strings; throw `Error` subclasses with names.
- Avoid fire-and-forget without handling: floating promises get `.catch` or
  an explicit void + logged rejection path.

## Naming

- camelCase variables/functions, PascalCase types/classes, UPPER_SNAKE true
  constants. Booleans read as predicates (`isActive`, `hasAccess`).
- Functions named as verbs describing the effect (`fetchUser`, `applyDiscount`);
  avoid `handle`, `doIt`, `process` unless the handler role is explicit.
- Files match their main export; kebab-case for non-component files.

## Testing

- Behavior-driven test names: "rejects expired tokens", not "testAuth2".
- Arrange/act/assert separated; one behavior per test; shared setup in
  helpers, not copy-paste blocks.
- Mock boundaries (network, clock, fs), not internals; tests survive
  refactors of private details.
- Deterministic: seeded clocks/randomness; flaky tests are fixed or deleted
  within the day, never skipped into oblivion.

## Hygiene

- Comments explain why, never narrate the code; stale comments get deleted.
- Dead code removed, not commented out — git remembers.
- Formatting automated (prettier/biome); lint rules enforced in CI; neither
  debated in review.
