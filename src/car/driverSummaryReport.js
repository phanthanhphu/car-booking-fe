import { formatDate } from '../utils/date.js';
import { PROVINCE_ZONES, calcAllowanceSummary } from './allowanceZones.js';
import { SUMMARY_LEAVE_COLUMNS, countLeaveDaysInRange } from './driverLeave.js';
import { cell, col, row, styles, ns, decl, singleSheetWorkbook } from './carReportExcel.js';

const DEFAULT_PROVINCE_ORDER = PROVINCE_ZONES.map((p) => p.province);

function emptyLeaveCounts() {
  const counts = Object.create(null);
  for (const c of SUMMARY_LEAVE_COLUMNS) counts[c.code] = 0;
  return counts;
}

export function buildDriverSummaryData(trips = [], policies = [], { fleetDrivers = [], from = '', to = '' } = {}) {
  const policyProvinces = (policies || [])
    .flatMap((p) => (Array.isArray(p?.provinces) ? p.provinces.map((x) => x.province) : []))
    .filter(Boolean);
  const preferredOrder = [...new Set([...policyProvinces, ...DEFAULT_PROVINCE_ORDER])];
  const orderMap = new Map(preferredOrder.map((p, i) => [p, i]));

  const provinceSet = new Set();
  const driverMap = new Map();
  const ensureDriver = (name) => {
    const key = String(name || '').trim() || '—';
    if (!driverMap.has(key)) {
      driverMap.set(key, {
        driver: key,
        tripsByProvince: Object.create(null),
        daysByProvince: Object.create(null),
        leavesByType: emptyLeaveCounts(),
        totalTrips: 0,
        totalDays: 0
      });
    }
    return driverMap.get(key);
  };

  for (const trip of trips) {
    const province = String(trip?.province || '').trim() || 'Khác';
    const days = calcAllowanceSummary(trip, trip?.expenses).days ?? 1;
    provinceSet.add(province);
    const entry = ensureDriver(trip?.driver);
    entry.tripsByProvince[province] = (entry.tripsByProvince[province] || 0) + 1;
    entry.daysByProvince[province] = (entry.daysByProvince[province] || 0) + days;
    entry.totalTrips += 1;
    entry.totalDays += days;
  }

  for (const fd of (fleetDrivers || [])) {
    const name = String(fd?.fullName || '').trim();
    if (!name) continue;
    const leaveCounts = countLeaveDaysInRange(fd, from, to);
    const hasLeave = SUMMARY_LEAVE_COLUMNS.some((c) => leaveCounts[c.code] > 0);
    if (!driverMap.has(name) && !hasLeave) continue;
    const entry = ensureDriver(name);
    for (const c of SUMMARY_LEAVE_COLUMNS) {
      entry.leavesByType[c.code] = (entry.leavesByType[c.code] || 0) + (leaveCounts[c.code] || 0);
    }
  }

  const provinces = [...provinceSet].sort((a, b) => {
    const ia = orderMap.has(a) ? orderMap.get(a) : 9999;
    const ib = orderMap.has(b) ? orderMap.get(b) : 9999;
    return ia - ib || a.localeCompare(b, 'vi');
  });

  const drivers = [...driverMap.values()].sort((a, b) => a.driver.localeCompare(b.driver, 'vi'));

  const tripColTotals = Object.create(null);
  const dayColTotals = Object.create(null);
  const leaveColTotals = emptyLeaveCounts();
  let grandTrips = 0;
  let grandDays = 0;
  for (const p of provinces) {
    tripColTotals[p] = 0;
    dayColTotals[p] = 0;
  }
  for (const d of drivers) {
    grandTrips += d.totalTrips;
    grandDays += d.totalDays;
    for (const p of provinces) {
      tripColTotals[p] += d.tripsByProvince[p] || 0;
      dayColTotals[p] += d.daysByProvince[p] || 0;
    }
    for (const c of SUMMARY_LEAVE_COLUMNS) {
      leaveColTotals[c.code] += d.leavesByType[c.code] || 0;
    }
  }

  return { provinces, drivers, tripColTotals, dayColTotals, leaveColTotals, grandTrips, grandDays };
}

const formulaCell = (r, c, expr, style) => `<c r="${col(c)}${r}" s="${style}"><f>${expr}</f></c>`;

export function buildDriverSummarySheetXml(summary, { from, to, language = 'vi', linkedSheetName = null, tripEndRow = 0 } = {}) {
  const english = language === 'en';
  const { provinces, drivers } = summary;
  const totalCols = 2 + provinces.length + 1; // STT, Driver, ...provinces, Total
  const lastCol = col(totalCols);
  const firstProvCol = col(3);
  const lastProvCol = col(2 + provinces.length);
  const hasProvs = provinces.length > 0;
  const sheetRef = linkedSheetName ? `'${linkedSheetName.replace(/'/g, "''")}'` : null;

  const period = [
    from && (english ? 'FROM ' : 'TỪ ') + formatDate(from),
    to && (english ? 'TO ' : 'ĐẾN ') + formatDate(to)
  ].filter(Boolean).join(' ');

  const rows = [];
  const merges = [];

  // Section 1: Number of Business Trips
  const t1TitleRow = 1;
  const t1HeaderRow = 2;
  const t1Title = english ? 'NUMBER OF BUSINESS TRIPS (BY DRIVER & PROVINCE)' : 'SỐ CHUYẾN CÔNG TÁC (THEO TÀI XẾ & TỈNH/THÀNH)';
  rows.push(row(t1TitleRow, [
    cell(t1TitleRow, 1, t1Title + (period ? `   |   ${period}` : ''), 1),
    ...Array.from({ length: totalCols - 1 }, (_, i) => cell(t1TitleRow, i + 2, null, 1))
  ], 28));
  merges.push(`A${t1TitleRow}:${lastCol}${t1TitleRow}`);

  const headers = [
    english ? 'No.' : 'STT',
    english ? 'DRIVER' : 'TÊN LÁI XE',
    ...provinces,
    english ? 'TOTAL' : 'TỔNG CỘNG'
  ];
  rows.push(row(t1HeaderRow, headers.map((h, i) => cell(t1HeaderRow, i + 1, h, 4)), 28));

  const t1StartRow = t1HeaderRow + 1;
  drivers.forEach((d, idx) => {
    const r = t1StartRow + idx;
    const cells = [
      cell(r, 1, idx + 1, 9, 'number'),
      cell(r, 2, d.driver, 6, 'text')
    ];
    provinces.forEach((p, pi) => {
      const cIdx = 3 + pi;
      if (sheetRef && tripEndRow >= 3) {
        cells.push(formulaCell(r, cIdx, `COUNTIFS(${sheetRef}!$G$3:$G$${tripEndRow},$B${r},${sheetRef}!$X$3:$X$${tripEndRow},${col(cIdx)}$${t1HeaderRow})`, 9));
      } else {
        cells.push(cell(r, cIdx, d.tripsByProvince[p] || 0, 9, 'number'));
      }
    });
    cells.push(hasProvs
      ? formulaCell(r, totalCols, `SUM(${firstProvCol}${r}:${lastProvCol}${r})`, 12)
      : cell(r, totalCols, d.totalTrips, 12, 'number'));
    rows.push(row(r, cells, 21));
  });

  const t1EndRow = t1StartRow + Math.max(0, drivers.length - 1);
  const t1TotalRow = t1StartRow + drivers.length;
  const t1Footer = [
    cell(t1TotalRow, 1, '', 3),
    cell(t1TotalRow, 2, english ? 'TOTAL' : 'TỔNG CỘNG', 3)
  ];
  for (let c = 3; c <= totalCols; c++) {
    t1Footer.push(drivers.length
      ? formulaCell(t1TotalRow, c, `SUM(${col(c)}${t1StartRow}:${col(c)}${t1EndRow})`, 12)
      : cell(t1TotalRow, c, 0, 12, 'number'));
  }
  rows.push(row(t1TotalRow, t1Footer, 23));

  // Section 2: Total Business Days + Leave Days
  const t2TotalCols = totalCols + SUMMARY_LEAVE_COLUMNS.length;
  const t2LastCol = col(t2TotalCols);
  const t2TitleRow = t1TotalRow + 2;
  const t2HeaderRow = t2TitleRow + 1;
  const t2Title = english ? 'TOTAL BUSINESS DAYS & LEAVE DAYS (BY DRIVER)' : 'SỐ NGÀY CÔNG TÁC & NGÀY NGHỈ (THEO TÀI XẾ)';
  rows.push(row(t2TitleRow, [
    cell(t2TitleRow, 1, t2Title, 1),
    ...Array.from({ length: t2TotalCols - 1 }, (_, i) => cell(t2TitleRow, i + 2, null, 1))
  ], 28));
  merges.push(`A${t2TitleRow}:${t2LastCol}${t2TitleRow}`);

  const t2Headers = [
    ...headers,
    ...SUMMARY_LEAVE_COLUMNS.map((c) => (english ? c.en : c.vi))
  ];
  rows.push(row(t2HeaderRow, t2Headers.map((h, i) => cell(t2HeaderRow, i + 1, h, 4)), 30));

  const t2StartRow = t2HeaderRow + 1;
  drivers.forEach((d, idx) => {
    const r = t2StartRow + idx;
    const cells = [
      cell(r, 1, idx + 1, 9, 'number'),
      cell(r, 2, d.driver, 6, 'text')
    ];
    provinces.forEach((p, pi) => {
      const cIdx = 3 + pi;
      if (sheetRef && tripEndRow >= 3) {
        cells.push(formulaCell(r, cIdx, `SUMIFS(${sheetRef}!$M$3:$M$${tripEndRow},${sheetRef}!$G$3:$G$${tripEndRow},$B${r},${sheetRef}!$X$3:$X$${tripEndRow},${col(cIdx)}$${t2HeaderRow})`, 9));
      } else {
        cells.push(cell(r, cIdx, d.daysByProvince[p] || 0, 9, 'number'));
      }
    });
    cells.push(hasProvs
      ? formulaCell(r, totalCols, `SUM(${firstProvCol}${r}:${lastProvCol}${r})`, 12)
      : cell(r, totalCols, d.totalDays, 12, 'number'));
    SUMMARY_LEAVE_COLUMNS.forEach((lc, li) => {
      cells.push(cell(r, totalCols + 1 + li, d.leavesByType?.[lc.code] || 0, 9, 'number'));
    });
    rows.push(row(r, cells, 21));
  });

  const t2EndRow = t2StartRow + Math.max(0, drivers.length - 1);
  const t2TotalRow = t2StartRow + drivers.length;
  const t2Footer = [
    cell(t2TotalRow, 1, '', 3),
    cell(t2TotalRow, 2, english ? 'TOTAL' : 'TỔNG CỘNG', 3)
  ];
  for (let c = 3; c <= t2TotalCols; c++) {
    t2Footer.push(drivers.length
      ? formulaCell(t2TotalRow, c, `SUM(${col(c)}${t2StartRow}:${col(c)}${t2EndRow})`, 12)
      : cell(t2TotalRow, c, 0, 12, 'number'));
  }
  rows.push(row(t2TotalRow, t2Footer, 23));

  const widths = [
    7, 24,
    ...provinces.map((p) => Math.max(12, Math.min(20, p.length + 4))),
    14,
    ...SUMMARY_LEAVE_COLUMNS.map((c) => Math.max(13, (english ? c.en : c.vi).length + 3))
  ];
  const colsXml = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');

  return decl + `<worksheet xmlns="${ns}"><dimension ref="A1:${t2LastCol}${t2TotalRow}"/>
  <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="2" ySplit="2" topLeftCell="C3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
  <cols>${colsXml}</cols><sheetData>${rows.join('')}</sheetData>
  <mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>
  <pageSetup orientation="landscape" paperSize="8"/></worksheet>`;
}

export function buildDriverSummaryExcel(trips, { from, to, language = 'vi', policies = [], fleetDrivers = [] } = {}) {
  const summary = buildDriverSummaryData(trips, policies, { fleetDrivers, from, to });
  const sheetXml = buildDriverSummarySheetXml(summary, { from, to, language });
  const sheetName = language === 'en' ? 'Driver Summary' : 'Tổng hợp tài xế';
  return singleSheetWorkbook(sheetXml, styles(), sheetName);
}
