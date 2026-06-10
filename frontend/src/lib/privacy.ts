import type { CreatorSummary, LibraryVideo, PrivacyRule } from '../types';
import { asArray } from './collection';

export function isCreatorPrivate(creator: CreatorSummary, rules: PrivacyRule[] | null | undefined) {
  return asArray(rules).some(
    (rule) => rule.type === 'creator' && rule.platform === creator.platform && rule.creator_id === creator.creator_id
  );
}

export function isVideoPrivate(video: LibraryVideo, rules: PrivacyRule[] | null | undefined) {
  return asArray(rules).some((rule) => {
    if (rule.platform !== video.platform || rule.creator_id !== video.creator_id) return false;
    if (rule.type === 'creator') return true;
    return rule.type === 'video' && rule.video_vid === video.vid;
  });
}

export function visibleCreators(creators: CreatorSummary[] | null | undefined, rules: PrivacyRule[] | null | undefined) {
  return asArray(creators).filter((creator) => !isCreatorPrivate(creator, rules));
}

export function visibleVideos(videos: LibraryVideo[] | null | undefined, rules: PrivacyRule[] | null | undefined) {
  return asArray(videos).filter((video) => !isVideoPrivate(video, rules));
}
