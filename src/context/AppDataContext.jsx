import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import globalApi, { authStorage, APP_EVENT_WS_URL, request } from '../routes/globalApi';
import { useAuth } from './AuthContext';
import { retainEqual } from '../car/stableRefresh';
import { connectCarEvents } from '../car/carEditEvents.js';
import { ALL, DATA_EVENT, SIGNAL_KEY, createInvalidationBatch } from '../car/realtime.js';
import { createRefreshQueue } from '../car/stableRefresh';

// Shared application state for Car Booking only: account management and notifications.
// This provider only owns account management and notifications.
const AppDataContext = createContext(null);
const mapUser = (user) => ({
  id: user.id,
  username: user.username,
  domainAccount: user.domainAccount || '',
  accountSource: user.accountSource || 'SYSTEM',
  name: user.fullName,
  fullName: user.fullName,
  email: user.email,
  department: user.department || '',
  reportingManagerId: user.reportingManagerId || '',
  role: user.role,
  canViewAllDashboard: user.canViewAllDashboard === true,
  canManageSchedules: user.canManageSchedules === true,
  active: user.enabled !== false
});

export function AppDataProvider({ children }) {

  const { user: sessionUser, isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [notification, setNotification] = useState(null);
  const [appNotifications, setAppNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const notify = useCallback((message, severity = 'success') => setNotification({ id: Date.now(), message, severity }), []);
  const clearNotification = useCallback(() => setNotification(null), []);
  const fail = useCallback((error, fallback = 'Operation failed.') => {
    notify(error?.message || fallback, 'error');
    return false;
  }, [notify]);

  const notificationFlight = useRef(null);
  const notificationRevision = useRef(0);
  const pendingNotificationWrites = useRef(0);
  const refreshNotifications = useCallback(async () => {
    if (!sessionUser) { setAppNotifications(old=>old.length?[]:old); setUnreadNotificationCount(0); return []; }
    const token = authStorage.getToken();
    if (pendingNotificationWrites.current) return [];
    if (notificationFlight.current?.token === token) return notificationFlight.current.promise;
    const revision = notificationRevision.current;
    const promise = Promise.all([globalApi.notifications.list(), globalApi.notifications.unreadCount()]).then(([messages,count])=>{
      if (authStorage.getToken() === token && notificationRevision.current === revision) {
        setAppNotifications(old=>retainEqual(old,messages||[]));
        setUnreadNotificationCount(Number(count?.count||0));
      }
      return messages||[];
    }).finally(()=>{if(notificationFlight.current?.promise===promise)notificationFlight.current=null;});
    notificationFlight.current={token,promise};
    return promise;
  }, [sessionUser?.id]);

  const markNotificationRead = useCallback(async (id) => {
    if (!id) return false;
    notificationRevision.current++; pendingNotificationWrites.current++;
    try {
      const updated = await globalApi.notifications.markRead(id);
      setAppNotifications((current) => current.map((n) => n.id === id ? updated : n));
      setUnreadNotificationCount((count) => Math.max(0, count - 1));
      return updated;
    } catch (error) { return fail(error, 'Unable to mark notification as read.'); }
    finally { pendingNotificationWrites.current--; }
  }, [fail]);

  const markAllNotificationsRead = useCallback(async () => {
    notificationRevision.current++; pendingNotificationWrites.current++;
    try {
      await globalApi.notifications.markAllRead();
      setAppNotifications((current) => current.map((n) => ({ ...n, read: true, readAt: n.readAt || new Date().toISOString() })));
      setUnreadNotificationCount(0);
      return true;
    } catch (error) { return fail(error, 'Unable to update notifications.'); }
    finally { pendingNotificationWrites.current--; }
  }, [fail]);

  const refreshUsers = useCallback(async () => {
    if (!sessionUser || !isAdmin) { setUsers([]); return []; }
    const token=authStorage.getToken();
    const next = (await globalApi.admin.users.list()).map(mapUser);
    if(authStorage.getToken()===token)setUsers(old=>retainEqual(old,next));
    return next;
  }, [sessionUser?.id, isAdmin]);

  const refreshAll = useCallback(async () => {
    if (!sessionUser) { setUsers([]); setAppNotifications([]); setUnreadNotificationCount(0); return; }
    setLoading(true);
    const requests = [refreshNotifications()];
    if (isAdmin) requests.push(refreshUsers());
    try { await Promise.all(requests); }
    catch (error) { fail(error, 'Unable to load Car Booking account information.'); }
    finally { setLoading(false); }
  }, [sessionUser?.id, isAdmin, refreshUsers, refreshNotifications, fail]);

  useEffect(() => { refreshAll(); }, [refreshAll]);
  useEffect(() => {
    const token=authStorage.getToken();
    if (!sessionUser?.id || !token) return;
    const valid=()=>authStorage.getToken()===token;
    const notificationQueue=createRefreshQueue(()=>refreshNotifications().catch(()=>{}));
    const usersQueue=createRefreshQueue(()=>refreshUsers().catch(()=>{}));
    const batch=createInvalidationBatch(types=>{
      if(!valid())return;
      window.dispatchEvent(new CustomEvent(DATA_EVENT,{detail:types}));
      if(types.includes(ALL)||types.some(t=>t==='NOTIFICATION_CHANGED'||t.startsWith('CAR_'))) notificationQueue.refresh();
      if(isAdmin&&(types.includes(ALL)||types.includes('USER_CHANGED'))) usersQueue.refresh();
    });
    const local=e=>batch.push(e.detail);
    const storage=e=>{if(e.key===SIGNAL_KEY&&e.newValue){try{batch.push(JSON.parse(e.newValue).type);}catch{}}};
    const wake=()=>{if(!document.hidden&&valid())batch.push(ALL);};
    const stop=connectCarEvents({url:APP_EVENT_WS_URL,ticket:()=>request('/api/auth/ws-ticket',{method:'POST'}),sessionValid:valid,onChange:type=>batch.push(type)});
    window.addEventListener('car-booking:local-mutation',local);
    window.addEventListener('storage',storage);
    window.addEventListener('focus',wake);
    window.addEventListener('online',wake);
    window.addEventListener('pageshow',wake);
    document.addEventListener('visibilitychange',wake);
    const interval=window.setInterval(()=>{if(!document.hidden&&valid()){notificationQueue.refresh();if(isAdmin)usersQueue.refresh();}},30000);
    return ()=>{stop();batch.dispose();notificationQueue.dispose();usersQueue.dispose();window.clearInterval(interval);
      window.removeEventListener('car-booking:local-mutation',local);window.removeEventListener('storage',storage);window.removeEventListener('focus',wake);window.removeEventListener('online',wake);window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',wake);};
  }, [sessionUser?.id, isAdmin, refreshNotifications, refreshUsers]);

  const addUser = useCallback(async (form) => {
    if (!isAdmin) throw new Error('Admin permission is required.');
    try {
      const created = mapUser(await globalApi.admin.users.create({
        username: String(form.username || '').trim(), email: String(form.email || '').trim(),
        fullName: String(form.name || form.fullName || '').trim(), department: String(form.department || '').trim(),
        password: form.password, role: form.role || 'USER', enabled: form.active !== false,
        canViewAllDashboard: form.canViewAllDashboard === true,
        canManageSchedules: form.canManageSchedules === true
      }));
      setUsers((current) => [created, ...current]); notify('User created successfully.'); return created;
    } catch (error) { notify(error?.message || 'Unable to create user.', 'error'); throw error; }
  }, [isAdmin, notify]);

  const updateUser = useCallback(async (id, form) => {
    if (!isAdmin) throw new Error('Admin permission is required.');
    try {
      const updated = mapUser(await globalApi.admin.users.update(id, {
        email: String(form.email || '').trim(), fullName: String(form.name || form.fullName || '').trim(),
        department: String(form.department || '').trim(), role: form.role, enabled: form.active !== false,
        canViewAllDashboard: form.canViewAllDashboard === true,
        canManageSchedules: form.canManageSchedules === true
      }));
      setUsers((current) => current.map((u) => u.id === id ? updated : u)); notify('User profile updated.'); return updated;
    } catch (error) { notify(error?.message || 'Unable to update user.', 'error'); throw error; }
  }, [isAdmin, notify]);

  const toggleUser = useCallback(async (id) => {
    if (!isAdmin) return fail(new Error('Admin permission is required.'));
    const target = users.find((u) => u.id === id);
    if (!target) return false;
    try {
      const updated = mapUser(await globalApi.admin.users.setEnabled(id, !target.active));
      setUsers((current) => current.map((u) => u.id === id ? updated : u)); notify(updated.active ? 'User enabled.' : 'User disabled.'); return updated;
    } catch (error) { return fail(error, 'Unable to change account status.'); }
  }, [isAdmin, users, notify, fail]);

  const resetUserPassword = useCallback(async (id) => {
    if (!isAdmin) throw new Error('Admin permission is required.');
    try {
      const response = await globalApi.admin.users.resetPassword(id);
      if (response.token && id === sessionUser?.id) authStorage.setToken(response.token);
      notify('Password reset completed.'); return response.temporaryPassword;
    } catch (error) { notify(error?.message || 'Unable to reset password.', 'error'); throw error; }
  }, [isAdmin, sessionUser?.id, notify]);

  const deleteUser = useCallback(async (id) => {
    if (!isAdmin) return fail(new Error('Admin permission is required.'));
    try { await globalApi.admin.users.delete(id); setUsers((current) => current.filter((u) => u.id !== id)); notify('User deleted.'); return true; }
    catch (error) { return fail(error, 'Unable to delete user.'); }
  }, [isAdmin, notify, fail]);

  const value = useMemo(() => ({
    users, loading, notification, clearNotification, showNotification: notify,
    appNotifications, unreadNotificationCount, refreshNotifications, markNotificationRead, markAllNotificationsRead,
    refreshAll, refreshUsers, addUser, updateUser, toggleUser, resetUserPassword, deleteUser
  }), [users, loading, notification, clearNotification, notify, appNotifications, unreadNotificationCount,
    refreshNotifications, markNotificationRead, markAllNotificationsRead, refreshAll, refreshUsers,
    addUser, updateUser, toggleUser, resetUserPassword, deleteUser]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside AppDataProvider');
  return context;
}
