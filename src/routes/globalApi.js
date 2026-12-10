import { AUTH_STORAGE_KEYS } from '../constants/ui.js';
import { mutationType, signalMutation } from '../car/realtime.js';
import { RUNTIME_NETWORK } from '../config/network.js';

export const API_BASE_URL = RUNTIME_NETWORK.apiBaseUrl;
export const APP_EVENT_WS_URL = RUNTIME_NETWORK.appEventWsUrl;
const TOKEN_KEY = AUTH_STORAGE_KEYS.token;

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token) => token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY),
  clear: () => localStorage.removeItem(TOKEN_KEY)
};

export async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = authStorage.getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, cache: 'no-store', headers });
  if (response.status === 401 && authStorage.getToken() === token) {
    authStorage.clear();
    window.dispatchEvent(new CustomEvent('car-booking:unauthorized'));
  }
  if (!response.ok) {
    let payload = null;
    try { payload = await response.json(); } catch { /* Response may not include JSON. */ }
    const details = Array.isArray(payload?.details) && payload.details.length ? `: ${payload.details.join('; ')}` : '';
    const error = new Error(`${payload?.message || `Request failed (${response.status})`}${details}`);
    error.status = response.status;
    error.code = payload?.code || 'HTTP_ERROR';
    error.details = payload?.details || [];
    throw error;
  }
  if (token && authStorage.getToken() === token) signalMutation(mutationType(path, options.method));
  if (response.status === 204) return null;
  const result = await response.text();
  return result ? JSON.parse(result) : null;
}

export const globalApi = {
  auth: {
    login: (identifier, password, loginType = 'DOMAIN') => request('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ loginType, identifier, username: identifier, password })
    }),
    me: () => request('/api/auth/me')
  },
  admin: {
    users: {
      list: () => request('/api/admin/users'),
      create: (data) => request('/api/admin/users', { method: 'POST', body: JSON.stringify(data) }),
      update: (id, data) => request(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      setEnabled: (id, enabled) => request(`/api/admin/users/${id}/enabled`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),
      resetPassword: (id) => request(`/api/admin/users/${id}/reset-password`, { method: 'POST' }),
      delete: (id) => request(`/api/admin/users/${id}`, { method: 'DELETE' })
    }
  },
  notifications: {
    list: () => request('/api/notifications'),
    unreadCount: () => request('/api/notifications/unread-count'),
    markRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: () => request('/api/notifications/read-all', { method: 'PATCH' })
  }
};
export default globalApi;
