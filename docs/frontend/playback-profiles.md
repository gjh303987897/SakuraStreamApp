# Playback Profiles

## Scope

`frontend/src/lib/playbackProfiles.ts` owns client-side playback profile selection.

It is used when the player must choose a concrete backend video profile before creating a playback URL.

## Rules

- The player must always pass an explicit `profile` query parameter to `api.playURL` and `api.probePlayURL`.
- The player should call `api.listVideoProfiles(platform, vid)` for the current video and choose from that returned list before playback.
- Fixed selection priority:
  1. Backend default `current_profile`, but only when it exists in the returned profile list.
  2. `h265-mp4`.
  3. `h264-mp4`.
  4. `original`.
  5. First available profile.
- While the profile list is loading, the player may compute a display fallback but must not mount the `<video>` element or create a playback URL yet.
- If the profile list request fails, use the video's summary fields as a playback fallback, then use `original` as the final local default.
- Do not add user settings for playback profile priority.
- In-player manual profile changes are temporary for the current player page and must not be persisted.
- When the backend default is unavailable and the client falls back to another available profile, show a lightweight informational notice.
