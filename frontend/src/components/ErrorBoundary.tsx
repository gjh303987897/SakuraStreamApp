import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Alert, Box, Button, Paper, Typography } from '@mui/material';
import { useI18n } from '../i18n/I18nContext';

interface ErrorBoundaryWrapperProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryProps extends ErrorBoundaryWrapperProps {
  title: string;
  description: string;
  reloadLabel: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

class ErrorBoundaryImpl extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page render failed', error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }
    return (
      <Box sx={{ p: 3, display: 'grid', placeItems: 'center', minHeight: 360 }}>
        <Paper sx={{ p: 3, maxWidth: 680, border: '1px solid', borderColor: 'divider' }}>
          <Typography variant="h5" sx={{ mb: 1 }}>
            {this.props.title}
          </Typography>
          <Alert severity="error" sx={{ mb: 2 }}>
            {this.state.error.message || 'Unknown render error'}
          </Alert>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {this.props.description}
          </Typography>
          <Button variant="contained" onClick={() => window.location.reload()}>
            {this.props.reloadLabel}
          </Button>
        </Paper>
      </Box>
    );
  }
}

export function ErrorBoundary({ children, resetKey }: ErrorBoundaryWrapperProps) {
  const { t } = useI18n();
  return (
    <ErrorBoundaryImpl
      resetKey={resetKey}
      title={t('common.errorFallback')}
      description={t('common.errorDescription')}
      reloadLabel={t('common.reloadPage')}
    >
      {children}
    </ErrorBoundaryImpl>
  );
}
