import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { Clock, Play, Trash2 } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { localApi } from '../lib/local';
import { asArray } from '../lib/collection';
import { formatDate, formatDuration } from '../lib/format';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { CoverImage } from '../components/CoverImage';
import { useHistoryItems } from '../hooks/useLocalLists';
import { useI18n } from '../i18n/I18nContext';
import { listItemMotionSx, pageEnterSx } from '../lib/motion';

export function HistoryPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { settings } = useAuth();
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState('');
  const { data, loading, error, reload } = useHistoryItems();
  const items = asArray(data);

  async function clear() {
    try {
      await localApi.clearHistory();
      setConfirmClear(false);
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.clearFailed'));
    }
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Clock size={30} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4">{t('history.title')}</Typography>
          <Typography color="text.secondary">
            {settings?.history_enabled ? t('history.retention', { days: settings.history_retention_days }) : t('history.disabled')}
          </Typography>
        </Box>
        <Button startIcon={<Trash2 size={17} />} onClick={() => setConfirmClear(true)} disabled={!items.length}>
          {t('common.clear')}
        </Button>
      </Box>
      {message ? (
        <Alert severity="info" onClose={() => setMessage('')}>
          {message}
        </Alert>
      ) : null}
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && items.length === 0 ? <EmptyView title={t('history.emptyTitle')} /> : null}
      {!loading && !error && items.length ? (
        <Stack spacing={1}>
          {items.map((item) => (
            <Box
              key={item.id}
              sx={{
                p: 1,
                display: 'flex',
                gap: 1.2,
                alignItems: 'center',
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                ...listItemMotionSx
              }}
            >
              <CoverImage platform={item.platform} videoVid={item.video_vid} alt={item.title} width={120} height={68} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
                  {item.title}
                </Typography>
                <Typography color="text.secondary" variant="body2" noWrap>
                  {t('history.itemMeta', {
                    creator: item.creator_name || item.creator_id,
                    date: formatDate(item.last_watched_at),
                    count: item.watch_count,
                    duration: formatDuration(item.last_position_seconds)
                  })}
                </Typography>
              </Box>
              <Button size="small" startIcon={<Play size={16} />} onClick={() => navigate(`/player/history/${item.video_vid}`)}>
                {t('common.play')}
              </Button>
            </Box>
          ))}
        </Stack>
      ) : null}
      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)}>
        <DialogTitle>{t('history.clearTitle')}</DialogTitle>
        <DialogContent>
          <Typography>{t('history.clearConfirm')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClear(false)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" onClick={() => void clear()}>
            {t('common.clear')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
