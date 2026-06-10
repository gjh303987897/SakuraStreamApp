# Library State

## Scope

Library state covers:

- Platform selection.
- Creator list loading.
- Creator video loading.
- Privacy filtering.
- Empty/error/loading states.

## Reuse Rules

- Use `api.listCreators` and `api.listVideos` for remote library data.
- Use local privacy rules through `localApi.listPrivacyRules`.
- Use `frontend/src/lib/privacy.ts` for filtering.
- Privacy helpers must accept `null` or `undefined` rule arrays and treat them as empty arrays.
- Do not implement ad hoc `rules.some` or `rules.filter` in pages.

