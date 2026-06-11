export type Platform = 'bilibili' | 'ytb';
export type Role = 'people' | 'admin';
export type StorageStatus = 'stored' | 'deleted';
export type PlaylistType = 'normal' | 'favorites';
export type PlaybackSource = 'library' | 'playlist' | 'favorites' | 'history' | 'privacy';
export type AppLanguage = 'zh' | 'en';
export type AppThemeMode = 'light' | 'dark';
export type TranscodeStatus = 'none' | 'pending' | 'running' | 'success' | 'failed';
export type VideoProfileKind = 'file' | 'hls';

export interface ApiResponse<T> {
  code: number;
  message: string;
  data?: T;
}

export interface User {
  uuid: string;
  create_time: string;
  username: string;
  role: Role;
  available: boolean;
}

export interface LoginData {
  user: User;
  token: string;
  expires_at: string;
  expires_in: number;
}

export interface BilibiliStoredUP {
  bilibili_uid: string;
  user_name: string;
  video_count: number;
  stored_video_count: number;
  deleted_video_count: number;
  latest_upload_time: string;
}

export interface YTBStoredCreator {
  ytb_uid: string;
  user_name: string;
  video_count: number;
  stored_video_count: number;
  deleted_video_count: number;
  latest_upload_time: string;
}

export interface BilibiliSpiderVideo {
  vid: string;
  upload_time: string;
  belong_human: string;
  bilibili_uid: string;
  bilibili_vid: string;
  title: string;
  description: string;
  cover_path: string;
  video_path: string;
  download_time: string;
  storage_status: StorageStatus;
  video_codec?: string;
  audio_codec?: string;
  container_format?: string;
  duration_seconds?: number;
  bit_rate?: number;
  width?: number;
  height?: number;
  transcode_status?: TranscodeStatus;
  transcode_profile?: string;
  transcode_error?: string;
  available_video_profiles?: string;
  current_video_profile?: string;
}

export interface YTBSpiderVideo {
  vid: string;
  upload_time: string;
  belong_human: string;
  ytb_uid: string;
  ytb_vid: string;
  title: string;
  description: string;
  cover_path: string;
  video_path: string;
  download_time: string;
  storage_status: StorageStatus;
  video_codec?: string;
  audio_codec?: string;
  container_format?: string;
  duration_seconds?: number;
  bit_rate?: number;
  width?: number;
  height?: number;
  transcode_status?: TranscodeStatus;
  transcode_profile?: string;
  transcode_error?: string;
  available_video_profiles?: string;
  current_video_profile?: string;
}

export interface CreatorSummary {
  platform: Platform;
  creator_id: string;
  name: string;
  video_count: number;
  stored_video_count: number;
  deleted_video_count: number;
  latest_upload_time: string;
}

export interface LibraryVideo {
  platform: Platform;
  vid: string;
  platform_vid: string;
  creator_id: string;
  creator_name: string;
  title: string;
  description: string;
  upload_time: string;
  download_time: string;
  storage_status: StorageStatus;
  video_codec?: string;
  audio_codec?: string;
  container_format?: string;
  duration_seconds?: number;
  bit_rate?: number;
  width?: number;
  height?: number;
  transcode_status?: TranscodeStatus;
  transcode_profile?: string;
  transcode_error?: string;
  available_video_profiles?: string;
  current_video_profile?: string;
}

export interface VideoProfile {
  profile: string;
  label: string;
  kind?: VideoProfileKind;
  path?: string;
  segment_dir?: string;
  segment_count?: number;
  video_codec: string;
  audio_codec: string;
  container_format: string;
  duration_seconds: number;
  bit_rate: number;
  width: number;
  height: number;
  size_bytes: number;
  create_time: string;
}

export interface ClientSettings {
  backend_base: string;
  history_enabled: boolean;
  history_retention_days: number;
  developer_mode_enabled: boolean;
  error_log_retention_days: number;
  language: AppLanguage;
  theme: AppThemeMode;
}

export interface Playlist {
  id: number;
  name: string;
  type: PlaylistType;
  cover_video_platform: string;
  cover_video_vid: string;
  custom_cover_path: string;
  custom_cover_data_url: string;
  created_at: string;
  updated_at: string;
}

export interface VideoRef {
  platform: Platform;
  video_vid: string;
  creator_id: string;
  creator_name: string;
  platform_vid: string;
  title: string;
  cover_url: string;
  upload_time: string;
  download_time: string;
}

export interface PlaylistItem extends VideoRef {
  id: number;
  playlist_id: number;
  sort_order: number;
  created_at: string;
}

export interface HistoryItem extends VideoRef {
  id: number;
  last_watched_at: string;
  watch_count: number;
  last_position_seconds: number;
  created_at: string;
  updated_at: string;
}

export type PrivacyRuleType = 'creator' | 'video';

export interface PrivacyRule {
  id: number;
  type: PrivacyRuleType;
  platform: Platform;
  creator_id: string;
  creator_name: string;
  video_vid: string;
  platform_vid: string;
  title: string;
  cover_url: string;
  created_at: string;
}

export interface ErrorLog {
  id: number;
  created_at: string;
  source: string;
  level: string;
  message: string;
  details_json: string;
  platform: string;
  video_vid: string;
  profile: string;
}

export interface ErrorLogInput {
  source: string;
  level: string;
  message: string;
  details_json: string;
  platform?: string;
  video_vid?: string;
  profile?: string;
}

export function platformLabel(platform: Platform) {
  return platform === 'bilibili' ? 'Bilibili' : 'YouTube';
}

export function creatorFromBilibili(up: BilibiliStoredUP): CreatorSummary {
  return {
    platform: 'bilibili',
    creator_id: up.bilibili_uid,
    name: up.user_name,
    video_count: up.video_count,
    stored_video_count: up.stored_video_count,
    deleted_video_count: up.deleted_video_count,
    latest_upload_time: up.latest_upload_time
  };
}

export function creatorFromYTB(creator: YTBStoredCreator): CreatorSummary {
  return {
    platform: 'ytb',
    creator_id: creator.ytb_uid,
    name: creator.user_name,
    video_count: creator.video_count,
    stored_video_count: creator.stored_video_count,
    deleted_video_count: creator.deleted_video_count,
    latest_upload_time: creator.latest_upload_time
  };
}

export function videoFromBilibili(video: BilibiliSpiderVideo): LibraryVideo {
  return {
    platform: 'bilibili',
    vid: video.vid,
    platform_vid: video.bilibili_vid,
    creator_id: video.bilibili_uid,
    creator_name: video.belong_human,
    title: video.title,
    description: video.description,
    upload_time: video.upload_time,
    download_time: video.download_time,
    storage_status: video.storage_status,
    video_codec: video.video_codec,
    audio_codec: video.audio_codec,
    container_format: video.container_format,
    duration_seconds: video.duration_seconds,
    bit_rate: video.bit_rate,
    width: video.width,
    height: video.height,
    transcode_status: video.transcode_status,
    transcode_profile: video.transcode_profile,
    transcode_error: video.transcode_error,
    available_video_profiles: video.available_video_profiles,
    current_video_profile: video.current_video_profile
  };
}

export function videoFromYTB(video: YTBSpiderVideo): LibraryVideo {
  return {
    platform: 'ytb',
    vid: video.vid,
    platform_vid: video.ytb_vid,
    creator_id: video.ytb_uid,
    creator_name: video.belong_human,
    title: video.title,
    description: video.description,
    upload_time: video.upload_time,
    download_time: video.download_time,
    storage_status: video.storage_status,
    video_codec: video.video_codec,
    audio_codec: video.audio_codec,
    container_format: video.container_format,
    duration_seconds: video.duration_seconds,
    bit_rate: video.bit_rate,
    width: video.width,
    height: video.height,
    transcode_status: video.transcode_status,
    transcode_profile: video.transcode_profile,
    transcode_error: video.transcode_error,
    available_video_profiles: video.available_video_profiles,
    current_video_profile: video.current_video_profile
  };
}

export function videoRefFromLibraryVideo(video: LibraryVideo, coverUrl: string): VideoRef {
  return {
    platform: video.platform,
    video_vid: video.vid,
    creator_id: video.creator_id,
    creator_name: video.creator_name,
    platform_vid: video.platform_vid,
    title: video.title,
    cover_url: coverUrl,
    upload_time: video.upload_time,
    download_time: video.download_time
  };
}

export function videoFromPlaylistItem(item: PlaylistItem): LibraryVideo {
  return {
    platform: item.platform,
    vid: item.video_vid,
    platform_vid: item.platform_vid,
    creator_id: item.creator_id,
    creator_name: item.creator_name,
    title: item.title,
    description: '',
    upload_time: item.upload_time,
    download_time: item.download_time,
    storage_status: 'stored'
  };
}

export function videoFromHistoryItem(item: HistoryItem): LibraryVideo {
  return {
    platform: item.platform,
    vid: item.video_vid,
    platform_vid: item.platform_vid,
    creator_id: item.creator_id,
    creator_name: item.creator_name,
    title: item.title,
    description: '',
    upload_time: item.upload_time,
    download_time: item.download_time,
    storage_status: 'stored'
  };
}
