import { dateKey } from '../utils/date.js';

// Travel allowance province/zone lookup matching the company DATA table (sheet 1. Lịch xe).
export const DEFAULT_POLICY_RATES = {
  blockHours: 6,
  zone1Rate: 60000,
  zone2Rate: 65000,
  zone3Rate: 80000,
  zoneRates: [
    { zone: 1, rate: 60000 },
    { zone: 2, rate: 65000 },
    { zone: 3, rate: 80000 }
  ]
};

export function policyZoneRates(source) {
  if (Array.isArray(source?.zoneRates)) {
    return source.zoneRates
      .map((z) => ({ zone: Number(z.zone), rate: Number(z.rate) }))
      .filter((z) => Number.isInteger(z.zone) && z.zone >= 1 && Number.isFinite(z.rate) && z.rate >= 0)
      .sort((a, b) => a.zone - b.zone);
  }
  return [
    { zone: 1, rate: Number.isFinite(source?.zone1Rate) ? source.zone1Rate : DEFAULT_POLICY_RATES.zone1Rate },
    { zone: 2, rate: Number.isFinite(source?.zone2Rate) ? source.zone2Rate : DEFAULT_POLICY_RATES.zone2Rate },
    { zone: 3, rate: Number.isFinite(source?.zone3Rate) ? source.zone3Rate : DEFAULT_POLICY_RATES.zone3Rate }
  ];
}

export function zoneRateFor(zone, source) {
  if (!Number.isInteger(zone) || zone <= 0) return 0;
  const match = policyZoneRates(source).find((z) => z.zone === zone);
  return match ? match.rate : 0;
}

export const PROVINCE_ZONES = [
  { province: 'Sóc Trăng', zone: 0, aliases: ['soc trang', 'bsl'] },
  { province: 'Bạc Liêu', zone: 0, aliases: ['bac lieu'] },
  { province: 'Hậu Giang', zone: 0, aliases: ['hau giang'] },
  { province: 'Cần Thơ', zone: 1, aliases: ['can tho'] },
  { province: 'Vĩnh Long', zone: 1, aliases: ['vinh long'] },
  { province: 'Trà Vinh', zone: 1, aliases: ['tra vinh'] },
  { province: 'Cà Mau', zone: 1, aliases: ['ca mau'] },
  { province: 'Long An', zone: 2, aliases: ['long an'] },
  { province: 'Tiền Giang', zone: 2, aliases: ['tien giang'] },
  { province: 'Bến Tre', zone: 2, aliases: ['ben tre'] },
  { province: 'An Giang', zone: 2, aliases: ['an giang'] },
  { province: 'Đồng Tháp', zone: 2, aliases: ['dong thap'] },
  { province: 'Kiên Giang', zone: 2, aliases: ['kien giang'] },
  { province: 'HCM', zone: 3, aliases: ['hcm', 'ho chi minh', 'tp.hcm', 'tp hcm', 'sai gon', 'saigon', 'tan son nhat', 'quan 7', 'quan 1', 'quan 3', 'cat lai', 'yoh', 'bsh'] },
  { province: 'Bình Dương', zone: 3, aliases: ['binh duong'] },
  { province: 'Đồng Nai', zone: 3, aliases: ['dong nai'] },
  { province: 'Bà Rịa Vũng Tàu', zone: 3, aliases: ['ba ria', 'vung tau', 'brvt'] },
  { province: 'Tây Ninh', zone: 3, aliases: ['tay ninh'] },
  { province: 'Bình Phước', zone: 3, aliases: ['binh phuoc'] }
];

export const ZONE_OPTIONS = [
  { value: 0, vi: 'Zone 0 (Nội tỉnh — 0đ)', en: 'Zone 0 (Local — 0 VND)' },
  { value: 1, vi: 'Zone 1 (60.000đ / 6h)', en: 'Zone 1 (60,000 / 6h)' },
  { value: 2, vi: 'Zone 2 (65.000đ / 6h)', en: 'Zone 2 (65,000 / 6h)' },
  { value: 3, vi: 'Zone 3 (80.000đ / 6h)', en: 'Zone 3 (80,000 / 6h)' }
];

export const EXPENSE_FIELDS = [
  { key: 'washingFee', vi: 'Rửa xe, vá vỏ, khác (VNĐ)', en: 'Washing, tire patch, others' },
  { key: 'accommodationFee', vi: 'Phòng ở (VNĐ)', en: 'Accommodation' },
  { key: 'parkingFee', vi: 'Phí gửi xe (VNĐ)', en: 'Parking fee' },
  { key: 'botFee', vi: 'Vé BOT (VNĐ)', en: 'BOT, others' },
  { key: 'fuelFee', vi: 'Xăng dầu đổ ngoài (VNĐ)', en: 'External fuel' },
  { key: 'fuelLiters', vi: 'Số lít xăng/dầu', en: 'Fuel liters', step: '0.01' }
];

export function parseVndInput(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return String(Number(digits));
}

export function formatVndInput(value) {
  if (value === '' || value === null || value === undefined) return '';
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  const num = Number(digits);
  return Number.isFinite(num) ? new Intl.NumberFormat('vi-VN').format(num) : '';
}

export function asciiName(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

const norm = (value) => asciiName(value).toLowerCase().replace(/\s+/g, ' ');

export function findPolicyForDate(date, policies = []) {
  if (!policies?.length) return null;
  const day = date ? dateKey(date) : '';
  if (!day) return policies[0] || null;
  return policies.find((p) => {
    const from = String(p.effectiveFrom || '').slice(0, 10);
    const to = p.effectiveTo ? String(p.effectiveTo).slice(0, 10) : '9999-12-31';
    return from && day >= from && day <= to;
  }) || null;
}

export function inferZone(text, policy = null) {
  const hay = norm(text);
  if (!hay) return null;
  const policyProvinces = policy?.provinces || [];
  for (const row of policyProvinces) {
    const pNorm = norm(row.province);
    if (!pNorm) continue;
    const escaped = pNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay)) {
      return { province: row.province, zone: row.zone };
    }
  }
  for (const entry of PROVINCE_ZONES) {
    for (const alias of entry.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay)) {
        const override = policyProvinces.find((r) => norm(r.province) === norm(entry.province));
        return override
          ? { province: override.province, zone: override.zone }
          : { province: entry.province, zone: entry.zone };
      }
    }
  }
  return null;
}

export function resolveTripZone(group, locations = [], policy = null) {
  const byId = new Map();
  const byName = new Map();
  for (const loc of locations || []) {
    if (loc?.id) byId.set(loc.id, loc);
    if (loc?.name) byName.set(norm(loc.name), loc);
  }
  let best = null;
  const consider = (candidate) => {
    if (!candidate || candidate.zone == null) return;
    if (!best || candidate.zone > best.zone) best = candidate;
  };
  const fromLocation = (loc, fallbackText) => {
    if (loc) {
      const prov = String(loc.province ?? '').trim();
      const inferred = inferZone(prov || `${loc.name || ''} ${loc.address || ''}`, policy);
      const zone = inferred?.zone ?? (Number.isInteger(loc.zone) ? loc.zone : null);
      const province = prov || inferred?.province || '';
      if (zone != null) consider({ province, zone });
      return;
    }
    const inferred = inferZone(fallbackText, policy);
    if (inferred) consider(inferred);
  };
  for (const b of group || []) {
    if (b.tripRoute?.length) {
      for (const s of b.tripRoute) {
        const loc = (s.id && byId.get(s.id)) || byName.get(norm(String(s.name || '').split('—')[0]));
        fromLocation(loc, s.name);
      }
    }
    fromLocation(b.pickupLocationId && byId.get(b.pickupLocationId), b.pickupLocation);
    for (const w of b.waypoints || []) {
      const loc = (w.id && byId.get(w.id)) || byName.get(norm(String(w.name || '').split('—')[0]));
      fromLocation(loc, w.name);
    }
    fromLocation(b.destinationId && byId.get(b.destinationId), b.destination);
  }
  return best || { province: '', zone: null };
}

export function emptyExpenseDraft(expenses) {
  const out = {};
  for (const f of EXPENSE_FIELDS) {
    const v = expenses?.[f.key];
    out[f.key] = v === null || v === undefined ? '' : String(v);
  }
  return out;
}

export function parseExpenseDraft(draft) {
  if (!draft) return null;
  const out = {};
  let any = false;
  for (const f of EXPENSE_FIELDS) {
    const raw = String(draft[f.key] ?? '').trim();
    if (raw === '') {
      out[f.key] = null;
    } else {
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) return { error: f.key };
      out[f.key] = num;
      any = true;
    }
  }
  return any ? out : null;
}

export function expensesEqual(a, b) {
  for (const f of EXPENSE_FIELDS) {
    const va = a?.[f.key] ?? null;
    const vb = b?.[f.key] ?? null;
    if (va !== vb) return false;
  }
  return true;
}

export function calcAllowanceSummary(trip, expenses) {
  const startMs = trip?.start instanceof Date ? trip.start.getTime() : NaN;
  const endMs = trip?.end instanceof Date ? trip.end.getTime() : NaN;
  const valid = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs;
  const blockHours = Number(trip?.blockHours) > 0 ? Number(trip.blockHours) : DEFAULT_POLICY_RATES.blockHours;
  const unit = zoneRateFor(trip?.zone, trip);
  let days = null;
  let blocks = 0;
  if (valid) {
    const mins = Math.round((endMs - startMs) / 60000);
    days = Math.floor(mins / 1440) + 1;
    if (Number.isInteger(trip?.zone)) {
      blocks = Math.ceil(Math.floor(mins / 60) / blockHours);
    }
  }
  const meal = unit > 0 ? blocks * unit : 0;
  const ex = expenses || {};
  const extra = ['washingFee', 'accommodationFee', 'parkingFee', 'botFee', 'fuelFee']
    .reduce((sum, k) => sum + (typeof ex[k] === 'number' && Number.isFinite(ex[k]) ? ex[k] : 0), 0);
  return { days, blocks, unit, meal, extra, total: meal + extra };
}


