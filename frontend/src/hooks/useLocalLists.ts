import { useAsync } from './useAsync';
import { localApi } from '../lib/local';
import { asArray } from '../lib/collection';

export function usePlaylists() {
  return useAsync(async () => asArray(await localApi.listPlaylists()), []);
}

export function usePlaylistDetail(playlistId: number) {
  return useAsync(async () => {
    const [playlists, items] = await Promise.all([
      localApi.listPlaylists(),
      playlistId > 0 ? localApi.listPlaylistItems(playlistId) : Promise.resolve([])
    ]);
    return {
      playlist: asArray(playlists).find((playlist) => playlist.id === playlistId) ?? null,
      items: asArray(items)
    };
  }, [playlistId]);
}

export function useFavorites() {
  return useAsync(async () => {
    const playlist = await localApi.getFavoritesPlaylist();
    const items = playlist?.id ? await localApi.listPlaylistItems(playlist.id) : [];
    return {
      playlist,
      items: asArray(items)
    };
  }, []);
}

export function useHistoryItems() {
  return useAsync(async () => asArray(await localApi.listHistory()), []);
}

export function useErrorLogs(enabled = true) {
  return useAsync(async () => (enabled ? asArray(await localApi.listErrorLogs()) : []), [enabled]);
}
