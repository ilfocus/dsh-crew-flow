---
summary: "Frontend conventions: TypeScript discipline, CSS, accessibility, and performance budgets."
---

# Frontend Conventions

Concise rules for web app code that ships. Load this when writing TypeScript,
styling, or auditing accessibility and performance.

## TypeScript

- Strict mode on (`strict: true`). `any` is a bug; `unknown` is the escape
  hatch when you genuinely don't know the shape.
- `interface` for object shapes you may extend; `type` for unions and mapped
  types. Don't mix without reason.
- Function params have explicit types; inference handles the internals.
  Return types are explicit on exported APIs, inferred internally.
- Don't re-export types through value modules — split `type` imports to let
  bundlers erase them: `import type { X } from ...`.
- `enum` is a runtime object; `as const` objects with a derived union type
  are tree-shakeable and preferred for closed enumerations.

## Naming

- Components: PascalCase (`UserProfile`). Hooks: camelCase with `use` prefix.
  Constants: UPPER_SNAKE for true constants, camelCase for most else.
- Files: component files match the export (`UserProfile.tsx`); other files
  kebab-case (`format-date.ts`).
- CSS class names: kebab-case, hyphenating the component scope
  (`user-profile-header`).

## CSS

- CSS Modules (`*.module.css`) scoped per component. No global class names
  except reset/base.
- Specificity kept low — one class selector per rule; avoid `!important` and
  ID selectors.
- Layout with flexbox and grid; avoid `position: absolute` for layout.
- Spacing scale: use a scale variable (e.g., `--space-1` through
  `--space-8`); don't hand-pick pixel values.
- Dark mode: prefer CSS custom properties toggled by a `data-theme`
  attribute; avoid JS-driven style swapping.

## Accessibility

- Semantic HTML first: `<button>` for actions, `<a>` for navigation,
  `<ul>`/`<li>` for lists. ARIA is a gap-filler, not a replacement.
- Every interactive element is keyboard-reachable: tab order follows visual
  order; focus visible (`:focus-visible` styled, not `outline: none`).
- Labels: a `<label>` wrapping its input, or `aria-label` when the label is
  visual. Don't rely on placeholder as a label.
- Color contrast: 4.5:1 for body text, 3:1 for large text. Audit with the
  browser's accessibility panel.
- Images: `alt` text describing content, empty `alt=""` for decorative
  images.
- Dynamic content changes announced via `aria-live` regions.

## Performance

- Measure before optimizing. The Performance tab and Lighthouse identify the
  real bottlenecks; guessing doesn't.
- Images: serve WebP/AVIF, `width`/`height` attributes to reserve layout
  space, `loading="lazy"` for below-the-fold.
- Bundle: code-split routes (dynamic `import()`); avoid importing entire
  libraries for one function.
- Render: avoid layout thrash — read DOM metrics in a batch, then write in a
  batch; don't interleave reads and writes.
- Network: HTTP/2 multiplexes; keep requests few, not request count zero.
  Prefetch critical routes.

## Responsive

- Mobile-first: the base styles target the smallest screen; `min-width`
  media queries add complexity for larger screens.
- Breakpoints by content, not by device. The layout breaks where it breaks —
  that's the breakpoint.
- Fluid typography with `clamp()`; avoid hard pixel font sizes.
- Touch targets ≥ 44×44 px on mobile.
