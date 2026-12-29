import { t as uiText, tr, roleLabel, useLanguage } from '../../i18n/language';
import { useEffect, useState } from 'react';
import { Alert, Box, Typography, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, Switch, TextField } from '@mui/material';
import { isDefaultDashboardViewerRole } from '../../auth/roles';
import { EMPTY_USER_FORM, ROLE_OPTIONS } from './userConfig';

export default function EditUserDialog({ open, user, onClose, onSave }) {
  useLanguage();

  const [form, setForm] = useState(EMPTY_USER_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const isDomain = (user?.accountSource || 'SYSTEM') === 'DOMAIN';

  useEffect(() => {
    if (open && user) {
      setForm({ ...EMPTY_USER_FORM, ...user, password: '' });
      setError('');
    }
  }, [open, user]);

  const change = (key) => (event) => { setError(''); setForm((current) => ({ ...current, [key]: event.target.value })); };
  const save = async () => {
    setSaving(true); setError('');
    try { await onSave(user.id, form); onClose(); } catch (e) { setError(e?.message || 'Unable to update user.'); } finally { setSaving(false); }
  };

  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" PaperProps={{sx:{width:720}}}>
    <DialogTitle sx={{ fontSize: '.95rem', fontWeight: 650 }}>{isDomain ? uiText("Edit Domain Account") : uiText("Edit System Account")}</DialogTitle>
    <DialogContent dividers><Box className="compact-form-grid" sx={{pt:.5}}>
      {error && <Alert severity="error" sx={{gridColumn:'1 / -1'}}>{uiText(error)}</Alert>}
      <Box><Typography variant="caption" color="text.secondary">{uiText("User ID")}</Typography><Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{form.username}</Typography></Box>
      {isDomain && <Box><Typography variant="caption" color="text.secondary">{uiText("Domain account")}</Typography><Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{form.domainAccount||form.username}</Typography></Box>}
      <TextField label={uiText("Full Name")} size="small" value={form.name || ''} onChange={change('name')} />
      {isDomain?<Box><Typography variant="caption" color="text.secondary">{uiText("Domain email")}</Typography><Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{form.email}</Typography></Box>:<TextField label={uiText("Email")} size="small" value={form.email||''} onChange={change('email')}/>}
      <TextField label={uiText("Department")} size="small" value={form.department || ''} onChange={change('department')} placeholder={isDomain ? uiText("Blank until Admin assigns a department") : ''} />
      <TextField label={uiText("Role")} select size="small" value={form.role} onChange={change('role')}>{ROLE_OPTIONS.map((item) => <MenuItem key={item.value} value={item.value}>{roleLabel(item.value)}</MenuItem>)}</TextField>
      <TextField label={uiText("Status")} select size="small" value={form.active ? 'ACTIVE' : 'DISABLED'} onChange={(e) => setForm((current) => ({ ...current, active: e.target.value === 'ACTIVE' }))}><MenuItem value="ACTIVE">{uiText("ACTIVE")}</MenuItem><MenuItem value="DISABLED">{uiText("DISABLED")}</MenuItem></TextField>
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
      <Typography variant="caption" color="text.secondary" sx={{gridColumn:'1 / -1'}}>{isDomain?uiText("Password managed by Active Directory."):uiText("Use Admin Reset Password to change the password.")}</Typography>
    </Box></DialogContent>
    <DialogActions><Button onClick={onClose}>{uiText("Cancel")}</Button><Button variant="contained" disabled={saving || !form.name || !form.email} onClick={save}>{saving ? uiText("Saving...") : uiText("Save")}</Button></DialogActions>
  </Dialog>;
}
