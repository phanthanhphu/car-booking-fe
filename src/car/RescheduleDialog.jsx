import CompanyDateField from '../components/CompanyDateField.jsx';
import { companyInstant } from '../utils/date.js';
import {RequestSummary} from './CompactDetails';
import {Chip} from '@mui/material';
import LinkRounded from '@mui/icons-material/LinkRounded';
import {useRef,useState} from 'react';
import {Alert,Button,Dialog,DialogActions,DialogContent,DialogTitle,Stack,TextField,Typography} from '@mui/material';
import {t as uiText,useLanguage} from '../i18n/language';
import {carApi,toLocalInput,dateText} from './CarShared';
export default function RescheduleDialog({booking,onClose,onCompleted}){
 useLanguage();
 const [pickup,setPickup]=useState(toLocalInput(booking.pickupAt)),[end,setEnd]=useState(toLocalInput(booking.returnAt)),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const valid=pickup&&end&&companyInstant(pickup)>Date.now()&&companyInstant(end)>companyInstant(pickup)&&reason.trim()&&reason.trim().length<=500&&(pickup!==toLocalInput(booking.pickupAt)||end!==toLocalInput(booking.returnAt));
 async function submit(e){e.preventDefault();if(!valid||lock.current)return;lock.current=true;setBusy(true);setError('');try{await carApi.patch(`/car-bookings/${encodeURIComponent(booking.id)}/reschedule`,{pickupAt:pickup+':00',returnAt:end+':00',reason:reason.trim(),version:booking.version??null});}catch(e){setError(e.message);lock.current=false;setBusy(false);return;}onCompleted();}
 return <Dialog open fullWidth maxWidth="sm" onClose={()=>!busy&&onClose()} disableEscapeKeyDown={busy}>
  <DialogTitle>{uiText('Adjust time')}</DialogTitle><DialogContent dividers><Stack component="form" id="reschedule-request-form" onSubmit={submit} spacing={2}>
   <RequestSummary booking={booking}><Typography variant="caption" color="text.secondary">{dateText(booking.pickupAt)} – {dateText(booking.returnAt)}</Typography></RequestSummary>
   <Chip size="small" icon={<LinkRounded/>} label={uiText(booking.status==='ASSIGNED'?'Applies to whole trip':'This request only')} sx={{alignSelf:'flex-start'}}/>
   {(booking.proposedPickupAt||booking.proposedReturnAt)&&<Alert severity="warning">{uiText('Replaces pending time proposal.')}</Alert>}
   {error&&<Alert severity="error">{uiText(error)}</Alert>}
   <CompanyDateField type="datetime-local" size="small" required label={uiText('Pickup date and time')} InputLabelProps={{shrink:true}} value={pickup} onChange={e=>setPickup(e.target.value)} disabled={busy} inputProps={{min:toLocalInput(Date.now())}}/>
   <CompanyDateField type="datetime-local" size="small" required label={uiText('Return date and time')} InputLabelProps={{shrink:true}} value={end} onChange={e=>setEnd(e.target.value)} disabled={busy} inputProps={{min:pickup}}/>
   <TextField required size="small" multiline minRows={2} label={uiText('Reason for schedule change')} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy} inputProps={{maxLength:500}}/>
  </Stack></DialogContent><DialogActions><Button disabled={busy} onClick={onClose}>{uiText('Cancel')}</Button><Button type="submit" form="reschedule-request-form" variant="contained" disabled={!valid||busy}>{uiText(busy?'Saving…':'Save changes')}</Button></DialogActions>
 </Dialog>;
}
