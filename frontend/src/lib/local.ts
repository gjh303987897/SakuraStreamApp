import type {
  AppLanguage,
  AppThemeMode,
  ClientSettings,
  ErrorLog,
  ErrorLogInput,
  HistoryItem,
  Playlist,
  PlaylistItem,
  PrivacyRule,
  VideoRef
} from '../types';
import { asArray } from './collection';

type WailsApp = Record<string, (...args: unknown[]) => Promise<unknown>>;
type StoredDeveloperSettings = Pick<ClientSettings, 'developer_mode_enabled' | 'error_log_retention_days'>;

const developerSettingsKey = 'sakura_stream.developer_settings.v1';
const errorLogsKey = 'sakura_stream.error_logs.v1';
const defaultDeveloperSettings: StoredDeveloperSettings = {
  developer_mode_enabled: false,
  error_log_retention_days: 3
};

declare global {
  interface Window {
    go?: {
      main?: {
        App?: WailsApp;
      };
    };
  }
}

async function call<T>(method: string, ...args: unknown[]): Promise<T> {
  const app = window.go?.main?.App;
  const fn = app?.[method];
  if (!fn) {
    throw new Error('本地客户端能力尚未就绪，请在 Wails 中运行应用');
  }
  return (await fn(...args)) as T;
}

function storage() {
  return typeof window === 'undefined' ? null : window.localStorage;
}

function readJSON<T>(key: string, fallback: T): T {
  const store = storage();
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T) {
  const store = storage();
  if (!store) return;
  store.setItem(key, JSON.stringify(value));
}

function normalizeRetentionDays(value: number, fallback: number) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

function readDeveloperSettings(): StoredDeveloperSettings {
  const stored = {
    ...defaultDeveloperSettings,
    ...readJSON<Partial<StoredDeveloperSettings>>(developerSettingsKey, {})
  };
  return {
    developer_mode_enabled: Boolean(stored.developer_mode_enabled),
    error_log_retention_days: normalizeRetentionDays(stored.error_log_retention_days, 3)
  };
}

function mergeDeveloperSettings(settings: Omit<ClientSettings, keyof StoredDeveloperSettings> | ClientSettings): ClientSettings {
  return {
    ...settings,
    ...readDeveloperSettings()
  } as ClientSettings;
}

function sanitizeErrorLogInput(input: ErrorLogInput): Omit<ErrorLog, 'id' | 'created_at'> {
  const details = (input.details_json || '').trim();
  return {
    source: (input.source || 'app').trim() || 'app',
    level: (input.level || 'error').trim() || 'error',
    message: (input.message || 'Error').trim() || 'Error',
    details_json: details.length > 256 * 1024 ? details.slice(0, 256 * 1024) : details,
    platform: (input.platform || '').trim(),
    video_vid: (input.video_vid || '').trim(),
    profile: (input.profile || '').trim()
  };
}

function readLogs() {
  return asArray(readJSON<ErrorLog[]>(errorLogsKey, []));
}

function writeLogs(logs: ErrorLog[]) {
  writeJSON(errorLogsKey, logs);
}

function pruneLogs(logs = readLogs()) {
  const { error_log_retention_days: days } = readDeveloperSettings();
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const pruned = logs.filter((item) => {
    const time = Date.parse(item.created_at);
    return Number.isNaN(time) || time >= cutoff;
  });
  if (pruned.length !== logs.length) {
    writeLogs(pruned);
  }
  return pruned;
}

export const localApi = {
  getSettings: async () => mergeDeveloperSettings(await call<ClientSettings>('GetSettings')),
  saveBackendBase: async (value: string) => mergeDeveloperSettings(await call<ClientSettings>('SaveBackendBase', value)),
  saveHistorySettings: (enabled: boolean, retentionDays: number) =>
    call<ClientSettings>('SaveHistorySettings', enabled, retentionDays).then(mergeDeveloperSettings),
  saveAppearanceSettings: (language: AppLanguage, theme: AppThemeMode) =>
    call<ClientSettings>('SaveAppearanceSettings', language, theme).then(mergeDeveloperSettings),
  saveDeveloperSettings: async (enabled: boolean, retentionDays: number) => {
    writeJSON<StoredDeveloperSettings>(developerSettingsKey, {
      developer_mode_enabled: enabled,
      error_log_retention_days: normalizeRetentionDays(retentionDays, 3)
    });
    pruneLogs();
    return mergeDeveloperSettings(await call<ClientSettings>('GetSettings'));
  },

  listPlaylists: async () => asArray(await call<Playlist[] | null>('ListPlaylists')),
  createPlaylist: (name: string) => call<Playlist>('CreatePlaylist', name),
  renamePlaylist: (id: number, name: string) => call<Playlist>('RenamePlaylist', id, name),
  deletePlaylist: (id: number) => call<void>('DeletePlaylist', id),
  setPlaylistCover: (id: number, dataUrl: string) => call<Playlist>('SetPlaylistCover', id, dataUrl),
  clearPlaylistCover: (id: number) => call<Playlist>('ClearPlaylistCover', id),
  listPlaylistItems: async (playlistId: number) => asArray(await call<PlaylistItem[] | null>('ListPlaylistItems', playlistId)),
  addVideoToPlaylist: (playlistId: number, video: VideoRef) =>
    call<PlaylistItem>('AddVideoToPlaylist', playlistId, video),
  removePlaylistItem: (itemId: number) => call<void>('RemovePlaylistItem', itemId),
  reorderPlaylistItems: (playlistId: number, itemIds: number[]) =>
    call<void>('ReorderPlaylistItems', playlistId, itemIds),

  getFavoritesPlaylist: () => call<Playlist>('GetFavoritesPlaylist'),
  isFavorite: (platform: string, videoVid: string) => call<boolean>('IsFavorite', platform, videoVid),
  toggleFavorite: (video: VideoRef) => call<boolean>('ToggleFavorite', video),

  listHistory: async () => asArray(await call<HistoryItem[] | null>('ListHistory')),
  recordHistory: (video: VideoRef, positionSeconds: number) =>
    call<void>('RecordHistory', video, positionSeconds),
  updateHistoryPosition: (video: VideoRef, positionSeconds: number) =>
    call<void>('UpdateHistoryPosition', video, positionSeconds),
  clearHistory: () => call<void>('ClearHistory'),

  listErrorLogs: async () => pruneLogs().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id),
  addErrorLog: async (input: ErrorLogInput) => {
    const logs = pruneLogs();
    const item: ErrorLog = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      created_at: new Date().toISOString(),
      ...sanitizeErrorLogInput(input)
    };
    writeLogs([item, ...logs]);
    return item;
  },
  clearErrorLogs: async () => writeLogs([]),

  hasPrivacyPin: () => call<boolean>('HasPrivacyPin'),
  setPrivacyPin: (pin: string) => call<void>('SetPrivacyPin', pin),
  verifyPrivacyPin: (pin: string) => call<boolean>('VerifyPrivacyPin', pin),
  changePrivacyPin: (oldPin: string, newPin: string) => call<void>('ChangePrivacyPin', oldPin, newPin),
  listPrivacyRules: async () => asArray(await call<PrivacyRule[] | null>('ListPrivacyRules')),
  addPrivacyCreator: (video: VideoRef) => call<PrivacyRule>('AddPrivacyCreator', video),
  addPrivacyVideo: (video: VideoRef) => call<PrivacyRule>('AddPrivacyVideo', video),
  removePrivacyRule: (id: number) => call<void>('RemovePrivacyRule', id),
  isVideoPrivate: (platform: string, creatorId: string, videoVid: string) =>
    call<boolean>('IsVideoPrivate', platform, creatorId, videoVid)
};
