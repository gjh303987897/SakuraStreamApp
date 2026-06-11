import type {
  ApiResponse,
  BilibiliSpiderVideo,
  BilibiliStoredUP,
  CreatorSummary,
  LibraryVideo,
  LoginData,
  Platform,
  User,
  VideoProfile,
  VideoProfileKind,
  YTBSpiderVideo,
  YTBStoredCreator
} from '../types';
import { creatorFromBilibili, creatorFromYTB, videoFromBilibili, videoFromYTB } from '../types';
import { asArray } from './collection';

export interface MediaProbeResult {
  url: string;
  status: number;
  ok: boolean;
  contentType: string;
  contentRange: string;
  acceptRanges: string;
  contentLength: string;
  message: string;
}

const TOKEN_KEY = 'sakuraStream.accessToken';

let backendBase = '';
let accessToken = localStorage.getItem(TOKEN_KEY) || '';
let refreshing: Promise<LoginData | null> | null = null;

export function setBackendBase(value: string) {
  backendBase = value.trim().replace(/\/+$/, '');
}

export function getBackendBase() {
  return backendBase;
}

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string) {
  accessToken = token;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function requireBackendBase() {
  if (!backendBase) {
    throw new Error('请先配置后端地址');
  }
}

async function parseResponse<T>(res: Response): Promise<ApiResponse<T>> {
  const payload = (await res.json().catch(() => ({ code: 0, message: '响应格式不正确' }))) as ApiResponse<T>;
  if (!res.ok || payload.code !== 200) {
    throw new Error(payload.message || `请求失败：${res.status}`);
  }
  return payload;
}

async function rawRequest<T>(path: string, init: RequestInit = {}, token = accessToken) {
  requireBackendBase();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${backendBase}${path}`, {
    ...init,
    headers,
    credentials: 'include'
  });
  return parseResponse<T>(res);
}

async function refreshToken() {
  if (!refreshing) {
    refreshing = rawRequest<LoginData>('/api/v1/auth/refresh', { method: 'POST' }, '')
      .then((res) => {
        const data = res.data ?? null;
        setAccessToken(data?.token ?? '');
        return data;
      })
      .catch(() => {
        setAccessToken('');
        return null;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  try {
    const res = await rawRequest<T>(path, init);
    return res.data as T;
  } catch (err) {
    if (!retry || !(err instanceof Error) || !/authorization|token|unauthorized|refresh/i.test(err.message)) {
      throw err;
    }
    const refreshed = await refreshToken();
    if (!refreshed) {
      throw err;
    }
    return request<T>(path, init, false);
  }
}

async function requestBlob(path: string, retry = true): Promise<Blob> {
  requireBackendBase();
  const headers = new Headers();
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  const res = await fetch(`${backendBase}${path}`, {
    headers,
    credentials: 'include'
  });
  if (res.ok) {
    return res.blob();
  }
  if (retry && (res.status === 401 || res.status === 403) && (await refreshToken())) {
    return requestBlob(path, false);
  }
  const payload = (await res.json().catch(() => ({ message: `请求失败：${res.status}` }))) as { message?: string };
  throw new Error(payload.message || `请求失败：${res.status}`);
}

function mediaURL(path: string, params: Record<string, string | undefined> = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) {
      search.set(key, value);
    }
  }
  search.set('access_token', accessToken);
  const separator = path.includes('?') ? '&' : '?';
  return `${backendBase}${path}${separator}${search.toString()}`;
}

async function probeMediaURL(path: string, params: Record<string, string | undefined> = {}, retry = true): Promise<MediaProbeResult> {
  requireBackendBase();
  const url = mediaURL(path, params);
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Range: 'bytes=0-1'
    },
    credentials: 'include'
  });
  if (retry && (res.status === 401 || res.status === 403) && (await refreshToken())) {
    return probeMediaURL(path, params, false);
  }
  let message = '';
  if (!res.ok) {
    const payload = (await res.clone().json().catch(() => null)) as { message?: string } | null;
    message = payload?.message || res.statusText || `HTTP ${res.status}`;
  }
  await res.body?.cancel().catch(() => undefined);
  return {
    url,
    status: res.status,
    ok: res.ok,
    contentType: res.headers.get('Content-Type') || '',
    contentRange: res.headers.get('Content-Range') || '',
    acceptRanges: res.headers.get('Accept-Ranges') || '',
    contentLength: res.headers.get('Content-Length') || '',
    message
  };
}

export const api = {
  async login(username: string, password: string) {
    const data = await request<LoginData>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    setAccessToken(data.token);
    return data;
  },
  refresh: refreshToken,
  async logout() {
    await rawRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAccessToken('');
  },
  me: () => request<{ user: User }>('/api/v1/users/me'),
  async listCreators(platform: Platform): Promise<CreatorSummary[]> {
    if (platform === 'bilibili') {
      const data = await request<{ ups: BilibiliStoredUP[] }>('/api/v1/admin/bilibili/stored/ups');
      return asArray(data.ups).map(creatorFromBilibili);
    }
    const data = await request<{ creators: YTBStoredCreator[] }>('/api/v1/admin/ytb/stored/creators');
    return asArray(data.creators).map(creatorFromYTB);
  },
  async listVideos(platform: Platform, creatorId: string): Promise<LibraryVideo[]> {
    if (platform === 'bilibili') {
      const data = await request<{ videos: BilibiliSpiderVideo[] }>(
        `/api/v1/admin/bilibili/stored/ups/${encodeURIComponent(creatorId)}/videos`
      );
      return asArray(data.videos).map(videoFromBilibili);
    }
    const data = await request<{ videos: YTBSpiderVideo[] }>(
      `/api/v1/admin/ytb/stored/creators/${encodeURIComponent(creatorId)}/videos`
    );
    return asArray(data.videos).map(videoFromYTB);
  },
  async listVideoProfiles(platform: Platform, videoVid: string): Promise<{ current_profile: string; profiles: VideoProfile[] }> {
    const path =
      platform === 'bilibili'
        ? `/api/v1/admin/bilibili/stored/videos/${encodeURIComponent(videoVid)}/profiles`
        : `/api/v1/admin/ytb/stored/videos/${encodeURIComponent(videoVid)}/profiles`;
    const data = await request<{ current_profile: string; profiles: VideoProfile[] }>(path);
    return {
      current_profile: data.current_profile || '',
      profiles: asArray(data.profiles)
    };
  },
  coverPath(platform: Platform, videoVid: string) {
    return platform === 'bilibili'
      ? `/api/v1/admin/bilibili/stored/videos/${encodeURIComponent(videoVid)}/cover`
      : `/api/v1/admin/ytb/stored/videos/${encodeURIComponent(videoVid)}/cover`;
  },
  async coverBlobURL(platform: Platform, videoVid: string) {
    const blob = await requestBlob(api.coverPath(platform, videoVid));
    return URL.createObjectURL(blob);
  },
  playURL(platform: Platform, videoVid: string, profile?: string) {
    const path =
      platform === 'bilibili'
        ? `/api/v1/admin/bilibili/stored/videos/${encodeURIComponent(videoVid)}/play`
        : `/api/v1/admin/ytb/stored/videos/${encodeURIComponent(videoVid)}/play`;
    return mediaURL(path, { profile });
  },
  hlsPlaylistURL(platform: Platform, videoVid: string, profile: string) {
    const path =
      platform === 'bilibili'
        ? `/api/v1/admin/bilibili/stored/videos/${encodeURIComponent(videoVid)}/hls/${encodeURIComponent(profile)}/playlist.m3u8`
        : `/api/v1/admin/ytb/stored/videos/${encodeURIComponent(videoVid)}/hls/${encodeURIComponent(profile)}/playlist.m3u8`;
    return mediaURL(path);
  },
  playbackURL(platform: Platform, videoVid: string, profile: string, kind: VideoProfileKind) {
    return kind === 'hls' ? api.hlsPlaylistURL(platform, videoVid, profile) : api.playURL(platform, videoVid, profile);
  },
  probePlayURL(platform: Platform, videoVid: string, profile?: string) {
    const path =
      platform === 'bilibili'
        ? `/api/v1/admin/bilibili/stored/videos/${encodeURIComponent(videoVid)}/play`
        : `/api/v1/admin/ytb/stored/videos/${encodeURIComponent(videoVid)}/play`;
    return probeMediaURL(path, { profile });
  },
  probeHlsPlaylistURL(platform: Platform, videoVid: string, profile: string) {
    const path =
      platform === 'bilibili'
        ? `/api/v1/admin/bilibili/stored/videos/${encodeURIComponent(videoVid)}/hls/${encodeURIComponent(profile)}/playlist.m3u8`
        : `/api/v1/admin/ytb/stored/videos/${encodeURIComponent(videoVid)}/hls/${encodeURIComponent(profile)}/playlist.m3u8`;
    return probeMediaURL(path);
  },
  probePlaybackURL(platform: Platform, videoVid: string, profile: string, kind: VideoProfileKind) {
    return kind === 'hls' ? api.probeHlsPlaylistURL(platform, videoVid, profile) : api.probePlayURL(platform, videoVid, profile);
  }
};
