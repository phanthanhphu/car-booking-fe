import CompanyDateField from '../components/CompanyDateField.jsx';
import {CompactRoute} from './CompactDetails';
import VehiclePhoto from './VehiclePhoto';
import {Box,Chip} from '@mui/material';
import {PeopleAltOutlined,PersonOutlineRounded,ScheduleRounded} from '@mui/icons-material';
import { canEndCarTrip } from '../auth/roles';
import { t as uiText, useLanguage } from '../i18n/language';
import { useState, useEffect, useRef } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { carApi, dateText } from './CarShared';
import { completionBounds, completionError, completionPayload } from './endTripForm';
export default function EndTripDialog({trip,user,onClose,onCompleted}) {
  useLanguage();

  const [time,setTime]=useState(''),[note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{setTime('');setNote('');setError('');},[trip?.key]);
  if(!trip||!canEndCarTrip(user))return null;
  const b=trip.anchor,validationError=completionError(trip.members,time),bounds=completionBounds(trip.members);
  async function save(){if(lock.current)return;const invalid=completionError(trip.members,time);if(invalid){setError(invalid);return;}lock.current=true;setBusy(true);setError('');try{await carApi.patch(`/car-bookings/${encodeURIComponent(b.id)}/finish`,completionPayload(time,note));onCompleted();}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
  return <Dialog open onClose={()=>!busy&&onClose()} fullWidth maxWidth="xs"><DialogTitle>{uiText("End Trip")}</DialogTitle><DialogContent dividers><Stack gap={1}>
    <CompactRoute pickup={b.pickupLocation} destination={b.destination}/><Stack direction="row" alignItems="center" gap={1}><VehiclePhoto booking={b} width={92} height={54}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650}>{b.assignedVehiclePlate}</Typography><Stack direction="row" gap={.5} alignItems="center"><PersonOutlineRounded fontSize="small"/><Typography variant="caption">{b.assignedDriverName}</Typography></Stack></Box><Chip size="small" icon={<PeopleAltOutlined/>} label={`${trip.total} ${uiText('pax')}`}/></Stack>
    <Stack direction="row" gap={1} alignItems="center"><ScheduleRounded color="action" fontSize="small"/><Box><Typography variant="caption" display="block">{uiText(b.startedAutomatically===true?"System start:":"Actual start:")} {dateText(b.startedAt)}</Typography><Typography variant="caption" display="block">{uiText("Estimated arrival")} {dateText(trip.window.returnAt)}</Typography></Box></Stack>
    {trip.members.some(m=>m.roundTrip===true&&!m.parentRequestId)&&<Chip size="small" color="warning" variant="outlined" label={`${uiText("Waiting for Return")}: ${trip.members.filter(m=>m.roundTrip===true&&!m.parentRequestId).length}`} />}
    <CompanyDateField size="small" type="datetime-local" label={uiText("Actual completion (optional)")} InputLabelProps={{shrink:true}} inputProps={{step:1,...bounds}} value={time} onChange={e=>{setTime(e.target.value);setError('');}} disabled={busy} error={Boolean(validationError)} helperText={uiText(validationError||"Leave blank to record the current time (Vietnam time).")}/>
    <TextField size="small" label={uiText("Note (optional)")} multiline minRows={1} maxRows={3} value={note} inputProps={{maxLength:500}} onChange={e=>setNote(e.target.value)} disabled={busy}/>
    <Typography variant="caption" color="text.secondary">{uiText("By confirming, you confirm that the driver reported the trip completed.")}</Typography>
    {error&&<Alert severity="error">{uiText(error)}</Alert>}
  </Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={busy}>{uiText("Cancel")}</Button><Button color="success" variant="contained" disabled={busy||Boolean(validationError)} onClick={save}>{busy?uiText("Saving…"):uiText("Confirm & End Trip")}</Button></DialogActions></Dialog>;
}
