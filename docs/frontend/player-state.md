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
- On media error, use `api.probePlaybackURL` only to collect diagnostic details for the local developer log.
- Media diagnostics are for confirming whether the issue is codec/container compatibility, auth/URL failure, missing file, or unexpected backend response. They do not modify backend behavior and should be visible only through the developer log page.
- Backend docs V3 add HLS playback profiles through `GET /profiles` and `/hls/{profile}/playlist.m3u8`.
- Player must load profiles for the current video, select a concrete profile before playback, and pass that profile plus `kind` to `api.playbackURL` and `api.probePlaybackURL`.
- Profile selection uses `lib/playbackProfiles.ts`: backend `current_profile` if it is available, then `h264-hls`, `h264-mp4`, `h265-mp4`, `h265-hls`, `original`, then the first available profile.
- If profile loading has not completed, the player should show a profile-loading state and avoid mounting the video element. If loading fails, it can use a concrete fallback from video summary fields or `original`, but it should still not create a playback URL without `profile`.
- The visual player is `components/VidstackVideoPlayer.tsx`, backed by Vidstack and the existing WebView/HTML5 video engine.
- Vidstack is a UI/control-layer change only. It does not add codec support beyond what the WebView can decode.
- HLS profiles are loaded through Vidstack's HLS provider with the local `hls.js` dependency. The player sets `preferNativeHLS={false}` so HLS behavior is consistent in Wails/WebView instead of relying on native HLS when present.
- Before passing an HLS source to Vidstack, `VidstackVideoPlayer` fetches the manifest, rewrites segment and URI attribute references to absolute URLs, ensures stored-video playlists include VOD markers (`#EXT-X-PLAYLIST-TYPE:VOD` and `#EXT-X-ENDLIST`), and plays the normalized manifest through a blob URL. The original backend URL remains the diagnostic playback URL.
- HLS diagnostics should log manifest normalization, hls.js fatal/non-fatal errors, and media `duration` / `seekable` / `buffered` / `currentTime` / `readyState` state to the developer log. These diagnostics must redact `access_token`.
- Playback speed belongs inside the player component and uses the fixed list `0.5 / 0.75 / 1 / 1.25 / 1.5 / 2`.
- Playback profile switching belongs inside the player component. It should clear stale media diagnostics, switch to the selected explicit profile URL, and restore the previous playback position plus play/pause state when possible.
- Playback mode switching belongs inside the player component and supports single, single-loop, and playlist modes.
- Vidstack controls should include volume and mute from the community skin. Picture-in-picture and fullscreen use app-owned buttons in `VidstackVideoPlayer`; the built-in community-skin PIP/fullscreen buttons are hidden so capability detection, fallback behavior, and logging remain consistent.
- Fullscreen should target only the player shell, not the right-side queue. The app-owned fullscreen button tries the standard Fullscreen API first, then WebKit/provider fallbacks, and records failures to the developer log.
- If picture-in-picture is unsupported by the current WebView/system, clicking the PIP control should show a user-facing error notice without breaking normal playback. The app-owned PIP button tries standard Picture-in-Picture, then WebKit presentation mode, then Vidstack provider fallback, and records failures to the developer log.
- Favorite toggles in the player should use shared `FavoriteButton` local feedback instead of the global top alert.
