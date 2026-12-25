import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Checkbox, Radio, RadioGroup, Stack, Typography, Box } from '@mui/material';
import CompanyDateField from '../components/CompanyDateField.jsx';
import { companyInstant } from '../utils/date.js';
import { tr, useLanguage } from '../i18n/language';
import { toLocalInput, dateText } from './CarShared';
import { duplicatePassengers, multiStopRequired, tripWindow, passengerScheduleConflict, joinWindow, capacityError, resourceAvailability, canReuseJoinApproval } from './carTripUtils';

// Changing the schedule of the target requires a fresh approval; recurring
// windows are intentionally fixed. A duplicate traveller is never merged.
export function JoinScheduleDialog({members,candidate,active,drivers,busy,onClose,onConfirm,onSeparate,onReviewPassengers}) {
  useLanguage();
  const target=candidate.trip, incoming=tripWindow(members), combined=[...target.members,...members];
  const [choice,setChoice]=useState('target');
  const [customStart,setCustomStart]=useState(toLocalInput(incoming?.pickupAt));
  const [customEnd,setCustomEnd]=useState(toLocalInput(incoming?.returnAt));
  const [accepted,setAccepted]=useState(false);
  const fixed=combined.some(b=>b.recurringScheduleId);
  const chosen=choice==='target'?target.window:choice==='incoming'?incoming:{pickupAt:customStart,returnAt:customEnd};
  const pickup=chosen?.pickupAt, end=chosen?.returnAt;
  const changed=companyInstant(pickup)!==companyInstant(target.window.pickupAt)||companyInstant(end)!==companyInstant(target.window.returnAt);
  const valid=Boolean(pickup&&end&&companyInstant(end)>companyInstant(pickup)&&companyInstant(pickup)>Date.now());
  const window=joinWindow(members,target,pickup,end);
  const duplicate=duplicatePassengers(combined);
  const passengerConflict=Boolean(window&&!multiStopRequired(combined)&&passengerScheduleConflict(combined,window,active));
  const remaining=active.filter(b=>!members.some(m=>m.id===b.id));
  const vehicle=candidate.vehicle, driver=drivers.find(d=>d.id===target.anchor.driverId);
  const resourcesOk=Boolean(window&&vehicle?.active&&driver?.active&&target.members.every(b=>b.vehicleId===target.anchor.vehicleId&&b.driverId===target.anchor.driverId)&&!capacityError(candidate.total,vehicle.seats)&&!resourceAvailability(remaining,window,target.anchor.vehicleId,'vehicleId',target.key).blocked&&!resourceAvailability(remaining,window,target.anchor.driverId,'driverId',target.key).blocked);
  const needsAgreement=combined.some(b=>companyInstant(b.pickupAt)!==companyInstant(pickup)||companyInstant(b.returnAt)!==companyInstant(end));
  const allowed=valid&&window&&(!fixed||!changed)&&!duplicate&&!passengerConflict&&resourcesOk&&(!needsAgreement||accepted);
  const separateNeedsAgreement=members.some(b=>companyInstant(b.pickupAt)!==companyInstant(pickup)||companyInstant(b.returnAt)!==companyInstant(end));
  const canSeparate=valid&&members.every(b=>b.status!=='ASSIGNED'&&!b.recurringScheduleId)&&!duplicatePassengers(members)&&(multiStopRequired(members)||!passengerScheduleConflict(members,{pickupAt:pickup,returnAt:end},active));
  const option=(value,label,range)=><Box sx={{border:'1px solid',borderColor:choice===value?'primary.main':'divider',borderRadius:1,p:1}}><FormControlLabel value={value} control={<Radio size="small"/>} label={<Stack spacing={.25}><Typography variant="body2" fontWeight={700}>{label}</Typography>{range&&<Typography variant="caption">{dateText(range.pickupAt)} – {dateText(range.returnAt)}</Typography>}</Stack>}/></Box>;
  return <Dialog open fullWidth maxWidth="sm" onClose={()=>!busy&&onClose()}>
    <DialogTitle>{tr('Confirm shared trip schedule','Xác nhận giờ ghép chuyến')}</DialogTitle>
    <DialogContent dividers><Stack spacing={1.5}>
      <Typography variant="body2">{tr('Choose the common departure and estimated arrival time.','Chọn giờ đi và giờ đến dự kiến chung cho chuyến ghép.')}</Typography>
      <Typography variant="body2" fontWeight={650}>{target.anchor.pickupLocation} → {target.anchor.destination} · {target.anchor.assignedVehiclePlate||vehicle?.plateNumber||'—'}</Typography>
      <RadioGroup value={choice} onChange={e=>{setChoice(e.target.value);setAccepted(false);}}>
        <Stack spacing={1}>
          {option('target',tr('1. Existing trip time','1. Giờ chuyến đã phân xe'),target.window)}
          {option('incoming',tr('2. Incoming request time','2. Giờ yêu cầu mới'),incoming)}
          {option('custom',tr('3. Enter a new time','3. Tự nhập giờ khác'))}
        </Stack>
      </RadioGroup>
      {choice==='custom'&&<Stack spacing={1}><CompanyDateField type="datetime-local" size="small" label={tr('Departure','Giờ đi')} InputLabelProps={{shrink:true}} value={customStart} onChange={e=>{setCustomStart(e.target.value);setAccepted(false);}}/><CompanyDateField type="datetime-local" size="small" label={tr('Estimated arrival','Giờ đến dự kiến')} InputLabelProps={{shrink:true}} value={customEnd} onChange={e=>{setCustomEnd(e.target.value);setAccepted(false);}}/></Stack>}
      {duplicate&&<Alert severity="error" action={<Button color="inherit" size="small" onClick={onReviewPassengers}>{tr('Review passengers','Xem danh sách khách')}</Button>}>{tr('The same passenger appears in multiple requests. Resolve the duplicate or create separate non-overlapping trips; changing the time alone cannot remove a duplicate.','Có hành khách xuất hiện trong nhiều yêu cầu. Cần xử lý khách trùng hoặc tạo chuyến riêng không chồng giờ; đổi giờ không tự xóa khách trùng.')}</Alert>}
      {!duplicate&&passengerConflict&&<Alert severity="error">{tr('A passenger has another overlapping trip. Choose a different time.','Hành khách có chuyến khác trùng giờ. Hãy chọn giờ khác.')}</Alert>}
      {changed&&fixed&&<Alert severity="warning">{tr('Recurring trips must keep their fixed window.','Chuyến định kỳ phải giữ khung giờ hiện tại.')}</Alert>}
      {!valid&&<Alert severity="error">{tr('Choose a future departure and a later arrival.','Chọn giờ đi trong tương lai và giờ đến sau giờ đi.')}</Alert>}
      {valid&&!window&&<Alert severity="error">{tr('The selected window does not satisfy the shared trip rules.','Khung giờ không đáp ứng điều kiện ghép chuyến.')}</Alert>}
      {window&&!resourcesOk&&<Alert severity="error">{tr('Insufficient seats or unavailable car/driver at this time.','Không đủ ghế hoặc xe/tài xế không khả dụng trong giờ này.')}</Alert>}
      {!changed&&<Alert severity={canReuseJoinApproval(members,target,pickup,end)?"success":"info"}>{canReuseJoinApproval(members,target,pickup,end)?tr('Keep the approved time and route to add passengers without another dispatch approval.','Giữ nguyên giờ và lộ trình đã duyệt để thêm khách mà không cần duyệt lại phương án.'):tr('A new dispatch approval is required if the plan is not approved, its route changes, or a special request still needs its first approval.','Cần gửi duyệt nếu phương án chưa được duyệt, lộ trình thay đổi hoặc yêu cầu đặc biệt chưa được duyệt lần đầu.')}</Alert>}{changed&&!fixed&&<Alert severity="info">{tr('Changing the existing trip time requires a new dispatch approval.','Đổi giờ chuyến đã phân xe cần được duyệt lại. Lịch cũ vẫn có hiệu lực trong lúc chờ duyệt.')}</Alert>}
      {needsAgreement&&<FormControlLabel control={<Checkbox checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>} label={tr('I confirm that all affected passengers have agreed to this time.','Tôi xác nhận tất cả hành khách bị đổi giờ đã đồng ý.')}/>}
    </Stack></DialogContent>
    <DialogActions sx={{flexWrap:'wrap'}}><Button disabled={busy} onClick={onClose}>{tr('Cancel','Hủy')}</Button><Button disabled={busy||!canSeparate||(separateNeedsAgreement&&!accepted)} onClick={()=>onSeparate(toLocalInput(pickup),toLocalInput(end))}>{tr('Create separate trip','Tạo chuyến riêng')}</Button><Button variant="contained" disabled={busy||!allowed} onClick={()=>onConfirm({pickupAt:pickup,returnAt:end,changed})}>{tr('Confirm time','Xác nhận giờ')}</Button></DialogActions>
  </Dialog>;
}
