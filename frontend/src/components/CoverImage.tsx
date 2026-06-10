import { Box } from '@mui/material';
import type { Platform } from '../types';
import { useCoverUrl } from '../hooks/useCoverUrl';
import { useI18n } from '../i18n/I18nContext';
import { imageRevealSx } from '../lib/motion';

interface CoverImageProps {
  platform?: Platform;
  videoVid?: string;
  src?: string;
  alt: string;
  width?: number | string;
  height?: number | string;
}

export function CoverImage({ platform, videoVid, src, alt, width = '100%', height = 118 }: CoverImageProps) {
  const { t } = useI18n();
  const loaded = useCoverUrl(platform ?? 'bilibili', videoVid ?? '', Boolean(platform && videoVid && !src));
  const finalSrc = src || loaded;

  return (
    <Box
      sx={{
        width,
        height,
        bgcolor: 'action.hover',
        overflow: 'hidden',
        display: 'grid',
        placeItems: 'center',
        color: 'text.secondary',
        fontSize: 13,
        flexShrink: 0
      }}
      aria-label={alt}
    >
      {finalSrc ? (
        <Box
          component="img"
          src={finalSrc}
          alt={alt}
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...imageRevealSx }}
        />
      ) : (
        t('common.noCover')
      )}
    </Box>
  );
}
