import type { LibraryVideo } from '../types';
import { asArray } from './collection';

export interface PlaybackProfileCandidate {
  profile?: string | null;
}

export interface PlaybackProfileSelection {
  profile: string;
  requestedProfile: string;
  fallback: boolean;
  source: 'backend-default' | 'priority' | 'first-available' | 'default';
}

export const DEFAULT_PLAYBACK_PROFILE = 'original';
export const PLAYBACK_PROFILE_PRIORITY = ['h265-mp4', 'h264-mp4', DEFAULT_PLAYBACK_PROFILE] as const;

function normalizeProfile(value: string | null | undefined) {
  return (value || '').trim();
}

function profileFromUnknown(value: unknown) {
  if (typeof value === 'string') return normalizeProfile(value);
  if (value && typeof value === 'object' && 'profile' in value) {
    return normalizeProfile((value as { profile?: unknown }).profile as string | undefined);
  }
  return '';
}

export function parseAvailableProfileKeys(value: string | null | undefined) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map(profileFromUnknown).filter(Boolean);
    }
    const profile = profileFromUnknown(parsed);
    return profile ? [profile] : [];
  } catch {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

export function selectPlaybackProfile(
  candidates: PlaybackProfileCandidate[] | null | undefined,
  currentProfile: string | null | undefined
): PlaybackProfileSelection {
  const requestedProfile = normalizeProfile(currentProfile);
  const profiles = asArray(candidates)
    .map((candidate) => normalizeProfile(candidate.profile))
    .filter(Boolean);
  const available = new Set(profiles);

  if (requestedProfile && (!profiles.length || available.has(requestedProfile))) {
    return {
      profile: requestedProfile,
      requestedProfile,
      fallback: false,
      source: 'backend-default'
    };
  }

  for (const profile of PLAYBACK_PROFILE_PRIORITY) {
    if (available.has(profile)) {
      return {
        profile,
        requestedProfile,
        fallback: Boolean(requestedProfile && requestedProfile !== profile),
        source: 'priority'
      };
    }
  }

  const firstAvailable = profiles[0];
  if (firstAvailable) {
    return {
      profile: firstAvailable,
      requestedProfile,
      fallback: Boolean(requestedProfile && requestedProfile !== firstAvailable),
      source: 'first-available'
    };
  }

  return {
    profile: requestedProfile || DEFAULT_PLAYBACK_PROFILE,
    requestedProfile,
    fallback: false,
    source: requestedProfile ? 'backend-default' : 'default'
  };
}

export function fallbackPlaybackProfileForVideo(video: LibraryVideo) {
  const summaryProfiles = parseAvailableProfileKeys(video.available_video_profiles).map((profile) => ({ profile }));
  return selectPlaybackProfile(summaryProfiles, video.current_video_profile).profile;
}
