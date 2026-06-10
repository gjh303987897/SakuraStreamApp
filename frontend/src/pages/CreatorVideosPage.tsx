import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { ArrowLeft, EyeOff } from 'lucide-react';
import type { LibraryVideo, Platform, VideoRef } from '../types';
import { platformLabel, videoRefFromLibraryVideo } from '../types';
import { api } from '../lib/api';
import { localApi } from '../lib/local';
import { visibleVideos } from '../lib/privacy';
import { asArray } from '../lib/collection';
import { useAsync } from '../hooks/useAsync';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { VideoCard } from '../components/VideoCard';
import { AddToPlaylistDialog } from '../components/AddToPlaylistDialog';
import { useI18n } from '../i18n/I18nContext';
import { pageEnterSx } from '../lib/motion';

function isPlatform(value: string | undefined): value is Platform {
  return value === 'bilibili' || value === 'ytb';
}

export function CreatorVideosPage() {
  const { platform: rawPlatform, creatorId = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const platform = isPlatform(rawPlatform) ? rawPlatform : 'bilibili';
  const decodedCreatorId = decodeURIComponent(creatorId);
  const [playlistVideo, setPlaylistVideo] = useState<VideoRef | null>(null);
  const [privacyVideo, setPrivacyVideo] = useState<LibraryVideo | null>(null);
  const [message, setMessage] = useState('');

  const { data, loading, error, reload } = useAsync(async () => {
    const [videos, privacyRules] = await Promise.all([
      api.listVideos(platform, decodedCreatorId),
      localApi.listPrivacyRules()
    ]);
    return visibleVideos(videos, privacyRules);
  }, [platform, decodedCreatorId]);
  const videos = asArray(data);

  const creatorName = useMemo(() => videos.find((video) => video.creator_name)?.creator_name || decodedCreatorId, [videos, decodedCreatorId]);

  function coverUrl(video: LibraryVideo) {
    return api.coverPath(video.platform, video.vid);
  }

  async function favorite(video: LibraryVideo) {
    return localApi.toggleFavorite(videoRefFromLibraryVideo(video, coverUrl(video)));
  }

  async function addPrivateVideo() {
    if (!privacyVideo) return;
    try {
      await localApi.addPrivacyVideo(videoRefFromLibraryVideo(privacyVideo, coverUrl(privacyVideo)));
      setPrivacyVideo(null);
      await reload();
      setMessage(t('creator.privacyAdded'));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.failed'));
    }
  }

  async function addPrivateCreator() {
    const first = videos.find((video) => video.storage_status === 'stored');
    if (!first) return;
    try {
      await localApi.addPrivacyCreator(videoRefFromLibraryVideo(first, coverUrl(first)));
      await reload();
      setMessage(t('creator.creatorPrivacyAdded'));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.failed'));
    }
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Button startIcon={<ArrowLeft size={17} />} onClick={() => navigate('/library')}>
          {t('common.back')}
        </Button>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h4" noWrap>
            {creatorName}
          </Typography>
          <Typography color="text.secondary">
            {platformLabel(platform)} · {decodedCreatorId}
          </Typography>
        </Box>
        <Button
          startIcon={<EyeOff size={17} />}
          variant="outlined"
          disabled={!videos.some((video) => video.storage_status === 'stored')}
          onClick={() => void addPrivateCreator()}
        >
          {t('creator.hideCreator')}
        </Button>
      </Box>
      {message ? (
        <Alert severity="info" onClose={() => setMessage('')}>
          {message}
        </Alert>
      ) : null}
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && videos.length === 0 ? <EmptyView title={t('creator.emptyTitle')} /> : null}
      {!loading && !error && videos.length ? (
        <Stack spacing={1.4}>
          {videos.map((video) => (
            <VideoCard
              key={video.vid}
              video={video}
              onPlay={() => navigate(`/player/library/${video.platform}/${encodeURIComponent(video.creator_id)}/${video.vid}`)}
              onAddPlaylist={() => setPlaylistVideo(videoRefFromLibraryVideo(video, coverUrl(video)))}
              onFavorite={() => favorite(video)}
              onFavoriteError={(err) => setMessage(err instanceof Error ? err.message : t('common.failed'))}
              onPrivacy={() => setPrivacyVideo(video)}
            />
          ))}
        </Stack>
      ) : null}
      <AddToPlaylistDialog open={Boolean(playlistVideo)} video={playlistVideo} onClose={() => setPlaylistVideo(null)} />
      <Dialog open={Boolean(privacyVideo)} onClose={() => setPrivacyVideo(null)}>
        <DialogTitle>{t('creator.addPrivacyTitle')}</DialogTitle>
        <DialogContent>
          <Typography>{t('creator.addPrivacyDescription')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPrivacyVideo(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={() => void addPrivateVideo()}>
            {t('creator.confirmHide')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
