import {useState} from 'react';
import {Alert,Button,Checkbox,Dialog,DialogActions,DialogContent,DialogTitle,FormControlLabel,MenuItem,Stack,TextField,Typography} from '@mui/material';
import CompanyDateField from '../components/CompanyDateField.jsx';
import {t as uiText,tr,useLanguage} from '../i18n/language';
import {companyInstant} from '../utils/date.js';
import {toLocalInput,dateText} from './CarShared';
import {capacityError,continuationWindowValid,passengerScheduleConflict,resourceAvailability} from './carTripUtils';
export function ContinuationDialog({request,candidates,active,rows,vehicles,drivers,busy,error,onClose,onConfirm}){
  useLanguage();
  const [key,setKey]=useState(candidates[0].key);
  const trip=candidates.find(t=>t.key===key);
  const suggested=t=>{const a=companyInstant(t.window.pickupAt),b=companyInstant(t.window.returnAt),r=companyInstant(request.pickupAt);return t.runningJoinKind==='ONWARD'?Math.max(r,b,Date.now()+60000):Math.max(Date.now()+60000,a,r>=a&&r<b?r:a+Math.floor((b-a)/2/60000)*60000);};
  const duration=Math.max(60000,companyInstant(request.returnAt)-companyInstant(request.pickupAt)||3600000);
  const suggestedEnd=t=>t.runningJoinKind==='OVERLAP'?Math.min(suggested(t)+duration,companyInstant(t.window.returnAt)):t.runningJoinKind==='EXTENSION'?Math.max(suggested(t)+duration,companyInstant(t.window.returnAt)+60000):suggested(t)+duration;
  const [pickup,setPickup]=useState(toLocalInput(suggested(candidates[0]))),[end,setEnd]=useState(toLocalInput(suggestedEnd(candidates[0])));
  const [confirmed,setConfirmed]=useState(false);
  const [position,setPosition]=useState('');
  const v=vehicles.find(v=>v.id===trip.anchor.vehicleId),d=drivers.find(d=>d.id===trip.anchor.driverId);
  const unchanged=[request,...trip.members].every(old=>rows.some(b=>b.id===old.id&&b.version===old.version&&b.status===old.status));
  const window={pickupAt:pickup,returnAt:end};
  const overlapping=trip.runningJoinKind!=='ONWARD';
  const requiredSeats=request.passengers+(overlapping?trip.total:0);
  const valid=continuationWindowValid(request,trip,pickup,end)&&unchanged&&!active.some(b=>b.continuationOfTripId===key)&&v?.active&&d?.active&&!capacityError(requiredSeats,v.seats)&&!passengerScheduleConflict([request],window,rows)&&!resourceAvailability(active,window,v.id,'vehicleId',key).blocked&&!resourceAvailability(active,window,d.id,'driverId',key).blocked;
  return <Dialog open fullWidth maxWidth="sm" onClose={()=>!busy&&onClose()}><DialogTitle>{tr('Join running trip','Ghép chuyến đang chạy')}</DialogTitle><DialogContent dividers><Stack spacing={2}>
    <Alert severity="info">{request.operationalDispatchRequest===true&&request.dispatchEverApproved!==true?tr("This operational request needs its own dispatch plan approval before pickup.","Yêu cầu công tác điều xe này phải được duyệt phương án trước khi đón khách."):overlapping?tr('The original leg stays unchanged. Confirm that the pickup has not been passed. New stops or an extension need separate approval; an unchanged approved itinerary may be reused. Start the new leg only after actual pickup.','Giữ nguyên chặng đang chạy. Xác nhận xe chưa qua điểm đón. Thêm điểm dừng hoặc kéo dài tuyến cần duyệt riêng; có thể kế thừa duyệt nếu không đổi phương án. Chỉ Start chặng mới sau khi thực tế đón khách.'):tr('The next leg needs separate approval and starts after the previous leg is completed.','Chặng nối tiếp cần duyệt riêng và chỉ Start sau khi chặng trước hoàn thành.')}</Alert>
    <TextField select size="small" label={tr('Running trip','Chuyến đang chạy')} value={key} onChange={e=>{const t=candidates.find(x=>x.key===e.target.value);setKey(t.key);setPosition('');setPickup(toLocalInput(suggested(t)));setEnd(toLocalInput(suggestedEnd(t)));setConfirmed(false);}}>{candidates.map(t=><MenuItem key={t.key} value={t.key}>{t.anchor.assignedVehiclePlate||t.anchor.vehicleId} · {t.anchor.pickupLocation} → {t.anchor.destination}</MenuItem>)}</TextField>
    <Typography variant="body2">{tr('Previous estimated arrival','Giờ đến dự kiến chặng trước')}: {dateText(trip.window.returnAt)}</Typography>
    <Typography fontWeight={650}>{request.pickupLocation} → {request.destination} · {request.passengers} {tr('passengers','khách')}</Typography><Typography variant="body2">{tr('Seats reserved including current passengers','Số ghế cần giữ, gồm khách hiện tại')}: {requiredSeats}/{v?.seats||'—'}</Typography>
    <CompanyDateField type="datetime-local" size="small" label={tr('Confirmed pickup','Giờ đón đã xác nhận')} InputLabelProps={{shrink:true}} value={pickup} onChange={e=>{setPickup(e.target.value);setConfirmed(false);}}/>
    <CompanyDateField type="datetime-local" size="small" label={tr('Estimated arrival','Giờ đến dự kiến')} InputLabelProps={{shrink:true}} value={end} onChange={e=>{setEnd(e.target.value);setConfirmed(false);}}/>
    {!valid&&<Alert severity="warning">{tr('Check the times, availability, passenger conflicts and latest trip status. Reopen if the trip changed.','Kiểm tra giờ, tài nguyên, trùng lịch khách và trạng thái mới nhất. Mở lại nếu dữ liệu đã thay đổi.')}</Alert>}
    <TextField select size="small" label={tr('Vehicle position relative to pickup','Vị trí xe so với điểm đón')} value={position} onChange={e=>{setPosition(e.target.value);setConfirmed(false);}}>
      <MenuItem value="ahead">{tr('Pickup is ahead','Xe chưa tới điểm đón')}</MenuItem>
      <MenuItem value="at">{tr('At pickup','Xe đang ở điểm đón')}</MenuItem>
      <MenuItem value="passed">{tr('Already passed','Xe đã đi qua điểm đón')}</MenuItem>
    </TextField>
    {position==='passed'&&<Alert severity="error">{tr('Cannot join after passing the pickup. Create a separate trip.','Không thể ghép khi xe đã qua điểm đón. Hãy tạo chuyến riêng.')}</Alert>}
    <FormControlLabel control={<Checkbox disabled={!position||position==='passed'} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>} label={tr('I confirmed with the driver that the pickup is ahead or the vehicle is still at the pickup, and the passenger agreed to this schedule.','Tôi xác nhận với tài xế rằng xe chưa đi qua điểm đón (hoặc đang ở đó), và hành khách đã đồng ý giờ này.')}/>
    {error&&<Alert severity="error">{uiText(error)}</Alert>}
  </Stack></DialogContent><DialogActions><Button disabled={busy} onClick={onClose}>{tr('Cancel','Hủy')}</Button><Button variant="contained" disabled={busy||!valid||!confirmed||!position||position==='passed'} onClick={()=>onConfirm(trip,pickup,end,position)}>{tr('Confirm linked leg','Xác nhận ghép chặng')}</Button></DialogActions></Dialog>;
}
