import { useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Typography } from '@mui/material';
import { FileText, Trash2 } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { localApi } from '../lib/local';
import { formatDate } from '../lib/format';
import { asArray } from '../lib/collection';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { useErrorLogs } from '../hooks/useLocalLists';
import { useI18n } from '../i18n/I18nContext';
import { listItemMotionSx, pageEnterSx } from '../lib/motion';

function prettyJSON(value: string) {
  if (!value) return '';
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export function LogsPage() {
  const { settings } = useAuth();
  const { t } = useI18n();
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState('');
  const developerMode = settings?.developer_mode_enabled ?? false;
  const { data, loading, error, reload } = useErrorLogs(developerMode);
  const logs = asArray(data);

  if (!developerMode) {
    return <EmptyView title={t('logs.hiddenTitle')} description={t('logs.hiddenDescription')} />;
  }

  async function clear() {
    try {
      await localApi.clearErrorLogs();
      setConfirmClear(false);
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('logs.clearFailed'));
    }
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <FileText size={30} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h4">{t('logs.title')}</Typography>
          <Typography color="text.secondary">{t('logs.subtitle')}</Typography>
        </Box>
        <Button startIcon={<Trash2 size={17} />} onClick={() => setConfirmClear(true)} disabled={!logs.length}>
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
      {!loading && !error && logs.length === 0 ? <EmptyView title={t('logs.emptyTitle')} /> : null}
      {!loading && !error && logs.length ? (
        <Stack spacing={1}>
          {logs.map((item) => (
            <Paper key={item.id} sx={{ p: 1.25, border: '1px solid', borderColor: 'divider', ...listItemMotionSx }}>
              <Stack spacing={1}>
                <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="subtitle2" sx={{ flex: 1, minWidth: 180 }}>
                    {item.message}
                  </Typography>
                  <Chip size="small" label={formatDate(item.created_at)} />
                  <Chip size="small" color={item.level === 'error' ? 'error' : 'default'} label={`${t('logs.level')}: ${item.level}`} />
                  <Chip size="small" label={`${t('logs.source')}: ${item.source}`} />
                </Box>
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                  {item.platform ? <Chip size="small" variant="outlined" label={`${t('player.probePlatform')}: ${item.platform}`} /> : null}
                  {item.video_vid ? <Chip size="small" variant="outlined" label={`${t('logs.video')}: ${item.video_vid}`} /> : null}
                  {item.profile ? <Chip size="small" variant="outlined" label={`${t('logs.profile')}: ${item.profile}`} /> : null}
                </Box>
                {item.details_json ? (
                  <Box
                    component="pre"
                    sx={{
                      m: 0,
                      p: 1,
                      maxHeight: 260,
                      overflow: 'auto',
                      borderRadius: 1,
                      bgcolor: 'action.hover',
                      color: 'text.secondary',
                      fontSize: 12,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word'
                    }}
                  >
                    {prettyJSON(item.details_json)}
                  </Box>
                ) : null}
              </Stack>
            </Paper>
          ))}
        </Stack>
      ) : null}
      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)}>
        <DialogTitle>{t('logs.clearTitle')}</DialogTitle>
        <DialogContent>
          <Typography>{t('logs.clearConfirm')}</Typography>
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
