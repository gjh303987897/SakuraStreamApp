package main

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

const (
	playlistTypeNormal    = "normal"
	playlistTypeFavorites = "favorites"

	privacyTypeCreator = "creator"
	privacyTypeVideo   = "video"

	settingBackendBase          = "backend_base"
	settingHistoryEnabled       = "history_enabled"
	settingHistoryRetentionDays = "history_retention_days"
	settingLanguage             = "language"
	settingTheme                = "theme"
	settingPrivacyPIN           = "privacy_pin_hash"
)

type LocalStore struct {
	db      *sql.DB
	dataDir string
}

type ClientSettings struct {
	BackendBase          string `json:"backend_base"`
	HistoryEnabled       bool   `json:"history_enabled"`
	HistoryRetentionDays int    `json:"history_retention_days"`
	Language             string `json:"language"`
	Theme                string `json:"theme"`
}

type Playlist struct {
	ID                 int64  `json:"id"`
	Name               string `json:"name"`
	Type               string `json:"type"`
	CoverVideoPlatform string `json:"cover_video_platform"`
	CoverVideoVID      string `json:"cover_video_vid"`
	CustomCoverPath    string `json:"custom_cover_path"`
	CustomCoverDataURL string `json:"custom_cover_data_url"`
	CreatedAt          string `json:"created_at"`
	UpdatedAt          string `json:"updated_at"`
}

type VideoRef struct {
	Platform     string `json:"platform"`
	VideoVID     string `json:"video_vid"`
	CreatorID    string `json:"creator_id"`
	CreatorName  string `json:"creator_name"`
	PlatformVID  string `json:"platform_vid"`
	Title        string `json:"title"`
	CoverURL     string `json:"cover_url"`
	UploadTime   string `json:"upload_time"`
	DownloadTime string `json:"download_time"`
}

type PlaylistItem struct {
	ID           int64  `json:"id"`
	PlaylistID   int64  `json:"playlist_id"`
	Platform     string `json:"platform"`
	VideoVID     string `json:"video_vid"`
	CreatorID    string `json:"creator_id"`
	CreatorName  string `json:"creator_name"`
	PlatformVID  string `json:"platform_vid"`
	Title        string `json:"title"`
	CoverURL     string `json:"cover_url"`
	UploadTime   string `json:"upload_time"`
	DownloadTime string `json:"download_time"`
	SortOrder    int64  `json:"sort_order"`
	CreatedAt    string `json:"created_at"`
}

type HistoryItem struct {
	ID                  int64   `json:"id"`
	Platform            string  `json:"platform"`
	VideoVID            string  `json:"video_vid"`
	CreatorID           string  `json:"creator_id"`
	CreatorName         string  `json:"creator_name"`
	PlatformVID         string  `json:"platform_vid"`
	Title               string  `json:"title"`
	CoverURL            string  `json:"cover_url"`
	UploadTime          string  `json:"upload_time"`
	DownloadTime        string  `json:"download_time"`
	LastWatchedAt       string  `json:"last_watched_at"`
	WatchCount          int64   `json:"watch_count"`
	LastPositionSeconds float64 `json:"last_position_seconds"`
	CreatedAt           string  `json:"created_at"`
	UpdatedAt           string  `json:"updated_at"`
}

type PrivacyRule struct {
	ID          int64  `json:"id"`
	Type        string `json:"type"`
	Platform    string `json:"platform"`
	CreatorID   string `json:"creator_id"`
	CreatorName string `json:"creator_name"`
	VideoVID    string `json:"video_vid"`
	PlatformVID string `json:"platform_vid"`
	Title       string `json:"title"`
	CoverURL    string `json:"cover_url"`
	CreatedAt   string `json:"created_at"`
}

func NewLocalStore() (*LocalStore, error) {
	dataDir, err := appDataDir()
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite3", filepath.Join(dataDir, "sakura_stream.sqlite3"))
	if err != nil {
		return nil, err
	}
	store := &LocalStore{db: db, dataDir: dataDir}
	if err := store.migrate(); err != nil {
		_ = db.Close()
		return nil, err
	}
	if err := store.ensureDefaults(); err != nil {
		_ = db.Close()
		return nil, err
	}
	return store, nil
}

func appDataDir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, "SakuraStream"), nil
}

func nowString() string {
	return time.Now().UTC().Format(time.RFC3339Nano)
}

func (s *LocalStore) migrate() error {
	statements := []string{
		`PRAGMA foreign_keys = ON`,
		`CREATE TABLE IF NOT EXISTS app_settings (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS secure_settings (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS playlists (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			type TEXT NOT NULL DEFAULT 'normal',
			cover_video_platform TEXT NOT NULL DEFAULT '',
			cover_video_vid TEXT NOT NULL DEFAULT '',
			custom_cover_path TEXT NOT NULL DEFAULT '',
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		)`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_playlists_favorites
			ON playlists(type)
			WHERE type = 'favorites'`,
		`CREATE TABLE IF NOT EXISTS playlist_items (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
			platform TEXT NOT NULL,
			video_vid TEXT NOT NULL,
			creator_id TEXT NOT NULL,
			creator_name TEXT NOT NULL DEFAULT '',
			platform_vid TEXT NOT NULL DEFAULT '',
			title TEXT NOT NULL,
			cover_url TEXT NOT NULL DEFAULT '',
			upload_time TEXT NOT NULL DEFAULT '',
			download_time TEXT NOT NULL DEFAULT '',
			sort_order INTEGER NOT NULL,
			created_at TEXT NOT NULL,
			UNIQUE(playlist_id, platform, video_vid)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_playlist_items_playlist_sort
			ON playlist_items(playlist_id, sort_order, id)`,
		`CREATE TABLE IF NOT EXISTS watch_history (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			platform TEXT NOT NULL,
			video_vid TEXT NOT NULL,
			creator_id TEXT NOT NULL,
			creator_name TEXT NOT NULL DEFAULT '',
			platform_vid TEXT NOT NULL DEFAULT '',
			title TEXT NOT NULL,
			cover_url TEXT NOT NULL DEFAULT '',
			upload_time TEXT NOT NULL DEFAULT '',
			download_time TEXT NOT NULL DEFAULT '',
			last_watched_at TEXT NOT NULL,
			watch_count INTEGER NOT NULL,
			last_position_seconds REAL NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL,
			UNIQUE(platform, video_vid)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_watch_history_last_watched
			ON watch_history(last_watched_at DESC)`,
		`CREATE TABLE IF NOT EXISTS privacy_rules (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			type TEXT NOT NULL,
			platform TEXT NOT NULL,
			creator_id TEXT NOT NULL,
			creator_name TEXT NOT NULL DEFAULT '',
			video_vid TEXT NOT NULL DEFAULT '',
			platform_vid TEXT NOT NULL DEFAULT '',
			title TEXT NOT NULL DEFAULT '',
			cover_url TEXT NOT NULL DEFAULT '',
			created_at TEXT NOT NULL,
			UNIQUE(type, platform, creator_id, video_vid)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_privacy_rules_lookup
			ON privacy_rules(platform, creator_id, video_vid)`,
	}
	for _, statement := range statements {
		if _, err := s.db.Exec(statement); err != nil {
			return err
		}
	}
	return nil
}

func (s *LocalStore) ensureDefaults() error {
	if _, err := s.db.Exec(
		`INSERT OR IGNORE INTO app_settings(key, value) VALUES (?, ?)`,
		settingHistoryEnabled,
		"true",
	); err != nil {
		return err
	}
	if _, err := s.db.Exec(
		`INSERT OR IGNORE INTO app_settings(key, value) VALUES (?, ?)`,
		settingHistoryRetentionDays,
		"30",
	); err != nil {
		return err
	}
	if _, err := s.db.Exec(
		`INSERT OR IGNORE INTO app_settings(key, value) VALUES (?, ?)`,
		settingLanguage,
		"zh",
	); err != nil {
		return err
	}
	if _, err := s.db.Exec(
		`INSERT OR IGNORE INTO app_settings(key, value) VALUES (?, ?)`,
		settingTheme,
		"light",
	); err != nil {
		return err
	}
	ts := nowString()
	_, err := s.db.Exec(
		`INSERT OR IGNORE INTO playlists(name, type, created_at, updated_at)
		 VALUES (?, ?, ?, ?)`,
		"喜爱",
		playlistTypeFavorites,
		ts,
		ts,
	)
	return err
}

func (s *LocalStore) Settings() (ClientSettings, error) {
	backendBase, err := s.setting(settingBackendBase, "")
	if err != nil {
		return ClientSettings{}, err
	}
	historyEnabledText, err := s.setting(settingHistoryEnabled, "true")
	if err != nil {
		return ClientSettings{}, err
	}
	retentionText, err := s.setting(settingHistoryRetentionDays, "30")
	if err != nil {
		return ClientSettings{}, err
	}
	language, err := s.setting(settingLanguage, "zh")
	if err != nil {
		return ClientSettings{}, err
	}
	theme, err := s.setting(settingTheme, "light")
	if err != nil {
		return ClientSettings{}, err
	}
	retentionDays := parsePositiveInt(retentionText, 30)
	return ClientSettings{
		BackendBase:          backendBase,
		HistoryEnabled:       historyEnabledText != "false",
		HistoryRetentionDays: retentionDays,
		Language:             normalizeLanguage(language),
		Theme:                normalizeTheme(theme),
	}, nil
}

func (s *LocalStore) SaveBackendBase(value string) (ClientSettings, error) {
	normalized, err := normalizeBackendBase(value)
	if err != nil {
		return ClientSettings{}, err
	}
	if err := s.setSetting(settingBackendBase, normalized); err != nil {
		return ClientSettings{}, err
	}
	return s.Settings()
}

func (s *LocalStore) SaveHistorySettings(enabled bool, retentionDays int) (ClientSettings, error) {
	if retentionDays <= 0 {
		retentionDays = 30
	}
	if err := s.setSetting(settingHistoryEnabled, fmt.Sprint(enabled)); err != nil {
		return ClientSettings{}, err
	}
	if err := s.setSetting(settingHistoryRetentionDays, fmt.Sprint(retentionDays)); err != nil {
		return ClientSettings{}, err
	}
	if enabled {
		if err := s.PruneHistory(); err != nil {
			return ClientSettings{}, err
		}
	}
	return s.Settings()
}

func (s *LocalStore) SaveAppearanceSettings(language string, theme string) (ClientSettings, error) {
	if err := s.setSetting(settingLanguage, normalizeLanguage(language)); err != nil {
		return ClientSettings{}, err
	}
	if err := s.setSetting(settingTheme, normalizeTheme(theme)); err != nil {
		return ClientSettings{}, err
	}
	return s.Settings()
}

func (s *LocalStore) setting(key, fallback string) (string, error) {
	var value string
	err := s.db.QueryRow(`SELECT value FROM app_settings WHERE key = ?`, key).Scan(&value)
	if errors.Is(err, sql.ErrNoRows) {
		return fallback, nil
	}
	return value, err
}

func normalizeLanguage(value string) string {
	switch strings.TrimSpace(value) {
	case "en":
		return "en"
	default:
		return "zh"
	}
}

func normalizeTheme(value string) string {
	switch strings.TrimSpace(value) {
	case "dark":
		return "dark"
	default:
		return "light"
	}
}

func (s *LocalStore) setSetting(key, value string) error {
	_, err := s.db.Exec(
		`INSERT INTO app_settings(key, value) VALUES (?, ?)
		 ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
		key,
		value,
	)
	return err
}

func normalizeBackendBase(value string) (string, error) {
	value = strings.TrimRight(strings.TrimSpace(value), "/")
	if value == "" {
		return "", nil
	}
	parsed, err := url.Parse(value)
	if err != nil || parsed.Scheme == "" || parsed.Host == "" {
		return "", errors.New("后端地址必须包含协议和主机，例如 http://localhost:8080")
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return "", errors.New("后端地址只支持 http 或 https")
	}
	return value, nil
}

func parsePositiveInt(value string, fallback int) int {
	var parsed int
	if _, err := fmt.Sscanf(value, "%d", &parsed); err != nil || parsed <= 0 {
		return fallback
	}
	return parsed
}

func (s *LocalStore) ListPlaylists() ([]Playlist, error) {
	rows, err := s.db.Query(
		`SELECT id, name, type, cover_video_platform, cover_video_vid, custom_cover_path, created_at, updated_at
		 FROM playlists
		 ORDER BY CASE WHEN type = ? THEN 0 ELSE 1 END, updated_at DESC, id DESC`,
		playlistTypeFavorites,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	playlists := make([]Playlist, 0)
	for rows.Next() {
		var playlist Playlist
		if err := rows.Scan(
			&playlist.ID,
			&playlist.Name,
			&playlist.Type,
			&playlist.CoverVideoPlatform,
			&playlist.CoverVideoVID,
			&playlist.CustomCoverPath,
			&playlist.CreatedAt,
			&playlist.UpdatedAt,
		); err != nil {
			return nil, err
		}
		playlist.CustomCoverDataURL = s.coverDataURL(playlist.CustomCoverPath)
		playlists = append(playlists, playlist)
	}
	return playlists, rows.Err()
}

func (s *LocalStore) playlistByID(id int64) (Playlist, error) {
	var playlist Playlist
	err := s.db.QueryRow(
		`SELECT id, name, type, cover_video_platform, cover_video_vid, custom_cover_path, created_at, updated_at
		 FROM playlists WHERE id = ?`,
		id,
	).Scan(
		&playlist.ID,
		&playlist.Name,
		&playlist.Type,
		&playlist.CoverVideoPlatform,
		&playlist.CoverVideoVID,
		&playlist.CustomCoverPath,
		&playlist.CreatedAt,
		&playlist.UpdatedAt,
	)
	if err != nil {
		return Playlist{}, err
	}
	playlist.CustomCoverDataURL = s.coverDataURL(playlist.CustomCoverPath)
	return playlist, nil
}

func (s *LocalStore) FavoritesPlaylist() (Playlist, error) {
	var id int64
	err := s.db.QueryRow(`SELECT id FROM playlists WHERE type = ?`, playlistTypeFavorites).Scan(&id)
	if err != nil {
		return Playlist{}, err
	}
	return s.playlistByID(id)
}

func (s *LocalStore) CreatePlaylist(name string) (Playlist, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return Playlist{}, errors.New("播放列表名称不能为空")
	}
	ts := nowString()
	result, err := s.db.Exec(
		`INSERT INTO playlists(name, type, created_at, updated_at) VALUES (?, ?, ?, ?)`,
		name,
		playlistTypeNormal,
		ts,
		ts,
	)
	if err != nil {
		return Playlist{}, err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return Playlist{}, err
	}
	return s.playlistByID(id)
}

func (s *LocalStore) RenamePlaylist(id int64, name string) (Playlist, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return Playlist{}, errors.New("播放列表名称不能为空")
	}
	playlist, err := s.playlistByID(id)
	if err != nil {
		return Playlist{}, err
	}
	if playlist.Type == playlistTypeFavorites {
		return Playlist{}, errors.New("喜爱列表不能重命名")
	}
	_, err = s.db.Exec(`UPDATE playlists SET name = ?, updated_at = ? WHERE id = ?`, name, nowString(), id)
	if err != nil {
		return Playlist{}, err
	}
	return s.playlistByID(id)
}

func (s *LocalStore) DeletePlaylist(id int64) error {
	playlist, err := s.playlistByID(id)
	if err != nil {
		return err
	}
	if playlist.Type == playlistTypeFavorites {
		return errors.New("喜爱列表不能删除")
	}
	_, err = s.db.Exec(`DELETE FROM playlists WHERE id = ?`, id)
	return err
}

func (s *LocalStore) SetPlaylistCover(id int64, dataURL string) (Playlist, error) {
	playlist, err := s.playlistByID(id)
	if err != nil {
		return Playlist{}, err
	}
	if playlist.Type == playlistTypeFavorites {
		return Playlist{}, errors.New("喜爱列表不能设置自定义封面")
	}
	path := ""
	if strings.TrimSpace(dataURL) != "" {
		path, err = s.saveDataURLCover(id, dataURL)
		if err != nil {
			return Playlist{}, err
		}
	}
	if _, err := s.db.Exec(`UPDATE playlists SET custom_cover_path = ?, updated_at = ? WHERE id = ?`, path, nowString(), id); err != nil {
		return Playlist{}, err
	}
	return s.playlistByID(id)
}

func (s *LocalStore) saveDataURLCover(id int64, dataURL string) (string, error) {
	const marker = ";base64,"
	parts := strings.SplitN(dataURL, marker, 2)
	if len(parts) != 2 || !strings.HasPrefix(parts[0], "data:image/") {
		return "", errors.New("封面必须是图片 data URL")
	}
	ext := ".img"
	mime := strings.TrimPrefix(parts[0], "data:image/")
	switch mime {
	case "png":
		ext = ".png"
	case "jpeg", "jpg":
		ext = ".jpg"
	case "webp":
		ext = ".webp"
	}
	bytes, err := base64.StdEncoding.DecodeString(parts[1])
	if err != nil {
		return "", err
	}
	if len(bytes) > 8*1024*1024 {
		return "", errors.New("封面图片不能超过 8MB")
	}
	dir := filepath.Join(s.dataDir, "covers")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	path := filepath.Join(dir, fmt.Sprintf("playlist_%d%s", id, ext))
	if err := os.WriteFile(path, bytes, 0o600); err != nil {
		return "", err
	}
	return path, nil
}

func (s *LocalStore) coverDataURL(path string) string {
	if path == "" {
		return ""
	}
	bytes, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	mime := "image/png"
	switch strings.ToLower(filepath.Ext(path)) {
	case ".jpg", ".jpeg":
		mime = "image/jpeg"
	case ".webp":
		mime = "image/webp"
	}
	return fmt.Sprintf("data:%s;base64,%s", mime, base64.StdEncoding.EncodeToString(bytes))
}

func (s *LocalStore) ListPlaylistItems(playlistID int64) ([]PlaylistItem, error) {
	rows, err := s.db.Query(
		`SELECT id, playlist_id, platform, video_vid, creator_id, creator_name, platform_vid, title, cover_url,
		        upload_time, download_time, sort_order, created_at
		 FROM playlist_items
		 WHERE playlist_id = ?
		 ORDER BY sort_order ASC, id ASC`,
		playlistID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]PlaylistItem, 0)
	for rows.Next() {
		var item PlaylistItem
		if err := rows.Scan(
			&item.ID,
			&item.PlaylistID,
			&item.Platform,
			&item.VideoVID,
			&item.CreatorID,
			&item.CreatorName,
			&item.PlatformVID,
			&item.Title,
			&item.CoverURL,
			&item.UploadTime,
			&item.DownloadTime,
			&item.SortOrder,
			&item.CreatedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (s *LocalStore) AddVideoToPlaylist(playlistID int64, video VideoRef) (PlaylistItem, error) {
	video = normalizeVideoRef(video)
	if err := validateVideoRef(video); err != nil {
		return PlaylistItem{}, err
	}
	if _, err := s.playlistByID(playlistID); err != nil {
		return PlaylistItem{}, err
	}
	var sortOrder int64
	if err := s.db.QueryRow(`SELECT COALESCE(MAX(sort_order), 0) + 1 FROM playlist_items WHERE playlist_id = ?`, playlistID).Scan(&sortOrder); err != nil {
		return PlaylistItem{}, err
	}
	ts := nowString()
	result, err := s.db.Exec(
		`INSERT INTO playlist_items(
			playlist_id, platform, video_vid, creator_id, creator_name, platform_vid, title, cover_url,
			upload_time, download_time, sort_order, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		playlistID,
		video.Platform,
		video.VideoVID,
		video.CreatorID,
		video.CreatorName,
		video.PlatformVID,
		video.Title,
		video.CoverURL,
		video.UploadTime,
		video.DownloadTime,
		sortOrder,
		ts,
	)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			return PlaylistItem{}, errors.New("该视频已经在播放列表中")
		}
		return PlaylistItem{}, err
	}
	if _, err := s.db.Exec(`UPDATE playlists SET updated_at = ? WHERE id = ?`, ts, playlistID); err != nil {
		return PlaylistItem{}, err
	}
	itemID, err := result.LastInsertId()
	if err != nil {
		return PlaylistItem{}, err
	}
	return s.playlistItemByID(itemID)
}

func (s *LocalStore) playlistItemByID(id int64) (PlaylistItem, error) {
	var item PlaylistItem
	err := s.db.QueryRow(
		`SELECT id, playlist_id, platform, video_vid, creator_id, creator_name, platform_vid, title, cover_url,
		        upload_time, download_time, sort_order, created_at
		 FROM playlist_items
		 WHERE id = ?`,
		id,
	).Scan(
		&item.ID,
		&item.PlaylistID,
		&item.Platform,
		&item.VideoVID,
		&item.CreatorID,
		&item.CreatorName,
		&item.PlatformVID,
		&item.Title,
		&item.CoverURL,
		&item.UploadTime,
		&item.DownloadTime,
		&item.SortOrder,
		&item.CreatedAt,
	)
	return item, err
}

func (s *LocalStore) RemovePlaylistItem(itemID int64) error {
	var playlistID int64
	if err := s.db.QueryRow(`SELECT playlist_id FROM playlist_items WHERE id = ?`, itemID).Scan(&playlistID); err != nil {
		return err
	}
	_, err := s.db.Exec(`DELETE FROM playlist_items WHERE id = ?`, itemID)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`UPDATE playlists SET updated_at = ? WHERE id = ?`, nowString(), playlistID)
	return err
}

func (s *LocalStore) ReorderPlaylistItems(playlistID int64, itemIDs []int64) error {
	if _, err := s.playlistByID(playlistID); err != nil {
		return err
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for index, itemID := range itemIDs {
		result, err := tx.Exec(
			`UPDATE playlist_items SET sort_order = ? WHERE playlist_id = ? AND id = ?`,
			index+1,
			playlistID,
			itemID,
		)
		if err != nil {
			return err
		}
		affected, err := result.RowsAffected()
		if err != nil {
			return err
		}
		if affected == 0 {
			return errors.New("播放列表排序包含无效条目")
		}
	}
	if _, err := tx.Exec(`UPDATE playlists SET updated_at = ? WHERE id = ?`, nowString(), playlistID); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *LocalStore) IsFavorite(platform string, videoVID string) (bool, error) {
	favorites, err := s.FavoritesPlaylist()
	if err != nil {
		return false, err
	}
	var count int
	err = s.db.QueryRow(
		`SELECT COUNT(*) FROM playlist_items WHERE playlist_id = ? AND platform = ? AND video_vid = ?`,
		favorites.ID,
		strings.TrimSpace(platform),
		strings.TrimSpace(videoVID),
	).Scan(&count)
	return count > 0, err
}

func (s *LocalStore) ToggleFavorite(video VideoRef) (bool, error) {
	favorites, err := s.FavoritesPlaylist()
	if err != nil {
		return false, err
	}
	isFavorite, err := s.IsFavorite(video.Platform, video.VideoVID)
	if err != nil {
		return false, err
	}
	if isFavorite {
		_, err := s.db.Exec(
			`DELETE FROM playlist_items WHERE playlist_id = ? AND platform = ? AND video_vid = ?`,
			favorites.ID,
			video.Platform,
			video.VideoVID,
		)
		return false, err
	}
	if _, err := s.AddVideoToPlaylist(favorites.ID, video); err != nil {
		return false, err
	}
	return true, nil
}

func normalizeVideoRef(video VideoRef) VideoRef {
	video.Platform = strings.TrimSpace(video.Platform)
	video.VideoVID = strings.TrimSpace(video.VideoVID)
	video.CreatorID = strings.TrimSpace(video.CreatorID)
	video.CreatorName = strings.TrimSpace(video.CreatorName)
	video.PlatformVID = strings.TrimSpace(video.PlatformVID)
	video.Title = strings.TrimSpace(video.Title)
	video.CoverURL = strings.TrimSpace(video.CoverURL)
	video.UploadTime = strings.TrimSpace(video.UploadTime)
	video.DownloadTime = strings.TrimSpace(video.DownloadTime)
	return video
}

func validateVideoRef(video VideoRef) error {
	if video.Platform != "bilibili" && video.Platform != "ytb" {
		return errors.New("未知平台")
	}
	if video.VideoVID == "" || video.CreatorID == "" || video.Title == "" {
		return errors.New("视频引用信息不完整")
	}
	return nil
}

func (s *LocalStore) ListHistory() ([]HistoryItem, error) {
	if err := s.PruneHistory(); err != nil {
		return nil, err
	}
	rows, err := s.db.Query(
		`SELECT id, platform, video_vid, creator_id, creator_name, platform_vid, title, cover_url, upload_time,
		        download_time, last_watched_at, watch_count, last_position_seconds, created_at, updated_at
		 FROM watch_history
		 ORDER BY last_watched_at DESC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]HistoryItem, 0)
	for rows.Next() {
		var item HistoryItem
		if err := rows.Scan(
			&item.ID,
			&item.Platform,
			&item.VideoVID,
			&item.CreatorID,
			&item.CreatorName,
			&item.PlatformVID,
			&item.Title,
			&item.CoverURL,
			&item.UploadTime,
			&item.DownloadTime,
			&item.LastWatchedAt,
			&item.WatchCount,
			&item.LastPositionSeconds,
			&item.CreatedAt,
			&item.UpdatedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (s *LocalStore) RecordHistory(video VideoRef, positionSeconds float64) error {
	settings, err := s.Settings()
	if err != nil {
		return err
	}
	if !settings.HistoryEnabled {
		return nil
	}
	video = normalizeVideoRef(video)
	if err := validateVideoRef(video); err != nil {
		return err
	}
	private, err := s.IsVideoPrivate(video.Platform, video.CreatorID, video.VideoVID)
	if err != nil {
		return err
	}
	if private {
		return nil
	}
	ts := nowString()
	_, err = s.db.Exec(
		`INSERT INTO watch_history(
			platform, video_vid, creator_id, creator_name, platform_vid, title, cover_url, upload_time,
			download_time, last_watched_at, watch_count, last_position_seconds, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
		ON CONFLICT(platform, video_vid) DO UPDATE SET
			creator_id = excluded.creator_id,
			creator_name = excluded.creator_name,
			platform_vid = excluded.platform_vid,
			title = excluded.title,
			cover_url = excluded.cover_url,
			upload_time = excluded.upload_time,
			download_time = excluded.download_time,
			last_watched_at = excluded.last_watched_at,
			watch_count = watch_count + 1,
			last_position_seconds = excluded.last_position_seconds,
			updated_at = excluded.updated_at`,
		video.Platform,
		video.VideoVID,
		video.CreatorID,
		video.CreatorName,
		video.PlatformVID,
		video.Title,
		video.CoverURL,
		video.UploadTime,
		video.DownloadTime,
		ts,
		positionSeconds,
		ts,
		ts,
	)
	if err != nil {
		return err
	}
	return s.PruneHistory()
}

func (s *LocalStore) UpdateHistoryPosition(video VideoRef, positionSeconds float64) error {
	settings, err := s.Settings()
	if err != nil {
		return err
	}
	if !settings.HistoryEnabled {
		return nil
	}
	video = normalizeVideoRef(video)
	if err := validateVideoRef(video); err != nil {
		return err
	}
	private, err := s.IsVideoPrivate(video.Platform, video.CreatorID, video.VideoVID)
	if err != nil {
		return err
	}
	if private {
		return nil
	}
	ts := nowString()
	_, err = s.db.Exec(
		`UPDATE watch_history
		 SET last_position_seconds = ?, updated_at = ?
		 WHERE platform = ? AND video_vid = ?`,
		positionSeconds,
		ts,
		video.Platform,
		video.VideoVID,
	)
	return err
}

func (s *LocalStore) PruneHistory() error {
	settings, err := s.Settings()
	if err != nil {
		return err
	}
	if settings.HistoryRetentionDays <= 0 {
		return nil
	}
	cutoff := time.Now().UTC().AddDate(0, 0, -settings.HistoryRetentionDays).Format(time.RFC3339Nano)
	_, err = s.db.Exec(`DELETE FROM watch_history WHERE last_watched_at < ?`, cutoff)
	return err
}

func (s *LocalStore) ClearHistory() error {
	_, err := s.db.Exec(`DELETE FROM watch_history`)
	return err
}

func (s *LocalStore) HasPrivacyPin() (bool, error) {
	var count int
	err := s.db.QueryRow(`SELECT COUNT(*) FROM secure_settings WHERE key = ?`, settingPrivacyPIN).Scan(&count)
	return count > 0, err
}

func (s *LocalStore) SetPrivacyPin(pin string) error {
	if err := validatePIN(pin); err != nil {
		return err
	}
	exists, err := s.HasPrivacyPin()
	if err != nil {
		return err
	}
	if exists {
		return errors.New("PIN 已设置")
	}
	hash, err := hashPIN(pin)
	if err != nil {
		return err
	}
	return s.setSecureSetting(settingPrivacyPIN, hash)
}

func (s *LocalStore) VerifyPrivacyPin(pin string) (bool, error) {
	stored, err := s.secureSetting(settingPrivacyPIN)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return verifyPINHash(stored, pin), nil
}

func (s *LocalStore) ChangePrivacyPin(oldPIN string, newPIN string) error {
	ok, err := s.VerifyPrivacyPin(oldPIN)
	if err != nil {
		return err
	}
	if !ok {
		return errors.New("旧 PIN 不正确")
	}
	if err := validatePIN(newPIN); err != nil {
		return err
	}
	hash, err := hashPIN(newPIN)
	if err != nil {
		return err
	}
	return s.setSecureSetting(settingPrivacyPIN, hash)
}

func validatePIN(pin string) error {
	pin = strings.TrimSpace(pin)
	if len(pin) < 4 || len(pin) > 12 {
		return errors.New("PIN 长度需要为 4 到 12 位")
	}
	for _, ch := range pin {
		if ch < '0' || ch > '9' {
			return errors.New("PIN 只能包含数字")
		}
	}
	return nil
}

func hashPIN(pin string) (string, error) {
	salt := make([]byte, 16)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	sum := sha256.Sum256([]byte(base64.StdEncoding.EncodeToString(salt) + ":" + pin))
	return base64.StdEncoding.EncodeToString(salt) + ":" + base64.StdEncoding.EncodeToString(sum[:]), nil
}

func verifyPINHash(stored, pin string) bool {
	parts := strings.SplitN(stored, ":", 2)
	if len(parts) != 2 {
		return false
	}
	sum := sha256.Sum256([]byte(parts[0] + ":" + pin))
	return parts[1] == base64.StdEncoding.EncodeToString(sum[:])
}

func (s *LocalStore) secureSetting(key string) (string, error) {
	var value string
	err := s.db.QueryRow(`SELECT value FROM secure_settings WHERE key = ?`, key).Scan(&value)
	return value, err
}

func (s *LocalStore) setSecureSetting(key, value string) error {
	_, err := s.db.Exec(
		`INSERT INTO secure_settings(key, value) VALUES (?, ?)
		 ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
		key,
		value,
	)
	return err
}

func (s *LocalStore) ListPrivacyRules() ([]PrivacyRule, error) {
	rows, err := s.db.Query(
		`SELECT id, type, platform, creator_id, creator_name, video_vid, platform_vid, title, cover_url, created_at
		 FROM privacy_rules
		 ORDER BY creator_name ASC, creator_id ASC, type ASC, title ASC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	rules := make([]PrivacyRule, 0)
	for rows.Next() {
		var rule PrivacyRule
		if err := rows.Scan(
			&rule.ID,
			&rule.Type,
			&rule.Platform,
			&rule.CreatorID,
			&rule.CreatorName,
			&rule.VideoVID,
			&rule.PlatformVID,
			&rule.Title,
			&rule.CoverURL,
			&rule.CreatedAt,
		); err != nil {
			return nil, err
		}
		rules = append(rules, rule)
	}
	return rules, rows.Err()
}

func (s *LocalStore) AddPrivacyCreator(video VideoRef) (PrivacyRule, error) {
	video = normalizeVideoRef(video)
	if video.Platform != "bilibili" && video.Platform != "ytb" {
		return PrivacyRule{}, errors.New("未知平台")
	}
	if video.CreatorID == "" {
		return PrivacyRule{}, errors.New("缺少 UP 主/创作者标识")
	}
	ts := nowString()
	result, err := s.db.Exec(
		`INSERT INTO privacy_rules(type, platform, creator_id, creator_name, created_at)
		 VALUES (?, ?, ?, ?, ?)
		 ON CONFLICT(type, platform, creator_id, video_vid) DO UPDATE SET
			creator_name = excluded.creator_name`,
		privacyTypeCreator,
		video.Platform,
		video.CreatorID,
		video.CreatorName,
		ts,
	)
	if err != nil {
		return PrivacyRule{}, err
	}
	id, _ := result.LastInsertId()
	if id == 0 {
		return s.findPrivacyRule(privacyTypeCreator, video.Platform, video.CreatorID, "")
	}
	return s.privacyRuleByID(id)
}

func (s *LocalStore) AddPrivacyVideo(video VideoRef) (PrivacyRule, error) {
	video = normalizeVideoRef(video)
	if err := validateVideoRef(video); err != nil {
		return PrivacyRule{}, err
	}
	ts := nowString()
	result, err := s.db.Exec(
		`INSERT INTO privacy_rules(type, platform, creator_id, creator_name, video_vid, platform_vid, title, cover_url, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		 ON CONFLICT(type, platform, creator_id, video_vid) DO UPDATE SET
			creator_name = excluded.creator_name,
			platform_vid = excluded.platform_vid,
			title = excluded.title,
			cover_url = excluded.cover_url`,
		privacyTypeVideo,
		video.Platform,
		video.CreatorID,
		video.CreatorName,
		video.VideoVID,
		video.PlatformVID,
		video.Title,
		video.CoverURL,
		ts,
	)
	if err != nil {
		return PrivacyRule{}, err
	}
	id, _ := result.LastInsertId()
	if id == 0 {
		return s.findPrivacyRule(privacyTypeVideo, video.Platform, video.CreatorID, video.VideoVID)
	}
	return s.privacyRuleByID(id)
}

func (s *LocalStore) RemovePrivacyRule(id int64) error {
	_, err := s.db.Exec(`DELETE FROM privacy_rules WHERE id = ?`, id)
	return err
}

func (s *LocalStore) IsVideoPrivate(platform string, creatorID string, videoVID string) (bool, error) {
	var count int
	err := s.db.QueryRow(
		`SELECT COUNT(*) FROM privacy_rules
		 WHERE platform = ?
		   AND (
			(type = ? AND creator_id = ?)
			OR
			(type = ? AND creator_id = ? AND video_vid = ?)
		   )`,
		strings.TrimSpace(platform),
		privacyTypeCreator,
		strings.TrimSpace(creatorID),
		privacyTypeVideo,
		strings.TrimSpace(creatorID),
		strings.TrimSpace(videoVID),
	).Scan(&count)
	return count > 0, err
}

func (s *LocalStore) privacyRuleByID(id int64) (PrivacyRule, error) {
	var rule PrivacyRule
	err := s.db.QueryRow(
		`SELECT id, type, platform, creator_id, creator_name, video_vid, platform_vid, title, cover_url, created_at
		 FROM privacy_rules WHERE id = ?`,
		id,
	).Scan(
		&rule.ID,
		&rule.Type,
		&rule.Platform,
		&rule.CreatorID,
		&rule.CreatorName,
		&rule.VideoVID,
		&rule.PlatformVID,
		&rule.Title,
		&rule.CoverURL,
		&rule.CreatedAt,
	)
	return rule, err
}

func (s *LocalStore) findPrivacyRule(ruleType, platform, creatorID, videoVID string) (PrivacyRule, error) {
	var id int64
	err := s.db.QueryRow(
		`SELECT id FROM privacy_rules WHERE type = ? AND platform = ? AND creator_id = ? AND video_vid = ?`,
		ruleType,
		platform,
		creatorID,
		videoVID,
	).Scan(&id)
	if err != nil {
		return PrivacyRule{}, err
	}
	return s.privacyRuleByID(id)
}

func groupPrivateVideos(rules []PrivacyRule) map[string][]PrivacyRule {
	grouped := make(map[string][]PrivacyRule)
	for _, rule := range rules {
		key := rule.Platform + ":" + rule.CreatorID
		grouped[key] = append(grouped[key], rule)
	}
	for key := range grouped {
		sort.SliceStable(grouped[key], func(i, j int) bool {
			return grouped[key][i].Title < grouped[key][j].Title
		})
	}
	return grouped
}
