import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, LinearProgress } from '@mui/material';
import type { ReactNode } from 'react';
import { useAuth } from './state/AuthContext';
import { AppShell } from './layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { LibraryPage } from './pages/LibraryPage';
import { CreatorVideosPage } from './pages/CreatorVideosPage';
import { PlayerPage } from './pages/PlayerPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { PlaylistDetailPage } from './pages/PlaylistDetailPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HistoryPage } from './pages/HistoryPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SettingsPage } from './pages/SettingsPage';
import { LogsPage } from './pages/LogsPage';
import { ErrorBoundary } from './components/ErrorBoundary';

function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, authenticated } = useAuth();
  if (loading) {
    return <LinearProgress />;
  }
  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const { loading, authenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh' }}>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Routes>
        <Route path="/login" element={authenticated ? <Navigate to="/library" replace /> : <LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/library" replace />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="library/:platform/:creatorId" element={<CreatorVideosPage />} />
          <Route path="playlists" element={<PlaylistsPage />} />
          <Route path="playlists/:playlistId" element={<PlaylistDetailPage />} />
          <Route path="favorites" element={<FavoritesPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="logs" element={<LogsPage />} />
          <Route path="player/library/:platform/:creatorId/:videoId" element={<PlayerPage source="library" />} />
          <Route path="player/playlist/:playlistId/:videoId" element={<PlayerPage source="playlist" />} />
          <Route path="player/favorites/:videoId" element={<PlayerPage source="favorites" />} />
          <Route path="player/history/:videoId" element={<PlayerPage source="history" />} />
          <Route path="player/privacy/:videoId" element={<PlayerPage source="privacy" />} />
        </Route>
        <Route path="*" element={<Navigate to={authenticated ? '/library' : '/login'} replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
