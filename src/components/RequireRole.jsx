import { ROLES, ACCESS_ROLES } from '../constants/access.js';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tr, useLanguage } from '../i18n/language';

function SessionLoading() {
  useLanguage();
  return <div role="status" style={{display:'grid',placeItems:'center',minHeight:'100vh',padding:16,color:'#2E5B7A',textAlign:'center'}}>
    {tr('Connecting to Car Booking… Please wait.','Đang kết nối lại Car Booking…')}
  </div>;
}

export function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <SessionLoading/>;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
  return children;
}

export function RequireRoles({ roles, children }) {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.enabled === false || user?.active === false || !roles.includes(user?.role)) return <Navigate to={user?.role === ROLES.ADMIN ? '/dashboard' : '/dashboard'} replace />;
  return children;
}

export function RequireAdmin({ children }) {
  return <RequireRoles roles={ACCESS_ROLES.USERS}>{children}</RequireRoles>;
}
