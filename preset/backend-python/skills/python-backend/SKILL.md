---
summary: "Python backend: async patterns, dependency injection, testing, and error handling in FastAPI/Django."
---

# Python Backend

Concise rules for Python server code (FastAPI / Django REST). Load this when
structuring endpoints, async boundaries, or tests.

## Async discipline

- `async def` on I/O-bound paths (DB, HTTP, file, queue). `def` on CPU-bound
  compute; offload heavy compute to a worker or `run_in_executor`.
- `asyncpg` / `aioredis` (async drivers) — never call sync drivers from async
  handlers (they block the event loop).
- `httpx.AsyncClient` for async HTTP; `requests` is sync-only.
- One session per request for DB connections (pool-managed). Close the session
  before returning.
- FastAPI: `Depends` resolves per-request. `yield` dependencies clean up
  themselves on exit (even on error).

## Dependency injection (FastAPI)

- `Depends(get_X)` for per-request resources (DB session, auth user). The
  function name is the resolver; cache scope is per-request by default.
- `Annotated[X, Depends(get_X)]` is the modern signature form (avoids
  `Depends()` in default-arg position, where it confuses callers reading the
  signature).
- App-level singletons via `lru_cache`-wrapped resolvers.
- Auth: a `Depends(get_current_user)` that reads the token and returns a user
  or raises `HTTPException(401)`. Handlers don't repeat the check.

## Routing

- One router per feature module. `APIRouter(prefix="/users", tags=["users"])`.
  `app.include_router(router)` at composition root.
- Routes map to resources: `GET /items`, `POST /items`, `GET /items/{id}`,
  `PATCH /items/{id}`, `DELETE /items/{id}`. Don't hide verbs in paths.
- `GET` is cacheable; keep it side-effect-free. `POST`/`PATCH`/`DELETE` are
  mutating.
- Query params for filters/pagination; path params for resource identity;
  body for writes.

## Validation

- Pydantic v2 models for request/response shapes. `field: str = Field(min_length=1,
  max_length=200)`. Validators via `@field_validator`.
- Pydantic validates 422 automatically — don't hand-check what the schema
  guarantees.
- Response models (`response_model=X`) gate what's serialized — protects
  against leaking fields.

## Testing

- `pytest` with `pytest-asyncio` for async. `@pytest.mark.asyncio` on async
  tests, or set `asyncio_mode = "auto"`.
- `httpx.AsyncClient(app=app)` in tests: no real network, exercises the full
  stack including middleware.
- Transactional fixtures for DB: one transaction per test, rolled back in
  teardown. No cross-test pollution.
- Fixture factory pattern for parametric data; `conftest.py` for
  cross-file fixtures.

## Error handling

- Raise `HTTPException(status_code, detail)` from handlers — FastAPI converts
  to JSON. Domain code raises domain exceptions; a single handler translates.
- Custom exception classes for domain errors; a single `exception_handler`
  maps each to an HTTP response with detail.
- Don't catch and silence. `except Exception: pass` is a bug factory. Catch
  what you can handle, let the rest propagate.

## Notes

- Migrations: Alembic (SQLAlchemy) or Django's `makemigrations`. One migration
  per logical change. Test forward and backward.
- Logging via the `logging` module with a configured handler; `print()` is not
  a logger.
- Secrets via env vars / secret manager — never in source, never in a repo.
