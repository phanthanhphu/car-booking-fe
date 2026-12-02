import PassengerList from "./PassengerList";
import {RequestSummary} from './CompactDetails';
import {Chip} from '@mui/material';
import { useRef, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { CheckCircleOutlineRounded, HighlightOffRounded } from '@mui/icons-material';
import { t as uiText, useLanguage } from '../i18n/language';
import { carApi, dateText, Message } from './CarShared';
import { canReviewBooking, isAdminOverride } from './approvalPermissions';

export function ApprovalActions({booking, user, onDecision, disabled=false}) {
  useLanguage();
  if (!canReviewBooking(booking,user)) return booking?.requesterId === user?.id
    ? <Typography variant="caption" color="text.secondary">{uiText('Own request — view only')}</Typography> : null;
  return <Stack direction="row" useFlexGap flexWrap="wrap" justifyContent="flex-end" gap={.55}>
    <Button size="small" variant="contained" color="success" disabled={disabled} startIcon={<CheckCircleOutlineRounded fontSize="small"/>} onClick={()=>onDecision({action:'approve',booking})}>{uiText('Approve')}</Button>
    <Button size="small" variant="outlined" color="error" disabled={disabled} startIcon={<HighlightOffRounded fontSize="small"/>} onClick={()=>onDecision({action:'reject',booking})}>{uiText('Reject')}</Button>
  </Stack>;
}

// Mount only for an open decision so form state is reset between requests.
export default function ApprovalDialog({decision,user,onClose,onCompleted,submitDecision}) {
  useLanguage();
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  const {booking,action}=decision;
  const rejecting=action==='reject';
  const permitted=canReviewBooking(booking,user) && ['approve','reject'].includes(action);
  const valid=permitted && (!rejecting || (reason.trim().length>0 && reason.trim().length<=500));
  async function submit(){
    if(!valid || lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try {
      const payload={version:booking.version??null,...(rejecting?{reason:reason.trim()}:{})};
      if(submitDecision)await submitDecision(payload);
      else await carApi.patch(`/car-bookings/${encodeURIComponent(booking.id)}/${action}`,payload);
    } catch(e){setError(e.message);lock.current=false;setBusy(false);return;}
    // Decision has been persisted. Do not retry it if a subsequent refresh fails.
    onCompleted(rejecting?'Request rejected. Requester has been notified.':'Request approved. Admin Team has been notified.');
  }
  return <Dialog open onClose={()=>!lock.current&&onClose()} fullWidth maxWidth="sm">
    <DialogTitle sx={{fontWeight:650}}>{uiText(rejecting?'Reject car request':'Approve car request')}</DialogTitle>
    <DialogContent dividers>
      <Message error={error}/>
      <Box sx={{mb:1.5}}><RequestSummary booking={booking}><Typography variant="caption" color="text.secondary" display="block" sx={{overflowWrap:'anywhere'}}>{booking.managerEmail}</Typography><Typography variant="caption" color="text.secondary">{dateText(booking.pickupAt)} {uiText('to')} {dateText(booking.returnAt)}</Typography></RequestSummary></Box>
      <Typography variant="body2" sx={{mt:1,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{uiText("Purpose")}: {booking.purpose}</Typography>
      <Typography variant="body2">{uiText("Trip type")}: {uiText(booking.roundTrip?"Round trip":"One way")}</Typography>
      <PassengerList bookings={[booking]}/>
      {isAdminOverride(booking,user)&&<Chip color="warning" size="small" label={uiText('On behalf of manager')} sx={{mb:1}}/>}
      {rejecting?<TextField required fullWidth autoFocus multiline minRows={2} maxRows={4} disabled={busy} inputProps={{maxLength:500}} label={uiText('Reason for rejection')} value={reason} onChange={e=>setReason(e.target.value)}/>:null}
    </DialogContent>
    <DialogActions sx={{p:1.5}}>
      <Button disabled={busy} onClick={onClose}>{uiText('Cancel')}</Button>
      <Button disabled={busy||!valid} onClick={submit} color={rejecting?'error':'success'} variant="contained">{uiText(busy?'Saving...':rejecting?'Reject & notify':'Approve & notify')}</Button>
    </DialogActions>
  </Dialog>;
}
