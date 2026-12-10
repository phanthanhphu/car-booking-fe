import { useSyncExternalStore } from 'react';
import vi from './vi.json';
const KEY = 'car-booking.language';
function readLanguage() { try { return localStorage.getItem(KEY) === 'vi' ? 'vi' : 'en'; } catch { return 'en'; } }
let language = readLanguage();
const listeners = new Set();
const subscribe = callback => { listeners.add(callback); return () => listeners.delete(callback); };
export const getLanguage = () => language;
function notify(next) {
  if (next === language) return;
  language = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  listeners.forEach(callback => callback());
}
export function setLanguage(next) {
  if (next !== 'en' && next !== 'vi') return;
  try { localStorage.setItem(KEY, next); } catch { /* storage disabled: keep session preference */ }
  notify(next);
}
if (typeof document !== 'undefined') document.documentElement.lang = language;
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) notify(readLanguage()); });
export function useLanguage() { return useSyncExternalStore(subscribe, getLanguage, () => 'en'); }
// Legacy server messages remain valid. Rename known display phrases only, never arbitrary user data.
const carWords = { Vehicle:'Car', Vehicles:'Cars', vehicle:'car', vehicles:'cars' };
const displayCarWords = key => key.replace(/\b(Vehicles|Vehicle|vehicles|vehicle)\b/g, word => carWords[word]);
export function t(key) {
  if (typeof key !== 'string') return key;
  const capacity = /^Not enough seats\. This trip requires (\d+) seats, but the selected (?:vehicle|car) has only (\d+) seats\. Please select a larger (?:vehicle|car)\.$/.exec(key);
  if (capacity) return language === 'vi'
    ? `Không đủ ghế. Chuyến cần ${capacity[1]} ghế, xe đã chọn chỉ có ${capacity[2]} ghế. Hãy chọn xe lớn hơn.`
    : `Not enough seats. This trip requires ${capacity[1]} seats, but the selected car has only ${capacity[2]} seats. Please select a larger car.`;
  if (Object.prototype.hasOwnProperty.call(vi,key)) return language === 'vi' ? vi[key] : displayCarWords(key);
  return key;
}
export function tr(en, vn) { return language === 'vi' ? vn : en; }
export function locale() { return language === 'vi' ? 'vi-VN' : 'en-GB'; }
export function paginationText({from,to,count}) { return `${from}–${to} ${tr('of','trên')} ${count === -1 ? `${tr('more than','hơn')} ${to}` : count}`; }
export function paginationAria(type) { return ({first:tr('Go to first page','Trang đầu'),last:tr('Go to last page','Trang cuối'),next:tr('Go to next page','Trang tiếp theo'),previous:tr('Go to previous page','Trang trước')})[type] || type; }
export function roleLabel(role) { return language === 'vi' ? ({ADMIN:'Quản trị viên',CAR_MANAGER:'Quản lý điều phối xe',ROOM_MANAGER:'Cấp trên',MANAGER:'Cấp trên',USER:'Nhân viên',VIEWER:'Chỉ xem'})[role] || role : role === 'ROOM_MANAGER' ? 'MANAGER' : role === 'CAR_MANAGER' ? 'Car Booking Manager' : role; }
