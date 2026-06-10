import { ChangeEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import type { Playlist } from '../types';
import { localApi } from '../lib/local';
import { formatDate } from '../lib/format';
import { asArray } from '../lib/collection';
import { EmptyView, ErrorView, LoadingView } from '../components/StatusView';
import { usePlaylists } from '../hooks/useLocalLists';
import { useI18n } from '../i18n/I18nContext';
import { imageRevealSx, interactiveCardSx, pageEnterSx } from '../lib/motion';

function readFileAsDataURL(file: File, failedMessage: string) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(failedMessage));
    reader.readAsDataURL(file);
  });
}

function PlaylistCover({ playlist }: { playlist: Playlist }) {
  const { t } = useI18n();
  return (
    <Box
      sx={{
        height: 118,
        bgcolor: 'action.hover',
        display: 'grid',
        placeItems: 'center',
        overflow: 'hidden',
        color: 'text.secondary',
        fontSize: 13
      }}
    >
      {playlist.custom_cover_data_url ? (
        <Box component="img" src={playlist.custom_cover_data_url} sx={{ width: '100%', height: '100%', objectFit: 'cover', ...imageRevealSx }} />
      ) : (
        playlist.type === 'favorites' ? t('favorites.title') : t('playlists.defaultCover')
      )}
    </Box>
  );
}

export function PlaylistsPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Playlist | null>(null);
  const [message, setMessage] = useState('');
  const { data, loading, error, reload } = usePlaylists();
  const playlists = asArray(data);

  async function create() {
    if (!name.trim()) return;
    try {
      await localApi.createPlaylist(name.trim());
      setName('');
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    try {
      await localApi.deletePlaylist(deleteTarget.id);
      setDeleteTarget(null);
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.deleteFailed'));
    }
  }

  async function uploadCover(playlist: Playlist, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataURL(file, t('common.uploadFailed'));
      await localApi.setPlaylistCover(playlist.id, dataUrl);
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('common.uploadFailed'));
    }
  }

  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2.5, ...pageEnterSx }}>
      <Box>
        <Typography variant="h4">{t('playlists.title')}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          {t('playlists.subtitle')}
        </Typography>
      </Box>
      {message ? (
        <Alert severity="info" onClose={() => setMessage('')}>
          {message}
        </Alert>
      ) : null}
      <Paper sx={{ p: 2, display: 'flex', gap: 1, border: '1px solid', borderColor: 'divider', maxWidth: 620 }}>
        <TextField
          label={t('playlists.newName')}
          size="small"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void create();
          }}
          fullWidth
        />
        <Button variant="contained" startIcon={<Plus size={17} />} disabled={!name.trim()} onClick={() => void create()}>
          {t('common.create')}
        </Button>
      </Paper>
      {loading ? <LoadingView /> : null}
      {error ? <ErrorView message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && playlists.length === 0 ? <EmptyView title={t('playlists.emptyTitle')} /> : null}
      {!loading && !error && playlists.length ? (
        <Grid container spacing={2}>
          {playlists.map((playlist) => (
            <Grid item xs={12} md={6} xl={4} key={playlist.id}>
              <Paper sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden', ...interactiveCardSx }}>
                <Box onClick={() => navigate(playlist.type === 'favorites' ? '/favorites' : `/playlists/${playlist.id}`)} sx={{ cursor: 'pointer' }}>
                  <PlaylistCover playlist={playlist} />
                </Box>
                <Box sx={{ p: 1.5, display: 'grid', gap: 0.75 }}>
                  <Typography variant="h6" noWrap>
                    {playlist.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('common.updatedAt', { date: formatDate(playlist.updated_at) })}
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Button size="small" onClick={() => navigate(playlist.type === 'favorites' ? '/favorites' : `/playlists/${playlist.id}`)}>
                      {t('common.open')}
                    </Button>
                    <Box>
                      {playlist.type === 'normal' ? (
                        <>
                          <Tooltip title={t('playlists.uploadCover')}>
                            <IconButton component="label" size="small" aria-label={t('playlists.uploadCover')}>
                              <ImagePlus size={17} />
                              <input hidden accept="image/*" type="file" onChange={(event) => void uploadCover(playlist, event)} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={t('playlists.deletePlaylist')}>
                            <IconButton size="small" onClick={() => setDeleteTarget(playlist)} aria-label={t('playlists.deletePlaylist')}>
                              <Trash2 size={17} />
                            </IconButton>
                          </Tooltip>
                        </>
                      ) : null}
                    </Box>
                  </Box>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      ) : null}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>{t('playlists.deleteTitle')}</DialogTitle>
        <DialogContent>
          <Typography>{t('playlists.deleteConfirm', { name: deleteTarget?.name ?? '' })}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" onClick={() => void remove()}>
            {t('common.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
