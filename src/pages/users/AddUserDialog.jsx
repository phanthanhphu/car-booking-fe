import { t as uiText, tr, roleLabel, useLanguage } from '../../i18n/language';
import { useMemo, useState } from 'react';
import { Alert, Box, Typography, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, MenuItem, Stack, Switch, TextField } from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import { isDefaultDashboardViewerRole } from '../../auth/roles';
import { EMPTY_USER_FORM, ROLE_OPTIONS, generateRandomPassword, isValidPassword, PASSWORD_POLICY } from './userConfig';

export default function AddUserDialog({ open, onClose, onSave }) {
  useLanguage();

  const [form, setForm] = useState(EMPTY_USER_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const passwordValid = useMemo(() => isValidPassword(form.password), [form.password]);

  const reset = () => { setForm(EMPTY_USER_FORM); setShowPassword(false); setError(''); };
  const close = () => { reset(); onClose(); };
  const change = (key) => (event) => { setError(''); setForm((current) => ({ ...current, [key]: event.target.value })); };
  const generate = () => { setForm((current) => ({ ...current, password: generateRandomPassword(14) })); setShowPassword(true); };

  const save = async () => {
    if (!passwordValid) { setError(PASSWORD_POLICY.message); return; }
    setSaving(true); setError('');
    try {
      await onSave(form);
      reset();
      onClose();
    } catch (e) {
      setError(e?.message || 'Unable to create user.');
    } finally { setSaving(false); }
  };

  return <Dialog open={open} onClose={close} fullWidth maxWidth="md" PaperProps={{sx:{width:720}}}>
    <DialogTitle sx={{ fontSize: '.95rem', fontWeight: 650 }}>{uiText("Add System User")}</DialogTitle>
    <DialogContent dividers>
      <Box className="compact-form-grid" sx={{pt:.5}}>
        {error && <Alert severity="error" sx={{gridColumn:'1 / -1'}}>{uiText(error)}</Alert>}
        <TextField label={uiText("User ID")} size="small" value={form.username} onChange={change('username')} />
        <TextField label={uiText("Full Name")} size="small" value={form.name} onChange={change('name')} />
        <TextField label={uiText("Email")} size="small" value={form.email} onChange={change('email')} />
        <TextField label={uiText("Department")} size="small" value={form.department} onChange={change('department')} />
        <TextField label={uiText("Role")} select size="small" value={form.role} onChange={change('role')}>{ROLE_OPTIONS.map((item) => <MenuItem key={item.value} value={item.value}>{roleLabel(item.value)}</MenuItem>)}</TextField>
        <TextField label={uiText("Status")} select size="small" value={form.active ? 'ACTIVE' : 'DISABLED'} onChange={(e) => setForm((current) => ({ ...current, active: e.target.value === 'ACTIVE' }))}><MenuItem value="ACTIVE">{uiText("ACTIVE")}</MenuItem><MenuItem value="DISABLED">{uiText("DISABLED")}</MenuItem></TextField>
        <TextField label={uiText("Initial Password")} size="small" type={showPassword ? 'text' : 'password'} value={form.password} onChange={change('password')} error={Boolean(form.password) && !passwordValid} helperText={uiText(PASSWORD_POLICY.message)} autoComplete="new-password" InputProps={{ endAdornment: <InputAdornment position="end"><IconButton size="small" onClick={() => setShowPassword((v) => !v)}>{showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}</IconButton></InputAdornment> }} />
        <Button size="small" variant="outlined" startIcon={<AutoAwesomeOutlined />} onClick={generate} sx={{ alignSelf: 'start',justifySelf:'start' }}>{uiText("Generate Secure Password")}</Button>
        <Box sx={{gridColumn:'1 / -1',border:'1px solid',borderColor:'divider',borderRadius:'4px',px:1.25,py:.75,display:'grid',gap:.75}}>
          <Box>
            <FormControlLabel
              control={<Switch size="small" disabled={isDefaultDashboardViewerRole(form.role)} checked={isDefaultDashboardViewerRole(form.role) || form.canViewAllDashboard === true} onChange={(e) => setForm((current) => ({ ...current, canViewAllDashboard: e.target.checked }))} />}
              label={<Typography variant="body2" fontWeight={600}>{tr("View other users' dashboard & calendar (company-wide)", "Xem Dashboard & Lịch đặt xe của người khác (toàn công ty)")}</Typography>}
            />
            <Typography variant="caption" color="text.secondary" display="block">
              {isDefaultDashboardViewerRole(form.role)
                ? tr("Enabled by default for Admin, Car Dispatcher, and Car Booking Manager.", "Mặc định luôn bật cho Admin, Điều xe và Quản lý điều xe.")
                : tr("When off, this user only sees their own (or managed) requests on Dashboard and Car Calendar.", "Khi tắt, người dùng này chỉ thấy các yêu cầu của chính mình (hoặc thuộc phạm vi duyệt) trên Dashboard và Lịch đặt xe.")}
            </Typography>
          </Box>
          <Box sx={{pt:.75,borderTop:'1px solid',borderColor:'divider'}}>
            <FormControlLabel
              control={<Switch size="small" disabled={form.role === 'ADMIN'} checked={form.role === 'ADMIN' || form.canManageSchedules === true} onChange={(e) => setForm((current) => ({ ...current, canManageSchedules: e.target.checked }))} />}
              label={<Typography variant="body2" fontWeight={600}>{tr("Manage recurring schedules (Scheduler)", "Quản lý lịch định kỳ (Scheduler)")}</Typography>}
            />
            <Typography variant="caption" color="text.secondary" display="block">
              {form.role === 'ADMIN'
                ? tr("Enabled by default for Admin.", "Mặc định luôn bật cho Admin.")
                : tr("When on, this user can access Schedule Management and manage weekly recurring trips.", "Khi bật, tài khoản này sẽ thấy và sử dụng được chức năng Quản lý lịch định kỳ.")}
            </Typography>
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{gridColumn:'1 / -1'}}>{uiText("Local system account. Domain accounts are created on first successful Domain login.")}</Typography>
      </Box>
    </DialogContent>
    <DialogActions><Button onClick={close}>{uiText("Cancel")}</Button><Button variant="contained" disabled={saving || !form.username || !form.name || !form.email || !form.department || !passwordValid} onClick={save}>{saving ? uiText("Saving...") : uiText("Save")}</Button></DialogActions>
  </Dialog>;
}
