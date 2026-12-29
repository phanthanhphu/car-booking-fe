import { useMemo, useState } from 'react';
import {
  Box, Button, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography
} from '@mui/material';
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import { PAGE_SIZES, paginate } from './pagination';
import { SUMMARY_LEAVE_COLUMNS } from './driverLeave.js';
import { buildDriverSummaryData } from './driverSummaryReport.js';

function MatrixTable({ title, provinces, drivers, startIndex = 0, mapKey, totalKey, colTotals, grandTotal, leaveColTotals, showLeaves = false, loading }) {
  const extraCols = showLeaves ? SUMMARY_LEAVE_COLUMNS : [];
  return (
    <Box sx={{ mb: 1, display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Typography variant="subtitle2" fontWeight={700} color="#1E3A52" sx={{ mb: 0.75, flexShrink: 0 }}>
        {title}
      </Typography>
      <TableContainer className="desktop-data-body" sx={{ border: '1px solid #D9E1E8', borderRadius: '4px', overflow: 'auto', flex: 1, minHeight: 0 }}>
        <Table size="small" stickyHeader sx={{
          minWidth: Math.max(680, 320 + (provinces.length + extraCols.length) * 105),
          '& th': { bgcolor: '#F7F9FC', color: '#52677B', fontWeight: 650, fontSize: '.76rem', py: 0.75, px: 1, whiteSpace: 'nowrap' },
          '& td': { py: 0.65, px: 1, fontSize: '.8rem', whiteSpace: 'nowrap' }
        }}>
          <TableHead>
            <TableRow>
              <TableCell className="table-row-number" align="center" sx={{ width: 50, position: 'sticky', left: 0, zIndex: 4, bgcolor: '#F7F9FC !important' }}>
                {tr('No.', 'STT')}
              </TableCell>
              <TableCell sx={{ minWidth: 170, position: 'sticky', left: 50, zIndex: 4, bgcolor: '#F7F9FC !important', borderRight: '1px solid #D9E1E8' }}>
                {tr('Driver', 'Tên lái xe')}
              </TableCell>
              {provinces.map((p) => (
                <TableCell key={p} align="center">{p}</TableCell>
              ))}
              <TableCell align="center" sx={{ minWidth: 96, borderLeft: '1px solid #D9E1E8', bgcolor: '#EEF4F8 !important', color: '#1E3A52 !important' }}>
                {tr('Total', 'Tổng cộng')}
              </TableCell>
              {extraCols.map((lc, i) => (
                <TableCell key={lc.code} align="center" sx={{
                  minWidth: 105,
                  bgcolor: '#FFF8EB !important',
                  color: '#8A4B08 !important',
                  ...(i === 0 ? { borderLeft: '2px solid #E8D5B5' } : {})
                }}>
                  {tr(lc.en, lc.vi)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!drivers.length ? (
              <TableRow>
                <TableCell colSpan={provinces.length + extraCols.length + 3} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                  {loading ? uiText('Loading...') : tr('No completed trips matching filters.', 'Không có chuyến hoàn thành phù hợp bộ lọc.')}
                </TableCell>
              </TableRow>
            ) : (
              <>
                {drivers.map((d, idx) => (
                  <TableRow key={d.driver} hover>
                    <TableCell className="table-row-number" align="center" sx={{ position: 'sticky', left: 0, zIndex: 2, bgcolor: '#fff' }}>
                      {startIndex + idx + 1}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 650, position: 'sticky', left: 50, zIndex: 2, bgcolor: '#fff', borderRight: '1px solid #EDF1F5' }}>
                      {d.driver}
                    </TableCell>
                    {provinces.map((p) => {
                      const val = d[mapKey][p] || 0;
                      return (
                        <TableCell key={p} align="center" sx={{ color: val ? '#1E3A52' : '#B0BEC5', fontWeight: val ? 600 : 400 }}>
                          {val || '—'}
                        </TableCell>
                      );
                    })}
                    <TableCell align="center" sx={{ fontWeight: 700, color: 'primary.main', borderLeft: '1px solid #EDF1F5', bgcolor: '#F8FBFD' }}>
                      {d[totalKey]}
                    </TableCell>
                    {extraCols.map((lc, i) => {
                      const val = d.leavesByType?.[lc.code] || 0;
                      return (
                        <TableCell key={lc.code} align="center" sx={{
                          color: val ? '#9A5B08' : '#C5CDD4',
                          fontWeight: val ? 650 : 400,
                          bgcolor: val ? '#FFFDF7' : '#fff',
                          ...(i === 0 ? { borderLeft: '2px solid #F0E4CE' } : {})
                        }}>
                          {val || '—'}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
                <TableRow sx={{ '& td': { bgcolor: '#EEF4F8', fontWeight: 700, color: '#1E3A52', borderTop: '2px solid #CFD9E3' } }}>
                  <TableCell align="center" sx={{ position: 'sticky', left: 0, zIndex: 2 }} />
                  <TableCell sx={{ position: 'sticky', left: 50, zIndex: 2, borderRight: '1px solid #D9E1E8' }}>
                    {tr('TOTAL', 'TỔNG CỘNG')}
                  </TableCell>
                  {provinces.map((p) => (
                    <TableCell key={p} align="center">{colTotals[p] || 0}</TableCell>
                  ))}
                  <TableCell align="center" sx={{ color: 'primary.main !important', borderLeft: '1px solid #D9E1E8' }}>
                    {grandTotal}
                  </TableCell>
                  {extraCols.map((lc, i) => (
                    <TableCell key={lc.code} align="center" sx={{
                      bgcolor: '#FFF4DF !important',
                      color: '#8A4B08 !important',
                      ...(i === 0 ? { borderLeft: '2px solid #E8D5B5' } : {})
                    }}>
                      {leaveColTotals?.[lc.code] || 0}
                    </TableCell>
                  ))}
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

export default function DriverSummaryTable({ trips, policies, fleetDrivers, from, to, loading, controls, exportAction }) {
  useLanguage();
  const [view, setView] = useState('trips');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const summary = useMemo(
    () => buildDriverSummaryData(trips, policies, { fleetDrivers, from, to }),
    [trips, policies, fleetDrivers, from, to]
  );
  const visible = paginate(summary.drivers, page, size);
  const startIndex = visible.page * size;

  return (
    <Box className="desktop-data-table" sx={{ minWidth: 0, maxWidth: '100%', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap" sx={{ mb: 1, pt: '12px', flexShrink: 0 }}>
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
          {controls}
        </Stack>
        <Stack direction="row" gap={1} alignItems="center" sx={{ flexShrink: 0 }}>
          {exportAction}
          <Typography sx={{ fontSize: '.8125rem', color: '#8190A1' }}>
            {summary.drivers.length} {tr(summary.drivers.length === 1 ? 'driver' : 'drivers', 'tài xế')} · {view === 'days'
              ? `${summary.grandDays} ${tr(summary.grandDays === 1 ? 'day' : 'days', 'ngày')}`
              : `${summary.grandTrips} ${tr(summary.grandTrips === 1 ? 'trip' : 'trips', 'chuyến')}`}
          </Typography>
        </Stack>
      </Stack>

      <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1, flexShrink: 0 }}>
        <Button size="small" variant={view === 'trips' ? 'contained' : 'outlined'} onClick={() => setView('trips')}>
          {tr('Trips', 'Chuyến đi')}
        </Button>
        <Button size="small" variant={view === 'days' ? 'contained' : 'outlined'} onClick={() => setView('days')}>
          {tr('Business Days & Leave', 'Ngày công & nghỉ phép')}
        </Button>
      </Stack>

      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {view === 'trips' ? (
          <MatrixTable
            title={tr('Number of Business Trips (by Driver & Province)', 'Số chuyến công tác (theo Tài xế & Tỉnh/Thành)')}
            provinces={summary.provinces}
            drivers={visible.rows}
            startIndex={startIndex}
            mapKey="tripsByProvince"
            totalKey="totalTrips"
            colTotals={summary.tripColTotals}
            grandTotal={summary.grandTrips}
            loading={loading}
          />
        ) : (
          <MatrixTable
            title={tr('Total Business Days & Leave Days (by Driver)', 'Số ngày công tác & ngày nghỉ (theo Tài xế)')}
            provinces={summary.provinces}
            drivers={visible.rows}
            startIndex={startIndex}
            mapKey="daysByProvince"
            totalKey="totalDays"
            colTotals={summary.dayColTotals}
            grandTotal={summary.grandDays}
            leaveColTotals={summary.leaveColTotals}
            showLeaves
            loading={loading}
          />
        )}
      </Box>

      <TablePagination
        component="div"
        count={visible.count}
        page={visible.page}
        rowsPerPage={size}
        rowsPerPageOptions={PAGE_SIZES}
        onPageChange={(_, p) => setPage(p)}
        onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}
        labelRowsPerPage={uiText('Rows per page')}
        labelDisplayedRows={paginationText}
        getItemAriaLabel={paginationAria}
        showFirstButton
        showLastButton
        disabled={loading}
        sx={{ flexShrink: 0 }}
      />
    </Box>
  );
}
