# Local Store

## Scope

Wails Go bindings in `app.go` and SQLite code in `local_store.go` own core client-local data.

`frontend/src/lib/local.ts` is the only frontend entry point for local data. It also owns frontend-only local persistence that does not have an approved Wails binding yet.

They are responsible for:

- Backend address and client settings.
- Language and theme preferences.
- Playlists and playlist items.
- Favorites as a protected built-in playlist.
- Watch history and retention settings.
- Privacy PIN and privacy rules.
- Frontend-only developer mode, local error-log retention preferences, and local error logs.

## Reuse Rules

- Frontend pages must call `frontend/src/lib/local.ts`, not `window.go` directly.
- Do not add Wails Go export methods from the frontend side. If a local capability lacks an approved binding, keep the first frontend implementation behind `localApi` or record the backend/Wails requirement in TODO.
- Local list calls must return empty arrays, not `null`.
- Frontend local wrappers must still normalize array results defensively.
- Shared playlist/favorites/history behavior should be lifted into hooks or service helpers before adding page-specific logic.
- React pages should use `hooks/useLocalLists.ts` for playlists, playlist detail, favorites, and history loading instead of reimplementing list loading.
- Error details that are too technical for normal UI should be written to local logs and viewed only when developer mode is enabled.
- Local error logs should default to 3 days of retention and be pruned according to the user setting.

## Null Safety

All local list methods should be safe when the database has no rows:

- `ListPlaylists`
- `ListPlaylistItems`
- `ListHistory`
- `ListPrivacyRules`

These methods must serialize as `[]` to JavaScript.

## Frontend Hooks

- `usePlaylists()` returns normalized playlist arrays.
- `usePlaylistDetail(playlistId)` returns `{ playlist, items }` with `playlist` nullable and `items` always an array.
- `useFavorites()` returns the built-in favorites playlist and normalized items.
- `useHistoryItems()` returns normalized history items.

## Developer Logs

Local logging support is exposed through `localApi`.

Current implementation stores developer mode settings and error logs in frontend local persistence because current project constraints do not allow adding Wails Go export methods. It does not write to the backend.

Minimum fields:

- timestamp
- source
- level
- message
- details JSON
- platform, when relevant
- video `vid`, when relevant
- playback profile, when relevant

Developer mode is a local setting. The logs page is hidden unless developer mode is enabled.

Current localApi methods:

- `saveDeveloperSettings(enabled, retentionDays)`
- `listErrorLogs()`
- `addErrorLog(input)`
- `clearErrorLogs()`

These are frontend wrapper methods, not Wails Go bindings. If Wails/SQLite support is later approved, keep the page code calling `localApi` and swap only the wrapper implementation.
