# Reusable Components

## Scope

Reusable UI and utility code includes:

- `components/StatusView.tsx`
- `components/CoverImage.tsx`
- `components/VideoCard.tsx`
- `components/FavoriteButton.tsx`
- `components/AddToPlaylistDialog.tsx`
- `components/ErrorBoundary.tsx`
- `components/VidstackVideoPlayer.tsx`
- `lib/collection.ts`
- `lib/motion.ts`
- `lib/playbackProfiles.ts`
- `lib/privacy.ts`
- `hooks/useAsync.ts`

## Reuse Rules

- Use `LoadingView`, `ErrorView`, and `EmptyView` instead of page-specific loading/error/empty markup.
- Use `ErrorBoundary` around route/page areas so render crashes do not become white screens.
- `ErrorBoundary` is implemented as an i18n-aware wrapper around the class boundary; keep route-level usage in `App.tsx` and pass a stable `resetKey` for route changes.
- Use `asArray`/collection helpers before mapping, filtering, or calling `some` on uncertain values.
- Use `selectPlaybackProfile`/`fallbackPlaybackProfileForVideo` before creating video playback URLs so profile priority stays centralized.
- Use `CoverImage` for backend covers and local image URLs.
- Use `VideoCard` for normal video-list rows.
- Use `FavoriteButton` for all favorite toggle buttons. It owns the heart animation, short floating status, pending guard, and reduced-motion fallback; pages should only provide the async toggle and error handling.
- Use `AddToPlaylistDialog` for all "add video to local playlist" flows. It normalizes playlist arrays and handles create-and-add in one reusable dialog.
- Use `VidstackVideoPlayer` for the player surface. It owns Vidstack setup, media event binding, speed controls, profile menu, playback mode menu, PIP fallback behavior, and profile-switch position restoration.
- Prefer i18n keys in shared components when the component owns a label, tooltip, empty copy, or fallback copy.
- Developer-only UI such as the logs navigation item and logs page must be hidden unless the local developer mode setting is enabled.
- Detailed technical errors should be routed to the local developer log instead of being rendered in normal user-facing components.

## Motion Rules

- Use `pageEnterSx` for lightweight page or state entry transitions.
- Use `interactiveCardSx` for clickable cards.
- Use `listItemMotionSx` for rows in playlists, history, favorites, privacy groups, and player queues.
- Use `imageRevealSx` for cover/image fade-in.
- Keep animations short and subtle. All shared motion helpers include a `prefers-reduced-motion` fallback.
