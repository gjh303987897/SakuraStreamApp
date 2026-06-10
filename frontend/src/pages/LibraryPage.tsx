import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Chip,
  Grid,
  Paper,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import type { Platform } from '../types';
import { platformLabel } from '../types';
import { api } from '../lib/api';
import { localApi } from '../lib/local';
import { formatDate } from '../lib/format';
import { visibleCreators } from '../lib/privacy';
import { asArray } from '../lib/collection';
import { useAsync } from '../hooks/useAsync';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { useI18n } from '../i18n/I18nContext';
import { interactiveCardSx, pageEnterSx } from '../lib/motion';

export function LibraryPage() {
  const [platform, setPlatform] = useState<Platform>('bilibili');
  const navigate = useNavigate();
  const { t } = useI18n();

  const { data, loading, error, reload } = useAsync(async () => {
    const [creators, privacyRules] = await Promise.all([api.listCreators(platform), localApi.listPrivacyRules()]);
    return visibleCreators(creators, privacyRules);
  }, [platform]);
  const creators = asArray(data);

  const total = useMemo(
    () =>
      creators.reduce(
        (acc, creator) => {
          acc.videos += creator.video_count;
          acc.stored += creator.stored_video_count;
          acc.deleted += creator.deleted_video_count;
          return acc;
        },
        { videos: 0, stored: 0, deleted: 0 }
      ),
    [creators]
  );

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2.5, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4">{t('library.title')}</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {t('library.subtitle')}
          </Typography>
        </Box>
        <ToggleButtonGroup
          exclusive
          value={platform}
          onChange={(_, value: Platform | null) => value && setPlatform(value)}
          size="small"
        >
          <ToggleButton value="bilibili">Bilibili</ToggleButton>
          <ToggleButton value="ytb">YouTube</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      <Paper sx={{ p: 2, display: 'flex', gap: 1.2, border: '1px solid', borderColor: 'divider' }}>
        <Chip label={`${platformLabel(platform)} ${t('common.creatorCount', { count: creators.length })}`} />
        <Chip label={t('common.videoCount', { count: total.videos })} />
        <Chip label={t('common.playableCount', { count: total.stored })} color="primary" />
        <Chip label={t('common.deletedCount', { count: total.deleted })} variant="outlined" />
      </Paper>
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && creators.length === 0 ? (
        <EmptyView title={t('library.emptyTitle')} description={t('library.emptyDescription')} />
      ) : null}
      {!loading && !error && creators.length ? (
        <Grid container spacing={2}>
          {creators.map((creator) => (
            <Grid item xs={12} md={6} xl={4} key={`${creator.platform}:${creator.creator_id}`}>
              <Paper
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/library/${creator.platform}/${encodeURIComponent(creator.creator_id)}`)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') navigate(`/library/${creator.platform}/${encodeURIComponent(creator.creator_id)}`);
                }}
                sx={{
                  p: 2,
                  border: '1px solid',
                  borderColor: 'divider',
                  cursor: 'pointer',
                  ...interactiveCardSx,
                  '&:hover': { ...interactiveCardSx['&:hover'], borderColor: 'primary.main', bgcolor: 'action.hover' }
                }}
              >
                <Typography variant="h6" noWrap>
                  {creator.name || creator.creator_id}
                </Typography>
                <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
                  {creator.creator_id}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                  <Chip size="small" label={t('common.totalCount', { count: creator.video_count })} />
                  <Chip size="small" color="primary" label={t('common.playableCount', { count: creator.stored_video_count })} />
                  <Chip size="small" variant="outlined" label={t('common.deletedCount', { count: creator.deleted_video_count })} />
                </Box>
                <Typography color="text.secondary" variant="body2" sx={{ mt: 1.5 }}>
                  {t('common.latestUpload', { date: formatDate(creator.latest_upload_time) })}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      ) : null}
    </Box>
  );
}
