import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, IconButton, Paper, Stack, Typography } from '@mui/material';
import { ArrowLeft, GripVertical, Play, Trash2 } from 'lucide-react';
import { localApi } from '../lib/local';
import { asArray } from '../lib/collection';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { CoverImage } from '../components/CoverImage';
import { usePlaylistDetail } from '../hooks/useLocalLists';
import { useI18n } from '../i18n/I18nContext';
import { listItemMotionSx, pageEnterSx } from '../lib/motion';

export function PlaylistDetailPage() {
  const { playlistId = '0' } = useParams();
  const id = Number(playlistId);
  const navigate = useNavigate();
  const { t } = useI18n();
  const [dragging, setDragging] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const { data, loading, error, reload, setData } = usePlaylistDetail(id);
  const items = asArray(data?.items);

  const itemIds = useMemo(() => items.map((item) => item.id), [items]);

  async function remove(itemId: number) {
    await localApi.removePlaylistItem(itemId);
    await reload();
  }

  async function commitOrder(nextIds: number[]) {
    if (!data) return;
    await localApi.reorderPlaylistItems(id, nextIds);
    await reload();
  }

  function moveTo(targetId: number) {
    if (!data || dragging === null || dragging === targetId) return;
    const current = [...items];
    const from = current.findIndex((item) => item.id === dragging);
    const to = current.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const [item] = current.splice(from, 1);
    current.splice(to, 0, item);
    setData({ ...data, items: current });
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Button startIcon={<ArrowLeft size={17} />} onClick={() => navigate('/playlists')}>
          {t('common.back')}
        </Button>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4">{data?.playlist?.name || t('playlists.title')}</Typography>
          <Typography color="text.secondary">{t('common.videosCount', { count: items.length })}</Typography>
        </Box>
        {items[0] ? (
          <Button
            variant="contained"
            startIcon={<Play size={17} />}
            onClick={() => navigate(`/player/playlist/${id}/${items[0].video_vid}`)}
          >
            {t('common.play')}
          </Button>
        ) : null}
      </Box>
      {message ? (
        <Alert severity="info" onClose={() => setMessage('')}>
          {message}
        </Alert>
      ) : null}
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && !data?.playlist ? <EmptyView title={t('playlist.missingTitle')} /> : null}
      {!loading && !error && data?.playlist && items.length === 0 ? <EmptyView title={t('playlist.emptyTitle')} /> : null}
      {!loading && !error && data?.playlist && items.length ? (
        <Stack spacing={1}>
          {items.map((item) => (
            <Paper
              key={item.id}
              draggable
              onDragStart={() => setDragging(item.id)}
              onDragOver={(event) => {
                event.preventDefault();
                moveTo(item.id);
              }}
              onDragEnd={() => {
                const nextIds = items.map((next) => next.id);
                setDragging(null);
                if (nextIds.join(',') !== itemIds.join(',')) {
                  void commitOrder(nextIds).catch((err) => setMessage(err instanceof Error ? err.message : t('playlist.sortFailed')));
                }
              }}
              sx={{
                p: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 1.2,
                border: '1px solid',
                borderColor: 'divider',
                ...listItemMotionSx,
                opacity: dragging === item.id ? 0.6 : 1,
                transform: dragging === item.id ? 'scale(0.995)' : undefined
              }}
            >
              <GripVertical className="drag-handle" size={18} />
              <CoverImage src={item.cover_url} alt={item.title} width={120} height={68} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700 }}>
                  {item.title}
                </Typography>
                <Typography color="text.secondary" variant="body2" noWrap>
                  {item.creator_name || item.creator_id} · {item.platform_vid}
                </Typography>
              </Box>
              <Button size="small" onClick={() => navigate(`/player/playlist/${id}/${item.video_vid}`)}>
                {t('common.play')}
              </Button>
              <IconButton size="small" onClick={() => void remove(item.id)} aria-label={t('common.remove')}>
                <Trash2 size={17} />
              </IconButton>
            </Paper>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}
