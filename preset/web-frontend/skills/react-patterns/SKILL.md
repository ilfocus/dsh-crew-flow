---
summary: "React patterns: component structure, hooks rules, state ownership, and rendering discipline."
---

# React Patterns

Concise rules for React app code. Load this when structuring components,
writing hooks, or reasoning about renders and state.

## Component structure

- One component per file. The file is named after the default export.
- Presentational components (UI) are pure: props in, JSX out. Container
  components wire data and pass it down.
- Keep components under ~200 lines. Extract when a piece has its own
  responsibility, not just to shorten.
- Colocate related code: a component's styles, tests, and sub-pieces sit in
  the same folder, not in a global bucket.

## Hooks rules

- Call hooks at the top level of a component or custom hook — never inside
  conditions, loops, or callbacks. The call order is what lets React preserve
  state across renders.
- Custom hooks start with `use`. A hook that returns a value reads; one that
  returns `[value, setter]` writes.
- `useEffect` is for syncing with external systems (subscriptions, DOM,
  analytics). Not for transforming data — compute during render.
- Effect cleanup mirrors setup: subscribe → unsubscribe, add listener →
  remove listener. The cleanup function runs before the next effect and on
  unmount.
- `useMemo` / `useCallback` only when a profiler shows a real cost or when
  passing the value as a dependency to another hook. Premature memoization
  adds overhead, not removes it.

## State ownership

- Lift state to the nearest common ancestor of all readers. Don't lift higher
  than needed — global state for everything is an anti-pattern.
- `useState` for component-local, `useReducer` when the next state depends on
  the previous in non-trivial ways.
- Context for low-frequency global values (theme, locale, auth user). Context
  triggers re-renders on every value change — don't store high-frequency
  state (like form inputs) in it.
- Server state ≠ client state. Use a data library (TanStack Query, SWR) for
  server cache; reserve `useState` for UI-only state.
- Derived values are computed during render, not stored in state: `const
  filtered = items.filter(...)` — don't `setFiltered` in an effect.

## Keys and lists

- A stable, unique `key` on every list item. The key is the item's identity
  across renders — index-as-key breaks when the list reorders.
- `key` changes remount the component (resets state). Use this deliberately
  to reset a form when switching items.

## Rendering discipline

- A component is a pure function of props + state. Same inputs → same output.
  Side effects live in effects, handlers, or external systems — never mid-render.
- Conditional rendering: `&&` for booleans, ternary for either/or. Avoid `&&`
  with numbers (`{count && <X/>}` renders `0`).
- Avoid anonymous objects/functions as props — they break referential
  equality and cause downstream re-renders. Extract or memoize when it
  matters.

## Composition

- Prefer composition over configuration. `<Card><Card.Header/></Card>` over
  `<Card showHeader={true}/>`.
- `children` for generic composition. Named slots for specific structure.
- Render props / function-as-child only when the child needs data from the
  parent that it can't get another way.

## Forms

- Controlled components (`value` + `onChange`) for most inputs. Uncontrolled
  (`defaultValue` + ref) when performance matters or integrating with
  non-React code.
- Validate on blur or submit, not on every keystroke (unless field-level
  async validation is needed).
- Error state near the field, not in a global store — unless the form is
  genuinely cross-cutting.
