import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography
} from '@mui/material';
import {
  Clock,
  FileText,
  Heart,
  Library,
  ListVideo,
  LogOut,
  Settings,
  Shield,
  SlidersHorizontal
} from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { useI18n } from '../i18n/I18nContext';

const drawerWidth = 224;

const navItems = [
  { to: '/library', labelKey: 'nav.library', icon: <Library size={19} /> },
  { to: '/playlists', labelKey: 'nav.playlists', icon: <ListVideo size={19} /> },
  { to: '/favorites', labelKey: 'nav.favorites', icon: <Heart size={19} /> },
  { to: '/history', labelKey: 'nav.history', icon: <Clock size={19} /> },
  { to: '/privacy', labelKey: 'nav.privacy', icon: <Shield size={19} /> },
  { to: '/settings', labelKey: 'common.settings', icon: <SlidersHorizontal size={19} /> }
];

export function AppShell() {
  const { user, logout, settings } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const visibleNavItems = settings?.developer_mode_enabled
    ? [...navItems, { to: '/logs', labelKey: 'nav.logs', icon: <FileText size={19} /> }]
    : navItems;

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 1, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Toolbar sx={{ minHeight: 58 }}>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Sakura Stream
          </Typography>
          <Tooltip title={t('common.settings')}>
            <IconButton onClick={() => navigate('/settings')} aria-label={t('common.settings')}>
              <Settings size={19} />
            </IconButton>
          </Tooltip>
          <Avatar sx={{ width: 30, height: 30, mx: 1, bgcolor: 'primary.main', fontSize: 14 }}>
            {user?.username?.slice(0, 1).toUpperCase() || 'U'}
          </Avatar>
          <Typography variant="body2" color="text.secondary" sx={{ mr: 2 }}>
            {user?.username}
          </Typography>
          <Button startIcon={<LogOut size={17} />} onClick={() => void handleLogout()} color="inherit">
            {t('common.logout')}
          </Button>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            pt: '58px',
            borderRight: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper'
          }
        }}
      >
        <List sx={{ p: 1.25 }}>
          {visibleNavItems.map((item) => (
            <ListItemButton
              key={item.to}
              component={NavLink}
              to={item.to}
              sx={{
                borderRadius: 1,
                mb: 0.5,
                '&.active': {
                  bgcolor: 'action.selected',
                  color: 'primary.main',
                  '& .MuiListItemIcon-root': { color: 'primary.main' }
                }
              }}
            >
              <ListItemIcon sx={{ minWidth: 34 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={t(item.labelKey)} primaryTypographyProps={{ fontSize: 14, fontWeight: 600 }} />
            </ListItemButton>
          ))}
        </List>
        <Divider />
      </Drawer>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          pt: '58px',
          height: '100vh',
          overflow: 'auto'
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
