import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import { useI18n } from '../i18n/I18nContext';
import { pageEnterSx } from '../lib/motion';

export function LoadingView({ label, labelKey = 'common.loading' }: { label?: string; labelKey?: string }) {
  const { t } = useI18n();
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 280, gap: 2, ...pageEnterSx }}>
      <CircularProgress size={28} />
      <Typography color="text.secondary">{label ?? t(labelKey)}</Typography>
    </Box>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <Box sx={{ maxWidth: 640, mx: 'auto', mt: 4, ...pageEnterSx }}>
      <Alert
        severity="error"
        action={
          onRetry ? (
            <Button color="inherit" size="small" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : undefined
        }
      >
        {message}
      </Alert>
    </Box>
  );
}

export function EmptyView({ title, description }: { title: string; description?: string }) {
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 280, textAlign: 'center', gap: 1, ...pageEnterSx }}>
      <Typography variant="h6">{title}</Typography>
      {description ? (
        <Typography color="text.secondary" sx={{ maxWidth: 520 }}>
          {description}
        </Typography>
      ) : null}
    </Box>
  );
}
