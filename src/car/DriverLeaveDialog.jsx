import { useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography
} from '@mui/material';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { formatDate } from '../utils/date.js';
import CompanyDateField from '../components/CompanyDateField';
import { carApi } from './CarShared';
import { LEAVE_TYPES, leaveTypeLabel } from './driverLeave.js';

export default function DriverLeaveDialog({ driver, onClose, onUpdated }) {
  useLanguage();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [leaveType, setLeaveType] = useState('AL');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!driver) return null;
  const leaves = driver.leaveDates || [];

  async function addLeave(e) {
    e.preventDefault();
    if (busy) return;
    if (!fromDate) {
      setError(tr('Select a leave start date.', 'Vui lòng chọn ngày bắt đầu nghỉ.'));
      return;
    }
    const end = toDate || fromDate;
    if (end < fromDate) {
      setError(tr('End date cannot be before start date.', 'Ngày kết thúc không được trước ngày bắt đầu.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const updated = await carApi.post(`/car-resources/drivers/${encodeURIComponent(driver.id)}/leaves`, {
        fromDate,
        toDate: end,
        leaveType,
        note: note.trim()
      });
      setFromDate('');
      setToDate('');
      setNote('');
      await onUpdated(updated);
    } catch (err) {
      setError(err.message || tr('Could not add leave date.', 'Không thể thêm lịch nghỉ.'));
    } finally {
      setBusy(false);
    }
  }

  async function removeLeave(leaveId) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await carApi.delete(`/car-resources/drivers/${encodeURIComponent(driver.id)}/leaves/${encodeURIComponent(leaveId)}`);
      await onUpdated(updated);
    } catch (err) {
      setError(err.message || tr('Could not remove leave date.', 'Không thể xóa lịch nghỉ.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}>
        <EventBusyOutlined color="warning" />
        <Box sx={{ flex: 1 }}>
          {tr('Driver Leave Schedule', 'Lịch nghỉ của tài xế')} — {driver.fullName}
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Typography variant="body2" color="text.secondary">
            {tr(
              'During scheduled leave dates, dispatchers cannot assign this driver to any trip.',
              'Trong các ngày nghỉ đã đăng ký, bộ phận điều xe sẽ không thể chọn tài xế này để phân chuyến.'
            )}
          </Typography>
          {error && <Alert severity="error">{uiText(error)}</Alert>}

          <Box component="form" onSubmit={addLeave} sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 1.25 }}>
            <Stack spacing={1.25}>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.25}>
                <CompanyDateField
                  size="small"
                  required
                  label={tr('From date', 'Nghỉ từ ngày')}
                  value={fromDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFromDate(val);
                    if (!toDate || toDate < val) setToDate(val);
                    setError('');
                  }}
                  sx={{ flex: 1 }}
                />
                <CompanyDateField
                  size="small"
                  label={tr('To date', 'Đến ngày')}
                  value={toDate}
                  inputProps={{ min: fromDate || undefined }}
                  onChange={(e) => { setToDate(e.target.value); setError(''); }}
                  sx={{ flex: 1 }}
                />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.25}>
                <TextField
                  size="small"
                  select
                  label={tr('Leave type', 'Loại nghỉ')}
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  sx={{ width: { xs: '100%', sm: 210 } }}
                >
                  {LEAVE_TYPES.map((t) => (
                    <MenuItem key={t.code} value={t.code}>{tr(t.en, t.vi)}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  size="small"
                  fullWidth
                  label={tr('Note (optional)', 'Ghi chú (tùy chọn)')}
                  value={note}
                  inputProps={{ maxLength: 200 }}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Stack>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" size="small" variant="contained" startIcon={<AddRounded />} disabled={busy || !fromDate}>
                  {busy ? tr('Saving…', 'Đang lưu…') : tr('Add leave', 'Thêm ngày nghỉ')}
                </Button>
              </Box>
            </Stack>
          </Box>

          <TableContainer sx={{ maxHeight: 260, border: '1px solid #E5EBF3', borderRadius: 1 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell className="table-row-number" align="center" sx={{ width: 46 }}>{tr('No.', 'STT')}</TableCell>
                  <TableCell>{tr('Leave dates', 'Ngày nghỉ')}</TableCell>
                  <TableCell sx={{ width: 145 }}>{tr('Type', 'Loại nghỉ')}</TableCell>
                  <TableCell>{tr('Note', 'Ghi chú')}</TableCell>
                  <TableCell align="right" sx={{ width: 54 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {!leaves.length && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 2, color: 'text.secondary' }}>
                      {tr('No leave dates scheduled.', 'Chưa có lịch nghỉ nào.')}
                    </TableCell>
                  </TableRow>
                )}
                {leaves.map((lv, idx) => (
                  <TableRow key={lv.id || idx} hover>
                    <TableCell className="table-row-number" align="center">{idx + 1}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {lv.fromDate === lv.toDate || !lv.toDate
                        ? formatDate(lv.fromDate)
                        : `${formatDate(lv.fromDate)} → ${formatDate(lv.toDate)}`}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" color="warning" label={leaveTypeLabel(lv.leaveType, tr)} />
                    </TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{lv.note || '—'}</TableCell>
                    <TableCell align="right">
                      <IconButton size="small" color="error" disabled={busy} aria-label={tr('Remove leave', 'Xóa lịch nghỉ')} onClick={() => removeLeave(lv.id)}>
                        <DeleteOutlineOutlined fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>{uiText('Close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
