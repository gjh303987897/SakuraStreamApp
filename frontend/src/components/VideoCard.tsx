import { Box, Button, Chip, IconButton, Paper, Tooltip, Typography } from '@mui/material';
import { EyeOff, ListPlus, Play } from 'lucide-react';
import type { LibraryVideo } from '../types';
import { platformLabel } from '../types';
import { formatDate } from '../lib/format';
import { CoverImage } from './CoverImage';
import { FavoriteButton } from './FavoriteButton';
import { useI18n } from '../i18n/I18nContext';
import { listItemMotionSx } from '../lib/motion';

interface VideoCardProps {
  video: LibraryVideo;
  onPlay?: () => void;
  onAddPlaylist?: () => void;
  onFavorite?: () => boolean | Promise<boolean>;
  onFavoriteError?: (error: unknown) => void;
  onPrivacy?: () => void;
}

export function VideoCard({ video, onPlay, onAddPlaylist, onFavorite, onFavoriteError, onPrivacy }: VideoCardProps) {
  const { t } = useI18n();
  const playable = video.storage_status === 'stored';
  return (
    <Paper sx={{ display: 'flex', gap: 1.5, p: 1.25, border: '1px solid', borderColor: 'divider', minHeight: 142, ...listItemMotionSx }}>
      <CoverImage platform={video.platform} videoVid={video.vid} alt={video.title} width={192} height={108} />
      <Box sx={{ minWidth: 0, flex: 1, display: 'grid', gap: 0.75 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }} noWrap>
            {video.title}
          </Typography>
          <Chip
            size="small"
            color={playable ? 'primary' : 'default'}
            variant={playable ? 'filled' : 'outlined'}
            label={playable ? t('video.playable') : t('video.deleted')}
          />
        </Box>
        <Typography variant="body2" color="text.secondary" noWrap>
          {platformLabel(video.platform)} · {video.creator_name || video.creator_id} · {video.platform_vid}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('video.uploadDownload', { upload: formatDate(video.upload_time), download: formatDate(video.download_time) })}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.75, mt: 'auto', alignItems: 'center' }}>
          <Button
            size="small"
            variant="contained"
            startIcon={<Play size={16} />}
            disabled={!playable}
            onClick={onPlay}
          >
            {t('common.play')}
          </Button>
          <Tooltip title={t('playlist.addTitle')}>
            <span>
              <IconButton size="small" disabled={!playable} onClick={onAddPlaylist} aria-label={t('playlist.addTitle')}>
                <ListPlus size={17} />
              </IconButton>
            </span>
          </Tooltip>
          <FavoriteButton
            disabled={!playable || !onFavorite}
            onToggle={() => onFavorite?.() ?? false}
            onError={onFavoriteError}
          />
          <Tooltip title={t('creator.addPrivacyTitle')}>
            <span>
              <IconButton size="small" disabled={!playable} onClick={onPrivacy} aria-label={t('creator.addPrivacyTitle')}>
                <EyeOff size={17} />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Paper>
  );
}
