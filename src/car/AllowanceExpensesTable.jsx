import { memo, useCallback, useState } from 'react';
import {
  Alert, Box, Button, Chip, IconButton, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, Tooltip, Typography
} from '@mui/material';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import { formatDateTime } from '../utils/date.js';
import { PAGE_SIZES, paginate } from './pagination';
import { carApi } from './CarShared';
import {
  EXPENSE_FIELDS, emptyExpenseDraft, parseExpenseDraft, expensesEqual, calcAllowanceSummary,
  formatVndInput, parseVndInput
} from './allowanceZones.js';

const SHORT_LABELS = {
  washingFee: ['Washing / Tire (VND)', 'Rửa xe, vá vỏ (VNĐ)'],
  accommodationFee: ['Accommodation (VND)', 'Phòng ở (VNĐ)'],
  parkingFee: ['Parking fee (VND)', 'Phí gửi xe (VNĐ)'],
  botFee: ['BOT Ticket (VND)', 'Vé BOT (VNĐ)'],
  fuelFee: ['External fuel (VND)', 'Xăng dầu ngoài (VNĐ)'],
  fuelLiters: ['Liters', 'Số lít']
};

const fmtMoney = (n) => (n ? new Intl.NumberFormat('vi-VN').format(n) : '0');

export function createAllowanceDraft(trip) {
  return {
    checkMark: trip.checkMark || '',
    expenses: emptyExpenseDraft(trip.expenses)
  };
}

export function applyAllowanceDraft(trip, draft) {
  if (!draft) return trip;
  const parsed = parseExpenseDraft(draft.expenses);
  const checkMark = String(draft.checkMark ?? '').trim();
  const expenses = parsed?.error
    ? trip.expenses
    : parsed || (checkMark ? { washingFee: null, accommodationFee: null, parkingFee: null, botFee: null, fuelFee: null, fuelLiters: null, checkMark } : null);
  return {
    ...trip,
    checkMark,
    expenses: expenses ? { ...expenses, checkMark: checkMark || null } : null
  };
}

function isDraftDirty(trip, draft) {
  if (!draft) return false;
  if (String(draft.checkMark ?? '').trim() !== String(trip.checkMark ?? '').trim()) return true;
  const parsed = parseExpenseDraft(draft.expenses);
  if (parsed?.error) return true;
  return !expensesEqual(parsed, trip.expenses || null);
}

function buildExpensesPayload(draft) {
  const parsed = parseExpenseDraft(draft.expenses);
  const checkMark = String(draft.checkMark ?? '').trim() || null;
  return {
    washingFee: parsed?.washingFee ?? null,
    accommodationFee: parsed?.accommodationFee ?? null,
    parkingFee: parsed?.parkingFee ?? null,
    botFee: parsed?.botFee ?? null,
    fuelFee: parsed?.fuelFee ?? null,
    fuelLiters: parsed?.fuelLiters ?? null,
    checkMark
  };
}

const cellInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '4px 6px',
  fontSize: '0.76rem',
  fontFamily: 'inherit',
  color: '#1E3A52',
  backgroundColor: '#fff',
  border: '1px solid #CFD9E3',
  borderRadius: '3px',
  outline: 'none'
};

const errInputStyle = { ...cellInputStyle, borderColor: '#D32F2F', backgroundColor: '#FFF5F5' };

const AllowanceRow = memo(function AllowanceRow({
  trip, rowNumber, draft, busy, anySaving, saveLabel, adjustLabel,
  onPatchCheck, onPatchExpense, onSaveTrip, onEditTrip
}) {
  const d = draft ?? createAllowanceDraft(trip);
  const dirty = Boolean(draft) && isDraftDirty(trip, d);
  const expErr = Boolean(draft) && Boolean(parseExpenseDraft(d.expenses)?.error);
  const merged = draft ? applyAllowanceDraft(trip, d) : trip;
  const summary = calcAllowanceSummary(merged, merged.expenses);
  const rowBg = dirty ? '#F4F9FF' : '#fff';

  return (
    <TableRow hover sx={{ bgcolor: rowBg }}>
      <TableCell className="table-row-number" align="center" sx={{ position: 'sticky', left: 0, zIndex: 2, bgcolor: rowBg, borderRight: '1px solid #EDF1F5' }}>
        {rowNumber}
      </TableCell>
      <TableCell>
        <input
          type="text"
          maxLength={40}
          value={d.checkMark}
          disabled={busy}
          placeholder="OK"
          aria-label={`${trip.plate || trip.id} CHECK`}
          style={cellInputStyle}
          onChange={(e) => onPatchCheck(trip, e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Typography variant="caption" color="text.secondary" noWrap display="block" title={trip.driverPlain}>
          {trip.driverPlain || '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" fontWeight={600} display="block" noWrap>
          {trip.start ? formatDateTime(trip.start) : '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" fontWeight={600} display="block" noWrap>
          {trip.end ? formatDateTime(trip.end) : '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" fontWeight={650} display="block" noWrap title={trip.driver}>
          {trip.driver || '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" fontWeight={650} display="block" noWrap>
          {trip.plate || '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" display="block" sx={{ overflowWrap: 'anywhere', lineHeight: 1.3 }} title={trip.route}>
          {trip.route || '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" display="block" sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere', lineHeight: 1.3 }}>
          {trip.people || '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" display="block" sx={{ overflowWrap: 'anywhere', lineHeight: 1.3 }}>
          {trip.detail || '—'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ overflowWrap: 'anywhere', lineHeight: 1.3 }}>
          {trip.remarks || '—'}
        </Typography>
      </TableCell>
      <TableCell align="center">
        <Typography variant="caption" fontWeight={600}>{summary.days ?? '—'}</Typography>
      </TableCell>
      <TableCell align="center">
        {Number.isInteger(trip.zone)
          ? <Chip size="small" variant="outlined" label={`Zone ${trip.zone}`} sx={{ height: 22, fontSize: '.72rem' }} />
          : '—'}
      </TableCell>
      <TableCell align="center">
        <Typography variant="caption" fontWeight={600}>{summary.blocks || '—'}</Typography>
      </TableCell>
      <TableCell align="right">
        <Typography variant="caption">{summary.unit ? fmtMoney(summary.unit) : '—'}</Typography>
      </TableCell>
      <TableCell align="right">
        <Typography variant="caption" fontWeight={650}>{summary.meal ? fmtMoney(summary.meal) : '—'}</Typography>
      </TableCell>
      {EXPENSE_FIELDS.map((f) => {
        const val = d.expenses[f.key] ?? '';
        const isLiters = f.key === 'fuelLiters';
        const numErr = val !== '' && (!Number.isFinite(Number(val)) || Number(val) < 0);
        const baseStyle = numErr ? errInputStyle : cellInputStyle;
        return (
          <TableCell key={f.key}>
            <input
              type={isLiters ? 'number' : 'text'}
              inputMode={isLiters ? 'decimal' : 'numeric'}
              min={isLiters ? 0 : undefined}
              step={isLiters ? (f.step || '0.01') : undefined}
              value={isLiters ? val : formatVndInput(val)}
              disabled={busy}
              placeholder="0"
              aria-label={`${trip.plate || trip.id} ${f.key}`}
              style={{ ...baseStyle, textAlign: 'right' }}
              onChange={(e) => onPatchExpense(trip, f.key, isLiters ? e.target.value : parseVndInput(e.target.value))}
            />
          </TableCell>
        );
      })}
      <TableCell>
        <Typography variant="caption" noWrap display="block" title={trip.province}>
          {trip.province || '—'}
        </Typography>
      </TableCell>
      <TableCell align="right">
        <Typography variant="body2" fontWeight={700} color="primary.main">{fmtMoney(summary.total)}</Typography>
      </TableCell>
      <TableCell align="right" sx={{ position: 'sticky', right: 0, zIndex: 2, bgcolor: rowBg, borderLeft: '1px solid #D9E1E8' }}>
        <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
          {onEditTrip && trip.anchor && (
            <Tooltip title={adjustLabel}>
              <IconButton size="small" color="primary" disabled={busy}
                aria-label={adjustLabel}
                onClick={() => onEditTrip(trip.anchor)}>
                <EditOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Button
            size="small"
            variant={dirty ? 'contained' : 'outlined'}
            disabled={!dirty || expErr || anySaving}
            onClick={() => onSaveTrip(trip)}
            sx={{ minWidth: 54, px: 0.85 }}
          >
            {busy ? '…' : saveLabel}
          </Button>
        </Stack>
      </TableCell>
    </TableRow>
  );
});

export default function AllowanceExpensesTable({ trips, loading, controls, exportAction, drafts, setDrafts, onSaved, onEditTrip }) {
  useLanguage();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const visible = paginate(trips, page, size);

  const patchCheck = useCallback((trip, value) => {
    setError('');
    setSuccess('');
    setDrafts((old) => ({
      ...old,
      [trip.id]: { ...(old[trip.id] ?? createAllowanceDraft(trip)), checkMark: value }
    }));
  }, [setDrafts]);

  const patchExpense = useCallback((trip, key, value) => {
    setError('');
    setSuccess('');
    setDrafts((old) => {
      const cur = old[trip.id] ?? createAllowanceDraft(trip);
      return { ...old, [trip.id]: { ...cur, expenses: { ...cur.expenses, [key]: value } } };
    });
  }, [setDrafts]);

  const saveTrip = useCallback(async (trip) => {
    const d = drafts[trip.id];
    if (!d || !isDraftDirty(trip, d) || parseExpenseDraft(d.expenses)?.error || savingId) return;
    setSavingId(trip.id);
    setError('');
    setSuccess('');
    try {
      await carApi.patch(`/car-bookings/${encodeURIComponent(trip.id)}/expenses`, buildExpensesPayload(d));
      setDrafts((old) => {
        const next = { ...old };
        delete next[trip.id];
        return next;
      });
      setSuccess(tr('Trip expenses saved.', 'Đã lưu chi phí công tác phí.'));
      await onSaved();
    } catch (e) {
      setError(e.message || tr('Failed to save expenses.', 'Không thể lưu chi phí.'));
    } finally {
      setSavingId('');
    }
  }, [drafts, savingId, setDrafts, onSaved]);

  const dirtyTrips = trips.filter((t) => {
    const d = drafts[t.id];
    return d && isDraftDirty(t, d) && !parseExpenseDraft(d.expenses)?.error;
  });

  async function saveAll() {
    if (!dirtyTrips.length || savingId) return;
    setSavingId('ALL');
    setError('');
    setSuccess('');
    try {
      for (const trip of dirtyTrips) {
        await carApi.patch(`/car-bookings/${encodeURIComponent(trip.id)}/expenses`, buildExpensesPayload(drafts[trip.id]));
      }
      setDrafts((old) => {
        const next = { ...old };
        for (const trip of dirtyTrips) delete next[trip.id];
        return next;
      });
      setSuccess(tr(`Saved ${dirtyTrips.length} trip(s).`, `Đã lưu chi phí cho ${dirtyTrips.length} chuyến.`));
      await onSaved();
    } catch (e) {
      setError(e.message || tr('Failed to save expenses.', 'Không thể lưu chi phí.'));
    } finally {
      setSavingId('');
    }
  }

  const saveLabel = tr('Save', 'Lưu');
  const adjustLabel = tr('Adjust trip (vehicle, driver, route, actual times)', 'Điều chỉnh chuyến (xe, tài xế, địa điểm, giờ thực tế)');

  return (
    <Box className="desktop-data-table" sx={{ minWidth: 0, maxWidth: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap" sx={{ mb: 0.75, pt: '12px' }}>
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
          {controls}
        </Stack>
        <Stack direction="row" gap={1} alignItems="center" sx={{ flexShrink: 0 }}>
          {dirtyTrips.length > 0 && (
            <Button size="small" variant="contained" color="success" startIcon={<SaveOutlined />}
              disabled={Boolean(savingId)} onClick={saveAll}>
              {savingId === 'ALL'
                ? tr('Saving…', 'Đang lưu…')
                : tr(`Save all (${dirtyTrips.length})`, `Lưu tất cả (${dirtyTrips.length})`)}
            </Button>
          )}
          {exportAction}
          <Typography sx={{ fontSize: '.8125rem', color: '#8190A1' }}>
            {trips.length} {tr(trips.length === 1 ? 'trip' : 'trips', 'chuyến')}
          </Typography>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 0.75 }}>{uiText(error)}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 0.75 }}>{uiText(success)}</Alert>}

      <TableContainer className="desktop-data-body" sx={{ border: '1px solid #D9E1E8', borderRadius: '4px', overflowX: 'auto' }}>
        <Table stickyHeader size="small" sx={{
          minWidth: 3180,
          tableLayout: 'fixed',
          '& th': { bgcolor: '#F7F9FC', color: '#52677B', fontWeight: 650, fontSize: '.74rem', py: 0.7, px: 0.65, whiteSpace: 'nowrap' },
          '& td': { verticalAlign: 'middle', py: 0.55, px: 0.65, fontSize: '.76rem' },
          '& input:focus': { borderColor: '#2E5B7A !important', boxShadow: '0 0 0 1px #2E5B7A' }
        }}>
          <TableHead>
            <TableRow>
              <TableCell className="table-row-number" align="center" scope="col" sx={{ width: 48, position: 'sticky', left: 0, zIndex: 4, bgcolor: '#F7F9FC !important' }}>{tr('No.', 'STT')}</TableCell>
              <TableCell sx={{ width: 80 }}>{tr('CHECK', 'KIỂM TRA')}</TableCell>
              <TableCell sx={{ width: 132 }}>{tr('Driver mapping', 'Quy đổi')}</TableCell>
              <TableCell sx={{ width: 138 }}>{tr('Start', 'XUẤT PHÁT')}</TableCell>
              <TableCell sx={{ width: 138 }}>{tr('End', 'KẾT THÚC')}</TableCell>
              <TableCell sx={{ width: 145 }}>{tr('Driver', 'TÀI XẾ')}</TableCell>
              <TableCell sx={{ width: 112 }}>{tr('LICENSE PLATE', 'BIỂN SỐ XE')}</TableCell>
              <TableCell sx={{ width: 225 }}>{tr('Itinerary', 'HÀNH TRÌNH')}</TableCell>
              <TableCell sx={{ width: 170 }}>{tr('Items / Passengers', 'KHÁCH/HÀNG HOÁ')}</TableCell>
              <TableCell sx={{ width: 175 }}>{tr('Detail', 'CHI TIẾT')}</TableCell>
              <TableCell sx={{ width: 155 }}>{tr('Remark', 'GHI CHÚ')}</TableCell>
              <TableCell align="center" sx={{ width: 64 }}>{tr('DAY', 'SỐ NGÀY')}</TableCell>
              <TableCell align="center" sx={{ width: 82 }}>{tr('ZONE', 'KHU VỰC')}</TableCell>
              <TableCell align="center" sx={{ width: 74 }}>{tr('BLOCK', 'KHỐI 6H')}</TableCell>
              <TableCell align="right" sx={{ width: 102 }}>{tr('Unit / block (VND)', 'ĐƠN GIÁ (VNĐ)')}</TableCell>
              <TableCell align="right" sx={{ width: 118 }}>{tr('Meal allow. (VND)', 'PHỤ CẤP ĂN (VNĐ)')}</TableCell>
              {EXPENSE_FIELDS.map((f) => (
                <TableCell key={f.key} sx={{ width: f.key === 'fuelLiters' ? 88 : f.key === 'accommodationFee' ? 142 : 132 }}>
                  {tr(SHORT_LABELS[f.key][0], SHORT_LABELS[f.key][1])}
                </TableCell>
              ))}
              <TableCell sx={{ width: 108 }}>{tr('Province', 'TỈNH')}</TableCell>
              <TableCell align="right" sx={{ width: 122 }}>{tr('TOTAL (VND)', 'TỔNG CỘNG (VNĐ)')}</TableCell>
              <TableCell align="right" sx={{ width: 116, position: 'sticky', right: 0, zIndex: 4, bgcolor: '#F7F9FC !important', borderLeft: '1px solid #D9E1E8' }}>{uiText('Actions')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!visible.rows.length && (
              <TableRow>
                <TableCell colSpan={25} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                  {loading ? uiText('Loading...') : tr('No completed trips matching filters.', 'Không có chuyến hoàn thành phù hợp bộ lọc.')}
                </TableCell>
              </TableRow>
            )}
            {visible.rows.map((trip, index) => (
              <AllowanceRow
                key={trip.tripKey || trip.id}
                trip={trip}
                rowNumber={visible.page * size + index + 1}
                draft={drafts[trip.id]}
                busy={savingId === trip.id || savingId === 'ALL'}
                anySaving={Boolean(savingId)}
                saveLabel={saveLabel}
                adjustLabel={adjustLabel}
                onPatchCheck={patchCheck}
                onPatchExpense={patchExpense}
                onSaveTrip={saveTrip}
                onEditTrip={onEditTrip}
              />
            ))}
          </TableBody>
        </Table>
      </TableContainer>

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
      />
    </Box>
  );
}
