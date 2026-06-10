# Player State

## Scope

`frontend/src/pages/PlayerPage.tsx` currently owns playback context loading.

Playback contexts:

- Library creator videos.
- Normal playlist.
- Favorites.
- History.
- Privacy space.

## Reuse Rules

- Playback context loading should be extracted before adding more player entry points.
- History writes must go through `localApi.recordHistory` and `localApi.updateHistoryPosition`.
- Privacy playback must not write history.
- Playback list arrays must be normalized before rendering.
- Player media errors should show a short user-facing unsupported-format message in the player UI.
- Player media errors must not expose `HTMLMediaElement.error.code`, playback URLs, response status, `Content-Type`, `Content-Range`, `Accept-Ranges`, `Content-Length`, or backend messages directly in the normal player UI.
- On media error, use `api.probePlayURL` only to collect diagnostic details for the local developer log.
- Media diagnostics are for confirming whether the issue is codec/container compatibility, auth/URL failure, missing file, or unexpected backend response. They do not modify backend behavior and should be visible only through the developer log page.
- Backend docs V2 add video playback profiles through `GET /profiles` and `?profile=` on play endpoints.
- Player must load profiles for the current video, select a concrete profile before playback, and pass that profile to `api.playURL` and `api.probePlayURL`.
- Profile selection uses `lib/playbackProfiles.ts`: backend `current_profile` if it is available, then `h265-mp4`, `h264-mp4`, `original`, then the first available profile.
- If profile loading has not completed, the player should show a profile-loading state and avoid mounting the video element. If loading fails, it can use a concrete fallback from video summary fields or `original`, but it should still not create a playback URL without `profile`.
- Profile switching should clear stale media diagnostics and recreate the video element so the browser reloads the selected stream.
- Favorite toggles in the player should use shared `FavoriteButton` local feedback instead of the global top alert.
