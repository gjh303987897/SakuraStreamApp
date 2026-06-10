import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AppLanguage, AppThemeMode, ClientSettings, User } from '../types';
import { api, getAccessToken, setAccessToken, setBackendBase } from '../lib/api';
import { localApi } from '../lib/local';

interface AuthContextValue {
  user: User | null;
  settings: ClientSettings | null;
  loading: boolean;
  error: string;
  authenticated: boolean;
  login: (backendBase: string, username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  saveBackendBase: (value: string) => Promise<void>;
  saveHistorySettings: (enabled: boolean, retentionDays: number) => Promise<void>;
  saveAppearanceSettings: (language: AppLanguage, theme: AppThemeMode) => Promise<void>;
  saveDeveloperSettings: (enabled: boolean, retentionDays: number) => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<ClientSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshMe = useCallback(async () => {
    const data = await api.me();
    setUser(data.user);
  }, []);

  useEffect(() => {
    let alive = true;
    async function boot() {
      setLoading(true);
      setError('');
      try {
        const nextSettings = await localApi.getSettings();
        if (!alive) return;
        setSettings(nextSettings);
        setBackendBase(nextSettings.backend_base);
        if (nextSettings.backend_base && getAccessToken()) {
          const refreshed = await api.refresh();
          if (refreshed) {
            setUser(refreshed.user);
          } else {
            setAccessToken('');
          }
        }
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : '启动失败');
        }
      } finally {
        if (alive) {
          setLoading(false);
        }
      }
    }
    void boot();
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback(async (backendBase: string, username: string, password: string) => {
    const nextSettings = await localApi.saveBackendBase(backendBase);
    setSettings(nextSettings);
    setBackendBase(nextSettings.backend_base);
    const data = await api.login(username, password);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const saveBackendBase = useCallback(async (value: string) => {
    const nextSettings = await localApi.saveBackendBase(value);
    setSettings(nextSettings);
    setBackendBase(nextSettings.backend_base);
  }, []);

  const saveHistorySettings = useCallback(async (enabled: boolean, retentionDays: number) => {
    const nextSettings = await localApi.saveHistorySettings(enabled, retentionDays);
    setSettings(nextSettings);
  }, []);

  const saveAppearanceSettings = useCallback(async (language: AppLanguage, theme: AppThemeMode) => {
    const nextSettings = await localApi.saveAppearanceSettings(language, theme);
    setSettings(nextSettings);
  }, []);

  const saveDeveloperSettings = useCallback(async (enabled: boolean, retentionDays: number) => {
    const nextSettings = await localApi.saveDeveloperSettings(enabled, retentionDays);
    setSettings(nextSettings);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      settings,
      loading,
      error,
      authenticated: Boolean(user),
      login,
      logout,
      saveBackendBase,
      saveHistorySettings,
      saveAppearanceSettings,
      saveDeveloperSettings,
      refreshMe
    }),
    [error, loading, login, logout, refreshMe, saveAppearanceSettings, saveBackendBase, saveDeveloperSettings, saveHistorySettings, settings, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
