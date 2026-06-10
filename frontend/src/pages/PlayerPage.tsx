import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import { ArrowLeft, ListPlus, Repeat1, SkipForward } from 'lucide-react';
import type { LibraryVideo, PlaybackSource, Platform, VideoProfile, VideoRef } from '../types';
import {
  platformLabel,
  videoFromHistoryItem,
  videoFromPlaylistItem,
  videoRefFromLibraryVideo
} from '../types';
import { api } from '../lib/api';
import { localApi } from '../lib/local';
import { asArray } from '../lib/collection';
import { visibleVideos } from '../lib/privacy';
import { formatDate } from '../lib/format';
import { fallbackPlaybackProfileForVideo, selectPlaybackProfile } from '../lib/playbackProfiles';
import { useAsync } from '../hooks/useAsync';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { CoverImage } from '../components/CoverImage';
import { AddToPlaylistDialog } from '../components/AddToPlaylistDialog';
import { FavoriteButton } from '../components/FavoriteButton';
import { useI18n } from '../i18n/I18nContext';
import { listItemMotionSx, pageEnterSx } from '../lib/motion';

type PlaybackMode = 'single' | 'single-loop' | 'playlist';

interface PlaybackContext {
  title: string;
  source: PlaybackSource;
  videos: LibraryVideo[];
  privacy: boolean;
}

interface MediaErrorState {
  message: string;
}

interface ProfileState {
  videoKey: string;
  loading: boolean;
  error: string;
  notice: string;
  current: string;
  selected: string;
  profiles: VideoProfile[];
}

function isPlatform(value: string | undefined): value is Platform {
  return value === 'bilibili' || value === 'ytb';
}

function dedupeVideos(videos: LibraryVideo[] | null | undefined) {
  const seen = new Set<string>();
  return asArray(videos).filter((video) => {
    const key = `${video.platform}:${video.vid}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return Boolean(video.vid);
  });
}

function mediaErrorKey(code: number) {
  switch (code) {
    case 1:
      return 'player.mediaErrorNetwork';
    case 2:
      return 'player.mediaErrorNetwork';
    case 3:
      return 'player.mediaErrorDecode';
    case 4:
      return 'player.mediaErrorUnsupported';
    default:
      return 'player.mediaErrorUnknown';
  }
}

function redactURL(value: string) {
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

function formatBitrate(value: number) {
  if (!value) return '-';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} Mbps`;
  if (value >= 1000) return `${Math.round(value / 1000)} Kbps`;
  return `${value} bps`;
}

function profileDisplayName(profile: string, t: (key: string, vars?: Record<string, string | number>) => string, fallbackLabel = '') {
  switch (profile) {
    case 'h265-mp4':
      return t('player.profileH265');
    case 'h264-mp4':
      return t('player.profileH264');
    case 'original':
      return t('player.profileOriginal');
    default:
      return fallbackLabel || profile || t('player.profile');
  }
}

function profileLabel(profile: VideoProfile, currentProfile: string, t: (key: string, vars?: Record<string, string | number>) => string) {
  const base = profileDisplayName(profile.profile, t, profile.label);
  const resolution = profile.width && profile.height ? `${profile.width}x${profile.height}` : '-';
  const codec = [profile.video_codec, profile.audio_codec].filter(Boolean).join('/') || '-';
  const meta = t('player.profileMeta', { codec, resolution, bitrate: formatBitrate(profile.bit_rate) });
  return `${base}${profile.profile === currentProfile ? ` (${t('player.profileCurrent')})` : ''} · ${meta}`;
}

async function loadPrivacyVideos() {
  const rules = asArray(await localApi.listPrivacyRules());
  const videos: LibraryVideo[] = [];
  for (const rule of rules) {
    if (rule.type === 'creator') {
      const creatorVideos = await api.listVideos(rule.platform, rule.creator_id);
      videos.push(...asArray(creatorVideos).filter((video) => video.storage_status === 'stored'));
    } else if (rule.video_vid) {
      videos.push({
        platform: rule.platform,
        vid: rule.video_vid,
        platform_vid: rule.platform_vid,
        creator_id: rule.creator_id,
        creator_name: rule.creator_name,
        title: rule.title,
        description: '',
        upload_time: '',
        download_time: '',
        storage_status: 'stored'
      });
    }
  }
  return dedupeVideos(videos);
}

export function PlayerPage({ source }: { source: PlaybackSource }) {
  const params = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [selectedVideoId, setSelectedVideoId] = useState('');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [mode, setMode] = useState<PlaybackMode>('playlist');
  const [message, setMessage] = useState('');
  const [playlistVideo, setPlaylistVideo] = useState<VideoRef | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [mediaError, setMediaError] = useState<MediaErrorState | null>(null);
  const [profileState, setProfileState] = useState<ProfileState>({
    videoKey: '',
    loading: false,
    error: '',
    notice: '',
    current: '',
    selected: '',
    profiles: []
  });

  const routeVideoId = params.videoId || '';

  const { data, loading, error, reload } = useAsync<PlaybackContext>(async () => {
    if (source === 'library') {
      const platform = isPlatform(params.platform) ? params.platform : 'bilibili';
      const creatorId = decodeURIComponent(params.creatorId || '');
      const [videos, privacyRules] = await Promise.all([api.listVideos(platform, creatorId), localApi.listPrivacyRules()]);
      return {
        title: `${platformLabel(platform)} · ${creatorId}`,
        source,
        videos: visibleVideos(videos, privacyRules).filter((video) => video.storage_status === 'stored'),
        privacy: false
      };
    }
    if (source === 'playlist') {
      const playlistId = Number(params.playlistId || 0);
      const [playlists, items] = await Promise.all([localApi.listPlaylists(), localApi.listPlaylistItems(playlistId)]);
      const playlist = asArray(playlists).find((item) => item.id === playlistId);
      return {
        title: playlist?.name || t('playlists.title'),
        source,
        videos: asArray(items).map(videoFromPlaylistItem),
        privacy: false
      };
    }
    if (source === 'favorites') {
      const playlist = await localApi.getFavoritesPlaylist();
      const items = await localApi.listPlaylistItems(playlist.id);
      return {
        title: t('favorites.title'),
        source,
        videos: asArray(items).map(videoFromPlaylistItem),
        privacy: false
      };
    }
    if (source === 'history') {
      const items = await localApi.listHistory();
      return {
        title: t('history.title'),
        source,
        videos: asArray(items).map(videoFromHistoryItem),
        privacy: false
      };
    }
    return {
      title: t('privacy.title'),
      source,
      videos: await loadPrivacyVideos(),
      privacy: true
    };
  }, [source, params.platform, params.creatorId, params.playlistId, t]);

  const playlistVideos = useMemo(() => asArray(data?.videos), [data?.videos]);

  const currentVideo = useMemo(() => {
    return (
      playlistVideos.find((video) => video.vid === selectedVideoId) ||
      playlistVideos.find((video) => video.vid === routeVideoId) ||
      playlistVideos[0] ||
      null
    );
  }, [playlistVideos, routeVideoId, selectedVideoId]);

  const currentIndex = useMemo(() => {
    if (!currentVideo) return -1;
    return playlistVideos.findIndex((video) => video.vid === currentVideo.vid && video.platform === currentVideo.platform);
  }, [currentVideo, playlistVideos]);

  const currentVideoKey = currentVideo ? `${currentVideo.platform}:${currentVideo.vid}` : '';
  const selectedProfile = currentVideo
    ? profileState.videoKey === currentVideoKey && profileState.selected
      ? profileState.selected
      : fallbackPlaybackProfileForVideo(currentVideo)
    : '';
  const profileOptions = profileState.videoKey === currentVideoKey ? profileState.profiles : [];
  const selectedProfileMissing = Boolean(selectedProfile && !profileOptions.some((profile) => profile.profile === selectedProfile));

  useEffect(() => {
    if (routeVideoId) {
      setSelectedVideoId(routeVideoId);
    }
  }, [routeVideoId]);

  useEffect(() => {
    setMessage('');
    setMediaError(null);
  }, [source, routeVideoId]);

  useEffect(() => {
    let alive = true;
    async function loadProfiles(video: LibraryVideo) {
      const videoKey = `${video.platform}:${video.vid}`;
      const fallbackProfile = fallbackPlaybackProfileForVideo(video);
      setProfileState({
        videoKey,
        loading: true,
        error: '',
        notice: '',
        current: video.current_video_profile || '',
        selected: fallbackProfile,
        profiles: []
      });
      try {
        const data = await api.listVideoProfiles(video.platform, video.vid);
        if (!alive) return;
        const profiles = asArray(data.profiles);
        const current = data.current_profile || video.current_video_profile || '';
        const selection = selectPlaybackProfile(profiles, current);
        setProfileState({
          videoKey,
          loading: false,
          error: '',
          notice: selection.fallback
            ? t('player.profileFallback', {
                requested: profileDisplayName(selection.requestedProfile, t),
                selected: profileDisplayName(selection.profile, t)
              })
            : '',
          current,
          selected: selection.profile,
          profiles
        });
      } catch (err) {
        if (!alive) return;
        setProfileState({
          videoKey,
          loading: false,
          error: err instanceof Error ? err.message : t('player.profileLoadFailed'),
          notice: '',
          current: video.current_video_profile || '',
          selected: fallbackProfile,
          profiles: []
        });
      }
    }
    if (currentVideo?.storage_status === 'stored') {
      void loadProfiles(currentVideo);
    } else {
      setProfileState({ videoKey: '', loading: false, error: '', notice: '', current: '', selected: '', profiles: [] });
    }
    return () => {
      alive = false;
    };
  }, [currentVideo, t]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, currentVideo, selectedProfile]);

  useEffect(() => {
    let timer: number | undefined;
    if (currentVideo && !data?.privacy) {
      const ref = videoRef.current;
      const record = () => {
        const position = ref?.currentTime ?? 0;
        void localApi.updateHistoryPosition(videoRefFromLibraryVideo(currentVideo, api.coverPath(currentVideo.platform, currentVideo.vid)), position);
      };
      timer = window.setInterval(record, 15000);
    }
    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [currentVideo, data?.privacy]);

  useEffect(() => {
    if (!currentVideo) return;
    void localApi.isFavorite(currentVideo.platform, currentVideo.vid).then(setFavorite).catch(() => setFavorite(false));
  }, [currentVideo]);

  async function onLoadedMetadata() {
    if (!currentVideo || data?.privacy) return;
    await localApi.recordHistory(videoRefFromLibraryVideo(currentVideo, api.coverPath(currentVideo.platform, currentVideo.vid)), videoRef.current?.currentTime ?? 0).catch(() => undefined);
  }

  function playNext() {
    if (!data || currentIndex < 0) return;
    const next = playlistVideos[currentIndex + 1];
    if (next) {
      setSelectedVideoId(next.vid);
      return;
    }
    setMessage(t('player.atEnd'));
  }

  function onEnded() {
    const element = videoRef.current;
    if (!element) return;
    if (mode === 'single-loop') {
      element.currentTime = 0;
      void element.play();
      return;
    }
    if (mode === 'playlist') {
      const next = playlistVideos[currentIndex + 1];
      if (next) {
        setSelectedVideoId(next.vid);
      }
    }
  }

  async function toggleFavorite() {
    if (!currentVideo) return favorite;
    return localApi.toggleFavorite(videoRefFromLibraryVideo(currentVideo, api.coverPath(currentVideo.platform, currentVideo.vid)));
  }

  async function handleMediaError() {
    if (!currentVideo) return;
    const element = videoRef.current;
    const nativeError = element?.error;
    const code = nativeError?.code ?? 0;
    const messageText = t('player.mediaErrorSimple');
    setMediaError({ message: messageText });

    let probe = null;
    let probeError = '';
    try {
      probe = await api.probePlayURL(currentVideo.platform, currentVideo.vid, selectedProfile);
    } catch (err) {
      probeError = err instanceof Error ? err.message : t('player.probeFailed');
    }

    await localApi
      .addErrorLog({
        source: 'player',
        level: 'error',
        message: messageText,
        platform: currentVideo.platform,
        video_vid: currentVideo.vid,
        profile: selectedProfile,
        details_json: JSON.stringify({
          type: 'media-error',
          media_error_code: code,
          media_error_key: mediaErrorKey(code),
          media_error_message: nativeError?.message || '',
          platform: currentVideo.platform,
          video_vid: currentVideo.vid,
          title: currentVideo.title,
          storage_status: currentVideo.storage_status,
          profile: selectedProfile,
          playback_url: redactURL(playUrl),
          probe: probe
            ? {
                url: redactURL(probe.url),
                status: probe.status,
                ok: probe.ok,
                content_type: probe.contentType,
                content_range: probe.contentRange,
                accept_ranges: probe.acceptRanges,
                content_length: probe.contentLength,
                message: probe.message
              }
            : null,
          probe_error: probeError
        })
      })
      .catch(() => undefined);
  }

  if (loading) return <LoadingView labelKey="player.loading" />;
  if (error) return <ErrorView message={error} onRetry={() => void reload()} />;
  if (!currentVideo || !playlistVideos.length) return <EmptyView title={t('player.emptyTitle')} />;

  const profileReady = profileState.videoKey === currentVideoKey && !profileState.loading && Boolean(selectedProfile);
  const playUrl = profileReady ? api.playURL(currentVideo.platform, currentVideo.vid, selectedProfile) : '';

  return (
    <Box sx={{ p: 2.5, display: 'grid', gap: 2, height: 'calc(100vh - 58px)', ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Button startIcon={<ArrowLeft size={17} />} onClick={() => navigate(-1)}>
          {t('common.back')}
        </Button>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" noWrap>
            {currentVideo.title}
          </Typography>
          <Typography color="text.secondary" noWrap>
            {data?.title ?? ''} · {formatDate(currentVideo.upload_time)}
          </Typography>
        </Box>
        <Select size="small" value={playbackRate} onChange={(event) => setPlaybackRate(Number(event.target.value))} sx={{ width: 112 }}>
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
            <MenuItem key={rate} value={rate}>
              {rate}x
            </MenuItem>
          ))}
        </Select>
        <Select
          size="small"
          value={selectedProfile}
          displayEmpty
          disabled={profileState.loading || profileOptions.length === 0}
          onChange={(event) => {
            setMediaError(null);
            setProfileState((prev) => ({ ...prev, videoKey: currentVideoKey, notice: '', selected: String(event.target.value) }));
          }}
          sx={{ minWidth: 220, maxWidth: 300 }}
        >
          <MenuItem value="">
            {profileState.loading ? t('player.profileLoading') : t('player.profile')}
          </MenuItem>
          {selectedProfileMissing ? <MenuItem value={selectedProfile}>{profileDisplayName(selectedProfile, t)}</MenuItem> : null}
          {profileOptions.map((profile) => (
            <MenuItem key={profile.profile} value={profile.profile}>
              {profileLabel(profile, profileState.current, t)}
            </MenuItem>
          ))}
        </Select>
        <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, value: PlaybackMode | null) => value && setMode(value)}>
          <ToggleButton value="single">{t('player.single')}</ToggleButton>
          <ToggleButton value="single-loop">
            <Repeat1 size={16} />
          </ToggleButton>
          <ToggleButton value="playlist">{t('player.listMode')}</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      {message ? (
        <Alert severity="info" onClose={() => setMessage('')}>
          {message}
        </Alert>
      ) : null}
      {profileState.videoKey === currentVideoKey && profileState.notice ? (
        <Alert severity="info" onClose={() => setProfileState((prev) => ({ ...prev, notice: '' }))}>
          {profileState.notice}
        </Alert>
      ) : null}
      {mediaError ? (
        <Alert severity="error" onClose={() => setMediaError(null)}>
          <Stack spacing={0.75}>
            <Typography variant="subtitle2">{t('player.mediaErrorTitle')}</Typography>
            <Typography variant="body2">{mediaError.message}</Typography>
          </Stack>
        </Alert>
      ) : null}
      {profileState.error ? (
        <Alert severity="warning" onClose={() => setProfileState((prev) => ({ ...prev, error: '' }))}>
          {profileState.error}
        </Alert>
      ) : null}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 330px', gap: 2, minHeight: 0, flex: 1 }}>
        <Paper sx={{ bgcolor: '#050807', border: '1px solid #17201e', minHeight: 0, display: 'grid' }}>
          {profileReady ? (
            <video
              ref={videoRef}
              key={`${currentVideo.platform}:${currentVideo.vid}:${selectedProfile}`}
              src={playUrl}
              controls
              autoPlay
              onLoadedMetadata={() => void onLoadedMetadata()}
              onEnded={onEnded}
              onError={() => void handleMediaError()}
              onCanPlay={() => setMediaError(null)}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <Box sx={{ display: 'grid', placeItems: 'center', gap: 1.25, color: 'grey.400' }}>
              <CircularProgress size={28} color="inherit" />
              <Typography variant="body2">{t('player.profileLoading')}</Typography>
            </Box>
          )}
        </Paper>
        <Paper sx={{ border: '1px solid', borderColor: 'divider', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', gap: 0.5, alignItems: 'center' }}>
            <Typography variant="h6" sx={{ flex: 1 }}>
              {t('player.playlist')}
            </Typography>
            <FavoriteButton
              active={favorite}
              onToggle={toggleFavorite}
              onToggled={setFavorite}
              onError={(err) => setMessage(err instanceof Error ? err.message : t('common.failed'))}
            />
            <Tooltip title={t('playlist.addTitle')}>
              <IconButton
                size="small"
                onClick={() => setPlaylistVideo(videoRefFromLibraryVideo(currentVideo, api.coverPath(currentVideo.platform, currentVideo.vid)))}
                aria-label={t('playlist.addTitle')}
              >
                <ListPlus size={17} />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('player.next')}>
              <IconButton size="small" onClick={playNext} aria-label={t('player.next')}>
                <SkipForward size={17} />
              </IconButton>
            </Tooltip>
          </Box>
          <Stack sx={{ overflow: 'auto', p: 1, gap: 0.75 }}>
            {playlistVideos.map((video, index) => {
              const active = video.vid === currentVideo.vid && video.platform === currentVideo.platform;
              return (
                <Box
                  key={`${video.platform}:${video.vid}:${index}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedVideoId(video.vid)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') setSelectedVideoId(video.vid);
                  }}
                  sx={{
                    display: 'flex',
                    gap: 1,
                    p: 0.75,
                    cursor: 'pointer',
                    bgcolor: active ? 'action.selected' : 'transparent',
                    border: '1px solid',
                    borderColor: active ? 'primary.main' : 'transparent',
                    ...listItemMotionSx,
                    '&:hover': { ...listItemMotionSx['&:hover'], bgcolor: active ? 'action.selected' : 'action.hover' }
                  }}
                >
                  <CoverImage platform={video.platform} videoVid={video.vid} alt={video.title} width={82} height={46} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: active ? 700 : 500 }} noWrap>
                      {video.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {video.creator_name || video.creator_id}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Stack>
        </Paper>
      </Box>
      <AddToPlaylistDialog open={Boolean(playlistVideo)} video={playlistVideo} onClose={() => setPlaylistVideo(null)} />
    </Box>
  );
}
