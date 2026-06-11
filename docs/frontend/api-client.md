# API Client

## Scope

`frontend/src/lib/api.ts` owns backend HTTP access.

It is responsible for:

- Backend base URL normalization and storage handoff.
- JWT access token storage.
- Refresh token calls through backend HttpOnly cookie.
- Uniform backend response parsing.
- Video library read-only endpoints.
- Cover blob loading and video playback URL generation.
- Media playback response probing for developer-log diagnostics.
- Video playback profile listing and profile-aware playback URLs, including V3 HLS manifest URLs.

Before changing backend calls, check:

- `serverDOCS/docsV3/API/auth.md`
- `serverDOCS/docsV3/API/bilibili.md`
- `serverDOCS/docsV3/API/ytb.md`
- `serverDOCS/docsV3/API/transcoding.md`

## Reuse Rules

- Pages must not call `fetch` directly for backend API calls.
- Pages must use `api.listCreators`, `api.listVideos`, `api.coverBlobURL`, and profile-aware playback helpers in `api.ts`.
- Arrays returned from backend payloads must be normalized with collection utilities before mapping/filtering.
- Video playback URLs must use `?access_token=<jwt>` because browser video tags cannot set Authorization headers reliably.
- Player pages should use `api.listVideoProfiles(platform, vid)` to fetch available playback versions.
- `api.playbackURL(platform, vid, profile, kind)` and `api.probePlaybackURL(platform, vid, profile, kind)` must receive a concrete profile selected by `lib/playbackProfiles.ts`; player pages should not intentionally omit `profile`.
- V3 HLS profiles use `kind=hls` and must load `/hls/{profile}/playlist.m3u8`; single-file profiles use `/play?profile=...`.
- Player diagnostics should use `api.probePlaybackURL(platform, vid, profile, kind)` instead of page-local `fetch`. It sends a small Range request to the selected playback endpoint and returns response status plus media-related headers for local developer logs.
- Playback probes are diagnostic-only. They must not change backend behavior or assume transcoding support exists.
