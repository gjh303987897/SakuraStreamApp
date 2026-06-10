import { FormEvent, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  MenuItem,
  Paper,
  Switch,
  TextField,
  Typography
} from '@mui/material';
import { Save } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage, AppThemeMode } from '../types';
import { pageEnterSx } from '../lib/motion';

export function SettingsPage() {
  const { settings, saveBackendBase, saveHistorySettings, saveAppearanceSettings, saveDeveloperSettings } = useAuth();
  const { t } = useI18n();
  const [backendBase, setBackendBase] = useState(settings?.backend_base || '');
  const [historyEnabled, setHistoryEnabled] = useState(settings?.history_enabled ?? true);
  const [retentionDays, setRetentionDays] = useState(settings?.history_retention_days ?? 30);
  const [developerMode, setDeveloperMode] = useState(settings?.developer_mode_enabled ?? false);
  const [errorLogRetentionDays, setErrorLogRetentionDays] = useState(settings?.error_log_retention_days ?? 3);
  const [language, setLanguage] = useState<AppLanguage>(settings?.language ?? 'zh');
  const [theme, setTheme] = useState<AppThemeMode>(settings?.theme ?? 'light');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    setError('');
    try {
      await saveBackendBase(backendBase);
      await saveHistorySettings(historyEnabled, retentionDays);
      await saveAppearanceSettings(language, theme);
      await saveDeveloperSettings(developerMode, errorLogRetentionDays);
      setMessage(t('settings.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('settings.saveFailed'));
    }
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2.5, ...pageEnterSx }}>
      <Box>
        <Typography variant="h4">{t('settings.title')}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          {t('settings.subtitle')}
        </Typography>
      </Box>
      {message ? <Alert severity="success">{message}</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Paper component="form" onSubmit={(event) => void save(event)} sx={{ p: 2.5, display: 'grid', gap: 2, maxWidth: 680, border: '1px solid', borderColor: 'divider' }}>
        <TextField
          label={t('settings.backendBase')}
          value={backendBase}
          onChange={(event) => setBackendBase(event.target.value)}
          size="small"
          fullWidth
        />
        <FormControlLabel
          control={<Switch checked={historyEnabled} onChange={(event) => setHistoryEnabled(event.target.checked)} />}
          label={t('settings.historyEnabled')}
        />
        <TextField
          label={t('settings.historyRetentionDays')}
          type="number"
          value={retentionDays}
          onChange={(event) => setRetentionDays(Math.max(1, Number(event.target.value) || 30))}
          size="small"
          disabled={!historyEnabled}
          inputProps={{ min: 1 }}
          sx={{ maxWidth: 220 }}
        />
        <FormControlLabel
          control={<Switch checked={developerMode} onChange={(event) => setDeveloperMode(event.target.checked)} />}
          label={t('settings.developerMode')}
        />
        <TextField
          label={t('settings.errorLogRetentionDays')}
          type="number"
          value={errorLogRetentionDays}
          onChange={(event) => setErrorLogRetentionDays(Math.max(1, Number(event.target.value) || 3))}
          size="small"
          disabled={!developerMode}
          inputProps={{ min: 1 }}
          sx={{ maxWidth: 220 }}
        />
        <TextField
          select
          label={t('settings.language')}
          value={language}
          onChange={(event) => setLanguage(event.target.value as AppLanguage)}
          size="small"
          sx={{ maxWidth: 220 }}
        >
          <MenuItem value="zh">{t('settings.language.zh')}</MenuItem>
          <MenuItem value="en">{t('settings.language.en')}</MenuItem>
        </TextField>
        <TextField
          select
          label={t('settings.theme')}
          value={theme}
          onChange={(event) => setTheme(event.target.value as AppThemeMode)}
          size="small"
          sx={{ maxWidth: 220 }}
        >
          <MenuItem value="light">{t('settings.theme.light')}</MenuItem>
          <MenuItem value="dark">{t('settings.theme.dark')}</MenuItem>
        </TextField>
        <Box>
          <Button type="submit" variant="contained" startIcon={<Save size={17} />}>
            {t('common.save')}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
