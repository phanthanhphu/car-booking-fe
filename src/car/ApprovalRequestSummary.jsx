import { hasUnverifiedLocations } from './routeNotes.js';
import { LocationDisplay } from './RouteDisplay';
import { Avatar, Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { ArrowDownward, PeopleAltOutlined, MyLocationOutlined, LocationOnOutlined } from '@mui/icons-material';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { CarStatus, carApi, dateText } from './CarShared';
import { DetailGrid } from './CompactDetails';
import PassengerList from './PassengerList';
import { approvalSummary, needsReturnLookup } from './approvalSummary.js';
import { approvalRequester, approvalPassengerBooking } from './approvalRequester.js';
import { requestDisplayStatus } from './carTripUtils';
import { useStableLoad } from './useStableLoad';

const dateValue = value => value ? dateText(value) : null;
function LegCard({leg}) {
  return <Box sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1.5,minWidth:0}}>
    <Typography variant="subtitle2" fontWeight={650} color={leg.title==='Return leg'?'success.main':'primary.main'} sx={{mb:1}}>{uiText(leg.title)}</Typography>
    <Stack direction="row" gap={.75} alignItems="flex-start"><MyLocationOutlined color="primary" fontSize="small"/><LocationDisplay value={leg.from}/></Stack>
    <ArrowDownward fontSize="small" color="action" sx={{ml:.1,my:.5}}/>
    <Stack direction="row" gap={.75} alignItems="flex-start"><LocationOnOutlined color="success" fontSize="small"/><LocationDisplay value={leg.to}/></Stack>
    <Divider sx={{my:1}}/>
    {leg.selfReturn ? <Typography variant="body2" fontWeight={600}>{uiText('Self-arranged return')}</Typography> : <>
      <Typography variant="caption" color="text.secondary">{uiText(leg.preferredOnly?'Preferred return pickup':'Departure time')}</Typography>
      <Typography variant="body2" fontWeight={650}>{dateValue(leg.pickup)||uiText('Time not confirmed')}</Typography>
      {leg.arrival&&<Box sx={{mt:.75}}><Typography variant="caption" color="text.secondary">{uiText('Estimated arrival')}</Typography><Typography variant="body2" fontWeight={600}>{dateValue(leg.arrival)}</Typography></Box>}
      {leg.preferred&&!leg.pickup&&<Typography variant="caption">{uiText('Preferred return pickup')}: {dateValue(leg.preferred)}</Typography>}
      {leg.preferredOnly&&<Box sx={{mt:.75}}><Typography variant="caption" color="text.secondary">{uiText('Return arrangement')}</Typography><Typography variant="body2" fontWeight={600}>{uiText('To be arranged by dispatch')}</Typography></Box>}
    </>}
  </Box>;
}
// Shared read-only content. Decisions and optimistic-version checks remain in ApprovalDialog.
export default function ApprovalRequestSummary({booking,showStatus=false}) {
  useLanguage();
  const lookup=needsReturnLookup(booking);
  const path=`/car-bookings/${encodeURIComponent('return-'+booking.id)}`;
  const {data:linkedReturn,error}=useStableLoad(path,async()=>{
    try{return await carApi.get(path);}catch(e){if(e.status===404)return null;throw e;}
  },{initial:null,enabled:lookup});
  const auditPath=`/car-bookings/${encodeURIComponent(booking.id)}/history`;
  const {data:audit,error:auditError,loading:auditLoading}=useStableLoad(auditPath,()=>carApi.get(auditPath),{initial:null,enabled:showStatus&&booking.status!=='PENDING_APPROVAL',pollMs:0});
  // The audit actor is authoritative; managerEmail is the designated reviewer, not necessarily the actor.
  const lastDecision=Array.isArray(audit)?audit.find(e=>['APPROVED','REJECTED'].includes(e.action)):null;
  const {type,legs,shared}=approvalSummary(booking,lookup&&!error?linkedReturn:null);
  const profilePath=`/car-bookings/${encodeURIComponent(booking.id)}/requester-profile`;
  const {data:profile,error:profileError,loading:profileLoading}=useStableLoad(profilePath,()=>carApi.get(profilePath),{initial:null,enabled:Boolean(booking.id),pollMs:0});
  const requester=approvalRequester(booking,profileError?null:profile);
  const passengerBooking=approvalPassengerBooking(booking,requester);
  const name=requester.fullName;
  const initials=String(name).trim().split(/\s+/).filter(Boolean).slice(-2).map(x=>x[0].toUpperCase()).join('');
  return <Stack spacing={1.5}>
    <Box sx={{bgcolor:'#F5F8FA',border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1.5}}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{mb:1}}>
        <Typography variant="subtitle2" fontWeight={650}>{tr('Requester information','Thông tin người yêu cầu')}</Typography>
        {booking.passengers!=null&&<Chip size="small" icon={<PeopleAltOutlined/>} label={`${booking.passengers} ${uiText('pax')}`}/>}
      </Stack>
      <Box sx={{display:'grid',gridTemplateColumns:{xs:'minmax(0,1fr)',sm:'repeat(2,minmax(0,1fr))'},gap:1,mb:1}}>
        <Stack direction="row" gap={1} alignItems="center" sx={{minWidth:0}}>
          <Avatar sx={{width:36,height:36,bgcolor:'#E0EAF2',color:'#2E5B7A',fontSize:13}}>{initials}</Avatar>
          <Box sx={{minWidth:0}}><Typography component="div" variant="caption" color="text.secondary">{uiText('Full name')}</Typography><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'anywhere'}}>{name}</Typography></Box>
        </Stack>
        {[[uiText('Department'),requester.department]].map(([label,value])=><Box key={label} sx={{minWidth:0}}><Typography component="div" variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" fontWeight={500} sx={{overflowWrap:'anywhere'}}>{value}</Typography></Box>)}
      </Box>
      {profileLoading?<Typography variant="caption" color="text.secondary">{tr('Loading employee profile…','Đang tải thông tin nhân viên…')}</Typography>:profileError?<Typography variant="caption" color="text.secondary">{tr('Employee profile unavailable; showing recorded details.','Không tải được danh mục nhân viên; đang hiển thị thông tin đã lưu.')}</Typography>:requester.matched?<Typography variant="caption" color="text.secondary">{tr('Current employee directory information','Thông tin hiện tại từ danh mục nhân viên')}</Typography>:null}
      <Divider sx={{mb:1}}/>
      <DetailGrid fields={[["Manager email",booking.managerApprovalExempt?uiText('Not required'):booking.managerEmail,true],["Trip type",uiText(type)],["Created at",dateValue(booking.createdAt)],["Purpose",booking.purpose,true]]}/>
      {showStatus&&<Box sx={{mt:1}}><CarStatus status={requestDisplayStatus(booking)}/></Box>}
    </Box>
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'minmax(0,1fr)',sm:legs.length===2?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)'},gap:1.25}}>{legs.map(leg=><LegCard key={leg.title} leg={leg}/>)}</Box>
    {hasUnverifiedLocations(booking)&&<Typography color="warning.main" variant="body2">{tr("Unverified locations — Admin must confirm before dispatch.","Địa điểm chưa xác minh — Admin cần xác nhận trước khi phân xe.")}</Typography>}
    {(booking.waypoints||[]).map((stop,i)=><Typography key={stop.id||i} variant="body2">{tr("Intermediate destination","Điểm đến trung gian")} {i+1}: {stop.name}</Typography>)}
    {lookup&&error&&<Typography variant="caption" color="text.secondary">{uiText('Latest return details unavailable; showing requested plan only.')}</Typography>}
    <DetailGrid fields={[["Shared trip allowed",shared==null?null:uiText(shared?'Yes':'No')],[booking.status==='REJECTED'?"Reason for rejection":"Manager decision note",booking.managerNote,true],["Reason for deletion",booking.adminDeleteReason,true],["Deleted at",dateValue(booking.adminDeletedAt)]]}/>
    {showStatus&&booking.status!=='PENDING_APPROVAL'&&<Box sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1.5}}>
      <Typography variant="subtitle2" fontWeight={650} sx={{mb:1}}>{uiText('Latest recorded approval decision')}</Typography>
      {auditLoading?<Typography variant="caption">{uiText('Loading history...')}</Typography>:auditError?<Typography variant="caption" color="text.secondary">{uiText('Approval audit unavailable')}</Typography>:lastDecision?<DetailGrid fields={[["Decision",uiText(lastDecision.action==='APPROVED'?'Approved decision':'Rejected decision')],["Decision made by",lastDecision.actorName],["Decision time",dateValue(lastDecision.createdAt)]]}/>:<Typography variant="caption" color="text.secondary">{uiText('No recorded approval actor')}</Typography>}
      <DetailGrid fields={[["Approved at",dateValue(booking.approvedAt)],["Rejected at",dateValue(booking.rejectedAt)],["Cancelled at",dateValue(booking.cancelledAt)]]}/>
    </Box>}
    <PassengerList bookings={[passengerBooking]}/>
  </Stack>;
}
