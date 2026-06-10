import { FormEvent, useState } from 'react';
import { Alert, Box, Button, Paper, TextField, Typography } from '@mui/material';
import { LogIn } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { pageEnterSx } from '../lib/motion';

export function LoginPage() {
  const { settings, login, error: bootError } = useAuth();
  const { t } = useI18n();
  const [backendBase, setBackendBase] = useState(settings?.backend_base || 'http://localhost:8080');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login(backendBase, username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.failed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'grid',
        placeItems: 'center',
        p: 3
      }}
    >
      <Paper
        component="form"
        onSubmit={(event) => void submit(event)}
        sx={{ width: '100%', maxWidth: 420, p: 4, display: 'grid', gap: 2.2, border: '1px solid', borderColor: 'divider', ...pageEnterSx }}
      >
        <Box>
          <Typography variant="h4">{t('appName')}</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75 }}>
            {t('login.subtitle')}
          </Typography>
        </Box>
        {bootError ? <Alert severity="warning">{bootError}</Alert> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        <TextField
          label={t('login.backendBase')}
          value={backendBase}
          onChange={(event) => setBackendBase(event.target.value)}
          placeholder="http://localhost:8080"
          size="small"
          fullWidth
        />
        <TextField
          label={t('login.username')}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          size="small"
          fullWidth
        />
        <TextField
          label={t('login.password')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          type="password"
          size="small"
          fullWidth
        />
        <Button
          type="submit"
          variant="contained"
          startIcon={<LogIn size={18} />}
          disabled={submitting || !backendBase.trim() || !username.trim() || !password}
          sx={{ mt: 0.5 }}
        >
          {submitting ? t('login.submitting') : t('login.submit')}
        </Button>
      </Paper>
    </Box>
  );
}
