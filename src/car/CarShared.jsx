import { useEffect, useState } from 'react';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { formatDate, formatDateTime, formatTime, formatDateTimeInText, toLocalInput as companyLocalInput } from '../utils/date.js';
import { Alert, Box, Button, Chip, IconButton, Snackbar, Stack, Tooltip, Typography } from '@mui/material';
import { useStableLoad } from './useStableLoad';
import { request } from '../routes/globalApi';
import PageHeader from '../components/PageHeader';
import MainCard from '../components/MainCard';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import DirectionsCarOutlined from '@mui/icons-material/DirectionsCarOutlined';
import { DescriptionOutlined, ScheduleRounded, PlayCircleOutline, CheckCircleOutlineRounded, CancelOutlined, AssignmentTurnedInOutlined, SwapHorizRounded, ErrorOutline, DeleteOutline } from '@mui/icons-material';

export const carApi = {
  get: (path) => request('/api' + path),
  post: (path, data) => request('/api' + path, { method: 'POST', body: JSON.stringify(data) }),
  patch: (path, data) => request('/api' + path, { method: 'PATCH', ...(data === undefined ? {} : { body: JSON.stringify(data) }) }),
  put: (path, data) => request('/api' + path, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (path) => request('/api' + path, { method: 'DELETE' })
};
export const dateText = (value) => formatDateTime(value).replace(/^-$/, '—');
export const dateShort = (value) => formatDate(value).replace(/^-$/, '—');
export const timeShort = (value) => formatTime(value).replace(/^-$/, '—');
export const toLocalInput = companyLocalInput;
export const statusLabels = Object.freeze({
  DISPATCH_DRAFT: "Draft",
  DISPATCH_REASSIGNMENT_REQUIRED: 'Awaiting reassignment (plan rejected)',
  PENDING_DISPATCH_APPROVAL: "Pending dispatch approval",
  PENDING_APPROVAL: 'Waiting for Manager', APPROVED: 'Awaiting assignment',
  AWAITING_USER_CONFIRMATION:'Awaiting user confirmation', PROPOSAL_EXPIRED:'Proposal expired', REJECTED: 'Rejected', PENDING_ASSIGNMENT: 'Pending assignment', ASSIGNED: 'Car assigned',
  IN_PROGRESS: 'Trip in progress', COMPLETED: 'Completed', WAITING_FOR_RETURN: 'Waiting for Return', OUTBOUND_COMPLETED: 'Outbound completed', SELF_RETURN: 'Self-arranged return',
  UNABLE_TO_ASSIGN: 'Unable to assign', CANCELLED: 'Cancelled', ADMIN_DELETED: 'Deleted by dispatch team'
});
const statusColors = {
  DISPATCH_REASSIGNMENT_REQUIRED: ['#9A5B08','#FFF7E7','#F6E0B9'],
  DISPATCH_DRAFT: ['#52677B','#F1F5F9','#D9E1E8'],
  PENDING_DISPATCH_APPROVAL: ['#9A5B08','#FFF7E7','#F6E0B9'],
  PENDING_APPROVAL: ['#9A5B08', '#FFF7E7', '#F6E0B9'], APPROVED: ['#2E5B7A', '#E7EFF4', '#D4E2EB'],
  AWAITING_USER_CONFIRMATION:['#9A5B08','#FFF7E7','#F6E0B9'], PROPOSAL_EXPIRED:['#BC3447','#FFF0F1','#FFD4D9'], REJECTED: ['#BC3447', '#FFF0F1', '#FFD4D9'], PENDING_ASSIGNMENT: ['#9A5B08', '#FFF7E7', '#F6E0B9'],
  ASSIGNED: ['#0D805D', '#EAF8F2', '#CEEBDD'], IN_PROGRESS: ['#2E5B7A', '#E7EFF4', '#D4E2EB'],
  COMPLETED: ['#0D805D', '#EAF8F2', '#CEEBDD'], WAITING_FOR_RETURN:['#9A5B08','#FFF7E7','#F6E0B9'], OUTBOUND_COMPLETED:['#2E5B7A','#E7EFF4','#D4E2EB'], SELF_RETURN:['#0D805D','#EAF8F2','#CEEBDD'],
  UNABLE_TO_ASSIGN: ['#BC3447', '#FFF0F1', '#FFD4D9'], CANCELLED: ['#62738A', '#F1F5F7', '#D9E1E8']
};
const statusIcons = {
  DISPATCH_DRAFT: DescriptionOutlined, DISPATCH_REASSIGNMENT_REQUIRED: SwapHorizRounded, PENDING_DISPATCH_APPROVAL: ScheduleRounded,
  PENDING_APPROVAL: ScheduleRounded, APPROVED: AssignmentTurnedInOutlined,
  AWAITING_USER_CONFIRMATION: ScheduleRounded, PROPOSAL_EXPIRED: ErrorOutline,
  REJECTED: CancelOutlined, PENDING_ASSIGNMENT: ScheduleRounded, ASSIGNED: DirectionsCarOutlined,
  IN_PROGRESS: PlayCircleOutline, COMPLETED: CheckCircleOutlineRounded,
  WAITING_FOR_RETURN: SwapHorizRounded, OUTBOUND_COMPLETED: CheckCircleOutlineRounded,
  SELF_RETURN: CheckCircleOutlineRounded, UNABLE_TO_ASSIGN: ErrorOutline,
  CANCELLED: CancelOutlined, ADMIN_DELETED: DeleteOutline
};
export function CarStatus({ status }) {
  useLanguage();

  const [color, backgroundColor, borderColor] = statusColors[status] || ['#62738A', '#F1F5F7', '#D9E1E8'];
  const Icon=statusIcons[status]||InfoOutlined;
  const label=status==='DISPATCH_DRAFT'?tr('Draft','Bản nháp'):status==='PENDING_DISPATCH_APPROVAL'?tr("Pending dispatch approval","Chờ duyệt phương án"):uiText(statusLabels[status] || status || '—');
  return <Chip icon={<Icon fontSize="small"/>} title={label}
    label={label}
    size="small"
    sx={{
      maxWidth: '100%',
      height: 'auto',
      minHeight: 26,
      bgcolor: backgroundColor,
      color,
      border: `1px solid ${borderColor}`,
      fontWeight: 600,
      fontSize: 12,
      borderRadius: '8px',
      '& .MuiChip-icon': {color:'inherit',fontSize:15,flexShrink:0,ml:.65,mr:-.15},
      '& .MuiChip-label': { whiteSpace:'normal', overflowWrap:'normal', wordBreak:'normal', px:.75, py:.3, lineHeight:1.25 }
    }}
  />;
}
export function CarTitle({ title, subtitle, action }) {
  useLanguage();

  return <PageHeader title={title} subtitle={subtitle} actions={action} />;
}
export function CarPanel({ children, sx = {}, content = true }) {
  useLanguage();

  return <MainCard content={content} sx={{ mb: .5, minWidth: 0, maxWidth: '100%', ...sx }}>{children}</MainCard>;
}
export function SectionHeading({ title, description, right }) {
  useLanguage();

  return <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={1} sx={{ mb: .65, minWidth: 0 }}>
    <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 650, color: '#1E3A52', fontSize: '.91rem' }}>{uiText(title)}</Typography></Box>
    {right && <Box sx={{ flexShrink: 0 }}>{right}</Box>}
  </Stack>;
}
export function CarHelp({text}) {
  useLanguage();
  return <Tooltip title={uiText(text)} enterTouchDelay={0}><IconButton size="small" aria-label={uiText(text)} sx={{p:.5,color:'text.secondary'}}><InfoOutlined fontSize="small"/></IconButton></Tooltip>;
}
export function CarEmpty({ title = 'No results found', description = '', icon: Icon = DirectionsCarOutlined }) {
  useLanguage();

  return <Box sx={{ textAlign: 'center', py: 2, px: 2 }}>
    <Box sx={{ width: 36, height: 36, mx: 'auto', display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: '#E7EFF4', color: '#7392B1', mb: .5 }}><Icon sx={{ fontSize: 27 }}/></Box>
    <Typography sx={{ fontWeight: 650, color: '#334D67', fontSize: '.85rem' }}>{uiText(title)}</Typography>
    {description&&<CarHelp text={description}/>}
  </Box>;
}
const EMPTY_DATA = [];
export function useCarLoad(path, options = {}) {
  const state = useStableLoad(path, () => carApi.get(path), { initial: EMPTY_DATA, ...options });
  return { ...state, rows: state.data };
}
export function ReloadButton({ onClick, loading }) {
  useLanguage();

  return <Button startIcon={<RefreshOutlined sx={{ fontSize: 17 }} />} disabled={loading} variant="outlined" size="small" onClick={onClick}>{uiText("Refresh")}</Button>;
}
export function Message({ error, success }) {
  useLanguage();

  const [openSuccess, setOpenSuccess] = useState(Boolean(success));
  useEffect(() => { setOpenSuccess(Boolean(success)); }, [success]);

  return <>
    {error && <Alert severity="error" sx={{ mb: .5, overflowWrap: 'anywhere' }}>{formatDateTimeInText(uiText(error))}</Alert>}
    <Snackbar open={openSuccess && Boolean(success)} autoHideDuration={5000} onClose={() => setOpenSuccess(false)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
      <Alert onClose={() => setOpenSuccess(false)} severity="success" sx={{ width: '100%' }}>{formatDateTimeInText(uiText(success || ''))}</Alert>
    </Snackbar>
  </>;
}
export const futureStatus = ['PENDING_APPROVAL', 'APPROVED', 'PENDING_ASSIGNMENT', 'ASSIGNED'];
