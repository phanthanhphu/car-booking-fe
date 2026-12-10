import { useRealtimeRefresh } from './useRealtimeRefresh';
import { BOOKING_EVENTS } from './realtime.js';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Stack } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { t as uiText, useLanguage } from '../i18n/language';
import { carApi, CarTitle, CarPanel } from './CarShared';
import ApprovalRequestSummary from './ApprovalRequestSummary';
import ApprovalDialog, {useSingleClickApproval} from './ApprovalDialog';
import { canReviewBooking, designatedReviewer } from './approvalPermissions.js';

export default function EmailApprovalPage(){
  useLanguage();
  const {user}=useAuth(), location=useLocation(), navigate=useNavigate();
  const token=new URLSearchParams(location.hash.slice(1)).get('token')||'';
  const [state,setState]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [confirm,setConfirm]=useState(false),[success,setSuccess]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{
    let live=true;
    setState(null);setError('');setSuccess('');setConfirm(false);setLoading(true);
    if(!token){setError('This approval link is invalid. Open Manager Approvals to review the request.');setLoading(false);return;}
    carApi.post('/car-bookings/email-approval/review',{token}).then(result=>{if(live){setState(result);setConfirm(result?.action==='reject'&&result?.booking?.status==='PENDING_APPROVAL');}}).catch(e=>{if(live)setError(e.status?e.message:'Cannot connect to the system. Connect to the Youngone internal network and try again.');}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[token,user?.id,reload]);
  const b=state?.booking, action=state?.action;
  const pending=Boolean(b&&canReviewBooking(b,user)&&designatedReviewer(b,user)&&['approve','reject'].includes(action));
  async function submitDecision(payload){
    try {
      const updated=await carApi.post('/car-bookings/email-approval/decision',{token,...payload});
      setState(old=>({...old,booking:updated}));
    } catch(e) {
      if(!e.status)throw new Error('Cannot connect to the system. Connect to the Youngone internal network and try again.');
      if(e.code==='INVALID_STATUS')throw new Error('This request has already been processed or is no longer awaiting approval.');
      throw e;
    }
  }
  const approval=useSingleClickApproval({user,submitDecision,onCompleted:message=>{setSuccess(message);}});
  const approvalBusy=approval.busy;
  useRealtimeRefresh(async()=>{if(!token)return;try{const next=await carApi.post('/car-bookings/email-approval/review',{token});setState(old=>old?.booking?.id===next.booking?.id?next:old);}catch(e){if(e.status===401||e.status===403){setState(null);setError(e.message);}}},{pause:loading||confirm||approvalBusy,enabled:Boolean(token&&state),types:BOOKING_EVENTS});
  function decide(){
    if(!pending||approval.blocked(b)||loading)return;
    setError('');setSuccess('');approval.clearError();
    if(action==='reject')setConfirm(true);
    else void approval.approve(b);
  }
  return <Box className="desktop-workspace">
    <CarTitle title={uiText('Car Request – Approval Required')} subtitle={uiText('Review requests addressed to your registered Manager email.')}/>
    <CarPanel>
      <Stack spacing={2}>
        {loading&&<CircularProgress size={24}/>}
        {(error||approval.error)&&<Alert severity="error">{uiText(error||approval.error)}</Alert>}
        {success&&<Alert severity="success">{uiText(success)}</Alert>}
        {b&&<ApprovalRequestSummary booking={b} showStatus/>}
        {b&&!pending&&!success&&<Alert severity="info">{uiText('This request has already been processed or is no longer awaiting approval.')}</Alert>}
        <Stack direction="row" spacing={1} flexWrap="wrap">
          {pending&&<Button variant="contained" color={action==='reject'?'error':'success'} disabled={loading||approval.blocked(b)} onClick={decide}>{uiText(approvalBusy?'Saving...':action==='reject'?'Reject':'Approve')}</Button>}
          <Button onClick={()=>{approval.clearError();setReload(n=>n+1);}} disabled={loading||approvalBusy}>{uiText('Refresh')}</Button>
          <Button disabled={approvalBusy} onClick={()=>navigate('/manager-approvals',{replace:true})}>{uiText('Manager Approvals')}</Button>
        </Stack>
      </Stack>
    </CarPanel>
    {pending&&action==='reject'&&confirm&&<ApprovalDialog decision={{booking:b,action}} user={user} submitDecision={submitDecision} onClose={()=>setConfirm(false)} onCompleted={message=>{setConfirm(false);setSuccess(message);}}/>}
  </Box>;
}
