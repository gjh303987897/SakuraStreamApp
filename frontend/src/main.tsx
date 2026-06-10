import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './state/AuthContext';
import { I18nProvider } from './i18n/I18nContext';
import { AppThemeProvider } from './theme/AppThemeProvider';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <I18nProvider>
          <AppThemeProvider>
            <App />
          </AppThemeProvider>
        </I18nProvider>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);
