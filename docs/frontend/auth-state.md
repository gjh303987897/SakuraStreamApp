# Auth State

## Scope

`frontend/src/state/AuthContext.tsx` owns authentication and persisted client settings.

It is responsible for:

- Loading local settings at startup.
- Applying backend base URL to the API client.
- Refreshing JWT when a stored token exists.
- Login and logout.
- Saving backend address.
- Saving history, language, theme, and developer-mode settings.

## Reuse Rules

- Components must use `useAuth()` for user/settings state.
- Components must not read or write the access token directly.
- Components must not duplicate backend-base persistence.
- Developer-mode settings are saved through `localApi.saveDeveloperSettings`, which is currently frontend-local rather than a Wails Go binding.
