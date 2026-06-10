import { useNavigate } from 'react-router-dom';
import { Box, Button, Stack, Typography } from '@mui/material';
import { Heart, Play } from 'lucide-react';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { CoverImage } from '../components/CoverImage';
import { useFavorites } from '../hooks/useLocalLists';
import { asArray } from '../lib/collection';
import { useI18n } from '../i18n/I18nContext';
import { listItemMotionSx, pageEnterSx } from '../lib/motion';

export function FavoritesPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { data, loading, error, reload } = useFavorites();
  const items = asArray(data?.items);

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Heart size={30} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4">{t('favorites.title')}</Typography>
          <Typography color="text.secondary">{t('common.videosCount', { count: items.length })}</Typography>
        </Box>
        {items[0] ? (
          <Button variant="contained" startIcon={<Play size={17} />} onClick={() => navigate(`/player/favorites/${items[0].video_vid}`)}>
            {t('common.play')}
          </Button>
        ) : null}
      </Box>
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && items.length === 0 ? <EmptyView title={t('favorites.emptyTitle')} /> : null}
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
                  {item.creator_name || item.creator_id}
                </Typography>
              </Box>
              <Button size="small" onClick={() => navigate(`/player/favorites/${item.video_vid}`)}>
                {t('common.play')}
              </Button>
            </Box>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}
