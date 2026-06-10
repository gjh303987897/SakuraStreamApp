import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  TextField
} from '@mui/material';
import type { Playlist, VideoRef } from '../types';
import { localApi } from '../lib/local';
import { asArray } from '../lib/collection';
import { useI18n } from '../i18n/I18nContext';

interface AddToPlaylistDialogProps {
  open: boolean;
  video: VideoRef | null;
  onClose: () => void;
}

export function AddToPlaylistDialog({ open, video, onClose }: AddToPlaylistDialogProps) {
  const { t } = useI18n();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');

  async function reload() {
    setPlaylists(asArray(await localApi.listPlaylists()).filter((playlist) => playlist.type === 'normal'));
  }

  useEffect(() => {
    if (open) {
      setError('');
      setNewName('');
      void reload().catch((err) => setError(err instanceof Error ? err.message : t('playlist.loadFailed')));
    }
  }, [open, t]);

  async function add(playlistId: number) {
    if (!video) return;
    setError('');
    try {
      await localApi.addVideoToPlaylist(playlistId, video);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('playlist.addFailed'));
    }
  }

  async function createAndAdd() {
    if (!video || !newName.trim()) return;
    setError('');
    try {
      const playlist = await localApi.createPlaylist(newName.trim());
      await localApi.addVideoToPlaylist(playlist.id, video);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('playlist.createFailed'));
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('playlist.addTitle')}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2 }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <List dense sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, maxHeight: 240, overflow: 'auto' }}>
          {playlists.map((playlist) => (
            <ListItemButton key={playlist.id} onClick={() => void add(playlist.id)}>
              <ListItemText primary={playlist.name} />
            </ListItemButton>
          ))}
          {playlists.length === 0 ? <ListItemText sx={{ px: 2, py: 1 }} primary={t('playlist.emptyNormal')} /> : null}
        </List>
        <TextField
          size="small"
          label={t('playlists.newName')}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void createAndAdd();
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button onClick={() => void createAndAdd()} disabled={!newName.trim()} variant="contained">
          {t('playlist.createAndAdd')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
