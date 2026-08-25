---
summary: "API design: resource modeling, auth, pagination, versioning, and error envelopes for HTTP APIs."
---

# API Design

Concise rules for HTTP API shape. Load this when defining endpoints, status
codes, error format, or versioning strategy.

## Resource modeling

- Nouns, not verbs: `/users`, `/orders`, `/orders/{id}/items`. The verb is the
  HTTP method.
- Singular vs plural: plural for collections (`GET /users`), singular inside a
  path when it identifies one (`/users/{id}/profile`).
- Hierarchy expresses containment: `GET /shops/{shopId}/products` scopes
  products to a shop. Don't nest deeper than two levels — flatten into
  top-level resources with a filter.
- Sub-resources for one-to-many where the parent is the natural filter;
  top-level for many-to-many.

## Status codes

- `200 OK` — success with body.
- `201 Created` — resource created; `Location` header points at it.
- `204 No Content` — success, empty body (DELETE, some PATCHes).
- `400 Bad Request` — client sent malformed input (schema violation).
- `401 Unauthorized` — no/invalid auth.
- `403 Forbidden` — authenticated but not allowed.
- `404 Not Found` — resource doesn't exist (or caller can't see it; don't leak
  existence).
- `409 Conflict` — version/state mismatch (optimistic lock, duplicate).
- `422 Unprocessable Entity` — well-formed but semantically invalid
  (Pydantic/FastAPI default).
- `429 Too Many Requests` — rate limited.
- `5xx` — server fault. Not for client errors.

## Auth

- `Authorization: Bearer <token>` header. Tokens expire; issue refresh tokens.
- Auth at the router/dependency layer — never inline per-handler.
- `401` vs `403`: 401 is "who are you?", 403 is "I know who you are, you
  can't".
- Don't put secrets in query strings — they land in logs and proxy caches.

## Pagination

- Cursor-based for large, growing collections:
  `GET /items?cursor=...&limit=20` → `{ items, next_cursor }`.
- Offset/limit only for small, bounded sets where stability is acceptable
  (offsets drift as data inserts).
- `limit` capped server-side (e.g., max 100). Never unbounded.

## Versioning

- URL prefix (`/v1/...`) is the pragmatic choice — cache-friendly, visible in
  logs, trivial to route.
- Header versioning (`Accept: application/vnd.x.v1+json`) hides versioning from
  the URL but complicates debugging and caching.
- Breaking changes bump the version. Non-breaking (adding fields, optional
  params) doesn't.
- Deprecation: return a `Sunset` header and a `Deprecation` header on the old
  version; give a migration window.

## Error envelope

- One shape, every error:
  `{ "error": { "code": "RESOURCE_NOT_FOUND", "message": "...", "details": {...} } }`
- `code` is a stable, documented, machine-readable string (not the HTTP
  status). Clients branch on `code`, not on parsing `message`.
- `message` is for humans. `details` carries field-level validation errors.

## Idempotency

- `GET`, `HEAD`, `OPTIONS`, `PUT`, `DELETE` are idempotent by HTTP spec.
- `POST` is not. For payment-like `POST`s, accept an `Idempotency-Key` header
  and replay the stored result on retries.
