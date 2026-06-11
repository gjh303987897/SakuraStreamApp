# I18n And Theme

## Scope

Internationalization, theme selection, developer mode, and developer-log retention are client-local settings.

Implementation files:

- `frontend/src/i18n/I18nContext.tsx`
- `frontend/src/theme/AppThemeProvider.tsx`
- `frontend/src/state/AuthContext.tsx`
- `frontend/src/components/StatusView.tsx`
- `frontend/src/components/ErrorBoundary.tsx`
- `frontend/src/components/VidstackVideoPlayer.tsx`
- `frontend/src/lib/local.ts`
- `local_store.go`

## I18n Rules

- Supported languages are `zh` and `en`.
- Text should use `useI18n().t(key)` when it is shared navigation, settings, common state, or user-facing action copy.
- New pages should add keys to both dictionaries in `I18nContext.tsx`.
- The developer logs page, developer mode setting, log retention setting, and simplified player media-error copy must have both zh/en keys.
- Vidstack labels, player-internal profile/playback-mode controls, speed menu copy, fullscreen, volume, mute, and PIP fallback notices must have both zh/en keys.
- Avoid scattering long-lived literal UI labels when they can be translated.
- Use interpolation through `t('key', { name: value })` instead of string concatenation when counts, dates, or names are embedded in copy.
- Reusable components should receive already translated labels or call `useI18n()` internally when they own the copy.
- Error boundaries and status views must remain translatable because they are the fallback for white-screen failures.

## Theme Rules

- Supported modes are `light` and `dark`.
- Theme mode is stored in local SQLite settings via `SaveAppearanceSettings`.
- Developer mode and error-log retention are frontend-local settings exposed through `localApi`; do not add new Wails bindings only for those settings without an approved backend/Wails change.
- Developer mode should not change the visual theme. It only controls whether developer-only navigation and pages are visible.
- UI colors should prefer MUI theme tokens:
  - `background.default`
  - `background.paper`
  - `text.primary`
  - `text.secondary`
  - `divider`
  - `action.hover`
  - `action.selected`
- Avoid hard-coded light colors in page surfaces, borders, hovers, and panels.
- Video canvas/background can remain black.
- Vidstack CSS should be themed through CSS variables or scoped overrides rather than editing `node_modules`.

## Current Coverage

- App shell, login, settings, library, creator videos, playlists, playlist detail, favorites, history, privacy, player, status views, video cards, playlist dialog, cover fallback, and route error fallback use i18n for primary user-facing copy.
- Low-level API/local-store fallback error strings may still be Chinese because they are developer-facing or replaced by backend messages; prefer user-facing translation at the page boundary when displaying generic fallback errors.
