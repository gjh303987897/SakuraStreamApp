import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material';
import { Check, Gauge, ListVideo, MonitorCog, PictureInPicture, Repeat, Repeat1 } from 'lucide-react';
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
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const speedOptions = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface RestoreState {
  videoKey: string;
  currentTime: number;
  wasPlaying: boolean;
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
  return Boolean(document.pictureInPictureEnabled && pipVideo.requestPictureInPicture);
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
    t
  },
  ref
) {
  const playerRef = useRef<MediaPlayerElement | null>(null);
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null);
  const restoreRef = useRef<RestoreState | null>(null);
  const renderIssueReportedRef = useRef('');
  const onPlaybackRateChangeRef = useRef(onPlaybackRateChange);
  const onLoadedMetadataRef = useRef(onLoadedMetadata);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  const onCanPlayRef = useRef(onCanPlay);
  const onVideoRenderIssueRef = useRef(onVideoRenderIssue);
  const videoKeyRef = useRef(videoKey);
  const [nativeVideo, setNativeVideo] = useState<HTMLVideoElement | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [pipSupported, setPipSupported] = useState(true);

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
    videoKeyRef.current = videoKey;
  }, [onCanPlay, onEnded, onError, onLoadedMetadata, onPlaybackRateChange, onVideoRenderIssue, videoKey]);

  const mediaSrc = useMemo(
    () => (src ? { src, type: sourceType === 'hls' ? 'application/vnd.apple.mpegurl' : 'video/mp4' } : []),
    [sourceType, src]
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
      if (!detail || detail.fatal !== false) {
        onErrorRef.current();
      }
    };

    updateVideo(queryVideo(player));
    player.addEventListener('provider-setup', handleProviderSetup);
    player.addEventListener('provider-change', handleProviderChange);
    player.addEventListener('hls-unsupported', handleHlsProviderError);
    player.addEventListener('hls-lib-load-error', handleHlsProviderError);
    player.addEventListener('hls-error', handleHlsProviderError);
    return () => {
      player.removeEventListener('provider-setup', handleProviderSetup);
      player.removeEventListener('provider-change', handleProviderChange);
      player.removeEventListener('hls-unsupported', handleHlsProviderError);
      player.removeEventListener('hls-lib-load-error', handleHlsProviderError);
      player.removeEventListener('hls-error', handleHlsProviderError);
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

  useEffect(() => {
    const video = nativeVideo;
    if (!video) return undefined;

    const handleRateChange = () => onPlaybackRateChangeRef.current(video.playbackRate);
    const handleLoadedMetadataEvent = () => handleLoadedMetadata(video);
    const handleEnded = () => onEndedRef.current();
    const handleError = () => onErrorRef.current();
    const handleCanPlay = () => onCanPlayRef.current();
    const handlePlaybackProgress = () => reportVideoRenderIssue(video);

    video.addEventListener('ratechange', handleRateChange);
    video.addEventListener('loadedmetadata', handleLoadedMetadataEvent);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('playing', handlePlaybackProgress);
    video.addEventListener('timeupdate', handlePlaybackProgress);

    return () => {
      video.removeEventListener('ratechange', handleRateChange);
      video.removeEventListener('loadedmetadata', handleLoadedMetadataEvent);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('playing', handlePlaybackProgress);
      video.removeEventListener('timeupdate', handlePlaybackProgress);
    };
  }, [nativeVideo]);

  useEffect(() => {
    restoreRef.current = null;
    setProfileOpen(false);
    setModeOpen(false);
    setSpeedOpen(false);
  }, [videoKey]);

  useEffect(() => {
    const video = nativeVideo;
    renderIssueReportedRef.current = '';
    if (!src) {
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
      if (!currentVideo || (isActiveSource(currentVideo, src, sourceType) && currentVideo.readyState === 0)) {
        onErrorRef.current();
      }
    }, 8000);

    const renderTimers = [3000, 6000, 9000].map((delay) =>
      window.setTimeout(() => {
        const currentVideo = nativeVideoRef.current;
        if (currentVideo && isActiveSource(currentVideo, src, sourceType)) {
          reportVideoRenderIssue(currentVideo);
        }
      }, delay)
    );

    return () => {
      window.clearTimeout(playTimer);
      window.clearTimeout(loadTimer);
      renderTimers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [nativeVideo, sourceType, src, title]);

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

  return (
    <Box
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
        preferNativeHLS
        autoplay={Boolean(src)}
        playbackRate={playbackRate}
        controls={false}
      >
        <MediaOutlet />
        <MediaCommunitySkin translations={translations} />
      </MediaPlayer>
      {loading ? (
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
          display: loading ? 'none' : 'flex',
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
          sx={{ bgcolor: 'rgba(5,8,7,.72)', color: '#fff', '&:hover': { bgcolor: 'rgba(5,8,7,.88)' } }}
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
          sx={{ bgcolor: 'rgba(5,8,7,.72)', color: '#fff', '&:hover': { bgcolor: 'rgba(5,8,7,.88)' } }}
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
          sx={{ bgcolor: 'rgba(5,8,7,.72)', color: '#fff', '&:hover': { bgcolor: 'rgba(5,8,7,.88)' } }}
        >
          {playbackModeLabel(playbackMode, t)}
        </Button>
        {!pipSupported ? (
          <Tooltip title={t('player.pipUnsupported')}>
            <IconButton
              size="small"
              onClick={onPipUnavailable}
              aria-label={t('player.mediaEnterPip')}
              sx={{ bgcolor: 'rgba(5,8,7,.72)', color: '#fff', '&:hover': { bgcolor: 'rgba(5,8,7,.88)' } }}
            >
              <PictureInPicture size={17} />
            </IconButton>
          </Tooltip>
        ) : null}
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
