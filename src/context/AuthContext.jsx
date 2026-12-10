import { DATA_EVENT, relevant } from '../car/realtime.js';
import { AUTH_STORAGE_KEYS } from '../constants/ui.js';
import { ROLES } from '../constants/access.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import globalApi, { authStorage } from '../routes/globalApi';
import { canCreateBooking, canManageCars, canReviewCars, canManageBookings, canManageRooms, canManageUsers, canViewAllBookings, isReadOnlyViewer } from '../auth/roles';

const AuthContext = createContext(null);
const AUTH_TYPE_KEY = AUTH_STORAGE_KEYS.authenticationType;

const toUiUser = (user) => user ? ({
  id: user.id,
  username: user.username,
  domainAccount: user.domainAccount || '',
  accountSource: user.accountSource || 'SYSTEM',
  email: user.email,
  fullName: user.fullName,
  name: user.fullName,
  department: user.department || '',
  role: user.role,
  requestApprover: user.requestApprover === true,
  active: user.enabled !== false,
  enabled: user.enabled !== false,
  initials: String(user.fullName || user.domainAccount || user.username || 'US').trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase()).join('') || 'US'
}) : null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authenticationType, setAuthenticationType] = useState(() => sessionStorage.getItem(AUTH_TYPE_KEY) || '');
  const [loading, setLoading] = useState(Boolean(authStorage.getToken()));

  const logout = useCallback(() => {
    authStorage.clear();
    sessionStorage.removeItem(AUTH_TYPE_KEY);
    setAuthenticationType('');
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const token=authStorage.getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const current = await globalApi.auth.me();
      if(authStorage.getToken()!==token)return null;
      const mapped = toUiUser(current);
      setUser(old=>JSON.stringify(old)===JSON.stringify(mapped)?old:mapped);
      return mapped;
    } catch (error) {
      if(authStorage.getToken()===token&&[401,403].includes(error?.status))logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => { refreshMe(); }, [refreshMe]);
  useEffect(() => {
    const unauthorized = () => logout();
    const onToken=e=>{if(e.key===AUTH_STORAGE_KEYS.token){setUser(null);if(authStorage.getToken()){setLoading(true);void refreshMe();}else logout();}};
    const onData=e=>{if(relevant(e,['USER_CHANGED'])&&authStorage.getToken())void refreshMe();};
    window.addEventListener('car-booking:unauthorized', unauthorized);
    window.addEventListener('storage',onToken);window.addEventListener(DATA_EVENT,onData);
    return () => {window.removeEventListener('car-booking:unauthorized', unauthorized);window.removeEventListener('storage',onToken);window.removeEventListener(DATA_EVENT,onData);};
  }, [logout,refreshMe]);

  const login = useCallback(async (identifier, password, loginType = 'DOMAIN') => {
    try {
      const response = await globalApi.auth.login(identifier, password, loginType);
      authStorage.setToken(response.token);
      const mapped = toUiUser(response.user);
      const authType = response.authenticationType || loginType;
      sessionStorage.setItem(AUTH_TYPE_KEY, authType);
      setAuthenticationType(authType);
      setUser(mapped);
      return { ok: true, user: mapped, authenticationType: authType, domainUser: response.domainUser || null };
    } catch (error) {
      authStorage.clear();
      sessionStorage.removeItem(AUTH_TYPE_KEY);
      setAuthenticationType('');
      setUser(null);
      return { ok: false, message: error?.message || 'Username/email or password is incorrect.' };
    }
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login,
    logout,
    refreshMe,
    authenticationType,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === ROLES.ADMIN,
    isViewer: user?.role === ROLES.VIEWER,
    isRoomManager: user?.role === ROLES.ROOM_MANAGER,
    canViewAllBookings: canViewAllBookings(user),
    canManageBookings: canManageBookings(user),
    canManageRooms: canManageRooms(user),
    canManageUsers: canManageUsers(user),
    canCreateBooking: canCreateBooking(user),
    canManageCars: canManageCars(user),
    canReviewCars: canReviewCars(user),
    isReadOnly: isReadOnlyViewer(user)
  }), [user, loading, login, logout, refreshMe, authenticationType]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
