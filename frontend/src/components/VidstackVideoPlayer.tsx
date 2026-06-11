import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material';
import { Check, Gauge, ListVideo, Maximize2, Minimize2, MonitorCog, PictureInPicture, PictureInPicture2, Repeat, Repeat1 } from 'lucide-react';
import { MediaCommunitySkin, MediaOutlet, MediaPlayer } from '@vidstack/react';
import { isHLSProvider } from 'vidstack';
import type { HLSProvider, MediaPlayerElement } from 'vidstack';
import type { CommunitySkinTranslations } from 'vidstack/dist/types/player/skins/community/context';
import 'vidstack/styles/defaults.css';
import 'vidstack/styles/community-skin/video.css';

export type PlaybackMode = 'single' | 'single-loop' | 'playlist';
export type VidstackSourceType = 'file' | 'hls';

export interface VidstackProfileOption {
  value: string;
  label: string;
  detail?: string;
}

export interface VidstackVideoRenderIssue {
  type: 'missing-video-dimensions';
  readyState: number;
  networkState: number;
  currentTime: number;
  duration: number;
  videoWidth: number;
  videoHeight: number;
  paused: boolean;
  ended: boolean;
  muted: boolean;
  volume: number;
}

export interface VidstackPlayerDiagnostic {
  type:
    | 'fullscreen-error'
    | 'pip-error'
    | 'hls-error'
    | 'hls-manifest-normalized'
    | 'hls-manifest-normalize-error'
    | 'hls-seek-state';
  message?: string;
  details: Record<string, unknown>;
}

interface VidstackVideoPlayerProps {
  src: string;
  sourceType: VidstackSourceType;
  title: string;
  videoKey: string;
  loading?: boolean;
  playbackRate: number;
  playbackMode: PlaybackMode;
  selectedProfile: string;
  profileOptions: VidstackProfileOption[];
  onPlaybackRateChange: (rate: number) => void;
  onPlaybackModeChange: (mode: PlaybackMode) => void;
  onProfileChange: (profile: string) => void;
  onLoadedMetadata: () => void;
  onEnded: () => void;
  onError: () => void;
  onCanPlay: () => void;
  onVideoRenderIssue: (issue: VidstackVideoRenderIssue) => void;
  onPipUnavailable: () => void;
  onFullscreenUnavailable: () => void;
  onPlayerDiagnostic: (diagnostic: VidstackPlayerDiagnostic) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const speedOptions = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface RestoreState {
  videoKey: string;
  currentTime: number;
  wasPlaying: boolean;
}

interface NormalizedHlsManifest {
  text: string;
  addedPlaylistType: boolean;
  addedEndList: boolean;
  rewrittenUris: number;
}

interface WebKitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface WebKitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebKitVideoElement extends HTMLVideoElement {
  webkitPresentationMode?: 'picture-in-picture' | 'inline' | 'fullscreen';
  webkitDisplayingFullscreen?: boolean;
  webkitSupportsPresentationMode?: (mode: 'picture-in-picture' | 'inline' | 'fullscreen') => boolean;
  webkitSetPresentationMode?: (mode: 'picture-in-picture' | 'inline' | 'fullscreen') => Promise<void> | void;
  webkitSupportsFullscreen?: boolean;
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
}

function playbackModeLabel(mode: PlaybackMode, t: VidstackVideoPlayerProps['t']) {
  switch (mode) {
    case 'single-loop':
      return t('player.singleLoop');
    case 'playlist':
      return t('player.listMode');
    default:
      return t('player.single');
  }
}

function isPictureInPictureSupported(video: HTMLVideoElement | null) {
  if (!video || typeof document === 'undefined') return false;
  const pipVideo = video as HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> };
  const webkitVideo = video as WebKitVideoElement;
  return Boolean(
    (document.pictureInPictureEnabled && typeof pipVideo.requestPictureInPicture === 'function' && !video.disablePictureInPicture) ||
      (webkitVideo.webkitSupportsPresentationMode?.('picture-in-picture') && webkitVideo.webkitSetPresentationMode)
  );
}

function providerVideo(provider: unknown) {
  const value = provider as { video?: unknown; media?: unknown } | null;
  if (value?.video instanceof HTMLVideoElement) return value.video;
  if (value?.media instanceof HTMLVideoElement) return value.media;
  return null;
}

function queryVideo(player: MediaPlayerElement | null) {
  return player?.querySelector('video') || null;
}

function sourceMatches(video: HTMLVideoElement, src: string) {
  const current = video.currentSrc || video.getAttribute('src') || '';
  return Boolean(src && (current === src || current.includes(src)));
}

function isActiveSource(video: HTMLVideoElement, src: string, sourceType: VidstackSourceType) {
  return sourceType === 'hls' || sourceMatches(video, src);
}

const loadHlsLibrary = () => import('hls.js');

function configureHlsProvider(provider: unknown) {
  if (!isHLSProvider(provider)) return;
  const hlsProvider = provider as HLSProvider;
  hlsProvider.library = loadHlsLibrary;
  hlsProvider.config = {
    lowLatencyMode: false,
    enableWorker: true,
    backBufferLength: 90,
    maxBufferLength: 30,
    maxMaxBufferLength: 600
  };
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return '';
}

function redactAccessToken(value: string) {
  try {
    const url = new URL(value);
    if (url.searchParams.has('access_token')) {
      url.searchParams.set('access_token', '[redacted]');
    }
    return url.toString();
  } catch {
    return value.replace(/access_token=[^&]+/g, 'access_token=[redacted]');
  }
}

function timeRangesToArray(ranges: TimeRanges | null | undefined) {
  const values: Array<{ start: number; end: number }> = [];
  if (!ranges) return values;
  for (let index = 0; index < ranges.length; index += 1) {
    try {
      values.push({ start: ranges.start(index), end: ranges.end(index) });
    } catch {
      break;
    }
  }
  return values;
}

function mediaSnapshot(video: HTMLVideoElement | null) {
  const seekable = timeRangesToArray(video?.seekable);
  const buffered = timeRangesToArray(video?.buffered);
  const seekableStart = seekable[0]?.start ?? 0;
  const seekableEnd = seekable[seekable.length - 1]?.end ?? 0;
  return {
    ready_state: video?.readyState ?? 0,
    network_state: video?.networkState ?? 0,
    current_time: video?.currentTime ?? 0,
    duration: video?.duration ?? 0,
    paused: video?.paused ?? true,
    ended: video?.ended ?? false,
    seeking: video?.seeking ?? false,
    seekable,
    buffered,
    seekable_start: seekableStart,
    seekable_end: seekableEnd,
    seekable_window: Math.max(seekableEnd - seekableStart, 0)
  };
}

function isFullscreenActive(target: HTMLElement | null) {
  if (!target || typeof document === 'undefined') return false;
  const webkitDocument = document as WebKitFullscreenDocument;
  return document.fullscreenElement === target || webkitDocument.webkitFullscreenElement === target;
}

function isFullscreenSupported(target: HTMLElement | null, video: HTMLVideoElement | null) {
  if (!target || typeof document === 'undefined') return false;
  const webkitDocument = document as WebKitFullscreenDocument;
  const webkitTarget = target as WebKitFullscreenElement;
  const webkitVideo = video as WebKitVideoElement | null;
  return Boolean(
    (document.fullscreenEnabled && target.requestFullscreen) ||
      (webkitDocument.webkitFullscreenEnabled && webkitTarget.webkitRequestFullscreen) ||
      (webkitVideo?.webkitSupportsFullscreen && webkitVideo.webkitEnterFullscreen)
  );
}

function isPipActive(video: HTMLVideoElement | null) {
  if (!video || typeof document === 'undefined') return false;
  const webkitVideo = video as WebKitVideoElement;
  return document.pictureInPictureElement === video || webkitVideo.webkitPresentationMode === 'picture-in-picture';
}

function isLikelyUriLine(line: string) {
  const trimmed = line.trim();
  return Boolean(trimmed && !trimmed.startsWith('#'));
}

function resolveManifestUri(value: string, manifestUrl: string) {
  if (!value || value.startsWith('data:') || value.startsWith('blob:')) return value;
  try {
    return new URL(value, manifestUrl).toString();
  } catch {
    return value;
  }
}

function rewriteManifestAttributeUris(line: string, manifestUrl: string) {
  let rewritten = 0;
  const nextLine = line.replace(/URI=(?:"([^"]+)"|([^,]+))/g, (match, quoted: string | undefined, plain: string | undefined) => {
    const original = quoted ?? plain ?? '';
    const resolved = resolveManifestUri(original, manifestUrl);
    if (resolved !== original) rewritten += 1;
    return quoted !== undefined ? `URI="${resolved}"` : `URI=${resolved}`;
  });
  return { line: nextLine, rewritten };
}

function normalizeHlsManifest(text: string, manifestUrl: string): NormalizedHlsManifest {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const hasPlaylistType = lines.some((line) => line.trim().startsWith('#EXT-X-PLAYLIST-TYPE:'));
  const hasEndList = lines.some((line) => line.trim() === '#EXT-X-ENDLIST');
  let insertedPlaylistType = false;
  let rewrittenUris = 0;

  const normalized = lines
    .filter((line, index) => !(index === lines.length - 1 && line === ''))
    .flatMap((line) => {
      const result: string[] = [];
      if (!hasPlaylistType && !insertedPlaylistType && (line.trim().startsWith('#EXT-X-VERSION:') || (line.trim() === '#EXTM3U' && !lines.some((item) => item.trim().startsWith('#EXT-X-VERSION:'))))) {
        result.push(line, '#EXT-X-PLAYLIST-TYPE:VOD');
        insertedPlaylistType = true;
        return result;
      }
      if (isLikelyUriLine(line)) {
        const resolved = resolveManifestUri(line.trim(), manifestUrl);
        if (resolved !== line.trim()) rewrittenUris += 1;
        result.push(resolved);
        return result;
      }
      if (line.includes('URI=')) {
        const rewritten = rewriteManifestAttributeUris(line, manifestUrl);
        rewrittenUris += rewritten.rewritten;
        result.push(rewritten.line);
        return result;
      }
      result.push(line);
      return result;
    });

  if (!hasPlaylistType && !insertedPlaylistType) {
    normalized.splice(1, 0, '#EXT-X-PLAYLIST-TYPE:VOD');
    insertedPlaylistType = true;
  }
  if (!hasEndList) {
    normalized.push('#EXT-X-ENDLIST');
  }

  return {
    text: `${normalized.join('\n')}\n`,
    addedPlaylistType: insertedPlaylistType,
    addedEndList: !hasEndList,
    rewrittenUris
  };
}

function hlsErrorDetails(event: Event, video: HTMLVideoElement | null) {
  const detail = (event as CustomEvent<Record<string, unknown>>).detail || {};
  const response = (detail.response || {}) as Record<string, unknown>;
  const error = detail.error;
  return {
    event_type: event.type,
    fatal: detail.fatal,
    hls_type: detail.type,
    hls_details: detail.details,
    reason: detail.reason,
    error: errorMessage(error),
    response_code: response.code,
    response_text: response.text,
    response_url: typeof response.url === 'string' ? redactAccessToken(response.url) : '',
    media_state: mediaSnapshot(video)
  };
}

export const VidstackVideoPlayer = forwardRef<HTMLVideoElement | null, VidstackVideoPlayerProps>(function VidstackVideoPlayer(
  {
    src,
    sourceType,
    title,
    videoKey,
    loading = false,
    playbackRate,
    playbackMode,
    selectedProfile,
    profileOptions,
    onPlaybackRateChange,
    onPlaybackModeChange,
    onProfileChange,
    onLoadedMetadata,
    onEnded,
    onError,
    onCanPlay,
    onVideoRenderIssue,
    onPipUnavailable,
    onFullscreenUnavailable,
    onPlayerDiagnostic,
    t
  },
  ref
) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<MediaPlayerElement | null>(null);
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null);
  const restoreRef = useRef<RestoreState | null>(null);
  const renderIssueReportedRef = useRef('');
  const seekStateReportedRef = useRef('');
  const onPlaybackRateChangeRef = useRef(onPlaybackRateChange);
  const onLoadedMetadataRef = useRef(onLoadedMetadata);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  const onCanPlayRef = useRef(onCanPlay);
  const onVideoRenderIssueRef = useRef(onVideoRenderIssue);
  const onPlayerDiagnosticRef = useRef(onPlayerDiagnostic);
  const videoKeyRef = useRef(videoKey);
  const srcRef = useRef(src);
  const sourceTypeRef = useRef(sourceType);
  const [nativeVideo, setNativeVideo] = useState<HTMLVideoElement | null>(null);
  const [playableSrc, setPlayableSrc] = useState(src);
  const [sourcePreparing, setSourcePreparing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [pipSupported, setPipSupported] = useState(true);
  const [pipActive, setPipActive] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(true);
  const [fullscreenActive, setFullscreenActive] = useState(false);

  useEffect(() => {
    if (typeof ref === 'function') {
      ref(nativeVideo);
      return () => ref(null);
    }
    if (ref) {
      ref.current = nativeVideo;
      return () => {
        ref.current = null;
      };
    }
    return undefined;
  }, [nativeVideo, ref]);

  useEffect(() => {
    onPlaybackRateChangeRef.current = onPlaybackRateChange;
    onLoadedMetadataRef.current = onLoadedMetadata;
    onEndedRef.current = onEnded;
    onErrorRef.current = onError;
    onCanPlayRef.current = onCanPlay;
    onVideoRenderIssueRef.current = onVideoRenderIssue;
    onPlayerDiagnosticRef.current = onPlayerDiagnostic;
    videoKeyRef.current = videoKey;
    srcRef.current = src;
    sourceTypeRef.current = sourceType;
  }, [onCanPlay, onEnded, onError, onLoadedMetadata, onPlaybackRateChange, onPlayerDiagnostic, onVideoRenderIssue, sourceType, src, videoKey]);

  useEffect(() => {
    let alive = true;
    let objectUrl = '';

    if (!src || sourceType !== 'hls') {
      setPlayableSrc(src);
      setSourcePreparing(false);
      return undefined;
    }

    setPlayableSrc('');
    setSourcePreparing(true);
    fetch(src, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(response.statusText || `HTTP ${response.status}`);
        }
        const manifest = await response.text();
        const normalized = normalizeHlsManifest(manifest, src);
        objectUrl = URL.createObjectURL(new Blob([normalized.text], { type: 'application/vnd.apple.mpegurl' }));
        if (!alive) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setPlayableSrc(objectUrl);
        setSourcePreparing(false);
        onPlayerDiagnosticRef.current({
          type: 'hls-manifest-normalized',
          details: {
            manifest_url: redactAccessToken(src),
            blob_url_created: true,
            original_bytes: manifest.length,
            normalized_bytes: normalized.text.length,
            added_playlist_type_vod: normalized.addedPlaylistType,
            added_endlist: normalized.addedEndList,
            rewritten_uris: normalized.rewrittenUris
          }
        });
      })
      .catch((err) => {
        if (!alive) return;
        setPlayableSrc(src);
        setSourcePreparing(false);
        onPlayerDiagnosticRef.current({
          type: 'hls-manifest-normalize-error',
          message: errorMessage(err),
          details: {
            manifest_url: redactAccessToken(src),
            error: errorMessage(err)
          }
        });
      });

    return () => {
      alive = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [sourceType, src]);

  const mediaSrc = useMemo(
    () => (playableSrc ? { src: playableSrc, type: sourceType === 'hls' ? 'application/vnd.apple.mpegurl' : 'video/mp4' } : []),
    [playableSrc, sourceType]
  );

  const translations = useMemo<CommunitySkinTranslations>(
    () => ({
      Audio: t('player.vidstackAudio'),
      Auto: t('player.vidstackAuto'),
      Captions: t('player.vidstackCaptions'),
      Chapters: t('player.vidstackChapters'),
      Default: t('player.vidstackDefault'),
      Mute: t('player.mediaMute'),
      Normal: t('player.mediaNormal'),
      Off: t('player.vidstackOff'),
      Pause: t('player.mediaPause'),
      Play: t('player.mediaPlay'),
      Speed: t('player.mediaSpeed'),
      Quality: t('player.vidstackQuality'),
      Settings: t('player.mediaSettings'),
      Unmute: t('player.mediaUnmute'),
      'Seek Forward': t('player.vidstackSeekForward'),
      'Seek Backward': t('player.vidstackSeekBackward'),
      'Closed-Captions On': t('player.vidstackCaptionsOn'),
      'Closed-Captions Off': t('player.vidstackCaptionsOff'),
      'Enter Fullscreen': t('player.mediaEnterFullscreen'),
      'Exit Fullscreen': t('player.mediaExitFullscreen'),
      'Enter PiP': t('player.mediaEnterPip'),
      'Exit PiP': t('player.mediaExitPip')
    }),
    [t]
  );

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return undefined;

    const updateVideo = (video: HTMLVideoElement | null) => {
      nativeVideoRef.current = video;
      setNativeVideo(video);
      setPipSupported(isPictureInPictureSupported(video));
      setPipActive(isPipActive(video));
      setFullscreenSupported(isFullscreenSupported(shellRef.current, video));
      setFullscreenActive(isFullscreenActive(shellRef.current));
    };
    const handleProviderSetup = (event: Event) => {
      const provider = (event as CustomEvent<unknown>).detail;
      configureHlsProvider(provider);
      updateVideo(providerVideo(provider) || queryVideo(player));
    };
    const handleProviderChange = (event: Event) => {
      const provider = (event as CustomEvent<unknown>).detail;
      configureHlsProvider(provider);
      updateVideo(provider ? providerVideo(provider) || queryVideo(player) : null);
    };
    const handleHlsProviderError = (event: Event) => {
      const detail = (event as CustomEvent<{ fatal?: boolean }>).detail;
      onPlayerDiagnosticRef.current({
        type: 'hls-error',
        message: event.type,
        details: hlsErrorDetails(event, nativeVideoRef.current)
      });
      if (!detail || detail.fatal !== false) {
        onErrorRef.current();
      }
    };

    updateVideo(queryVideo(player));
    const handleFullscreenChange = () => {
      setFullscreenActive(isFullscreenActive(shellRef.current));
      setFullscreenSupported(isFullscreenSupported(shellRef.current, nativeVideoRef.current));
    };
    const handlePipChange = () => {
      setPipActive(isPipActive(nativeVideoRef.current));
      setPipSupported(isPictureInPictureSupported(nativeVideoRef.current));
    };
    player.addEventListener('provider-setup', handleProviderSetup);
    player.addEventListener('provider-change', handleProviderChange);
    player.addEventListener('hls-unsupported', handleHlsProviderError);
    player.addEventListener('hls-lib-load-error', handleHlsProviderError);
    player.addEventListener('hls-error', handleHlsProviderError);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('enterpictureinpicture', handlePipChange);
    document.addEventListener('leavepictureinpicture', handlePipChange);
    document.addEventListener('webkitpresentationmodechanged', handlePipChange);
    return () => {
      player.removeEventListener('provider-setup', handleProviderSetup);
      player.removeEventListener('provider-change', handleProviderChange);
      player.removeEventListener('hls-unsupported', handleHlsProviderError);
      player.removeEventListener('hls-lib-load-error', handleHlsProviderError);
      player.removeEventListener('hls-error', handleHlsProviderError);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('enterpictureinpicture', handlePipChange);
      document.removeEventListener('leavepictureinpicture', handlePipChange);
      document.removeEventListener('webkitpresentationmodechanged', handlePipChange);
    };
  }, []);

  function reportVideoRenderIssue(video: HTMLVideoElement) {
    const source = video.currentSrc || video.getAttribute('src') || '';
    if (!source || renderIssueReportedRef.current === source) return;
    if (video.currentTime < 1 || video.paused || video.ended) return;
    if (video.videoWidth > 0 && video.videoHeight > 0) return;
    renderIssueReportedRef.current = source;
    onVideoRenderIssueRef.current({
      type: 'missing-video-dimensions',
      readyState: video.readyState,
      networkState: video.networkState,
      currentTime: video.currentTime,
      duration: video.duration,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      paused: video.paused,
      ended: video.ended,
      muted: video.muted,
      volume: video.volume
    });
  }

  function reportHlsSeekState(video: HTMLVideoElement, reason: string) {
    if (sourceTypeRef.current !== 'hls' || nativeVideoRef.current !== video) return;
    const snapshot = mediaSnapshot(video);
    const duration = Number(snapshot.duration);
    const hasDuration = Number.isFinite(duration) && duration > 0;
    const hasSeekableWindow = Number(snapshot.seekable_window) > 0;
    const problem = !hasDuration || !hasSeekableWindow;
    const key = `${srcRef.current}:${reason}:${problem ? 'problem' : 'ok'}:${Math.round(duration || 0)}:${Math.round(Number(snapshot.seekable_window) || 0)}`;
    if (seekStateReportedRef.current === key) return;
    seekStateReportedRef.current = key;
    onPlayerDiagnosticRef.current({
      type: 'hls-seek-state',
      details: {
        reason,
        source_url: redactAccessToken(srcRef.current),
        playable_source_is_blob: playableSrc.startsWith('blob:'),
        has_duration: hasDuration,
        has_seekable_window: hasSeekableWindow,
        likely_seekable: hasDuration && hasSeekableWindow,
        media_state: snapshot
      }
    });
  }

  useEffect(() => {
    const video = nativeVideo;
    if (!video) return undefined;

    const handleRateChange = () => onPlaybackRateChangeRef.current(video.playbackRate);
    const scheduleHlsSeekStateReport = (reason: string) => {
      window.setTimeout(() => reportHlsSeekState(video, reason), 0);
      window.setTimeout(() => reportHlsSeekState(video, `${reason}:delayed`), 1500);
    };
    const handleLoadedMetadataEvent = () => {
      handleLoadedMetadata(video);
      setPipSupported(isPictureInPictureSupported(video));
      setFullscreenSupported(isFullscreenSupported(shellRef.current, video));
      scheduleHlsSeekStateReport('loadedmetadata');
    };
    const handleEnded = () => onEndedRef.current();
    const handleError = () => onErrorRef.current();
    const handleCanPlay = () => {
      onCanPlayRef.current();
      scheduleHlsSeekStateReport('canplay');
    };
    const handleDurationChange = () => scheduleHlsSeekStateReport('durationchange');
    const handleProgress = () => scheduleHlsSeekStateReport('progress');
    const handlePlaybackProgress = () => {
      reportVideoRenderIssue(video);
      if (video.currentTime > 1) reportHlsSeekState(video, 'playback-progress');
    };
    const handlePipChange = () => {
      setPipActive(isPipActive(video));
      setPipSupported(isPictureInPictureSupported(video));
    };

    video.addEventListener('ratechange', handleRateChange);
    video.addEventListener('loadedmetadata', handleLoadedMetadataEvent);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('progress', handleProgress);
    video.addEventListener('playing', handlePlaybackProgress);
    video.addEventListener('timeupdate', handlePlaybackProgress);
    video.addEventListener('enterpictureinpicture', handlePipChange);
    video.addEventListener('leavepictureinpicture', handlePipChange);
    video.addEventListener('webkitpresentationmodechanged', handlePipChange);

    return () => {
      video.removeEventListener('ratechange', handleRateChange);
      video.removeEventListener('loadedmetadata', handleLoadedMetadataEvent);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('progress', handleProgress);
      video.removeEventListener('playing', handlePlaybackProgress);
      video.removeEventListener('timeupdate', handlePlaybackProgress);
      video.removeEventListener('enterpictureinpicture', handlePipChange);
      video.removeEventListener('leavepictureinpicture', handlePipChange);
      video.removeEventListener('webkitpresentationmodechanged', handlePipChange);
    };
  }, [nativeVideo, playableSrc]);

  useEffect(() => {
    restoreRef.current = null;
    setProfileOpen(false);
    setModeOpen(false);
    setSpeedOpen(false);
  }, [videoKey]);

  useEffect(() => {
    const video = nativeVideo;
    renderIssueReportedRef.current = '';
    if (!playableSrc) {
      void video?.pause();
      return undefined;
    }

    const playTimer = window.setTimeout(() => {
      const playTarget = video || playerRef.current;
      const playResult = playTarget?.play();
      if (playResult instanceof Promise) {
        void playResult.catch((err) => {
          const name = err instanceof DOMException ? err.name : '';
          if (name !== 'NotAllowedError' && name !== 'AbortError') {
            onErrorRef.current();
          }
        });
      }
    }, 0);

    const loadTimer = window.setTimeout(() => {
      const currentVideo = nativeVideoRef.current;
      if (!currentVideo || (isActiveSource(currentVideo, playableSrc, sourceType) && currentVideo.readyState === 0)) {
        onErrorRef.current();
      }
    }, 8000);

    const renderTimers = [3000, 6000, 9000].map((delay) =>
      window.setTimeout(() => {
        const currentVideo = nativeVideoRef.current;
        if (currentVideo && isActiveSource(currentVideo, playableSrc, sourceType)) {
          reportVideoRenderIssue(currentVideo);
        }
      }, delay)
    );

    return () => {
      window.clearTimeout(playTimer);
      window.clearTimeout(loadTimer);
      renderTimers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [nativeVideo, playableSrc, sourceType, title]);

  useEffect(() => {
    const player = playerRef.current;
    if (player && player.playbackRate !== playbackRate) {
      player.playbackRate = playbackRate;
    }
    if (nativeVideo && nativeVideo.playbackRate !== playbackRate) {
      nativeVideo.playbackRate = playbackRate;
    }
  }, [nativeVideo, playbackRate]);

  function rememberPlaybackPosition() {
    const video = nativeVideoRef.current;
    restoreRef.current = {
      videoKey,
      currentTime: video?.currentTime ?? 0,
      wasPlaying: Boolean(video && !video.paused && !video.ended)
    };
  }

  function selectProfile(profile: string) {
    if (profile === selectedProfile) {
      setProfileOpen(false);
      return;
    }
    rememberPlaybackPosition();
    setProfileOpen(false);
    onProfileChange(profile);
  }

  function selectPlaybackRate(rate: number) {
    setSpeedOpen(false);
    onPlaybackRateChange(rate);
  }

  async function toggleFullscreen() {
    const shell = shellRef.current;
    const video = nativeVideoRef.current;
    const player = playerRef.current;
    const webkitDocument = document as WebKitFullscreenDocument;
    const webkitShell = shell as WebKitFullscreenElement | null;
    const webkitVideo = video as WebKitVideoElement | null;

    try {
      if (fullscreenActive || isFullscreenActive(shell) || Boolean(webkitVideo?.webkitDisplayingFullscreen)) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (webkitDocument.webkitExitFullscreen) {
          await webkitDocument.webkitExitFullscreen();
        } else if (player) {
          await player.exitFullscreen('provider');
        } else if (webkitVideo?.webkitExitFullscreen) {
          webkitVideo.webkitExitFullscreen();
        }
        setFullscreenActive(false);
        return;
      }

      if (shell && document.fullscreenEnabled && shell.requestFullscreen) {
        await shell.requestFullscreen();
        setFullscreenActive(true);
        return;
      }
      if (webkitDocument.webkitFullscreenEnabled && webkitShell?.webkitRequestFullscreen) {
        await webkitShell.webkitRequestFullscreen();
        setFullscreenActive(true);
        return;
      }
      if (player) {
        await player.enterFullscreen('provider');
        setFullscreenActive(true);
        return;
      }
      if (webkitVideo?.webkitSupportsFullscreen && webkitVideo.webkitEnterFullscreen) {
        webkitVideo.webkitEnterFullscreen();
        setFullscreenActive(true);
        return;
      }

      throw new Error('Fullscreen API is not supported');
    } catch (err) {
      setFullscreenSupported(false);
      onFullscreenUnavailable();
      onPlayerDiagnosticRef.current({
        type: 'fullscreen-error',
        message: errorMessage(err),
        details: {
          error: errorMessage(err),
          document_fullscreen_enabled: document.fullscreenEnabled,
          has_document_fullscreen_element: Boolean(document.fullscreenElement),
          has_shell_request_fullscreen: Boolean(shell?.requestFullscreen),
          webkit_fullscreen_enabled: Boolean(webkitDocument.webkitFullscreenEnabled),
          has_webkit_shell_request_fullscreen: Boolean(webkitShell?.webkitRequestFullscreen),
          video_webkit_supports_fullscreen: Boolean(webkitVideo?.webkitSupportsFullscreen),
          has_player: Boolean(player),
          media_state: mediaSnapshot(video)
        }
      });
    }
  }

  async function togglePictureInPicture() {
    const video = nativeVideoRef.current;
    const player = playerRef.current;
    const webkitVideo = video as WebKitVideoElement | null;
    const pipDocument = document as Document & { exitPictureInPicture?: () => Promise<void> };

    try {
      if (!video) throw new Error('Video element is not ready');
      if (document.pictureInPictureElement === video) {
        await pipDocument.exitPictureInPicture?.();
        setPipActive(false);
        return;
      }
      if (webkitVideo?.webkitPresentationMode === 'picture-in-picture') {
        await webkitVideo.webkitSetPresentationMode?.('inline');
        setPipActive(false);
        return;
      }

      const pipVideo = video as HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> };
      if (document.pictureInPictureEnabled && pipVideo.requestPictureInPicture && !video.disablePictureInPicture) {
        await pipVideo.requestPictureInPicture();
        setPipActive(true);
        return;
      }
      if (webkitVideo?.webkitSupportsPresentationMode?.('picture-in-picture') && webkitVideo.webkitSetPresentationMode) {
        await webkitVideo.webkitSetPresentationMode('picture-in-picture');
        setPipActive(true);
        return;
      }
      if (player) {
        await player.enterPictureInPicture();
        setPipActive(true);
        return;
      }

      throw new Error('Picture-in-picture API is not supported');
    } catch (err) {
      setPipSupported(false);
      onPipUnavailable();
      onPlayerDiagnosticRef.current({
        type: 'pip-error',
        message: errorMessage(err),
        details: {
          error: errorMessage(err),
          document_picture_in_picture_enabled: document.pictureInPictureEnabled,
          has_document_picture_in_picture_element: Boolean(document.pictureInPictureElement),
          has_video_request_picture_in_picture: Boolean((video as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> }) | null)?.requestPictureInPicture),
          video_disable_picture_in_picture: Boolean(video?.disablePictureInPicture),
          video_webkit_presentation_mode: webkitVideo?.webkitPresentationMode || '',
          video_webkit_supports_picture_in_picture: Boolean(webkitVideo?.webkitSupportsPresentationMode?.('picture-in-picture')),
          has_player: Boolean(player),
          media_state: mediaSnapshot(video)
        }
      });
    }
  }

  function handleLoadedMetadata(video: HTMLVideoElement) {
    const restore = restoreRef.current;
    if (restore?.videoKey === videoKeyRef.current) {
      const targetTime = Number.isFinite(video.duration) ? Math.min(restore.currentTime, Math.max(video.duration - 0.25, 0)) : restore.currentTime;
      if (targetTime > 0) {
        try {
          video.currentTime = targetTime;
        } catch {
          // Some media streams do not allow seeking before they can play.
        }
      }
      if (restore.wasPlaying) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
      restoreRef.current = null;
    }
    onLoadedMetadataRef.current();
  }

  const selectedProfileLabel = profileOptions.find((option) => option.value === selectedProfile)?.label || selectedProfile || t('player.profile');
  const menuSx = {
    position: 'absolute',
    top: 52,
    right: 12,
    zIndex: 30,
    width: 320,
    maxWidth: 'calc(100% - 24px)',
    maxHeight: 300,
    overflow: 'auto',
    p: 0.5,
    borderRadius: '6px',
    bgcolor: 'rgba(9, 13, 12, 0.94)',
    color: '#fff',
    border: '1px solid rgba(255,255,255,0.14)',
    boxShadow: '0 18px 44px rgba(0,0,0,0.42)',
    backdropFilter: 'blur(12px)'
  } as const;
  const menuItemSx = {
    all: 'unset',
    width: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    gap: 1,
    px: 1,
    py: 0.8,
    borderRadius: '5px',
    cursor: 'pointer',
    color: '#fff',
    '&:hover': {
      bgcolor: 'rgba(255,255,255,0.1)'
    }
  } as const;
  const controlButtonSx = {
    bgcolor: 'rgba(5,8,7,.72)',
    color: '#fff',
    '&:hover': { bgcolor: 'rgba(5,8,7,.88)' }
  } as const;

  return (
    <Box
      ref={shellRef}
      className="sakura-vidstack-shell"
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 0,
        display: 'grid',
        overflow: 'hidden',
        bgcolor: '#050807',
        '--video-brand': (theme) => theme.palette.primary.main,
        '--video-border-radius': '0px',
        '--video-border': '0',
        '--video-bg': '#050807',
        '--media-outlet-bg-color': '#050807',
        '& media-player': {
          width: '100%',
          height: '100%',
          minHeight: 0,
          display: 'block'
        },
        '& media-outlet': {
          width: '100%',
          height: '100%',
          display: 'block'
        },
        '& media-outlet video': {
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          background: '#050807'
        },
        '& media-community-skin [part="settings-menu"]': {
          display: 'none'
        },
        '& media-community-skin media-pip-button, & media-community-skin media-fullscreen-button': {
          display: 'none'
        }
      }}
    >
      <MediaPlayer
        ref={playerRef}
        src={mediaSrc}
        title={title}
        viewType="video"
        streamType="on-demand"
        load="eager"
        preload="metadata"
        playsinline
        preferNativeHLS={false}
        autoplay={Boolean(playableSrc)}
        playbackRate={playbackRate}
        controls={false}
      >
        <MediaOutlet />
        <MediaCommunitySkin translations={translations} />
      </MediaPlayer>
      {loading || sourcePreparing ? (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 40,
            display: 'grid',
            placeItems: 'center',
            gap: 1.25,
            color: 'grey.400',
            bgcolor: '#050807'
          }}
        >
          <CircularProgress size={28} color="inherit" />
          <Typography variant="body2">{t('player.profileLoading')}</Typography>
        </Box>
      ) : null}
      <Box
        className="sakura-vidstack-inline-controls"
        sx={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 30,
          display: loading || sourcePreparing ? 'none' : 'flex',
          alignItems: 'center',
          gap: 0.75
        }}
      >
        <Button
          size="small"
          variant="contained"
          startIcon={<MonitorCog size={15} />}
          onClick={() => {
            setProfileOpen((open) => !open);
            setModeOpen(false);
            setSpeedOpen(false);
          }}
          disabled={!profileOptions.length}
          sx={controlButtonSx}
        >
          {selectedProfileLabel}
        </Button>
        <Button
          size="small"
          variant="contained"
          startIcon={<Gauge size={15} />}
          onClick={() => {
            setSpeedOpen((open) => !open);
            setProfileOpen(false);
            setModeOpen(false);
          }}
          sx={controlButtonSx}
        >
          {playbackRate}x
        </Button>
        <Button
          size="small"
          variant="contained"
          startIcon={playbackMode === 'single-loop' ? <Repeat1 size={15} /> : playbackMode === 'playlist' ? <ListVideo size={15} /> : <Repeat size={15} />}
          onClick={() => {
            setModeOpen((open) => !open);
            setProfileOpen(false);
            setSpeedOpen(false);
          }}
          sx={controlButtonSx}
        >
          {playbackModeLabel(playbackMode, t)}
        </Button>
        <Tooltip title={fullscreenSupported ? (fullscreenActive ? t('player.mediaExitFullscreen') : t('player.mediaEnterFullscreen')) : t('player.fullscreenUnsupported')}>
          <IconButton
            size="small"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreenActive ? t('player.mediaExitFullscreen') : t('player.mediaEnterFullscreen')}
            sx={controlButtonSx}
          >
            {fullscreenActive ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </IconButton>
        </Tooltip>
        <Tooltip title={pipSupported ? (pipActive ? t('player.mediaExitPip') : t('player.mediaEnterPip')) : t('player.pipUnsupported')}>
          <IconButton
            size="small"
            onClick={() => void togglePictureInPicture()}
            aria-label={pipActive ? t('player.mediaExitPip') : t('player.mediaEnterPip')}
            sx={controlButtonSx}
          >
            {pipActive ? <PictureInPicture2 size={17} /> : <PictureInPicture size={17} />}
          </IconButton>
        </Tooltip>
      </Box>
      {profileOpen ? (
        <Box sx={menuSx} role="menu" aria-label={t('player.profile')}>
          {profileOptions.map((option) => (
            <Box key={option.value} component="button" type="button" role="menuitem" onClick={() => selectProfile(option.value)} sx={menuItemSx}>
              {option.value === selectedProfile ? <Check size={16} /> : <MonitorCog size={16} />}
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ color: '#fff', fontWeight: option.value === selectedProfile ? 700 : 500 }} noWrap>
                  {option.label}
                </Typography>
                {option.detail ? (
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)' }} noWrap>
                    {option.detail}
                  </Typography>
                ) : null}
              </Box>
            </Box>
          ))}
        </Box>
      ) : null}
      {speedOpen ? (
        <Box sx={{ ...menuSx, width: 190 }} role="menu" aria-label={t('player.mediaSpeed')}>
          {speedOptions.map((rate) => (
            <Box key={rate} component="button" type="button" role="menuitem" onClick={() => selectPlaybackRate(rate)} sx={menuItemSx}>
              {rate === playbackRate ? <Check size={16} /> : <Gauge size={16} />}
              <Typography variant="body2" sx={{ color: '#fff', fontWeight: rate === playbackRate ? 700 : 500 }}>
                {rate === 1 ? t('player.mediaNormal') : `${rate}x`}
              </Typography>
            </Box>
          ))}
        </Box>
      ) : null}
      {modeOpen ? (
        <Box sx={menuSx} role="menu" aria-label={t('player.playbackMode')}>
          {(['single', 'single-loop', 'playlist'] as PlaybackMode[]).map((mode) => (
            <Box
              key={mode}
              component="button"
              type="button"
              role="menuitem"
              onClick={() => {
                setModeOpen(false);
                onPlaybackModeChange(mode);
              }}
              sx={menuItemSx}
            >
              {mode === playbackMode ? <Check size={16} /> : mode === 'single-loop' ? <Repeat1 size={16} /> : mode === 'playlist' ? <ListVideo size={16} /> : <Repeat size={16} />}
              <Typography variant="body2" sx={{ color: '#fff', fontWeight: mode === playbackMode ? 700 : 500 }}>
                {playbackModeLabel(mode, t)}
              </Typography>
            </Box>
          ))}
        </Box>
      ) : null}
    </Box>
  );
});
