import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { Play, Shield, Trash2 } from 'lucide-react';
import type { LibraryVideo, PrivacyRule } from '../types';
import { platformLabel } from '../types';
import { api } from '../lib/api';
import { localApi } from '../lib/local';
import { asArray } from '../lib/collection';
import { useAsync } from '../hooks/useAsync';
import { CoverImage } from '../components/CoverImage';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { useI18n } from '../i18n/I18nContext';
import { interactiveCardSx, listItemMotionSx, pageEnterSx } from '../lib/motion';

interface PrivacyGroup {
  key: string;
  title: string;
  platformLabel: string;
  creatorRules: PrivacyRule[];
  videoRules: PrivacyRule[];
  videos: LibraryVideo[];
}

function ruleVideo(rule: PrivacyRule): LibraryVideo {
  return {
    platform: rule.platform,
    vid: rule.video_vid,
    platform_vid: rule.platform_vid,
    creator_id: rule.creator_id,
    creator_name: rule.creator_name,
    title: rule.title,
    description: '',
    upload_time: '',
    download_time: '',
    storage_status: 'stored'
  };
}

export function PrivacyPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [unlocked, setUnlocked] = useState(false);
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [message, setMessage] = useState('');
  const [removeTarget, setRemoveTarget] = useState<PrivacyRule | null>(null);

  const pinState = useAsync(async () => {
    const exists = await localApi.hasPrivacyPin();
    setHasPin(exists);
    return exists;
  }, []);

  const { data, loading, error, reload } = useAsync(async () => {
    if (!unlocked) return [] as PrivacyGroup[];
    const rules = asArray(await localApi.listPrivacyRules());
    const groups = new Map<string, PrivacyGroup>();
    function groupFor(rule: PrivacyRule) {
      const key = `${rule.platform}:${rule.creator_id}`;
      const existing = groups.get(key);
      if (existing) return existing;
      const next: PrivacyGroup = {
        key,
        title: rule.creator_name || rule.creator_id,
        platformLabel: platformLabel(rule.platform),
        creatorRules: [],
        videoRules: [],
        videos: []
      };
      groups.set(key, next);
      return next;
    }
    for (const rule of rules) {
      const group = groupFor(rule);
      if (rule.type === 'creator') {
        group.creatorRules.push(rule);
        const videos = await api.listVideos(rule.platform, rule.creator_id);
        group.videos.push(...asArray(videos).filter((video) => video.storage_status === 'stored'));
      } else {
        group.videoRules.push(rule);
        group.videos.push(ruleVideo(rule));
      }
    }
    return [...groups.values()].map((group) => {
      const seen = new Set<string>();
      group.videos = asArray(group.videos).filter((video) => {
        const key = `${video.platform}:${video.vid}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return Boolean(video.vid);
      });
      return group;
    });
  }, [unlocked]);

  async function submitPin(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    try {
      if (!hasPin) {
        await localApi.setPrivacyPin(newPin);
        setHasPin(true);
        setUnlocked(true);
      } else {
        const ok = await localApi.verifyPrivacyPin(pin);
        if (!ok) {
          setMessage(t('privacy.pinIncorrect'));
          return;
        }
        setUnlocked(true);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('privacy.pinFailed'));
    }
  }

  async function removeRule() {
    if (!removeTarget) return;
    try {
      await localApi.removePrivacyRule(removeTarget.id);
      setRemoveTarget(null);
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.removeFailed'));
    }
  }

  const groups = asArray(data);
  const totalVideos = useMemo(() => groups.reduce((sum, group) => sum + asArray(group.videos).length, 0), [groups]);

  if (pinState.loading || hasPin === null) {
    return <LoadingView labelKey="privacy.loadingSettings" />;
  }

  if (!unlocked) {
    return (
      <Box sx={{ p: 3, display: 'grid', placeItems: 'center', minHeight: 'calc(100vh - 80px)', ...pageEnterSx }}>
        <Paper
          component="form"
          onSubmit={(event) => void submitPin(event)}
          sx={{ width: '100%', maxWidth: 420, p: 3, display: 'grid', gap: 2, border: '1px solid', borderColor: 'divider', ...interactiveCardSx }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <Shield size={26} />
            <Box>
              <Typography variant="h5">{t('privacy.title')}</Typography>
              <Typography color="text.secondary">{hasPin ? t('privacy.enterPin') : t('privacy.setupPin')}</Typography>
            </Box>
          </Box>
          {message ? <Alert severity="error">{message}</Alert> : null}
          {hasPin ? (
            <TextField
              label="PIN"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              type="password"
              size="small"
              inputProps={{ inputMode: 'numeric' }}
            />
          ) : (
            <TextField
              label={t('privacy.setPin')}
              value={newPin}
              onChange={(event) => setNewPin(event.target.value)}
              type="password"
              size="small"
              inputProps={{ inputMode: 'numeric' }}
            />
          )}
          <Button type="submit" variant="contained" disabled={hasPin ? !pin : !newPin}>
            {hasPin ? t('privacy.enter') : t('privacy.setAndEnter')}
          </Button>
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, ...pageEnterSx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Shield size={30} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4">{t('privacy.title')}</Typography>
          <Typography color="text.secondary">{t('privacy.groupSubtitle', { count: totalVideos })}</Typography>
        </Box>
        <Button onClick={() => setUnlocked(false)}>{t('common.lock')}</Button>
      </Box>
      {message ? (
        <Alert severity="info" onClose={() => setMessage('')}>
          {message}
        </Alert>
      ) : null}
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && groups.length === 0 ? <EmptyView title={t('privacy.emptyTitle')} /> : null}
      {!loading && !error && groups.length ? (
        <Stack spacing={2}>
          {groups.map((group) => (
            <Paper key={group.key} sx={{ p: 2, border: '1px solid', borderColor: 'divider', display: 'grid', gap: 1.5, ...interactiveCardSx }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h6" sx={{ flex: 1 }}>
                  {group.title}
                </Typography>
                <Chip size="small" label={group.platformLabel} />
                {asArray(group.creatorRules).map((rule) => (
                  <Button key={rule.id} size="small" startIcon={<Trash2 size={15} />} onClick={() => setRemoveTarget(rule)}>
                    {t('privacy.removeCreator')}
                  </Button>
                ))}
              </Box>
              <Stack spacing={1}>
                {asArray(group.videos).map((video) => (
                  <Box key={`${video.platform}:${video.vid}`} sx={{ display: 'flex', gap: 1, alignItems: 'center', ...listItemMotionSx }}>
                    <CoverImage platform={video.platform} videoVid={video.vid} alt={video.title} width={120} height={68} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
                        {video.title}
                      </Typography>
                      <Typography color="text.secondary" variant="body2" noWrap>
                        {video.platform_vid}
                      </Typography>
                    </Box>
                    <Button size="small" startIcon={<Play size={16} />} onClick={() => navigate(`/player/privacy/${video.vid}`)}>
                      {t('common.play')}
                    </Button>
                    {asArray(group.videoRules).find((rule) => rule.video_vid === video.vid) ? (
                      <Button
                        size="small"
                        startIcon={<Trash2 size={15} />}
                        onClick={() => setRemoveTarget(asArray(group.videoRules).find((rule) => rule.video_vid === video.vid) ?? null)}
                      >
                        {t('common.remove')}
                      </Button>
                    ) : null}
                  </Box>
                ))}
              </Stack>
            </Paper>
          ))}
        </Stack>
      ) : null}
      <Dialog open={Boolean(removeTarget)} onClose={() => setRemoveTarget(null)}>
        <DialogTitle>{t('privacy.removeTitle')}</DialogTitle>
        <DialogContent>
          <Typography>{t('privacy.removeConfirm')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoveTarget(null)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" onClick={() => void removeRule()}>
            {t('common.remove')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
