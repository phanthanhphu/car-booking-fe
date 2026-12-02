import { canManageCars } from '../auth/roles.js';
import { t as uiText, tr, roleLabel, useLanguage } from '../i18n/language';
import './DesktopWorkspace.css';
import LanguageSwitch from '../i18n/LanguageSwitch';
import { APP_BRANDING } from '../constants/branding.js';
import { NAV_ITEMS as items, PAGE_META as pageMeta } from '../constants/navigation.js';
import { LAYOUT_DIMENSIONS } from '../constants/ui.js';
import { ROLES } from '../constants/access.js';
import { useMemo, useState } from 'react';
import { formatDateTime, formatDateTimeInText } from '../utils/date.js';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar, Avatar, Badge, Box, Button, Collapse, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText,
  Menu, MenuItem, Stack, Toolbar, Tooltip, Typography, useMediaQuery, Snackbar, Alert
} from '@mui/material';
import { desktopTheme } from './DesktopTheme';
import { useTheme, ThemeProvider } from '@mui/material/styles';
import DirectionsCarOutlined from '@mui/icons-material/DirectionsCarOutlined';
import MenuRounded from '@mui/icons-material/MenuRounded';
import SettingsSuggestOutlined from '@mui/icons-material/SettingsSuggestOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import NotificationsNoneOutlined from '@mui/icons-material/NotificationsNoneOutlined';
import DoneAllRounded from '@mui/icons-material/DoneAllRounded';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useCarLoad } from '../car/CarShared';


function notificationTime(value) {
  return value ? formatDateTime(value) : '';
}

export default function DashboardLayout() {
  useLanguage();

  const baseTheme = useTheme();
  const theme = useMemo(()=>desktopTheme(baseTheme),[baseTheme]);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { notification, clearNotification, appNotifications, unreadNotificationCount, markNotificationRead, markAllNotificationsRead } = useAppData();
  const downLG = false;
  const [open, setOpen] = useState(!downLG);
  const [managementOpen, setManagementOpen] = useState(true);
  const [adminOpen, setAdminOpen] = useState(true);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationAnchorEl, setNotificationAnchorEl] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = canManageCars(user); // visual treatment only; system menu remains ADMIN-only
  const drawerOpen = downLG ? mobileOpen : open;
  const meta = pageMeta[location.pathname] || ['Workspace', 'Car Booking System'];
  const bookingItems = useMemo(() => items.filter((x) => x.section === 'Booking' && (!x.roles || x.roles.includes(user?.role))), [user?.role]);
  const {rows: designatedRequests} = useCarLoad('/car-bookings/manager', {enabled: user?.role === ROLES.USER});
  const hasDesignatedRequests = designatedRequests.length > 0;
  const managementItems = useMemo(() => items.filter((x) => x.section === 'Management' && (x.roles?.includes(user?.role) || (x.path === '/manager-approvals' && user?.role === ROLES.USER && hasDesignatedRequests))), [user?.role,hasDesignatedRequests]);
  const adminItems = useMemo(() => items.filter((x) => x.section === 'Admin' && x.roles?.includes(user?.role)), [user?.role]);

  const navItem = (item) => {
    const Icon = item.icon;
    const selected = location.pathname === item.path;
    return (
      <Tooltip key={item.path} title={!drawerOpen ? uiText(item.title) : ''} placement="right">
        <ListItemButton
          component={NavLink}
          to={item.path}
          selected={selected}
          aria-current={selected ? 'page' : undefined}
          aria-label={uiText(item.title)}
          onClick={() => downLG && setMobileOpen(false)}
          sx={{
            minHeight: drawerOpen ? 34 : 36,
            px: drawerOpen ? 1.2 : 0.5,
            mx: drawerOpen ? 0.55 : 0.25,
            my: 0.12,
            borderRadius: '4px',
            justifyContent: drawerOpen ? 'flex-start' : 'center',
            color: isAdmin ? (selected?'#FFFFFF':'#E0EAF0') : selected ? '#1E3A52' : '#5C6B7A',
            border: '1px solid transparent',
            '&:hover': { bgcolor: isAdmin?'#2B4C64':'#F4F7FA' },
            '&.Mui-selected': {
              bgcolor: isAdmin ? '#35617D' : drawerOpen ? '#E7EFF4' : 'transparent',
              borderColor: isAdmin?'transparent':drawerOpen ? '#D4E2EB' : 'transparent',
              ...(isAdmin && drawerOpen ? { boxShadow:'inset 3px 0 #A9C8B2' } : {}),
              '&:hover': { bgcolor: isAdmin?'#406B85':'#E7EFF4' }
            }
          }}
        >
          <ListItemIcon sx={{ minWidth: drawerOpen ? 31 : 0, color: isAdmin?(selected?'#FFFFFF':'#C3D6E2'):selected ? '#2E5B7A' : '#5C6B7A', justifyContent: 'center' }}>
            <Icon sx={{ fontSize: drawerOpen ? 19 : 21 }} />
          </ListItemIcon>
          {drawerOpen ? <ListItemText primary={uiText(item.title)} primaryTypographyProps={{ noWrap: false, sx:{lineHeight:1.25,overflowWrap:"anywhere"}, fontSize: '0.82rem', fontWeight: selected ? 650 : 500 }} /> : null}
        </ListItemButton>
      </Tooltip>
    );
  };

  const openNotification = async (item) => {
    if (!item.read) await markNotificationRead(item.id);
    setNotificationAnchorEl(null);
    if (item.actionPath) {
      const path = item.actionPath.startsWith('/') ? item.actionPath : '/my-car-bookings';
      navigate(['BOOKING','CAR_BOOKING'].includes(item.entityType) && item.entityId ? `${path}${path.includes('?') ? '&' : '?'}booking=${encodeURIComponent(item.entityId)}` : path);
    }
  };

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: isAdmin?'#1E3A52':'#FFFFFF', backgroundImage: isAdmin?'none':'linear-gradient(180deg,#FFFFFF 0%,#F8FAFC 100%)' }}>
      <Box sx={{ minHeight: 64, borderBottom: isAdmin?'1px solid #3A566A':'1px solid #D9E1E8', display: 'flex', alignItems: 'center', px: drawerOpen ? 1.5 : 0, justifyContent: drawerOpen ? 'flex-start' : 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9, minWidth: 0 }}>
          <Box sx={{width:34,height:34,display:'grid',placeItems:'center',border:'1px solid',borderColor:isAdmin?'#7296AD':'#D9E1E8',borderRadius:'4px',color:isAdmin?'#FFFFFF':'#2E5B7A',flexShrink:0}}><DirectionsCarOutlined fontSize="small"/></Box>
          {drawerOpen ? (
            <Box sx={{minWidth:0}}><Typography sx={{color:isAdmin?'#FFFFFF':'#1E3A52',fontSize:'1rem',lineHeight:1.2,fontWeight:650}}>{uiText("Car Booking")}</Typography><Typography sx={{color:isAdmin?'#C3D6E2':'#5C6B7A',fontSize:11,letterSpacing:1.3,mt:.3}}>YOUNGONE</Typography></Box>
          ) : null}
        </Box>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', px: drawerOpen ? 0.75 : 0.45, py: drawerOpen ? 1 : 0.75 }}>
        {drawerOpen ? <Typography sx={{ px: 1.3, pt: 0.5, pb: 0.45, fontSize: '.7rem', fontWeight: 600, color: isAdmin?'#B9CBD7':'#5C6B7A', textTransform: 'uppercase', letterSpacing: 0.65 }}>{uiText("Workspace")}</Typography> : null}
        <List disablePadding>{bookingItems.map(navItem)}</List>

        {managementItems.length ? <>
          <Divider sx={{ my: 0.4, borderColor: isAdmin?'#3A566A':'#EDF2F7' }} />
          {drawerOpen ? (
            <ListItemButton onClick={() => setManagementOpen((v) => !v)} sx={{ minHeight: 36, mx: 0.55, px: 1.2, borderRadius: '4px', color: isAdmin?'#E0EAF0':'#5C6B7A', '&:hover': { bgcolor: isAdmin?'#2B4C64':'#F4F7FA' } }}>
              <ListItemIcon sx={{ minWidth: 31, color: isAdmin?'#C3D6E2':'#5C6B7A' }}><SettingsSuggestOutlined sx={{ fontSize: 19 }} /></ListItemIcon>
              <ListItemText primary={uiText("Operations")} primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 700 }} />
              {managementOpen ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
            </ListItemButton>
          ) : null}
          <Collapse in={!drawerOpen || managementOpen} timeout="auto" unmountOnExit={false}>
            <List disablePadding>{isAdmin ? <>{managementItems.filter(x=>['/manager-approvals','/car-assignments'].includes(x.path)).map(navItem)}{drawerOpen&&<Typography sx={{px:1.3,pt:.7,pb:.3,fontSize:11,fontWeight:700,color:'#B9CBD7',letterSpacing:1}}>{uiText("FLEET DIRECTORY")}</Typography>}{managementItems.filter(x=>['/vehicles','/drivers','/car-locations'].includes(x.path)).map(navItem)}{drawerOpen&&<Typography sx={{px:1.3,pt:.7,pb:.3,fontSize:11,fontWeight:700,color:'#B9CBD7',letterSpacing:1}}>{uiText("INSIGHTS")}</Typography>}{managementItems.filter(x=>x.path==='/car-reports').map(navItem)}</>:managementItems.map(navItem)}</List>
          </Collapse>
        </> : null}

        {adminItems.length ? <>
          <Divider sx={{ my: 0.4, borderColor: isAdmin?'#3A566A':'#EDF2F7' }} />
          {drawerOpen ? (
            <ListItemButton onClick={() => setAdminOpen((v) => !v)} sx={{ minHeight: 36, mx: 0.55, px: 1.2, borderRadius: '4px', color: isAdmin?'#E0EAF0':'#5C6B7A', '&:hover': { bgcolor: isAdmin?'#2B4C64':'#F4F7FA' } }}>
              <ListItemIcon sx={{ minWidth: 31, color: isAdmin?'#C3D6E2':'#5C6B7A' }}><AdminPanelSettingsOutlined sx={{ fontSize: 19 }} /></ListItemIcon>
              <ListItemText primary={uiText("Administration")} primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 700 }} />
              {adminOpen ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
            </ListItemButton>
          ) : null}
          <Collapse in={!drawerOpen || adminOpen} timeout="auto" unmountOnExit={false}>
            <List disablePadding>{adminItems.map(navItem)}</List>
          </Collapse>
        </> : null}
      </Box>

      {drawerOpen ? (
        <Box sx={{ px: 1.4, py: 1.1, borderTop: '1px solid #D9E1E8' }}>
          <Typography sx={{ fontSize: '.78rem', color: '#94A3B8', fontWeight: 650 }}>{uiText(APP_BRANDING.footerCredit)}</Typography>
        </Box>
      ) : null}
    </Box>
  );

  return (
    <ThemeProvider theme={theme}><Box sx={{ display: 'flex', width: '100%', height: '100vh', maxHeight: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      {!downLG ? (
        <Drawer
          variant="permanent"
          open={open}
          sx={{
            width: open ? 248 : LAYOUT_DIMENSIONS.miniDrawerWidth,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: open ? 248 : LAYOUT_DIMENSIONS.miniDrawerWidth,
              overflowX: 'hidden',
              borderRight: '1px solid #D9E1E8',
              transition: 'none',
              boxShadow: '8px 0 24px rgba(24,54,84,.03)'
            }
          }}
        >{drawer}</Drawer>
      ) : (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ '& .MuiDrawer-paper': { width: 248, borderRight: '1px solid #D9E1E8', borderTopRightRadius: 18, borderBottomRightRadius: 18 } }}
        >{drawer}</Drawer>
      )}

      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          ml: downLG ? 0 : `${open ? 248 : LAYOUT_DIMENSIONS.miniDrawerWidth}px`,
          width: downLG ? '100%' : `calc(100% - ${open ? 248 : LAYOUT_DIMENSIONS.miniDrawerWidth}px)`,
          bgcolor: '#FFFFFF',
          color: '#2D4358',
          borderBottom: '1px solid #D9E1E8',
          boxShadow: '0 1px 0 rgba(15,23,42,.03)',
          transition: 'none'
        }}
      >
        <Toolbar sx={{ minHeight: `${52}px !important`, px: { xs: 1, sm: 1.5, lg: 2 }, gap: 1 }}>
          <IconButton aria-label={open?uiText("Collapse sidebar"):uiText("Expand sidebar")} onClick={() => downLG ? setMobileOpen(true) : setOpen((v) => !v)} sx={{ width: 36, height: 36, borderRadius: '4px', color: '#5C6B7A', bgcolor: '#F4F7FA', border: '1px solid #D9E1E8', '&:hover': { bgcolor: '#EEF3F7' } }}>
            <MenuRounded sx={{ fontSize: 20 }} />
          </IconButton>
          <Stack spacing={0.1} sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ color: '#1E3A52', fontSize: '1rem', fontWeight: 650, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{uiText(meta[0])}</Typography>
          </Stack>
          <LanguageSwitch/>
          <Tooltip title={unreadNotificationCount > 0 ? tr(`${unreadNotificationCount} unread notification${unreadNotificationCount > 1 ? "s" : ""}`,`${unreadNotificationCount} thông báo chưa đọc`) : uiText("Notifications")}>
            <IconButton
              aria-label={uiText("Notifications")}
              onClick={(e) => setNotificationAnchorEl(e.currentTarget)}
              sx={{ width: 38, height: 38, borderRadius: '4px', color: unreadNotificationCount > 0 ? '#2E5B7A' : '#5C6B7A', bgcolor: unreadNotificationCount > 0 ? '#E7EFF4' : '#F7F9FC', border: '1px solid #D9E1E8', '&:hover': { bgcolor: '#E7EFF4' } }}
            >
              <Badge badgeContent={unreadNotificationCount} max={99} color="error" overlap="circular" sx={{ '& .MuiBadge-badge': { fontSize: '.78rem', minWidth: 17, height: 17, px: 0.45, fontWeight: 650 } }}>
                <NotificationsNoneOutlined sx={{ fontSize: 20 }} />
              </Badge>
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={notificationAnchorEl}
            open={Boolean(notificationAnchorEl)}
            onClose={() => setNotificationAnchorEl(null)}
            PaperProps={{ sx: { mt: 0.7, width: { xs: 330, sm: 390 }, maxWidth: 'calc(100vw - 20px)', maxHeight: 480, borderRadius: '4px', border: '1px solid #D9E1E8', boxShadow: '0 20px 64px rgba(24,54,84,.16)', overflow: 'hidden' } }}
            MenuListProps={{ disablePadding: true }}
          >
            <Box sx={{ px: 1.7, py: 1.25, display: 'flex', alignItems: 'center', gap: 1, borderBottom: '1px solid #D9E1E8', bgcolor: '#FBFCFE' }}>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 650, color: '#1E3A52' }}>{uiText("Notifications")}</Typography>
                <Typography sx={{ fontSize: '.78rem', color: '#5C6B7A' }}>{unreadNotificationCount ? tr(`${unreadNotificationCount} unread`,`${unreadNotificationCount} chưa đọc`) : uiText("You are all caught up")}</Typography>
              </Box>
              <Button
                size="small"
                startIcon={<DoneAllRounded sx={{ fontSize: '16px !important' }} />}
                disabled={unreadNotificationCount === 0}
                onClick={(e) => { e.stopPropagation(); markAllNotificationsRead(); }}
                sx={{ textTransform: 'none', fontSize: '0.7rem', fontWeight: 650, minWidth: 0, px: 1 }}
              >{uiText("Mark all read")}</Button>
            </Box>
            <Box sx={{ maxHeight: 405, overflowY: 'auto' }}>
              {appNotifications.length === 0 ? (
                <Box sx={{ px: 2, py: 4.5, textAlign: 'center' }}>
                  <NotificationsNoneOutlined sx={{ fontSize: 32, color: '#B4C0CD', mb: 0.7 }} />
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 650, color: '#52677D' }}>{uiText("No notifications yet")}</Typography>
                  <Typography sx={{ fontSize: '.78rem', color: '#8A9AAD', mt: 0.3 }}>{uiText("Car booking and account updates will appear here.")}</Typography>
                </Box>
              ) : appNotifications.map((item) => (
                <MenuItem
                  key={item.id}
                  onClick={() => openNotification(item)}
                  sx={{ alignItems: 'flex-start', whiteSpace: 'normal', gap: 1, py: 1.15, px: 1.5, borderBottom: '1px solid #F0F3F7', bgcolor: item.read ? '#FFFFFF' : '#F2F7FF', '&:hover': { bgcolor: item.read ? '#F8FAFC' : '#E5EEF3' } }}
                >
                  <Box sx={{ width: 8, pt: 0.7, flexShrink: 0 }}>
                    {!item.read ? <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#2E5B7A' }} /> : null}
                  </Box>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" alignItems="baseline" spacing={1}>
                      <Typography sx={{ flex: 1, fontSize: '0.76rem', fontWeight: item.read ? 500 : 650, color: '#1E3A52', lineHeight: 1.3 }}>{uiText(item.title)}</Typography>
                      <Typography sx={{ fontSize: '.78rem', color: '#94A3B8', flexShrink: 0 }}>{notificationTime(item.createdAt)}</Typography>
                    </Stack>
                    <Typography sx={{ mt: 0.25, fontSize: '.78rem', color: '#60758A', lineHeight: 1.4 }}>{formatDateTimeInText(item.message)}</Typography>
                  </Box>
                </MenuItem>
              ))}
            </Box>
          </Menu>

          <IconButton aria-label={uiText("Account menu")} onClick={(e) => setAnchorEl(e.currentTarget)} sx={{ width: 46, height: 46, p: 0.4, borderRadius: '50%' }}>
            <Avatar sx={{ width: 38, height: 38, bgcolor: '#E5EEF3', color: '#2E5B7A', border: '1px solid #C3D6E2', fontSize: '0.82rem', fontWeight: 650 }}>{user?.initials || user?.fullName?.slice(0, 2).toUpperCase() || 'U'}</Avatar>
          </IconButton>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)} PaperProps={{ sx: { mt: 0.6, minWidth: 220, borderRadius: '4px', border: '1px solid #D9E1E8', boxShadow: '0 18px 60px rgba(24,54,84,.14)' } }}>
            <Box sx={{ px: 2, py: 1.3 }}><Typography sx={{ fontSize: '0.82rem', fontWeight: 650, color: '#1E3A52' }}>{user?.fullName || 'User'}</Typography><Typography sx={{ fontSize: '0.7rem', color: '#5C6B7A' }}>{user?.email || ''}</Typography><Typography sx={{ mt: .2, fontSize: '.78rem', color: user?.role === ROLES.ADMIN ? '#7C3AED' : '#2E5B7A', fontWeight: 650 }}>{roleLabel(user?.role || ROLES.USER)}</Typography></Box>
            <Divider />
            <MenuItem onClick={() => { logout(); setAnchorEl(null); navigate('/login', { replace: true }); }} sx={{ fontSize: '0.78rem', gap: 1 }}><LogoutOutlined sx={{ fontSize: 18 }} />{" " + uiText("Sign out")}</MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Snackbar open={Boolean(notification)} autoHideDuration={3200} onClose={clearNotification} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} sx={{ mt: 6.5 }}>
        <Alert onClose={clearNotification} severity={notification?.severity || 'success'} variant="filled" sx={{ width: '100%', minWidth: 320 }}>
          {uiText(notification?.message || '')}
        </Alert>
      </Snackbar>

      <Box component="main" className="desktop-main corporate-workspace" sx={{ flexGrow:1,minWidth:0,width: `calc(100% - ${open ? 248 : LAYOUT_DIMENSIONS.miniDrawerWidth}px)`, pt:'52px' }}>
        <Box key={location.pathname} className="desktop-page" role="region" aria-label={uiText(meta[0])}><Outlet /></Box>
      </Box>
    </Box></ThemeProvider>
  );
}
