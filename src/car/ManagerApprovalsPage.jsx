import { MoreActions, TableActions } from './TableControls';
import { canDeleteRequest } from './deletePermissions';
import { canEditCarRequest } from './approvalPermissions.js';
import NewCarRequestPage from './NewCarRequestPage';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { IconButton, Tooltip } from '@mui/material';
import { canManageCars } from '../auth/roles.js';
import { t as uiText, useLanguage } from '../i18n/language';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Box, Tab, Tabs } from '@mui/material';
import { CarPanel, CarTitle, Message, ReloadButton, useCarLoad, carApi } from './CarShared';
import CarBookingTable, { DetailsDialog, HistoryButton } from './CarBookingTable';
import DeleteRequestDialog, {DeleteRequestAction} from './DeleteRequestDialog';
import { Stack } from '@mui/material';
import ApprovalDialog, { ApprovalActions, useSingleClickApproval } from './ApprovalDialog';
import DispatchApprovals from './DispatchApprovals';
import { tr } from '../i18n/language';
import { demandInbox, isDispatchApprovalLink } from './unifiedApprovalQueue.js';
export default function ManagerApprovalsPage() {
  useLanguage();
  const {user}=useAuth();
  const [params,setParams]=useSearchParams();
  const fleet=user?.role==='CAR_MANAGER', admin=user?.role==='ADMIN';
  // Only the fleet manager's two approval duties are combined. Admin and
  // ordinary department managers retain their existing permission paths.
  if(fleet&&user?.requestApprover===true)return <RequestApprovals combined/>;
  const dual=admin;
  const dispatch=fleet?params.get('view')!=='request':admin&&params.get('view')==='dispatch';
  return <Box className="desktop-workspace">{dual&&<Tabs value={dispatch?1:0} onChange={(_,v)=>setParams(previous=>{const next=new URLSearchParams(previous);next.delete('booking');next.delete('submission');if(v===1)next.set('view','dispatch');else next.set('view','request');return next;})}><Tab label={tr('Request approvals','Duyệt nhu cầu')}/><Tab label={tr('Dispatch approvals','Duyệt phương án')}/></Tabs>}{dispatch?<DispatchApprovals/>:<RequestApprovals/>}</Box>;
}
function RequestApprovals({combined=false}={}) {
  useLanguage();
  const { user } = useAuth();
  const isAdmin = canManageCars(user);
  const { rows:allRows, loading, refreshing, error, refresh } = useCarLoad('/car-bookings/manager');
  const rows=combined?demandInbox(allRows,user):allRows;
  const [tab,setTab]=useState(0);
  const [decision,setDecision]=useState(null);
  const [deleting,setDeleting]=useState(null);
  const [editing,setEditing]=useState(null);
  const editAction=b=>canEditCarRequest(b,user)&&<Tooltip title={uiText("Edit request")}><IconButton size="small" aria-label={uiText("Edit request")} onClick={()=>setEditing(b)}><EditOutlined fontSize="small"/></IconButton></Tooltip>;
  const deleteAction=b=><DeleteRequestAction booking={b} user={user} disabled={Boolean(decision||deleting||approval.busy)} onDelete={setDeleting}/>;
  const [success,setSuccess]=useState('');
  const [params,setParams]=useSearchParams();
  const linkedId=combined&&isDispatchApprovalLink(params)?null:params.get('booking');
  const [linkedBooking,setLinkedBooking]=useState(null);
  const [linkError,setLinkError]=useState('');
  const [linkLoading,setLinkLoading]=useState(false);
  // A mail/notification link is navigation only. Fetch this exact request using
  // the existing authenticated, permission-checked endpoint, not a filtered table.
  useEffect(()=>{
    if(!linkedId)return;
    let live=true;
    setLinkedBooking(null);setDecision(null);setLinkError('');setLinkLoading(true);
    carApi.get(`/car-bookings/${encodeURIComponent(linkedId)}`).then(b=>{
      if(!live)return;
      setTab(b.status==='PENDING_APPROVAL'?0:1);
      setLinkedBooking(b);
    }).catch(e=>{if(live)setLinkError(e.message);}).finally(()=>{
      if(!live)return;
      setLinkLoading(false);
      setParams(previous=>{const next=new URLSearchParams(previous);if(next.get('booking')===linkedId)next.delete('booking');return next;},{replace:true});
    });
    return ()=>{live=false;};
  },[linkedId,setParams,user?.id]);
  useEffect(()=>{if(linkedBooking){const next=rows.find(b=>b.id===linkedBooking.id);if(next&&(next.version??0) > (linkedBooking.version??-1))setLinkedBooking(next);}},[rows,linkedBooking]);
  async function completed(message){setDecision(null);setLinkedBooking(null);setSuccess(message);await refresh();}
  const approval=useSingleClickApproval({user,onCompleted:completed});
  function decide(d){
    if(decision||deleting||approval.blocked(d.booking))return;
    setSuccess('');approval.clearError();
    if(d.action==='approve'){setLinkedBooking(null);void approval.approve(d.booking);}
    else setDecision(d);
  }
  const pending = rows.filter((r) => r.status === 'PENDING_APPROVAL');
  const demandActions=b=><TableActions>{b.status==='PENDING_APPROVAL'?<ApprovalActions booking={b} user={user} disabled={Boolean(decision||deleting)||approval.blocked(b)} onDecision={decide}/>:editAction(b)}<HistoryButton bookingId={b.id} compact/><MoreActions items={[canDeleteRequest(b,user)&&{label:uiText('Delete request'),kind:'delete',danger:true,disabled:Boolean(decision||deleting||approval.busy),onClick:()=>setDeleting(b)}]}/></TableActions>;
  return <Box className="desktop-workspace">
    {combined?<DispatchApprovals demand={{pending,history:rows.filter(r=>r.status!=='PENDING_APPROVAL'),loading,refreshing,error,refresh,tab,setTab,actions:demandActions,view:setLinkedBooking}}/>:<>
    <CarTitle title={uiText("Manager Approvals")} subtitle={uiText(isAdmin ? "Review all car requests" : "Review requests addressed to your registered Manager email.")} action={<ReloadButton loading={loading||refreshing} onClick={refresh}/>}/>
    <Message error={approval.error||linkError||error} success={success}/>
    <Tabs value={tab} onChange={(_,v)=>setTab(v)} sx={{flexShrink:0}}><Tab label={`${uiText("Pending")} (${pending.length})`}/><Tab label={`${uiText("Approval history")} (${rows.length-pending.length})`}/></Tabs>
    {tab===0&&<CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <CarBookingTable approvalView hideStatusFilter handleDeepLink={false} rows={pending} showRequester showManager loading={loading} emptyTitle={uiText("No approvals waiting")} actions={b=><TableActions><ApprovalActions booking={b} user={user} disabled={Boolean(decision||deleting)||approval.blocked(b)} onDecision={decide}/><MoreActions items={[canDeleteRequest(b,user)&&{label:uiText('Delete request'),kind:'delete',danger:true,disabled:Boolean(decision||deleting||approval.busy),onClick:()=>setDeleting(b)}]}/></TableActions>} detailActions={(b,closeDetails)=><ApprovalActions booking={b} user={user} disabled={Boolean(decision||deleting)||approval.blocked(b)} onDecision={(payload)=>{closeDetails();decide(payload);}}/>}/>
    </CarPanel>}
    {tab===1&&<CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <CarBookingTable approvalView approvalHistory handleDeepLink={false} rows={rows.filter((r) => r.status !== 'PENDING_APPROVAL')} showRequester showManager loading={loading} emptyTitle={uiText("No previous decisions")} actions={b=><TableActions>{editAction(b)}<MoreActions items={[canDeleteRequest(b,user)&&{label:uiText('Delete request'),kind:'delete',danger:true,disabled:Boolean(decision||deleting||approval.busy),onClick:()=>setDeleting(b)}]}/></TableActions>}/>
    </CarPanel>}
    </>}
    {combined&&<Message error={approval.error||linkError} success={success}/>}
    {linkLoading&&<Box role="status" sx={{p:1}}>{uiText("Loading...")}</Box>}
    {editing&&<NewCarRequestPage key={editing.id} editing={editing} onClose={()=>setEditing(null)} onSubmitted={()=>{setEditing(null);completed("Request updated successfully.");}}/>}
    {deleting&&<DeleteRequestDialog booking={deleting} user={user} onClose={()=>setDeleting(null)} onCompleted={()=>{setDeleting(null);setSuccess("Request deleted successfully.");void refresh();}}/>}
    {linkedBooking&&!decision&&<DetailsDialog approvalView booking={linkedBooking} onClose={()=>setLinkedBooking(null)} footerActions={<ApprovalActions booking={linkedBooking} user={user} disabled={Boolean(deleting)||approval.blocked(linkedBooking)} onDecision={decide}/>}/>}
    {decision&&<ApprovalDialog decision={decision} user={user} onClose={()=>setDecision(null)} onCompleted={completed}/>}
  </Box>;
}
