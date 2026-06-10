import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../state/AuthContext';

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { settings } = useAuth();
  const mode = settings?.theme === 'dark' ? 'dark' : 'light';

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === 'dark' ? '#84c7c2' : '#2f6f73'
          },
          secondary: {
            main: mode === 'dark' ? '#d4a06e' : '#9a5f2f'
          },
          background: {
            default: mode === 'dark' ? '#101716' : '#f6f7f4',
            paper: mode === 'dark' ? '#17211f' : '#ffffff'
          },
          text: {
            primary: mode === 'dark' ? '#eef5f2' : '#1d2525',
            secondary: mode === 'dark' ? '#aebfba' : '#60706f'
          }
        },
        shape: {
          borderRadius: 8
        },
        typography: {
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
          h4: {
            fontWeight: 700,
            letterSpacing: 0
          },
          h5: {
            fontWeight: 700,
            letterSpacing: 0
          },
          h6: {
            fontWeight: 700,
            letterSpacing: 0
          },
          button: {
            textTransform: 'none',
            fontWeight: 600,
            letterSpacing: 0
          }
        },
        components: {
          MuiCard: {
            styleOverrides: {
              root: {
                borderRadius: 8,
                boxShadow: 'none'
              }
            }
          },
          MuiButton: {
            defaultProps: {
              disableElevation: true
            }
          }
        }
      }),
    [mode]
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

