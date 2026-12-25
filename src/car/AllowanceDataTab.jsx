import { useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Tooltip, Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { formatDate } from '../utils/date.js';
import CompanyDateField from '../components/CompanyDateField';
import ConfirmDialog from '../components/ConfirmDialog';
import { carApi } from './CarShared';
import { DEFAULT_POLICY_RATES, PROVINCE_ZONES, ZONE_OPTIONS } from './allowanceZones.js';

const fmtMoney = (n) => new Intl.NumberFormat('vi-VN').format(Number(n) || 0);
const defaultProvinceRows = () => PROVINCE_ZONES.map((p) => ({ province: p.province, zone: p.zone }));

function makeInitialForm(source, isNew) {
  if (!source) {
    return {
      name: '',
      effectiveFrom: '',
      effectiveTo: '',
      blockHours: String(DEFAULT_POLICY_RATES.blockHours),
      zone1Rate: String(DEFAULT_POLICY_RATES.zone1Rate),
      zone2Rate: String(DEFAULT_POLICY_RATES.zone2Rate),
      zone3Rate: String(DEFAULT_POLICY_RATES.zone3Rate),
      provinces: defaultProvinceRows()
    };
  }
  return {
    name: isNew ? '' : (source.name || ''),
    effectiveFrom: isNew ? '' : String(source.effectiveFrom || '').slice(0, 10),
    effectiveTo: isNew ? '' : String(source.effectiveTo || '').slice(0, 10),
    blockHours: String(source.blockHours ?? DEFAULT_POLICY_RATES.blockHours),
    zone1Rate: String(source.zone1Rate ?? DEFAULT_POLICY_RATES.zone1Rate),
    zone2Rate: String(source.zone2Rate ?? DEFAULT_POLICY_RATES.zone2Rate),
    zone3Rate: String(source.zone3Rate ?? DEFAULT_POLICY_RATES.zone3Rate),
    provinces: (source.provinces?.length ? source.provinces : defaultProvinceRows()).map((p) => ({
      province: p.province,
      zone: p.zone
    }))
  };
}

export default function AllowanceDataTab({ policies = [], loading, error: loadError, onChanged }) {
  useLanguage();
  const [editing, setEditing] = useState(null); // null | { id: string | null }
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState(() => makeInitialForm(null, true));
  const [newProvince, setNewProvince] = useState('');
  const [newZone, setNewZone] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [success, setSuccess] = useState('');

  function openNew(copyFrom = policies[0]) {
    setEditing({ id: null });
    setForm(makeInitialForm(copyFrom, true));
    setNewProvince('');
    setNewZone('1');
    setDialogError('');
    setError('');
    setSuccess('');
  }

  function openEdit(policy) {
    setEditing({ id: policy.id });
    setForm(makeInitialForm(policy, false));
    setNewProvince('');
    setNewZone('1');
    setDialogError('');
    setError('');
    setSuccess('');
  }

  function addProvinceRow() {
    const prov = newProvince.trim().replace(/\s+/g, ' ');
    if (!prov) return;
    if (form.provinces.some((p) => p.province.toLowerCase() === prov.toLowerCase())) {
      setDialogError(tr('This province already exists in this period.', 'Tỉnh này đã có trong kỳ cấu hình.'));
      return;
    }
    setDialogError('');
    setForm((f) => ({ ...f, provinces: [...f.provinces, { province: prov, zone: Number(newZone) }] }));
    setNewProvince('');
  }

  function updateProvinceZone(index, zone) {
    setForm((f) => ({
      ...f,
      provinces: f.provinces.map((p, i) => (i === index ? { ...p, zone: Number(zone) } : p))
    }));
  }

  function removeProvince(index) {
    setForm((f) => ({ ...f, provinces: f.provinces.filter((_, i) => i !== index) }));
  }

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setDialogError('');
    const blockHours = Number(form.blockHours);
    const zone1Rate = Number(form.zone1Rate);
    const zone2Rate = Number(form.zone2Rate);
    const zone3Rate = Number(form.zone3Rate);
    if (!form.name.trim() || !form.effectiveFrom) {
      setDialogError(tr('Policy name and start date are required.', 'Vui lòng nhập tên quy chế và ngày bắt đầu hiệu lực.'));
      return;
    }
    if (form.effectiveTo && form.effectiveTo < form.effectiveFrom) {
      setDialogError(tr('End date cannot be before start date.', 'Ngày kết thúc không được trước ngày bắt đầu.'));
      return;
    }
    if (!Number.isInteger(blockHours) || blockHours < 1 || blockHours > 24) {
      setDialogError(tr('Hours per block must be 1 to 24.', 'Số giờ/khối phải từ 1 đến 24.'));
      return;
    }
    if ([zone1Rate, zone2Rate, zone3Rate].some((n) => !Number.isFinite(n) || n < 0)) {
      setDialogError(tr('Zone rates must be non-negative numbers.', 'Đơn giá Zone phải là số không âm.'));
      return;
    }
    if (!form.provinces.length) {
      setDialogError(tr('At least one province mapping is required.', 'Cần ít nhất 1 tỉnh trong bảng quy đổi.'));
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        effectiveFrom: form.effectiveFrom,
        effectiveTo: form.effectiveTo || null,
        blockHours,
        zone1Rate,
        zone2Rate,
        zone3Rate,
        provinces: form.provinces,
        autoClosePrevious: editing.id === null
      };
      if (editing.id) {
        await carApi.put(`/car-allowance-policies/${encodeURIComponent(editing.id)}`, payload);
      } else {
        await carApi.post('/car-allowance-policies', payload);
      }
      setEditing(null);
      setSuccess(editing.id
        ? tr('Allowance policy updated.', 'Đã cập nhật kỳ cấu hình công tác phí.')
        : tr('New allowance policy period added.', 'Đã thêm kỳ cấu hình công tác phí mới.'));
      await onChanged();
    } catch (err) {
      setDialogError(err.message || tr('Failed to save policy.', 'Không thể lưu cấu hình.'));
    } finally {
      setBusy(false);
    }
  }

  function remove(policy) {
    if (busy || policies.length <= 1) return;
    setDeleting(policy);
  }
  async function confirmRemove() {
    if (!deleting) return;
    const policy = deleting;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await carApi.delete(`/car-allowance-policies/${encodeURIComponent(policy.id)}`);
      setDeleting(null);
      setSuccess(tr('Allowance policy deleted.', 'Đã xóa kỳ cấu hình.'));
      await onChanged();
    } catch (err) {
      setDeleting(null);
      setError(err.message || tr('Failed to delete policy.', 'Không thể xóa cấu hình.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box className="desktop-data-table" sx={{ minWidth: 0, maxWidth: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap" sx={{ mb: 0.75, pt: '8px' }}>
        <Typography variant="body2" color="text.secondary">
          {tr(
            'Define travel allowance rates and Province → Zone mappings by effective period. Each trip automatically uses the policy active on its start date.',
            'Quản lý đơn giá và bảng quy đổi Tỉnh → Khu vực (Zone) theo từng kỳ hiệu lực. Mỗi chuyến đi sẽ tự động áp dụng đúng kỳ có hiệu lực theo ngày xuất phát.'
          )}
        </Typography>
        <Button size="small" variant="contained" startIcon={<AddRounded />} disabled={loading || busy} onClick={() => openNew(policies[0])}>
          {tr('Add new period', 'Thêm kỳ cấu hình mới')}
        </Button>
      </Stack>

      {(error || loadError) && <Alert severity="error" sx={{ mb: 0.75 }}>{error || loadError}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 0.75 }}>{success}</Alert>}

      <TableContainer className="desktop-data-body" sx={{ border: '1px solid #D9E1E8', borderRadius: '4px', overflowX: 'auto' }}>
        <Table stickyHeader size="small" sx={{
          minWidth: 960,
          '& th': { bgcolor: '#F7F9FC', color: '#52677B', fontWeight: 650, fontSize: '.8rem', py: 0.8 },
          '& td': { verticalAlign: 'middle', py: 0.75, fontSize: '.8rem' }
        }}>
          <TableHead>
            <TableRow>
              <TableCell className="table-row-number" align="center" scope="col" sx={{ width: 52 }}>{tr('No.', 'STT')}</TableCell>
              <TableCell>{tr('Policy name', 'Tên quy chế / Kỳ áp dụng')}</TableCell>
              <TableCell sx={{ width: 215 }}>{tr('Effective period', 'Thời gian hiệu lực')}</TableCell>
              <TableCell align="center" sx={{ width: 95 }}>{tr('Block', 'Khối giờ')}</TableCell>
              <TableCell align="right" sx={{ width: 105 }}>Zone 1</TableCell>
              <TableCell align="right" sx={{ width: 105 }}>Zone 2</TableCell>
              <TableCell align="right" sx={{ width: 105 }}>Zone 3</TableCell>
              <TableCell align="center" sx={{ width: 105 }}>{tr('Provinces', 'Số tỉnh')}</TableCell>
              <TableCell align="right" sx={{ width: 155 }}>{uiText('Actions')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!policies.length && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                  {loading ? uiText('Loading...') : tr('No allowance policies configured.', 'Chưa có kỳ cấu hình nào.')}
                </TableCell>
              </TableRow>
            )}
            {policies.map((p, index) => (
              <TableRow key={p.id || index} hover>
                <TableCell className="table-row-number" align="center">{index + 1}</TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight={650}>{p.name}</Typography>
                  {!p.effectiveTo && <Chip size="small" color="success" variant="outlined" label={tr('Current / Ongoing', 'Đang áp dụng')} sx={{ mt: 0.35, height: 20, fontSize: '.7rem' }} />}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {formatDate(p.effectiveFrom)} → {p.effectiveTo ? formatDate(p.effectiveTo) : tr('Ongoing', 'Hiện tại')}
                  </Typography>
                </TableCell>
                <TableCell align="center">{p.blockHours}h</TableCell>
                <TableCell align="right">{fmtMoney(p.zone1Rate)}đ</TableCell>
                <TableCell align="right">{fmtMoney(p.zone2Rate)}đ</TableCell>
                <TableCell align="right">{fmtMoney(p.zone3Rate)}đ</TableCell>
                <TableCell align="center">{p.provinces?.length || 0}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                    <Tooltip title={tr('Edit period', 'Chỉnh sửa kỳ này')}>
                      <IconButton size="small" color="primary" disabled={busy} onClick={() => openEdit(p)}>
                        <EditOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={tr('Create new period from this', 'Nhân bản tạo kỳ mới')}>
                      <IconButton size="small" disabled={busy} onClick={() => openNew(p)}>
                        <ContentCopyOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={tr('Delete period', 'Xóa kỳ này')}>
                      <span>
                        <IconButton size="small" color="error" disabled={busy || policies.length <= 1} onClick={() => remove(p)}>
                          <DeleteOutlineOutlined fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={Boolean(editing)} onClose={() => !busy && setEditing(null)} fullWidth maxWidth="md">
        <Box component="form" onSubmit={save} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {editing?.id
              ? tr('Edit allowance policy period', 'Chỉnh sửa kỳ cấu hình công tác phí')
              : tr('Add new allowance policy period', 'Thêm kỳ cấu hình công tác phí mới')}
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.5}>
              {dialogError && <Alert severity="error">{dialogError}</Alert>}
              {editing?.id === null && (
                <Alert severity="info">
                  {tr(
                    'When adding a new period after an ongoing policy, the previous open-ended policy will automatically close on the day before the new start date.',
                    'Khi thêm kỳ mới bắt đầu sau kỳ đang áp dụng hiện tại, hệ thống sẽ tự động chốt ngày kết thúc của kỳ cũ vào ngày liền trước ngày bắt đầu kỳ mới.'
                  )}
                </Alert>
              )}
              <TextField size="small" required fullWidth label={tr('Policy / Period name', 'Tên quy chế / Kỳ áp dụng')}
                placeholder={tr('e.g. Travel Allowance Policy 2027', 'VD: Quy chế công tác phí 2027')}
                value={form.name} inputProps={{ maxLength: 120 }}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.25}>
                <CompanyDateField size="small" required label={tr('Effective from', 'Áp dụng từ ngày')}
                  value={form.effectiveFrom} onChange={(e) => setForm((f) => ({ ...f, effectiveFrom: e.target.value }))} sx={{ flex: 1 }} />
                <CompanyDateField size="small" label={tr('Effective to (blank = ongoing)', 'Đến ngày (trống = đến hiện tại)')}
                  value={form.effectiveTo} inputProps={{ min: form.effectiveFrom || undefined }}
                  onChange={(e) => setForm((f) => ({ ...f, effectiveTo: e.target.value }))} sx={{ flex: 1 }} />
                <TextField size="small" required type="number" label={tr('Hours / block', 'Số giờ / 1 khối')}
                  value={form.blockHours} inputProps={{ min: 1, max: 24, step: 1 }}
                  onChange={(e) => setForm((f) => ({ ...f, blockHours: e.target.value }))} sx={{ width: { xs: '100%', sm: 145 } }} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.25}>
                <TextField size="small" required type="number" fullWidth label={tr('Zone 1 rate (VND / block)', 'Đơn giá Zone 1 (VNĐ / khối)')}
                  value={form.zone1Rate} inputProps={{ min: 0, step: 1000 }}
                  onChange={(e) => setForm((f) => ({ ...f, zone1Rate: e.target.value }))} />
                <TextField size="small" required type="number" fullWidth label={tr('Zone 2 rate (VND / block)', 'Đơn giá Zone 2 (VNĐ / khối)')}
                  value={form.zone2Rate} inputProps={{ min: 0, step: 1000 }}
                  onChange={(e) => setForm((f) => ({ ...f, zone2Rate: e.target.value }))} />
                <TextField size="small" required type="number" fullWidth label={tr('Zone 3 rate (VND / block)', 'Đơn giá Zone 3 (VNĐ / khối)')}
                  value={form.zone3Rate} inputProps={{ min: 0, step: 1000 }}
                  onChange={(e) => setForm((f) => ({ ...f, zone3Rate: e.target.value }))} />
              </Stack>

              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 1.25 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  {tr('Province → Zone mapping (DATA)', 'Bảng quy đổi Tỉnh → Khu vực (DATA)')} ({form.provinces.length})
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mb: 1 }}>
                  <TextField size="small" fullWidth label={tr('Add province', 'Thêm tỉnh / thành phố')}
                    placeholder={tr('e.g. Đà Nẵng', 'VD: Đà Nẵng')} value={newProvince}
                    onChange={(e) => setNewProvince(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addProvinceRow(); } }} />
                  <TextField size="small" select label="Zone" value={newZone}
                    onChange={(e) => setNewZone(e.target.value)} sx={{ width: { xs: '100%', sm: 210 } }}>
                    {ZONE_OPTIONS.map((o) => <MenuItem key={o.value} value={String(o.value)}>{tr(o.en, o.vi)}</MenuItem>)}
                  </TextField>
                  <Button variant="outlined" size="small" startIcon={<AddRounded />} onClick={addProvinceRow} sx={{ flexShrink: 0 }}>
                    {tr('Add', 'Thêm')}
                  </Button>
                </Stack>
                <TableContainer sx={{ maxHeight: 260, border: '1px solid #E5EBF3', borderRadius: 1 }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell className="table-row-number" align="center" sx={{ width: 48 }}>{tr('No.', 'STT')}</TableCell>
                        <TableCell>{tr('Province', 'Tỉnh / Thành phố')}</TableCell>
                        <TableCell sx={{ width: 220 }}>{tr('Zone', 'Khu vực (Zone)')}</TableCell>
                        <TableCell align="right" sx={{ width: 64 }} />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {form.provinces.map((row, i) => (
                        <TableRow key={row.province} hover>
                          <TableCell className="table-row-number" align="center">{i + 1}</TableCell>
                          <TableCell>{row.province}</TableCell>
                          <TableCell>
                            <TextField size="small" select fullWidth value={String(row.zone)}
                              sx={{ '& .MuiInputBase-input': { py: 0.4, fontSize: '.78rem' } }}
                              onChange={(e) => updateProvinceZone(i, e.target.value)}>
                              {ZONE_OPTIONS.map((o) => <MenuItem key={o.value} value={String(o.value)}>{`Zone ${o.value}`}</MenuItem>)}
                            </TextField>
                          </TableCell>
                          <TableCell align="right">
                            <IconButton size="small" color="error" aria-label={tr('Remove', 'Xóa')} onClick={() => removeProvince(i)}>
                              <DeleteOutlineOutlined fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setEditing(null)}>{uiText('Cancel')}</Button>
            <Button variant="contained" type="submit" disabled={busy}>
              {busy ? tr('Saving…', 'Đang lưu…') : tr('Save policy', 'Lưu cấu hình')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        title={tr('Delete allowance policy', 'Xóa kỳ cấu hình')}
        message={deleting ? tr(`Delete allowance policy "${deleting.name}"?`, `Xóa kỳ cấu hình "${deleting.name}"?`) : ''}
        confirmText={tr('Delete', 'Xóa')}
        confirmColor="error"
        onClose={() => setDeleting(null)}
        onConfirm={confirmRemove}
      />
    </Box>
  );
}
