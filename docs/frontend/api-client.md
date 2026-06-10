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
- Video playback profile listing and profile-aware playback URLs.

Before changing backend calls, check:

- `serverDOCS/docsV2/API/auth.md`
- `serverDOCS/docsV2/API/bilibili.md`
- `serverDOCS/docsV2/API/ytb.md`
- `serverDOCS/docsV2/API/transcoding.md`

## Reuse Rules

- Pages must not call `fetch` directly for backend API calls.
- Pages must use `api.listCreators`, `api.listVideos`, `api.coverBlobURL`, and `api.playURL`.
- Arrays returned from backend payloads must be normalized with collection utilities before mapping/filtering.
- Video playback URLs must use `?access_token=<jwt>` because browser video tags cannot set Authorization headers reliably.
- Player pages should use `api.listVideoProfiles(platform, vid)` to fetch available playback versions.
- `api.playURL(platform, vid, profile)` and `api.probePlayURL(platform, vid, profile)` must receive a concrete profile selected by `lib/playbackProfiles.ts`; player pages should not intentionally omit `profile`.
- Player diagnostics should use `api.probePlayURL(platform, vid)` instead of page-local `fetch`. It sends a small Range request to the existing play endpoint and returns response status plus media-related headers for local developer logs.
- `api.probePlayURL` is diagnostic-only. It must not change backend behavior or assume transcoding support exists.
