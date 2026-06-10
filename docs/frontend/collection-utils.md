# Collection Utilities

## Scope

`frontend/src/lib/collection.ts` provides null-safe collection helpers.

## Rules

- Any value crossing Wails or backend boundaries can be `null`.
- Use `asArray(value)` before `.map`, `.filter`, `.some`, `.find`, or length-based rendering if the value came from an API, Wails binding, or persisted storage.
- Prefer fixing shared wrappers, such as `localApi` and `api`, so pages receive normalized arrays by default.

