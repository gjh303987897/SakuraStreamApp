package main

import (
	"context"
	"errors"
)

type App struct {
	ctx   context.Context
	store *LocalStore
}

func NewApp() *App {
	return &App{}
}

func (a *App) Startup(ctx context.Context) {
	a.ctx = ctx
	store, err := NewLocalStore()
	if err != nil {
		panic(err)
	}
	a.store = store
}

func (a *App) ensureStore() (*LocalStore, error) {
	if a.store == nil {
		return nil, errors.New("local store is not initialized")
	}
	return a.store, nil
}

func (a *App) GetSettings() (ClientSettings, error) {
	store, err := a.ensureStore()
	if err != nil {
		return ClientSettings{}, err
	}
	return store.Settings()
}

func (a *App) SaveBackendBase(value string) (ClientSettings, error) {
	store, err := a.ensureStore()
	if err != nil {
		return ClientSettings{}, err
	}
	return store.SaveBackendBase(value)
}

func (a *App) SaveHistorySettings(enabled bool, retentionDays int) (ClientSettings, error) {
	store, err := a.ensureStore()
	if err != nil {
		return ClientSettings{}, err
	}
	return store.SaveHistorySettings(enabled, retentionDays)
}

func (a *App) SaveAppearanceSettings(language string, theme string) (ClientSettings, error) {
	store, err := a.ensureStore()
	if err != nil {
		return ClientSettings{}, err
	}
	return store.SaveAppearanceSettings(language, theme)
}

func (a *App) ListPlaylists() ([]Playlist, error) {
	store, err := a.ensureStore()
	if err != nil {
		return nil, err
	}
	return store.ListPlaylists()
}

func (a *App) CreatePlaylist(name string) (Playlist, error) {
	store, err := a.ensureStore()
	if err != nil {
		return Playlist{}, err
	}
	return store.CreatePlaylist(name)
}

func (a *App) RenamePlaylist(id int64, name string) (Playlist, error) {
	store, err := a.ensureStore()
	if err != nil {
		return Playlist{}, err
	}
	return store.RenamePlaylist(id, name)
}

func (a *App) DeletePlaylist(id int64) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.DeletePlaylist(id)
}

func (a *App) SetPlaylistCover(id int64, dataURL string) (Playlist, error) {
	store, err := a.ensureStore()
	if err != nil {
		return Playlist{}, err
	}
	return store.SetPlaylistCover(id, dataURL)
}

func (a *App) ClearPlaylistCover(id int64) (Playlist, error) {
	store, err := a.ensureStore()
	if err != nil {
		return Playlist{}, err
	}
	return store.SetPlaylistCover(id, "")
}

func (a *App) ListPlaylistItems(playlistID int64) ([]PlaylistItem, error) {
	store, err := a.ensureStore()
	if err != nil {
		return nil, err
	}
	return store.ListPlaylistItems(playlistID)
}

func (a *App) AddVideoToPlaylist(playlistID int64, video VideoRef) (PlaylistItem, error) {
	store, err := a.ensureStore()
	if err != nil {
		return PlaylistItem{}, err
	}
	return store.AddVideoToPlaylist(playlistID, video)
}

func (a *App) RemovePlaylistItem(itemID int64) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.RemovePlaylistItem(itemID)
}

func (a *App) ReorderPlaylistItems(playlistID int64, itemIDs []int64) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.ReorderPlaylistItems(playlistID, itemIDs)
}

func (a *App) GetFavoritesPlaylist() (Playlist, error) {
	store, err := a.ensureStore()
	if err != nil {
		return Playlist{}, err
	}
	return store.FavoritesPlaylist()
}

func (a *App) IsFavorite(platform string, videoVID string) (bool, error) {
	store, err := a.ensureStore()
	if err != nil {
		return false, err
	}
	return store.IsFavorite(platform, videoVID)
}

func (a *App) ToggleFavorite(video VideoRef) (bool, error) {
	store, err := a.ensureStore()
	if err != nil {
		return false, err
	}
	return store.ToggleFavorite(video)
}

func (a *App) ListHistory() ([]HistoryItem, error) {
	store, err := a.ensureStore()
	if err != nil {
		return nil, err
	}
	return store.ListHistory()
}

func (a *App) RecordHistory(video VideoRef, positionSeconds float64) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.RecordHistory(video, positionSeconds)
}

func (a *App) UpdateHistoryPosition(video VideoRef, positionSeconds float64) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.UpdateHistoryPosition(video, positionSeconds)
}

func (a *App) ClearHistory() error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.ClearHistory()
}

func (a *App) HasPrivacyPin() (bool, error) {
	store, err := a.ensureStore()
	if err != nil {
		return false, err
	}
	return store.HasPrivacyPin()
}

func (a *App) SetPrivacyPin(pin string) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.SetPrivacyPin(pin)
}

func (a *App) VerifyPrivacyPin(pin string) (bool, error) {
	store, err := a.ensureStore()
	if err != nil {
		return false, err
	}
	return store.VerifyPrivacyPin(pin)
}

func (a *App) ChangePrivacyPin(oldPIN string, newPIN string) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.ChangePrivacyPin(oldPIN, newPIN)
}

func (a *App) ListPrivacyRules() ([]PrivacyRule, error) {
	store, err := a.ensureStore()
	if err != nil {
		return nil, err
	}
	return store.ListPrivacyRules()
}

func (a *App) AddPrivacyCreator(video VideoRef) (PrivacyRule, error) {
	store, err := a.ensureStore()
	if err != nil {
		return PrivacyRule{}, err
	}
	return store.AddPrivacyCreator(video)
}

func (a *App) AddPrivacyVideo(video VideoRef) (PrivacyRule, error) {
	store, err := a.ensureStore()
	if err != nil {
		return PrivacyRule{}, err
	}
	return store.AddPrivacyVideo(video)
}

func (a *App) RemovePrivacyRule(id int64) error {
	store, err := a.ensureStore()
	if err != nil {
		return err
	}
	return store.RemovePrivacyRule(id)
}

func (a *App) IsVideoPrivate(platform string, creatorID string, videoVID string) (bool, error) {
	store, err := a.ensureStore()
	if err != nil {
		return false, err
	}
	return store.IsVideoPrivate(platform, creatorID, videoVID)
}
