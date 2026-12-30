import { canCreateDispatchRequest } from './dispatchRequestFlow.js';
import TripProgress from './TripProgress';
import {newestFirst} from './dispatchOrder.js';
import {joinReasonText} from './joinReview.js';
import CompletedCorrection from './CompletedCorrection';
import {dispatchQueues,dispatchReturnView,groupReturnPhase,canOfferEarlyReturn,earlyReturnPayload} from './dispatchReturnView.js';
import TripBuilderRoute from './TripBuilderRoute';
import {suggestPlannedStops,plannedStopErrors,suggestedEndpoint} from './plannedStops.js';
import {TripTimelineAction} from "./TripTimelineDrawer";
import { ContinuationDialog } from "./ContinuationDialog";
import { continuationCandidates } from "./carTripUtils";
import { JoinScheduleDialog } from './JoinScheduleDialog';
import { hasUnverifiedLocations } from './routeNotes.js';
import EmptyTable, { EmptyTableRow } from "../components/EmptyTable";
import { PurposeCell, MoreActions, TableActions, tripPurposes } from './TableControls';
import { canDeleteRequest } from './deletePermissions';
import { canCancelDispatchRequest } from './myRequestState.js';
import RouteDisplay, { LocationDisplay, TableRoute, RouteStops } from './RouteDisplay';
import { compactSchedule } from './locationDisplay.js';
import CompanyDateField from '../components/CompanyDateField.jsx';
import { companyInstant } from '../utils/date.js';
import PassengerList from "./PassengerList";
import {canRemovePassenger,removalPayload} from "./passengerRemoval.js";
import ConfirmDialog from '../components/ConfirmDialog';
import { canEditCarRequest } from './approvalPermissions.js';
import NewCarRequestPage from './NewCarRequestPage';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { canEndCarTrip, canManageCars, canManageUsers } from '../auth/roles';
import DeleteRequestDialog, {DeleteRequestAction} from './DeleteRequestDialog';
import RescheduleDialog from './RescheduleDialog';
import EditCalendarOutlined from '@mui/icons-material/EditCalendarOutlined';
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import VehiclePhoto from './VehiclePhoto';
import { CompactRoute, DetailGrid } from './CompactDetails';
import EndTripDialog from './EndTripDialog';
import ApprovalDialog, { ApprovalActions, useSingleClickApproval } from './ApprovalDialog';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import { PAGE_SIZES, paginate } from './pagination';
import TripHistoryTable from './TripHistoryTable';
import CarHistoryTable from './CarHistoryTable';
import {canAssign, requestDisplayStatus, waitingForReturn, isReturnLeg, journeyLegLabel, journeyTypeLabel, showPickup, showArrival} from './carTripUtils';
import { AdminMetrics, ResourceIcon } from './CarAdminVisual';
import { Avatar, InputAdornment, IconButton, Tooltip } from '@mui/material';
import { PendingActionsOutlined, DirectionsCarOutlined, PeopleAltOutlined, HistoryRounded, SearchRounded, SwapHorizRounded, ExpandMoreRounded, ExpandLessRounded, MoreHorizRounded, EventSeatOutlined, PersonOutlineRounded, MyLocationOutlined, LocationOnOutlined, ArrowForwardRounded, ScheduleRounded, CloseRounded, InfoOutlined, LinkRounded, LockOutlined, CheckCircleOutlineRounded, RadioButtonUnchecked, RadioButtonChecked, SendOutlined, PlayCircleOutline, FlagOutlined, UndoOutlined, WarningAmberRounded } from '@mui/icons-material';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { suggestSharedRoute } from './locationOrder.js';
import { useStableLoad } from './useStableLoad';
import { Alert, Box, Button, ButtonBase, Checkbox, FormControlLabel, Chip, Dialog, DialogActions, Divider, DialogContent, DialogTitle, LinearProgress, Menu, MenuItem, Stack, Tab, Tabs, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination, TextField, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { CarPanel, CarTitle, CarStatus, carApi, Message, ReloadButton, useCarLoad, toLocalInput, dateText, futureStatus } from './CarShared';
import { HistoryButton } from './CarBookingTable';
import { tripKey, compatible, sameTripRoute, groupTrips, passengerCount, capacityError, conflicts, resourceAvailability, resourceAwaitingEnd, resourceBlocksStart, tripWindow, confirmedAssignmentWindow, confirmedScheduleErrors, suggestedAssignmentReturn, sameGroupingRoute, sameGroupingDay, groupPeers, matchingTrips, joinWindow, assignmentDayAllowed, joinDayAllowed, defaultJoinArrival, groupingDay, allowsSharedTrip, protectedGroupWindow, sharedGroupAllowed, joinConfirmationKey, joinSourceAllowed, planRoute, validRouteOrder, multiStopRequired, passengerScheduleConflict, passengerLegWindow, duplicatePassengers } from './carTripUtils';
import { driverLeaveForWindow } from './driverLeave.js';
const EMPTY_ROWS = [];
const pendingStatus = ['APPROVED', 'PENDING_ASSIGNMENT'];
const activeStatus = ['ASSIGNED', 'IN_PROGRESS'];
const closedStatus = ['COMPLETED', 'UNABLE_TO_ASSIGN', 'CANCELLED', 'REJECTED'];
// Compare the incoming passengers' schedule with the selected trip, not only the departure hour.
const joinRequiresTimeReview = (members,target) => Boolean(target?.window && members.length && members.some(b=>{
  const pickup=b.status==='ASSIGNED'?b.pickupAt:b.requestedPickupAt||b.pickupAt;
  const arrival=b.status==='ASSIGNED'?b.returnAt:b.requestedReturnAt||b.returnAt;
  return !pickup||!arrival||companyInstant(pickup)!==companyInstant(target.window.pickupAt)||companyInstant(arrival)!==companyInstant(target.window.returnAt);
}));
const defaultForm = () => ({ sameReturnResources:false, returnPickup:'', returnArrival:'', vehicleId: '', driverId: '', targetBookingId: '', note: '', departureAt: null, confirmedReturnAt: null, routeReviewed: false, routeStopKeys:null, plannedStopEdits:{}, plannedStopScope:'', joinReviewedKey: '', joinPickupAt:null, joinReturnAt:null, joinVersions:null, reason: '', responseDeadline: toLocalInput(Date.now() + 24 * 3600000), proposedPickupAt: '', proposedReturnAt: '' });
function Capacity({ total, vehicle, compact = false, occupied = total, label }) {
  useLanguage();

  const error = vehicle && capacityError(total, vehicle.seats);
  const seats = Number(vehicle?.seats);
  if (!vehicle) return compact ? <Typography variant="body2">{total} {uiText("pax · — seats")}</Typography> : null;
  return <Box sx={{minWidth:0, ...(compact ? {} : {border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1})}}>
    {label&&<Typography variant="caption" color="text.secondary" fontWeight={650} display="block" sx={{mb:.5}}>{label}</Typography>}
    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={.5}>
      <Typography variant="body2" fontWeight={700} color={error?'error.main':'text.primary'} sx={{whiteSpace:'nowrap'}}>{total}/{vehicle.seats}{" " + uiText("seats")}</Typography>
      {!compact&& !error && <Typography variant="caption" color="text.secondary">{seats-total}{" " + uiText("remaining")}</Typography>}
    </Stack>
    <LinearProgress aria-label={`${total} of ${vehicle.seats} passenger seats occupied`} variant="determinate" value={Math.min(100,total/Math.max(1,seats)*100)} color={error?'error':'success'} sx={{height:4,mt:.5,borderRadius:'2px'}}/>
    {!compact&&Number.isInteger(seats)&&seats>0&&seats<=20&&<Stack direction="row" flexWrap="wrap" gap={.35} sx={{mt:.7}} aria-hidden="true">{Array.from({length:seats},(_,i)=><EventSeatOutlined key={i} sx={{fontSize:19,color:i<occupied?'primary.main':i<total?'success.main':'#B7C9D4'}}/>)}</Stack>}
    {!compact&&occupied<total&&Number.isInteger(seats)&&seats>0&&seats<=20&&<Stack direction="row" gap={1} flexWrap="wrap" sx={{mt:.35}}>{[["primary.main",tr("Existing","Đã có")],["success.main",tr("Added","Ghép thêm")],["#B7C9D4",tr("Free","Trống")]].map(([color,text])=><Typography key={text} variant="caption" sx={{fontSize:10}}><Box component="span" sx={{display:'inline-block',width:8,height:8,bgcolor:color,mr:.4,borderRadius:'2px'}}/>{text}</Typography>)}</Stack>}
    {error && <Typography color="error.main" variant="caption" sx={{display:'block',mt:.4}}>{uiText(error)}</Typography>}
  </Box>;
}
function HelpIcon({text}) {return <Tooltip title={uiText(text)} enterTouchDelay={0}><IconButton size="small" aria-label={uiText(text)} sx={{p:.4,color:'text.secondary'}}><InfoOutlined fontSize="small"/></IconButton></Tooltip>}
function ResourceState({reason}) {const join=reason==='Add to Trip', warning=reason==='Busy now — future reservation only', blocked=Boolean(reason&&!join&&!warning);return <Chip size="small" icon={join?<LinkRounded/>:blocked?<LockOutlined/>:warning?<ScheduleRounded/>:<CheckCircleOutlineRounded/>} label={uiText(reason||'Available')} sx={{flexShrink:0,height:24,fontSize:11,bgcolor:blocked?'#FDECEC':warning?'#FFF3E2':'#EAF8F2',color:blocked?'#B42318':warning?'#925509':'#0D805D','& .MuiChip-icon':{color:'inherit',fontSize:15}}}/>}

function DriverAvatar({name}) {return <Avatar sx={{width:32,height:32,bgcolor:'#E7EFF4',color:'#2E5B7A',fontSize:12,fontWeight:650}}>{String(name||'').trim().split(/\s+/).filter(Boolean).slice(-2).map(x=>x[0].toUpperCase()).join('')||<PersonOutlineRounded fontSize="small"/>}</Avatar>}
function RouteLine({pickup,destination}) {return <RouteDisplay pickup={pickup} destination={destination} compact horizontal/>;}
function RequestMenu({disabled,canJoin,onSelect,returnWaiting=false,returnPlanned=false}) {
  const [anchor,setAnchor]=useState(null);
  const close=()=>setAnchor(null);
  const choose=value=>{close();onSelect(value);};
  return <><Tooltip title={uiText("Actions")}><span><IconButton size="small" aria-label={uiText("Actions")} aria-haspopup="menu" aria-expanded={Boolean(anchor)} disabled={disabled} onClick={e=>setAnchor(e.currentTarget)}><MoreHorizRounded/></IconButton></span></Tooltip><Menu anchorEl={anchor} open={Boolean(anchor)} onClose={close} MenuListProps={{'aria-label':uiText("Actions")}}><MenuItem onClick={()=>choose('reschedule')}><EditCalendarOutlined fontSize="small" sx={{mr:1}}/>{uiText("Adjust time")}</MenuItem><MenuItem disabled={!canJoin} onClick={()=>choose('join')}><LinkRounded fontSize="small" sx={{mr:1}}/>{uiText("Add to existing trip")}</MenuItem>{returnWaiting?<MenuItem onClick={()=>choose('self-return')}>{uiText("Self-arranged return")}</MenuItem>:returnPlanned?null:<><MenuItem onClick={()=>choose('pending')}>{uiText("Set pending")}</MenuItem><MenuItem onClick={()=>choose('unable')}>{uiText("Unable to assign")}</MenuItem></>}</Menu></>;
}
const oneLine = {display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0};
function returnStatusLabel(phase){
  switch(phase){
    case 'outboundPending': return tr('Waiting for outbound departure','Chờ khởi hành chiều đi');
    case 'outboundRunning': return tr('Waiting for outbound arrival','Chờ hoàn thành chiều đi');
    case 'checkSchedule': return tr('Check outbound arrival and return time','Kiểm tra giờ đến và giờ đón về');
    case 'beforePickup': return tr('Waiting for return pickup time','Chờ đến giờ đón');
    case 'due': return tr('Ready to start','Sẵn sàng khởi hành');
    default: return '';
  }
}

export default function CarAssignmentsPage() {
  useLanguage();

  const {user}=useAuth();
  const canEnd=canEndCarTrip(user);
  const {refreshNotifications}=useAppData();
  const [specialOpen,setSpecialOpen]=useState(false);
  const [immediateId,setImmediateId]=useState(null);
  const [resetOpen,setResetOpen]=useState(false);
  const [resetConfirm,setResetConfirm]=useState('');
  const [resetError,setResetError]=useState('');
  const [rescheduling,setRescheduling]=useState(null);
  const [joinCheck,setJoinCheck]=useState(null);
  const [recallMerge,setRecallMerge]=useState(null);
  const [joinPopup,setJoinPopup]=useState(null);
  const [continuation,setContinuation]=useState(null);
  const [earlyTrip,setEarlyTrip]=useState(null);
  const [pickupConfirmation,setPickupConfirmation]=useState(null);
  const [confirmAction,setConfirmAction]=useState(null);
  const [joinPassengerReview,setJoinPassengerReview]=useState(false);
  const [correcting,setCorrecting]=useState(null);
  const correctionAction=b=>b.status==='COMPLETED'&&b.vehicleId&&!b.adminDeletedAt&&canManageCars(user)&&
    <Tooltip title={tr('Adjust trip','Điều chỉnh chuyến')}>
      <span><IconButton size="small" color="primary" aria-label={tr('Adjust trip','Điều chỉnh chuyến')}
        disabled={busy} onClick={()=>setCorrecting(b)}><EditOutlined fontSize="small"/></IconButton></span>
    </Tooltip>;
  const [deleting,setDeleting]=useState(null);
  const deleteAction=b=><DeleteRequestAction booking={b} user={user} disabled={Boolean(deleting)||approval.busy} onDelete={setDeleting}/>;
  const [approvalDecision,setApprovalDecision]=useState(null);
  const {rows:routeLocations,error:locationError}=useCarLoad('/car-locations');
  const { rows: dispatch, loading, loaded, refreshing, error, setError, refresh } = useCarLoad('/car-bookings/admin/dispatch', {tick:true});
  const [historyRevision,setHistoryRevision]=useState(0);
  const historyRefresh=useMemo(()=>({dispatch,historyRevision}),[dispatch,historyRevision]);
  const rows = useMemo(()=> (dispatch?.rows || EMPTY_ROWS).map(b=>b.recurringScheduleId?{...b,allowSharedTrip:dispatch?.sharedSchedulePermissions?.[b.recurringScheduleId]===true}:b),[dispatch]);
  const closedEntries = dispatch?.closedEntries ?? 0;
  const {data:resources,loaded:resourcesReady,error:resourceError,refresh:loadResources}=useStableLoad('assignment-resources',async()=>{const [vehicles,drivers]=await Promise.all([carApi.get('/car-resources/vehicles'),carApi.get('/car-resources/drivers')]);return {vehicles,drivers};});
  const vehicles=resources?.vehicles||EMPTY_ROWS, drivers=resources?.drivers||EMPTY_ROWS;
  useEffect(()=>{if(resourceError)setError(resourceError);},[resourceError,setError]);
  const [order,setOrder]=useState('activity');
  const [historyScope,setHistoryScope]=useState('CLOSED');
  const [tab, setTab] = useState(0), [search, setSearch] = useState(''), [selected, setSelected] = useState([]);
  const [builderOpen,setBuilderOpen]=useState(false);
  const [actionModal, setModal] = useState(null), [mode, setMode] = useState('assign'), [form, setForm] = useState(defaultForm);
  const [day,setDay]=useState(''), [destination,setDestination]=useState(''), [page,setPage]=useState(0), [pageSize,setPageSize]=useState(10);
  const submitLock=useRef(false);
  const [busy, setBusy] = useState(false), [success, setSuccess] = useState(''), [dialogError, setDialogError] = useState('');
  async function approvalCompleted(message){setApprovalDecision(null);setSuccess(message);setHistoryRevision(n=>n+1);await refresh();}
  const approval=useSingleClickApproval({user,onCompleted:approvalCompleted});
  function decideApproval(d){
    if(busy||deleting||approvalDecision||approval.blocked(d.booking))return;
    setDetails(null);setSuccess('');approval.clearError();
    if(d.action==='approve')void approval.approve(d.booking);
    else setApprovalDecision(d);
  }
  const [expandedTrip,setExpandedTrip] = useState(null);
  const [endingKey,setEndingKey]=useState(null);
  const [returnConfirmation,setReturnConfirmation]=useState(null);
  const [editing,setEditing]=useState(null);
  const [details, setDetails] = useState(null), [params, setParams] = useSearchParams();
  const [passengerRemoval,setPassengerRemoval]=useState(null);
  const [removalReason,setRemovalReason]=useState('');
  const [removalError,setRemovalError]=useState('');
  function openPassengerRemoval(booking,index){
    if(busy||!canRemovePassenger(booking,user))return;
    setPassengerRemoval({booking,index});setRemovalReason('');setRemovalError('');
  }
  async function confirmPassengerRemoval(){
    if(!passengerRemoval||busy||submitLock.current||!canManageCars(user))return;
    const {booking,index}=passengerRemoval;const payload=removalPayload(booking,index,removalReason);if(!payload)return;
    submitLock.current=true;setBusy(true);setRemovalError('');setSuccess('');
    try{
      const saved=await carApi.patch(`/car-bookings/${encodeURIComponent(booking.id)}/remove-passenger`,payload);
      setDetails(prev=>prev?.id===saved.id?saved:prev);setPassengerRemoval(null);
      setSuccess(tr('Passenger removed successfully.','Đã xóa hành khách.'));setHistoryRevision(n=>n+1);
      await refresh();
    }catch(e){setRemovalError(e.message);void refresh();}finally{submitLock.current=false;setBusy(false);}
  }
  useEffect(()=>{if(details){const next=rows.find(b=>b.id===details.id);if(next&&(next.version??0) > (details.version??-1))setDetails(next);}},[rows,details]);
  // Reuse the authorized request editor rather than editing dispatch state locally.
  function editRequestAction(b){
    if(!canEditCarRequest(b,user))return null;
    return <Tooltip title={uiText("Edit request")}><span><IconButton size="small" aria-label={uiText("Edit request")} disabled={busy||Boolean(editing)} onClick={()=>{setSuccess('');setEditing(b);}}><EditOutlined fontSize="small"/></IconButton></span></Tooltip>;
  }
  function requestEdited(){
    // A changed route, date or passenger count invalidates the current dispatch draft.
    // Require a new selection; never submit the pre-edit schedule/vehicle/confirmation.
    setEditing(null);setSelected([]);closeAction();setSuccess("Request updated successfully.");
    setHistoryRevision(n=>n+1);setBusy(true);void refresh().finally(()=>setBusy(false));
  }
  const readyForScheduling=b=>canAssign(b,Date.now(),true);
  const {allPending,waiting,outbound}=dispatchQueues(rows);
  const approvalCount = dispatch?.pendingApprovalCount ?? 0;
  const active = rows.filter(b => activeStatus.includes(b.status));
  const allTrips = groupTrips(active);
  const {visible:trips,byParent:plannedReturns,phases:returnPhases}=dispatchReturnView(rows,allTrips);
  const returnPreview=(request)=>{
    const leg=plannedReturns.get(request.id);
    if(!leg)return null;
    const group=allTrips.find(t=>t.key===tripKey(leg));
    const phase=returnPhases.get(leg.id);
    const canChange=group&&group.members.every(m=>m.status==='ASSIGNED'&&!m.startedAt&&!m.dispatchDraft&&!m.dispatchApprovalPending&&!m.continuationOfTripId);
    return <Box key={leg.id} sx={{my:1,p:1.25,border:1,borderColor:'divider',borderRadius:1}}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="subtitle2">{tr('Planned return','Lịch chiều về')} · {request.requesterName}</Typography>
        {phase&&phase!=='due'&&<Chip size="small" variant="outlined" label={returnStatusLabel(phase)}/>}
        {canChange&&<Button size="small" disabled={busy} onClick={()=>{setDetails(null);setRescheduling(leg);}}>
          {group.members.length>1?tr('Adjust group return time','Đổi giờ về cả chuyến'):tr('Adjust return time','Đổi giờ đón về')}
        </Button>}
        {canChange&&<Button size="small" disabled={busy} onClick={()=>{setDetails(null);open(group.members,'change');}}>
          {group.members.length>1?tr('Change vehicle / driver for the group','Đổi xe / tài xế cả chuyến về'):tr('Change return vehicle / driver','Đổi xe / tài xế chiều về')}
        </Button>}
      </Stack>
      <Typography variant="body2">{leg.pickupLocation} → {leg.destination} · {dateText(leg.pickupAt)} – {dateText(leg.returnAt)}</Typography>
      <Typography variant="body2">{uiText('Car')} {leg.assignedVehiclePlate||'—'} · {uiText('Driver')} {leg.assignedDriverName||'—'}</Typography>
    </Box>;
  };
  const picked = allPending.filter(b => selected.includes(b.id));
  const normalizeSearch = text => String(text ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const query = normalizeSearch(search);
  const matches = b => !query || normalizeSearch([
    b.requesterName, b.requesterEmail, b.managerEmail, b.destination, b.pickupLocation,
    b.purpose, b.department, b.assignedVehiclePlate, b.assignedVehicleName, b.assignedDriverName,
    ...(b.tripRoute || []).map(x => x.name), ...(b.waypoints || []).map(x => x.name)
  ].filter(Boolean).join(' ')).includes(query);
  const pending=tab===5?waiting:outbound;
  const filteredPending=newestFirst(pending.filter(b=>matches(b)&&(tab===5||!day||(b.pickupAt&&toLocalInput(b.pickupAt).slice(0,10)===day))&&(!destination||b.destination===destination)),order);
  const pendingPage = paginate(filteredPending, page, pageSize);
  const visiblePending = pendingPage.rows;
  const filteredTrips = trips.filter(t=>t.members.some(m=>matches(m)||(plannedReturns.has(m.id)&&matches(plannedReturns.get(m.id)))));
  const tripPage = paginate(newestFirst(filteredTrips,order), page, pageSize);
  const inline=(tab===0||tab===5)&&builderOpen&&!actionModal;
  const modal=actionModal||(inline?selected:null);
  const activeVehicles = vehicles.filter(v => v.active), activeDrivers = drivers.filter(d => d.active);
  const linkedId = params.get('booking');
  const linkedTab=params.get("tab");
  const linkedAssign=params.get("assign")==="1";
  useEffect(()=>{if(linkedId)return;if(linkedTab==="return")setTab(5);if(linkedTab==="approval")setTab(4);if(linkedTab==="all"||linkedTab==="history"){setHistoryScope(linkedTab==="all"?"ALL":"CLOSED");setTab(3);}if(linkedTab==="assigned")setTab(1);if(linkedTab){setParams(prev=>{const next=new URLSearchParams(prev);next.delete("tab");return next;},{replace:true});}},[linkedTab,linkedId,setParams]);
  useEffect(() => { if (!linkedId || loading) return; let live=true;
    const reveal=async b=>{if(!live)return;setHistoryScope(closedStatus.includes(b.status)?"CLOSED":"ALL");setTab(activeStatus.includes(b.status)?1:closedStatus.includes(b.status)?3:b.status==='PENDING_APPROVAL'?4:readyForScheduling(b)?(isReturnLeg(b)?5:0):3);setPage(0);if(linkedAssign&&readyForScheduling(b)){setDetails(null);setSearch('');setDay('');setDestination('');await refresh();if(!live)return;setImmediateId(b.id);}else{setDetails(b);if(linkedAssign)setSuccess(tr('Request saved. Resolve any pending conditions before assignment.','Đã lưu yêu cầu. Hãy xử lý các điều kiện còn thiếu trước khi phân xe.'));}setParams(prev=>{const next=new URLSearchParams(prev);next.delete('booking');next.delete('tab');next.delete('assign');return next;},{replace:true});};
    carApi.get(`/car-bookings/${encodeURIComponent(linkedId)}`).then(reveal).catch(e=>{if(live){setError(e.message);setParams(prev=>{const next=new URLSearchParams(prev);if(next.get("booking")===linkedId){next.delete("booking");next.delete("tab");next.delete("assign");}return next;},{replace:true});}});
    return ()=>{live=false;}; }, [linkedId,linkedAssign,loading,setParams,setError,refresh]);
  // Wait for the authoritative dispatch list; do not create another request or
  // start a builder with a stale booking/version after navigation.
  useEffect(()=>{
    if(!immediateId||refreshing||loading)return;
    const b=rows.find(r=>r.id===immediateId);
    if(b&&readyForScheduling(b)){setImmediateId(null);setTab(isReturnLeg(b)?5:0);open([b],'assign');}
    else if(loaded){setImmediateId(null);setSuccess(tr('Request saved. Refresh the dispatch list before assigning.','Đã lưu yêu cầu. Làm mới danh sách điều xe trước khi phân xe.'));}
  },[immediateId,rows,refreshing,loading,loaded]);
  const patch = (key,value) => { setForm(f=>({...f,[key]:value,...(key==='targetBookingId'?{routeReviewed:false,routeStopKeys:null,joinReviewedKey:'',joinPickupAt:null,joinReturnAt:null,joinVersions:null,departureAt:null,confirmedReturnAt:null}:{})})); setDialogError(''); };
  function open(items,m) { if(m==='assign'){setSelected(items.map(b=>b.id));setModal(null);setBuilderOpen(true);}else{setBuilderOpen(false);setModal(items.map(b=>b.id));} setMode(m); const savedReturn=items.find(b=>b.sameReturnResources===true);
    const preferred=m==='assign'&&items.length>0&&items.every(isReturnLeg)&&items.every(b=>b.preferredVehicleId&&b.preferredDriverId&&b.preferredVehicleId===items[0].preferredVehicleId&&b.preferredDriverId===items[0].preferredDriverId);
    setForm(m==='change'?{...defaultForm(),vehicleId:items[0].vehicleId||'',driverId:items[0].driverId||'',sameReturnResources:Boolean(savedReturn),returnPickup:toLocalInput(savedReturn?.confirmedReturnPickupAt),returnArrival:toLocalInput(savedReturn?.confirmedReturnArrivalAt),changeVersions:Object.fromEntries(items.map(b=>[b.id,b.version??null]))}:preferred?{...defaultForm(),vehicleId:items[0].preferredVehicleId,driverId:items[0].preferredDriverId}:defaultForm()); setDialogError(''); }
  function closeAction(){setJoinCheck(null);setBuilderOpen(false);setJoinPopup(null);setJoinPassengerReview(false);setModal(null);setMode('assign');setForm(defaultForm());setDialogError('');}
  function dismissBuilder(){
    if(busy)return;
    const dirty=mode!=='assign'||Boolean(form.vehicleId||form.driverId||form.sameReturnResources||form.note||form.departureAt!==null||form.confirmedReturnAt!==null||form.routeReviewed||form.routeStopKeys||Object.keys(form.plannedStopEdits||{}).length||form.targetBookingId||form.joinReviewedKey);
    if(dirty){
      setConfirmAction({
        title: tr('Discard changes','Bỏ thay đổi'),
        message: tr('Discard unsaved trip changes? Selected requests will be kept.','Bỏ thay đổi chuyến chưa lưu? Các yêu cầu đã chọn vẫn được giữ.'),
        confirmText: tr('Discard','Bỏ thay đổi'),
        confirmColor: 'warning',
        run: () => closeAction()
      });
      return;
    }
    closeAction();
  }
  function toggle(id,checked){if(!checked&&selected.length===1)closeAction();setSelected(old=>{if(!checked)return old.filter(x=>x!==id);const next=[...new Set([...old,id])];return sameGroupingRoute(allPending.filter(b=>next.includes(b.id)))?next:old;});setForm(f=>({...f,routeReviewed:false,routeStopKeys:null,plannedStopEdits:{},plannedStopScope:'',joinReviewedKey:'',...(!selected.length||(!checked&&selected.length===1)?{departureAt:null,confirmedReturnAt:null}:{})}));setDialogError('');}
  const members = (modal || []).map(id => rows.find(b=>b.id===id)).filter(Boolean);
  const anchor = members[0], total = passengerCount(members);
  const ordinaryRoundTrips=members.filter(b=>b.roundTrip===true&&!isReturnLeg(b)&&!b.recurringScheduleId);
  const differentReturnDays=new Set(ordinaryRoundTrips.map(m=>m.preferredReturnAt?.slice(0,10)).filter(Boolean)).size>1;
  const eligibleAutoReturn=!differentReturnDays&&ordinaryRoundTrips.length>0&&ordinaryRoundTrips.every(b=>!(b.waypoints||[]).length)&&sameTripRoute(ordinaryRoundTrips);
  const returnPlanEditor=eligibleAutoReturn&&(mode==='assign'||mode==='change'&&members.every(b=>b.dispatchDraft===true));
  const needsReturnReason=mode==='change'&&members.some(b=>isReturnLeg(b)&&b.advanceScheduledReturn===true&&!b.recurringScheduleId)&&members.some(b=>b.vehicleId!==form.vehicleId||b.driverId!==form.driverId);
  const returnPlanPayload=()=>returnPlanEditor?{sameReturnResources:form.sameReturnResources,confirmedReturnPickupAt:form.sameReturnResources&&form.returnPickup?toLocalInput(form.returnPickup,true):null,confirmedReturnArrivalAt:form.sameReturnResources&&form.returnArrival?toLocalInput(form.returnArrival,true):null}:{};
  const requestedWindow = tripWindow(members);
  const fixedPickup=members.find(b=>groupingDay(b));
  const initialPlan=planRoute(members);
  const initialKeys=form.routeStopKeys||suggestSharedRoute(initialPlan,routeLocations,keys=>validRouteOrder(members,keys))||initialPlan?.map(s=>s.key)||[];
  const initialStart=suggestedEndpoint(members,initialKeys[0],false);
  const initialEnd=suggestedEndpoint(members,initialKeys[initialKeys.length-1],true);
  const fixedGroup=protectedGroupWindow(members);
  const departureAt = fixedGroup?toLocalInput(fixedGroup.pickupAt):form.departureAt ?? (members.some(waitingForReturn)?toLocalInput(Math.max(...members.map(b=>companyInstant(b.waitingSince||b.pickupAt)),Date.now()+15*60000)):toLocalInput(initialStart||showPickup(fixedPickup||{})||requestedWindow?.pickupAt));
  const confirmedReturnAt = fixedGroup?toLocalInput(fixedGroup.returnAt):form.confirmedReturnAt ?? (form.departureAt!=null||members.some(waitingForReturn)?suggestedAssignmentReturn(members,departureAt):toLocalInput(initialEnd)||suggestedAssignmentReturn(members,departureAt));
  const scheduleErrors=confirmedScheduleErrors(departureAt,confirmedReturnAt);
  const tripRange = mode==='assign' ? confirmedAssignmentWindow(members,departureAt,confirmedReturnAt) : requestedWindow;
  const target = trips.find(t=>t.members.some(b=>b.id===form.targetBookingId));
  const targetVehicle = vehicles.find(v=>v.id===target?.anchor.vehicleId);
  const vehicle = vehicles.find(v=>v.id===form.vehicleId);
  const driver = drivers.find(d=>d.id===form.driverId);
  const candidates=matchingTrips(members,trips,vehicles,drivers,active);
  const runningCandidates=members.length===1?continuationCandidates(members[0],trips,active,routeLocations):[];
  const openRunning=(trip)=>{setDialogError('');setContinuation({request:members[0],trips:trip?[trip]:runningCandidates});};
  const existing=mode==='join'?candidates.map(c=>c.trip):[];
  const selectedCandidate=candidates.find(c=>c.trip===target);
  const joinReviewKey=joinConfirmationKey(members,target);
  const movingTrip=members.some(b=>b.status==='ASSIGNED');
  const joinActive=active.filter(b=>!members.some(m=>m.id===b.id));
  // Every candidate requires explicit popup confirmation.
  const recurringConfirmed=Boolean(joinReviewKey&&form.joinReviewedKey===joinReviewKey);
  const popupCandidate=candidates.find(c=>c.trip.anchor.id===joinPopup);
  function openJoinPopup(id){setJoinPassengerReview(false);setJoinPopup(id);}
  function switchTripMode(next,targetId='') {
    setMode(next);setForm({...defaultForm(),targetBookingId:targetId});setDialogError('');if(next==='join'&&targetId)openJoinPopup(targetId);else setJoinPopup(null);
  }
  const lockedJoin=Boolean(target);
  const joinDeparture=target?(form.joinPickupAt||target.window.pickupAt):'';
  const joinReturn=target?(form.joinReturnAt||defaultJoinArrival(target)):'';
  const joinScheduleChanged=Boolean(target&&(companyInstant(joinDeparture)!==companyInstant(target.window.pickupAt)||companyInstant(joinReturn)!==companyInstant(target.window.returnAt)));
  const reviewMembers = mode==='join'&&target?[...target.members,...members]:members;
  const plan=planRoute(reviewMembers);
  const targetKeys=mode==='join'&&target?.anchor.tripRoute?.map(s=>s.id?.trim()?'id:'+s.id.trim():'name:'+String(s.name||'').trim().toLowerCase());
  const suggestedRoute=suggestSharedRoute(plan,routeLocations,keys=>validRouteOrder(reviewMembers,keys));
  const routeKeys=form.routeStopKeys||(targetKeys&&validRouteOrder(reviewMembers,targetKeys)?targetKeys:suggestedRoute||plan?.map(s=>s.key))||[];
  const plannedScope=JSON.stringify([mode,reviewMembers.map(b=>b.id).sort(),routeKeys,mode==='join'?target?.key:null]);
  const plannedStops=suggestPlannedStops(reviewMembers,routeKeys,mode==='assign'?departureAt:joinDeparture,mode==='assign'?confirmedReturnAt:joinReturn,mode==='join'?target?.anchor.plannedStops:[],form.plannedStopScope===plannedScope?form.plannedStopEdits:{});
  const stopErrors=plannedStopErrors(plannedStops);
  const plannedInvalid=(mode==='assign'||mode==='join'&&Boolean(target))&&Object.keys(stopErrors).length>0;
  function editPlannedStop(key,field,value){const index=routeKeys.indexOf(key);if(mode==='assign'&&!fixedGroup&&index===0&&field==='departureAt'){setForm(f=>({...f,departureAt:value,confirmedReturnAt:null,routeReviewed:false}));}else if(mode==='assign'&&!fixedGroup&&index===routeKeys.length-1&&field==='arrivalAt'){setForm(f=>({...f,confirmedReturnAt:value,routeReviewed:false}));}else{setForm(f=>({...f,plannedStopScope:plannedScope,plannedStopEdits:{...(f.plannedStopScope===plannedScope?f.plannedStopEdits:{}),[key]:{...(f.plannedStopScope===plannedScope?f.plannedStopEdits?.[key]:{}),[field]:value}},routeReviewed:false}));}setDialogError('');}
  const mixedPlan=(mode==='assign'||mode==='join'&&Boolean(target))&&multiStopRequired(reviewMembers);
  const routeMismatch = mode==='assign'?!plan||!validRouteOrder(reviewMembers,routeKeys):mode==='join'&&Boolean(target)&&(!plan||!validRouteOrder(reviewMembers,routeKeys));
  function moveStop(index,delta){const next=[...routeKeys];const at=index+delta;if(at<0||at>=next.length)return;[next[index],next[at]]=[next[at],next[index]];setForm(f=>({...f,routeStopKeys:next,routeReviewed:false}));}
  const dayMismatch=mode==='assign'?Boolean(members.length&&departureAt&&!assignmentDayAllowed(members,departureAt)):mode==='join'&&target?!joinDayAllowed(members,target,joinDeparture):false;
  const needsReview = ['assign','join'].includes(mode)&&!routeMismatch&&(reviewMembers.some(b=>!compatible(reviewMembers[0],b))||(mode==='join'&&target&&( companyInstant(joinDeparture)!==companyInstant(target.window.pickupAt)||companyInstant(joinReturn)!==companyInstant(target.window.returnAt))));
  const combinedWindow=mode==='assign'?tripRange:mode==='join'&&target?joinWindow(members,target,joinDeparture,joinReturn):tripWindow(reviewMembers);
  const finalPassengerConflict=Boolean(['assign','join'].includes(mode)&&combinedWindow&&!plannedInvalid&&passengerScheduleConflict(reviewMembers,combinedWindow,rows,plannedStops));
  const modalLive = modal && members.length===modal.length && members.every(b=>mode==='change'?b.status==='ASSIGNED':mode==='assign'?readyForScheduling(b):mode==='join'?(movingTrip?joinSourceAllowed(members,active):readyForScheduling(b)):pendingStatus.includes(b.status));
  const excludedTrip = mode==='change'?tripKey(anchor):null;
  const futureReservationJoin=Boolean(combinedWindow&&companyInstant(combinedWindow.pickupAt)>Date.now());
  const vehicleAvailability = v => resourceAvailability(active,tripRange,v.id,'vehicleId',excludedTrip,Date.now());
  const driverAvailability = d => resourceAvailability(active,tripRange,d.id,'driverId',excludedTrip,Date.now());
  const driverOnLeave = d => Boolean(driverLeaveForWindow(d, tripRange));
  const vehicleAwaitingEnd = v => vehicleAvailability(v).reason==='Awaiting End Trip';
  const driverAwaitingEnd = d => driverAvailability(d).reason==='Awaiting End Trip';
  const blockedVehicle = v => vehicleAvailability(v).blocked;
  const blockedDriver = d => driverAvailability(d).blocked || driverOnLeave(d);
  const resourceLockMessage = "Car or driver has an unfinished trip. End the trip before assigning these resources for an immediate departure.";
  const selectedDriver = driver;
  const vehicleReason=v=>!v.active?'Inactive':capacityError(total,v.seats)?'Not enough seats':vehicleAvailability(v).reason;
  const driverReason=d=>!d.active?'Inactive':driverOnLeave(d)?tr('On leave','Đang nghỉ phép'):driverAvailability(d).reason;
  const noVehicles=resourcesReady&&total>0&&!activeVehicles.some(v=>!blockedVehicle(v)&&!capacityError(total,v.seats));
  const noDrivers=resourcesReady&&!activeDrivers.some(d=>!blockedDriver(d));
  const futureResourceWarning=Boolean((vehicle&&vehicleAvailability(vehicle).reason==='Busy now — future reservation only')||(driver&&driverAvailability(driver).reason==='Busy now — future reservation only'));
  const validTimes = (!form.proposedPickupAt && !form.proposedReturnAt) || (form.proposedPickupAt && form.proposedReturnAt && companyInstant(form.proposedReturnAt)>companyInstant(form.proposedPickupAt));
  let invalid = !modalLive || finalPassengerConflict || plannedInvalid || routeMismatch || dayMismatch || (['assign','join'].includes(mode)&&!sharedGroupAllowed(reviewMembers)) || (mode==='assign'&&!tripRange) || (mode==='join'&&!combinedWindow);
  const returnWindow=form.sameReturnResources&&form.returnPickup&&form.returnArrival?{pickupAt:form.returnPickup,returnAt:form.returnArrival}:null;
  const returnTimingInvalid=Boolean(form.returnPickup)!==Boolean(form.returnArrival)||Boolean(returnWindow&&(companyInstant(form.returnArrival)<=companyInstant(form.returnPickup)||companyInstant(form.returnPickup)<companyInstant(mode==='assign'?confirmedReturnAt:anchor?.returnAt)||companyInstant(form.returnPickup)<Date.now()-60000));
  const returnConflict=Boolean(returnWindow&&form.vehicleId&&form.driverId&&(conflicts(active,returnWindow,form.vehicleId,'vehicleId',excludedTrip)||conflicts(active,returnWindow,form.driverId,'driverId',excludedTrip)||driverLeaveForWindow(drivers.find(d=>d.id===form.driverId),returnWindow)||passengerScheduleConflict(ordinaryRoundTrips,returnWindow,rows)));
  if(returnPlanEditor&&form.sameReturnResources)invalid ||= returnTimingInvalid||returnConflict;
  if(needsReturnReason)invalid ||= !form.reason.trim()||form.reason.trim().length>500;
  if(mode==='change')invalid ||= !form.changeVersions||members.some(b=>form.changeVersions[b.id]!== (b.version??null))||Object.keys(form.changeVersions||{}).length!==members.length||members.some(b=>b.continuationOfTripId);
  if (mode==='assign' || mode==='change') invalid ||= ((needsReview||mixedPlan)&&!form.routeReviewed) || !vehicle?.active || !selectedDriver?.active || Boolean(vehicle && capacityError(total,vehicle.seats)) || Boolean(vehicle && blockedVehicle(vehicle)) || Boolean(selectedDriver && blockedDriver(selectedDriver));
  else if (mode==='join') invalid ||= (mixedPlan&&!form.routeReviewed) || (joinReviewKey?!recurringConfirmed:needsReview&&!form.routeReviewed) || !target || !existing.includes(target) || !combinedWindow || passengerScheduleConflict(reviewMembers,combinedWindow,rows,plannedStops) || !target?.members.every(b=>b.vehicleId===target.anchor.vehicleId&&b.driverId===target.anchor.driverId) || !targetVehicle?.active || !drivers.find(d=>d.id===target?.anchor.driverId)?.active || Boolean(targetVehicle && capacityError(target.total+total,targetVehicle.seats)) || Boolean(target && (conflicts(joinActive,combinedWindow,target.anchor.vehicleId,'vehicleId',target.key,Date.now())||conflicts(joinActive,combinedWindow,target.anchor.driverId,'driverId',target.key,Date.now())));
  else invalid ||= !form.reason.trim() || (mode==='pending' && (!form.responseDeadline || !validTimes || companyInstant(form.responseDeadline)<=Date.now() || (form.proposedPickupAt && companyInstant(form.responseDeadline)>companyInstant(form.proposedPickupAt))));
  const cancelDispatchRequest = b => {
    if(busy||!canCancelDispatchRequest(b,user))return;
    setConfirmAction({
      title: uiText('Cancel request'),
      message: uiText("Cancel this request only? Other passengers will keep their trip."),
      confirmText: uiText('Cancel request'),
      confirmColor: 'error',
      run: () => perform(()=>carApi.patch(`/car-bookings/${encodeURIComponent(b.id)}/cancel`,{version:b.version??null}),'Request cancelled.')
    });
  };
  function showQueue(nextTab){
    setDetails(null);setExpandedTrip(null);setSearch('');setDay('');setDestination('');
    setOrder('activity');setPage(0);setTab(nextTab);
  }
  function showAssignedTrip(){showQueue(1);}
  async function perform(fn, message, inDialog=false, onSuccess) { if(submitLock.current)return;submitLock.current=true;setBusy(true); setError(''); setDialogError(''); setSuccess(''); try { const result=await fn(); setSuccess(typeof message==='function'?message(result):message); closeAction(); setSelected([]); onSuccess?.(); await Promise.all([refresh(),loadResources()]); setHistoryRevision(n=>n+1); } catch(e) { if(inDialog)setDialogError(e.message);else setError(e.message); } finally { submitLock.current=false;setBusy(false); } }
  const canReset=canManageUsers(user) && dispatch?.testResetEnabled===true;
  function closeReset(){if(!submitLock.current){setResetOpen(false);setResetConfirm('');setResetError('');}}
  async function clearTestData(){
    if(!canReset || resetConfirm!=='CLEAR ALL' || submitLock.current)return;
    submitLock.current=true;setBusy(true);setResetError('');setError('');setSuccess('');
    try{
      await carApi.post('/car-bookings/admin/test-reset',{confirmation:resetConfirm});
      setResetOpen(false);setResetConfirm('');setSelected([]);setDetails(null);setExpandedTrip(null);setPage(0);setTab(0);setSearch('');setDay('');setDestination('');closeAction();
      setSuccess('Booking data cleared.');setHistoryRevision(n=>n+1);
      await Promise.allSettled([refresh(),loadResources(),refreshNotifications()]);
    }catch(e){setResetError(e.message||'Unable to clear booking data.');}
    finally{submitLock.current=false;setBusy(false);}
  }
  const [reviewerSelection,setReviewerSelection]=useState(null);
  const [chosenReviewer,setChosenReviewer]=useState('');
  const dispatchVersions=members=>Object.fromEntries(members.map(m=>[m.id,m.version??null]));
  function sendDispatchPlan(id,versions,reviewerId){return perform(async()=>{await carApi.patch(`/car-bookings/${id}/submit-dispatch`,{versions,reviewerId});setReviewerSelection(null);},tr('Trip submitted for approval','Đã gửi duyệt chuyến'));}
  async function prepareDispatchApproval(t){
    if(submitLock.current)return;submitLock.current=true;setBusy(true);setError('');
    const id=t.anchor.id,versions=dispatchVersions(t.members);let chosen=null;
    try{const reviewers=await carApi.get(`/car-bookings/${id}/dispatch-reviewers`);if(!reviewers.length)throw Error(tr('No eligible dispatch manager.','Không có quản lý điều phối đủ quyền.'));
      chosen=reviewers.find(r=>r.id===user?.reportingManagerId)||(reviewers.length===1?reviewers[0]:null);
      if(!chosen){setChosenReviewer('');setReviewerSelection({id,versions,reviewers});}
    }catch(e){setError(e.message);}finally{submitLock.current=false;setBusy(false);}
    if(chosen)await sendDispatchPlan(id,versions,chosen.id);
  }
  async function previewMerge(path,payload){
    if(submitLock.current)return;
    submitLock.current=true;setBusy(true);setDialogError('');
    try{
      const check=await carApi.post(path+'/join-preview',payload);
      const reviewer=check.reviewers.find(r=>r.id===user?.reportingManagerId)||
        (check.reviewers.length===1?check.reviewers[0]:null);
      setJoinCheck({...check,path,payload,vehicle:target.anchor.assignedVehiclePlate,driver:target.anchor.assignedDriverName,names:members.map(b=>b.requesterName),reviewerId:reviewer?.id||'',route:routeKeys.map(key=>plan?.find(s=>s.key===key)?.name).filter(Boolean)});
    }catch(e){setDialogError(e.message);}
    finally{submitLock.current=false;setBusy(false);}
  }
  async function commitMerge(){
    if(!joinCheck||busy)return;
    const {path,payload,separateProposal,reviewerId,requiresReview}=joinCheck;
    if(separateProposal&&!reviewerId)return;
    setJoinCheck(null);
    if(separateProposal)return perform(()=>carApi.post(path+'/join-proposals?reviewerId='+encodeURIComponent(reviewerId),payload),
      tr('Proposal submitted. Existing schedules remain valid.','Đã gửi duyệt đề xuất ghép. Lịch cũ vẫn có hiệu lực.'),true);
    return perform(()=>carApi.patch(path+'/join-trip',payload),requiresReview?
      tr('Draft saved. Submit the plan for approval.','Đã lưu nháp. Hãy gửi duyệt phương án.'):
      tr('Passengers added. No new approval required.','Đã ghép khách. Không cần duyệt lại.'),true,showAssignedTrip);
  }
  function submit() {
    if (invalid || busy || !anchor) return;
    const path=`/car-bookings/${anchor.id}`;
    if(mode==='self-return') return perform(()=>carApi.patch(`${path}/self-return`,{reason:form.reason.trim(),version:anchor.version??null}),'Request completed.',true);
    if(mode==='assign') return perform(()=>carApi.post('/car-bookings/assign-trip',{bookingIds:members.map(b=>b.id),vehicleId:form.vehicleId,driverId:form.driverId,note:form.note,routeReviewed:form.routeReviewed,routeStopKeys:routeKeys,plannedStops:plannedStops.map(s=>({...s,arrivalAt:s.arrivalAt?toLocalInput(s.arrivalAt,true):null,departureAt:s.departureAt?toLocalInput(s.departureAt,true):null})),departureAt:toLocalInput(departureAt,true),returnAt:toLocalInput(confirmedReturnAt,true),...returnPlanPayload()}),members.every(isReturnLeg)?tr('Return assigned','Đã phân xe chiều về'):tr('Draft saved. Submit when ready.','Đã lưu nháp. Gửi duyệt khi sẵn sàng.'),true,showAssignedTrip);
    if(mode==='join') return previewMerge(path,{extraCost:Boolean(form.extraCost),targetBookingId:form.targetBookingId,routeReviewed:joinReviewKey?recurringConfirmed:form.routeReviewed,bookingIds:members.map(b=>b.id),preserveTargetWindow:!joinScheduleChanged,scheduleChangeConfirmed:joinScheduleChanged,versions:form.joinVersions,routeStopKeys:routeKeys,plannedStops:plannedStops.map(s=>({...s,arrivalAt:s.arrivalAt?toLocalInput(s.arrivalAt,true):null,departureAt:s.departureAt?toLocalInput(s.departureAt,true):null})),departureAt:toLocalInput(joinDeparture,true),returnAt:toLocalInput(joinReturn,true)});
    if(mode==='change') return perform(()=>carApi.patch(`${path}/change-trip-resources`,{vehicleId:form.vehicleId,driverId:form.driverId,versions:form.changeVersions,reason:form.reason.trim(),...returnPlanPayload()}),'Trip car / driver updated.',true);
    const payload=mode==='pending'?{reason:form.reason.trim(),responseDeadline:form.responseDeadline?form.responseDeadline+':00':null,proposedPickupAt:form.proposedPickupAt?form.proposedPickupAt+':00':null,proposedReturnAt:form.proposedReturnAt?form.proposedReturnAt+':00':null}:{reason:form.reason.trim()};
    return perform(()=>carApi.patch(`${path}/${mode}`,payload),'Request updated.',true);
  }
  function returnToAssignment(items,wholeTrip=false){
    if(busy||!canManageCars(user)||!items.length||items.some(m=>m.status!=='ASSIGNED'||m.startedAt||m.adminDeletedAt))return;
    // Keep the versions displayed when confirmation was opened. The backend rejects stale changes.
    setReturnConfirmation({returnOnly:items.every(isReturnLeg),id:items[0].id,versions:Object.fromEntries(items.map(m=>[m.id,m.version??null])),wholeTrip});
  }
  async function confirmReturnToAssignment(){
    if(!returnConfirmation||busy||submitLock.current||!canManageCars(user))return;
    const {id,versions,wholeTrip}=returnConfirmation;
    await perform(async()=>{
      const result=await carApi.patch(`/car-bookings/${encodeURIComponent(id)}/return-to-assignment`,{versions,wholeTrip});
      showQueue(result.every(isReturnLeg)?5:0);
    },'Request returned to assignment.');
    setReturnConfirmation(null);
  }
  const tripAction=(b,action)=>b.runningJoinKind&&action==='start'?setPickupConfirmation(b):perform(()=>carApi.patch(`/car-bookings/${b.id}/${action}`),'Trip started.');
  const wideBuilder=inline||Boolean(actionModal&&['assign','join'].includes(mode));
  const selectedRequests=<>{anchor && <Box sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1,bgcolor:'#F6F9FB'}}><Stack direction="row" alignItems="center" gap={.75} sx={{mb:.75}}><PeopleAltOutlined color="primary" fontSize="small"/><Typography variant="subtitle2" fontWeight={700}>{tr("Selected requests","Các yêu cầu đã chọn")}</Typography></Stack><Box sx={{...(wideBuilder?{}:{maxHeight:240,overflowY:'auto'})}}>{(mode==='join'?members:reviewMembers).map(b=><Stack key={b.id} direction="row" alignItems="center" gap={.75} sx={{py:.5,borderTop:'1px solid',borderColor:'divider'}}><DriverAvatar name={b.requesterName}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'break-word'}}>{b.requesterName}</Typography><Box sx={{my:.45}}><TableRoute pickup={b.pickupLocation} destination={b.destination}/></Box>{b.waypoints?.length>0&&<RouteStops label={tr("Via","Qua")} stops={b.waypoints.map(s=>s.name)}/>}<Typography variant="caption" color="text.secondary" display="block">{tr("Purpose","Mục đích")}: {b.purpose||'—'} · {uiText(journeyTypeLabel(b))}</Typography><Typography variant="caption" sx={{display:'block',color:'text.secondary',overflowWrap:'break-word'}}>{waitingForReturn(b)?(showPickup(b)?`${uiText("Preferred pickup")}: ${dateText(showPickup(b))}`:uiText("Time not confirmed")):b.status==='ASSIGNED'?`${uiText("Confirmed departure")}: ${dateText(b.pickupAt)}`:`${uiText("Requested pickup")}: ${dateText(b.requestedPickupAt||b.pickupAt)}`}</Typography>{['assign','join'].includes(mode)&&plannedStops.length>0&&(()=>{const leg=passengerLegWindow(b,combinedWindow,plannedStops);return <Typography variant="caption" color="primary.main" display="block" fontWeight={650}>{tr('Planned pickup / drop-off','Giờ đón / trả dự kiến')}: {dateText(leg.pickupAt)} – {dateText(leg.returnAt)}</Typography>;})()}</Box>{!(inline&&mode==='join'&&members.length===1)&&<Chip size="small" icon={<PeopleAltOutlined/>} label={`${b.passengers} ${uiText("pax")}`} sx={{flexShrink:0}}/>}{inline&&members.some(m=>m.id===b.id)&&editRequestAction(b)}{inline&&mode==='assign'&&<Tooltip title={uiText("Remove")}><span><IconButton size="small" aria-label={uiText("Remove")} disabled={busy} onClick={()=>toggle(b.id,false)}><CloseRounded fontSize="small"/></IconButton></span></Tooltip>}</Stack>)}</Box></Box>}</>;
  const resourceEditor=<>{(mode==='assign'||mode==='change') && <><Stack direction="row" alignItems="center" gap={.5}><DirectionsCarOutlined color="primary" fontSize="small"/><Typography variant="subtitle2">{uiText("Car / Driver")}</Typography><HelpIcon text={tr("Future non-overlapping reservations are allowed; actual start requires completed previous trips.","Có thể đặt trước nếu không trùng lịch; chỉ khởi hành khi chuyến trước đã kết thúc.")}/></Stack><TextField select size="small" fullWidth label={uiText("Car")} disabled={busy||mode==='assign'&&(!tripRange||plannedInvalid)} value={form.vehicleId} onChange={e=>patch('vehicleId',e.target.value)} SelectProps={{renderValue:id=>{const v=vehicles.find(x=>x.id===id);return v?<Stack direction="row" alignItems="center" gap={.75}><VehiclePhoto vehicle={v} width={96} height={54}/><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={650} sx={oneLine}>{v.name}</Typography><Typography variant="caption" sx={oneLine}>{v.plateNumber} · {v.seats} {uiText("seats")}</Typography><Box sx={{mt:.25}}><ResourceState reason={vehicleReason(v)}/></Box></Box></Stack>:uiText("Inactive");},MenuProps:{PaperProps:{sx:{maxHeight:360}}}}}>{activeVehicles.map(v=><MenuItem key={v.id} value={v.id} disabled={blockedVehicle(v)||Boolean(capacityError(total,v.seats))} sx={{whiteSpace:'normal',gap:1,py:.8,minHeight:64,'&.Mui-disabled':{opacity:.75}}}><VehiclePhoto vehicle={v} width={88} height={50}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'break-word'}}>{v.name}</Typography><Stack direction="row" alignItems="center" gap={.5} flexWrap="wrap"><Typography variant="caption">{v.plateNumber}</Typography><EventSeatOutlined sx={{fontSize:15,color:'text.secondary'}}/><Typography variant="caption">{v.seats} {uiText("seats")}</Typography></Stack></Box><ResourceState reason={vehicleReason(v)}/></MenuItem>)}</TextField><Capacity total={total} vehicle={vehicle}/>{mode==='assign'&&(!tripRange||plannedInvalid)&&<Alert severity="info">{tr('Confirm a valid itinerary and schedule before checking resources.','Xác nhận lộ trình và thời gian hợp lệ trước khi kiểm tra xe, tài xế.')}</Alert>}{!vehicle&&noVehicles&&(mode!=='assign'||tripRange&&!plannedInvalid)&&<Alert severity="warning" sx={{py:0}}>{uiText("No suitable car")}</Alert>}<TextField select size="small" fullWidth label={uiText("Driver")} disabled={busy||mode==='assign'&&(!tripRange||plannedInvalid)} value={form.driverId} onChange={e=>patch('driverId',e.target.value)} SelectProps={{renderValue:id=>{const d=drivers.find(x=>x.id===id);return d?<Stack direction="row" alignItems="center" gap={.75}><DriverAvatar name={d.fullName}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" sx={oneLine}>{d.fullName}</Typography><ResourceState reason={driverReason(d)}/></Box></Stack>:uiText("Inactive");},MenuProps:{PaperProps:{sx:{maxHeight:320}}}}}>{activeDrivers.map(d=><MenuItem key={d.id} value={d.id} disabled={blockedDriver(d)} sx={{gap:1,whiteSpace:'normal','&.Mui-disabled':{opacity:.75}}}><DriverAvatar name={d.fullName}/><Typography variant="body2" sx={{flex:1,minWidth:0,overflowWrap:'break-word'}}>{d.fullName}</Typography><ResourceState reason={driverReason(d)}/></MenuItem>)}</TextField>{!driver&&noDrivers&&(mode!=='assign'||tripRange&&!plannedInvalid)&&<Alert severity="warning" sx={{py:0}}>{uiText("No available driver")}</Alert>}{((vehicle&&vehicleAwaitingEnd(vehicle))||(driver&&driverAwaitingEnd(driver)))?<Alert severity="error">{uiText(resourceLockMessage)}</Alert>:tripRange&&((vehicle&&blockedVehicle(vehicle))||(driver&&blockedDriver(driver)))&&<Alert severity="error">{uiText("Car or driver is busy during the confirmed schedule.")}</Alert>}{futureResourceWarning&&<Alert severity="warning">{uiText("Resource is busy now. Future reservation only; the previous trip must end before departure.")}</Alert>}{returnPlanEditor&&<Box sx={{border:1,borderColor:'divider',borderRadius:1.5,p:1.25}}><FormControlLabel sx={{m:0,alignItems:'center'}} control={<Checkbox size="small" disabled={busy} checked={form.sameReturnResources} onChange={e=>{const enabled=e.target.checked;const preferred=ordinaryRoundTrips.map(b=>b.preferredReturnAt).filter(Boolean);setForm(f=>({...f,sameReturnResources:enabled,returnPickup:enabled&&preferred.length===ordinaryRoundTrips.length&&new Set(preferred).size===1?toLocalInput(preferred[0]):'',returnArrival:''}));setDialogError('');}}/>} label={<Typography variant="body2" fontWeight={650}>{tr('Use the same vehicle and driver for return','Sử dụng cùng xe và tài xế cho chiều về')}</Typography>}/>{form.sameReturnResources&&<Stack spacing={1} sx={{mt:1}}><Typography variant="caption" color="text.secondary">{tr('Confirm both times to reserve the return when the manager approves. Leave both empty to keep the preferred resources without locking a schedule.','Nếu chưa biết giờ về, hãy để trống cả hai ô. Bạn có thể phân xe và tài xế sau.')}</Typography><CompanyDateField size="small" fullWidth type="datetime-local" label={tr('Return departure','Giờ đón chiều về')} InputLabelProps={{shrink:true}} value={form.returnPickup} onChange={e=>patch('returnPickup',e.target.value)} disabled={busy}/><CompanyDateField size="small" fullWidth type="datetime-local" label={tr('Return estimated arrival','Giờ đến chiều về')} InputLabelProps={{shrink:true}} value={form.returnArrival} onChange={e=>patch('returnArrival',e.target.value)} disabled={busy}/>{returnTimingInvalid&&<Alert severity="warning" sx={{py:0}}>{tr('Confirm both valid return times, after the outbound arrival.','Xác nhận đủ hai giờ về hợp lệ, sau khi kết thúc chiều đi.')}</Alert>}{!returnTimingInvalid&&returnConflict&&<Alert severity="error" sx={{py:0}}>{tr('Return schedule conflicts with a vehicle, driver or passenger reservation.','Lịch chiều về trùng lịch đã bố trí của xe, tài xế hoặc hành khách.')}</Alert>}</Stack>}</Box>}{mode==='assign'&&ordinaryRoundTrips.length>0&&!eligibleAutoReturn&&<Alert severity="info">{tr('For different return routes or intermediate stops, arrange the return separately.','Các yêu cầu có tuyến về khác nhau hoặc có điểm trung gian cần bố trí chiều về riêng.')}</Alert>}{needsReturnReason&&<TextField size="small" required multiline minRows={2} label={tr('Reason for changing return resources','Lý do đổi xe / tài xế chiều về')} value={form.reason} onChange={e=>patch('reason',e.target.value)} inputProps={{maxLength:500}}/>}{mode==='assign'?<TextField size="small" label={uiText("Note (optional)")} multiline minRows={1} maxRows={4} value={form.note} onChange={e=>patch('note',e.target.value)}/>:<Chip size="small" icon={<LinkRounded/>} label={uiText("Applies to whole trip")} sx={{alignSelf:'flex-start'}}/>}</>}</>;
  const editor=<Box sx={{display:'grid',gridTemplateColumns:wideBuilder?{xs:'minmax(0,1fr)',md:'minmax(0,1.65fr) minmax(0,1fr)'}:'minmax(0,1fr)',gap:2,alignItems:'start',pt:.75,pb:.75}}><Stack spacing={1.1} sx={{minWidth:0}}>
      {!wideBuilder&&selectedRequests}
      {['assign','join'].includes(mode)&&!sharedGroupAllowed(reviewMembers)&&<Alert severity="error">{uiText("This recurring schedule does not allow shared trips.")}</Alert>}
      {((mode==='assign'&&fixedGroup)||(mode==='join'&&lockedJoin&&!joinReviewKey))&&<Alert severity="info">{uiText("Shared trips must keep the recurring booking departure and arrival times.")}</Alert>}
      {mode==='assign'&&tripRange&&members.some(isReturnLeg)&&<>
        {driver&&blockedDriver(driver)&&<Alert severity="warning">{tr('Driver unavailable. Choose another driver or time.','Tài xế không khả dụng. Chọn tài xế khác hoặc đổi giờ đón.')}</Alert>}
        {vehicle&&blockedVehicle(vehicle)&&<Alert severity="warning">{tr('Car unavailable. Choose another car or time.','Xe không khả dụng. Chọn xe khác hoặc đổi giờ đón.')}</Alert>}
      </>}
      {mode==='assign'&&members.some(b=>b.preferredVehicleId||b.preferredDriverId)&&<Alert severity="info">{members.filter(b=>b.preferredVehicleId||b.preferredDriverId).map(b=><Typography key={b.id} variant="caption" display="block">{b.requesterName}: {b.preferredVehicleId&&`${uiText("Preferred car")}: ${vehicles.find(v=>v.id===b.preferredVehicleId)?.plateNumber||'—'} `}{b.preferredDriverId&&`${uiText("Preferred driver")}: ${drivers.find(d=>d.id===b.preferredDriverId)?.fullName||'—'}`}</Typography>)}</Alert>}

      {mode==='assign'&&differentReturnDays&&<Alert severity="info">{tr('Different return dates. Assign the outbound together and arrange each return separately.','Khác ngày về. Có thể đi chung, từng yêu cầu sẽ giữ ngày đón về riêng.')}</Alert>}
      {mode==='assign'&&members.length>1&&members.some(isReturnLeg)&&<Alert severity="info">
        {members.map(m=><Typography key={m.id} variant="caption" display="block">
          {m.requesterName} · {isReturnLeg(m)?tr('Return','Chiều về'):tr('Outbound','Chiều đi')} · {dateText(isReturnLeg(m)?m.preferredReturnAt||m.requestedPickupAt:m.requestedPickupAt||m.pickupAt)}
        </Typography>)}
        {tr('Confirm the shared pickup and arrival times with passengers. Mixed legs require dispatch approval.','Thống nhất giờ đón và giờ đến với khách. Ghép chiều đi với chiều về cần gửi duyệt phương án.')}
      </Alert>}
      {modal && !modalLive && <Alert severity="warning">{uiText("Request status changed. Close this dialog and refresh.")}</Alert>}{routeMismatch&&<Alert severity="error">{tr("Invalid route order or incompatible route. Each pickup must precede all its destinations.","Thứ tự điểm không hợp lệ hoặc tuyến không tương thích. Điểm đón phải đứng trước các điểm đến.")}</Alert>}{(mode==='assign'||mode==='join'&&Boolean(target))&&plan&&reviewMembers.length>0&&<TripBuilderRoute members={reviewMembers} plan={plan} routeKeys={routeKeys} editable={mixedPlan} busy={busy} suggestedRoute={suggestedRoute} onSort={()=>setForm(f=>({...f,routeStopKeys:suggestedRoute,routeReviewed:false}))} onMove={moveStop} reviewed={form.routeReviewed} onReview={value=>patch('routeReviewed',value)} departureAt={mode==='assign'?departureAt:joinDeparture} arrivalAt={mode==='assign'?confirmedReturnAt:joinReturn} plannedStops={plannedStops} stopErrors={stopErrors} onEditTime={editPlannedStop} lockEndpoints={mode==='join'||Boolean(fixedGroup)}/>}{dayMismatch&&<Alert severity="error">{uiText("Travel dates must match. Adjust the request date before grouping.")}</Alert>}{needsReview&&!mixedPlan&&mode!=='join'&&<Alert severity="warning"><Typography variant="body2" fontWeight={700}>{uiText("Different travel times")}</Typography><FormControlLabel control={<Checkbox checked={form.routeReviewed} onChange={e=>patch('routeReviewed',e.target.checked)}/>} label={uiText("Shared schedule confirmed")}/></Alert>}{finalPassengerConflict&&<Alert severity="error" sx={{py:.25}}>{duplicatePassengers(reviewMembers)?tr('The same passenger appears more than once in the selected requests.','Có hành khách bị lặp trong các yêu cầu đã chọn.'):tr('A passenger has another request overlapping their pickup and drop-off times.','Có hành khách trùng lịch với yêu cầu khác trong khoảng giờ đón – trả đã chỉnh.')}</Alert>}{dialogError && <Alert severity="error" sx={{py:.25}}>{uiText(dialogError)}</Alert>}
      {mode==='assign'&&(!wideBuilder||!plannedStops.length)&&<><Stack direction="row" alignItems="center" gap={.5}><ScheduleRounded color="primary" fontSize="small"/><Typography variant="subtitle2">{uiText("Confirmed schedule")}</Typography></Stack><Box sx={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,235px),1fr))',gap:1.25,pt:.5}}><CompanyDateField required size="small" fullWidth type="datetime-local" label={uiText("Departure")} InputLabelProps={{shrink:true}} value={departureAt} onChange={e=>{setForm(f=>({...f,departureAt:e.target.value,confirmedReturnAt:null,routeReviewed:false}));setDialogError('');}} disabled={busy||Boolean(fixedGroup)} error={Boolean(anchor&&scheduleErrors.departure)} helperText={scheduleErrors.departure?uiText(scheduleErrors.departure):undefined}/><CompanyDateField required size="small" fullWidth type="datetime-local" label={uiText("Estimated arrival")} InputLabelProps={{shrink:true}} value={confirmedReturnAt} onChange={e=>{patch('confirmedReturnAt',e.target.value);patch('routeReviewed',false);}} disabled={busy||Boolean(fixedGroup)} error={Boolean(anchor&&scheduleErrors.return)} helperText={scheduleErrors.return?uiText(scheduleErrors.return):undefined}/></Box></>}


      {wideBuilder&&mode==='assign'&&plannedStops.length>0&&anchor&&(scheduleErrors.departure||scheduleErrors.return)&&<Alert severity="error" sx={{py:.25}}>{[scheduleErrors.departure,scheduleErrors.return].filter(Boolean).map(uiText).join(' · ')}</Alert>}
      {!wideBuilder&&resourceEditor}
      {mode==='join' && <>
        {target&&<FormControlLabel control={<Checkbox checked={Boolean(form.extraCost)} onChange={e=>patch('extraCost',e.target.checked)}/>}
          label={tr('This merge adds costs and requires approval','Ghép chuyến có phát sinh chi phí, cần gửi duyệt')}/>}
        {movingTrip&&<Alert severity="info">{tr('Move all passengers from the current trip to the selected trip. The old assignment is released only after confirmation.','Chuyển toàn bộ khách của chuyến hiện tại sang chuyến đã chọn. Xe/tài xế cũ chỉ được giải phóng khỏi chuyến này sau khi xác nhận.')}</Alert>}
        {runningCandidates.length>0&&<Stack spacing={.5}><Typography variant="subtitle2">{tr('Running trips on compatible route','Chuyến đang chạy phù hợp tuyến')} ({runningCandidates.length})</Typography>{runningCandidates.map(t=><Button key={t.key} fullWidth variant="outlined" disabled={busy} onClick={()=>openRunning(t)} sx={{justifyContent:'flex-start',textAlign:'left'}}>{t.anchor.assignedVehiclePlate} · {t.anchor.pickupLocation} → {t.anchor.destination} · {t.runningJoinKind==='ONWARD'?tr('Onward','Nối tiếp'):t.runningJoinKind==='EXTENSION'?tr('Extension','Mở rộng tuyến'):tr('Along the route','Đón dọc tuyến')}</Button>)}</Stack>}
        {!existing.length&&!runningCandidates.length ? <Alert severity="info"><Typography variant="body2" fontWeight={700}>{tr('No matching assigned trip','Chưa có chuyến phù hợp để đi chung')}</Typography><Typography variant="body2">{tr('No compatible trip found. Check location order, travel date, remaining route, capacity and approval status.','Chưa tìm thấy chuyến phù hợp. Kiểm tra thứ tự địa điểm, ngày đi, tuyến còn lại, số ghế và trạng thái duyệt.')}</Typography><Button size="small" variant="outlined" sx={{mt:1}} disabled={busy} onClick={()=>movingTrip?closeAction():switchTripMode('assign')}>{movingTrip?tr('Keep current trip','Giữ chuyến hiện tại'):tr('Create a separate trip','Tạo chuyến riêng')}</Button></Alert> : existing.length>0&&<Stack spacing={.75}>
          <Typography variant="subtitle2" fontWeight={700}>{tr('Choose existing trip','Chọn chuyến đi chung')} ({candidates.length})</Typography>
          <Typography variant="caption" color="text.secondary">{tr('Same route and date. Time changes require consent.','Cùng tuyến, cùng ngày. Khác giờ cần khách đồng ý.')}</Typography>
          <Stack spacing={.75} role="group" aria-label={tr('Choose existing trip','Chọn chuyến đi chung')}>
            {candidates.map(c=>{
              const t=c.trip;
              const chosen=selectedCandidate===c;
              const recurring=t.members.some(b=>b.recurringScheduleId);
              const seats=Number(c.vehicle?.seats);
              const validSeats=Number.isFinite(seats)&&seats>0;
              const notEnough=Boolean(c.vehicle&&capacityError(c.total,c.vehicle.seats));
              const recommended=!chosen&&candidates.filter(x=>x.fits).length>1&&c.fits&&!c.scheduleConflict&&c===candidates.find(x=>x.fits&&!x.scheduleConflict);
              const reason=c.passengerConflict?tr('Passenger schedule conflict','Hành khách bị trùng lịch'):notEnough?tr('Not enough seats','Không đủ ghế'):c.resourceBlockReason?uiText(c.resourceBlockReason):c.scheduleConflict?uiText('Schedule conflict'):tr('Car, driver or schedule unavailable','Xe, tài xế hoặc lịch không khả dụng');
              return <Box key={t.key} sx={{border:'1px solid',borderColor:chosen?'primary.main':'divider',borderRadius:'4px',bgcolor:chosen?'#EAF3F8':'background.paper'}}>
                <ButtonBase type="button" aria-pressed={chosen} aria-expanded={chosen} disabled={busy}
                  onClick={()=>openJoinPopup(t.anchor.id)}
                  sx={{display:'block',width:'100%',textAlign:'left',borderRadius:'4px',p:1,color:'text.primary','&:hover':{bgcolor:'action.hover'},'&.Mui-focusVisible':{outline:'2px solid',outlineColor:'primary.main',outlineOffset:2},'&.Mui-disabled':{bgcolor:'action.hover',color:'text.secondary'}}}>
                <Stack spacing={.5}>
                  <Stack direction="row" alignItems="center" gap={.75}>
                    {chosen?<RadioButtonChecked color="primary" fontSize="small"/>:<RadioButtonUnchecked color="action" fontSize="small"/>}
                    <VehiclePhoto vehicle={c.vehicle} width={70} height={42}/>
                    <Box sx={{flex:1,minWidth:0}}>
                      <Typography variant="body2" fontWeight={700} sx={{overflowWrap:'break-word'}}>{t.anchor.assignedVehiclePlate} · {c.vehicle?.name||t.anchor.assignedVehicleName||''}</Typography>
                      <Typography variant="caption" display="block">{uiText('Driver')}: {drivers.find(d=>d.id===t.anchor.driverId)?.fullName||t.anchor.assignedDriverName||'—'}</Typography>
                    </Box>
                  </Stack>
                  {(recurring||recommended||!c.fits||c.scheduleConflict||c.awaitingEnd)&&<Stack direction="row" gap={.5} flexWrap="wrap" alignItems="center">
                    {recurring&&<Chip size="small" variant="outlined" label={tr('Recurring','Định kỳ')}/>}
                    {recommended&&<Typography variant="caption" color="success.main" fontWeight={700}>{tr('Recommended','Đề xuất')}</Typography>}
                    {!c.fits&&<Typography variant="caption" color="error.main" fontWeight={700}>{reason}</Typography>}
                    {c.fits&&c.awaitingEnd&&<Typography variant="caption" color="warning.main">{uiText("Busy now — future reservation only")}</Typography>}{c.fits&&c.scheduleConflict&&<Typography variant="caption" color="warning.main">{tr('Check schedule conflict','Cần kiểm tra xung đột lịch')}</Typography>}
                  </Stack>}
                  
                  <Typography variant="caption" color={joinRequiresTimeReview(members,t)?'warning.main':'success.main'} fontWeight={650}>{joinRequiresTimeReview(members,t)?tr('Different time','Khác giờ'):tr('Same schedule','Trùng giờ đi/đến')}</Typography>
                  <Typography variant="body2" fontWeight={650}>{compactSchedule(dateText(t.window.pickupAt),dateText(t.window.returnAt))}</Typography>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" gap={.5} flexWrap="wrap">
                    <Typography variant="caption">{tr('Occupied','Hiện tại')}: {t.total}/{validSeats?seats:'?'} {uiText('seats')}</Typography>
                    <Typography variant="caption" color={notEnough?'error.main':'text.secondary'} fontWeight={650}>{validSeats?`${tr('Free seats','Còn trống')}: ${Math.max(0,seats-t.total)}`:tr('Capacity unknown','Chưa rõ sức chứa')}</Typography>
                  </Stack>
                  {validSeats&&<LinearProgress variant="determinate" color={notEnough?'error':'success'} value={Math.min(100,Math.max(0,t.total/seats*100))} sx={{height:4,borderRadius:'2px'}}/>}
                </Stack>
                </ButtonBase>
                  {chosen && selectedCandidate && target && <Stack spacing={.75} sx={{px:1,pb:1}}>
                    <Divider/>
                    {!joinReviewKey&&<><CompanyDateField required size="small" fullWidth type="datetime-local" label={uiText("Departure")} InputLabelProps={{shrink:true}} value={joinDeparture} onChange={e=>{setForm(f=>({...f,departureAt:e.target.value,confirmedReturnAt:suggestedAssignmentReturn([{pickupAt:joinDeparture,returnAt:joinReturn}],e.target.value),routeReviewed:false}));setDialogError('');}} disabled={busy||lockedJoin}/>
                    <CompanyDateField required size="small" fullWidth type="datetime-local" label={uiText("Estimated arrival")} InputLabelProps={{shrink:true}} value={joinReturn} onChange={e=>{setForm(f=>({...f,confirmedReturnAt:e.target.value,routeReviewed:false}));setDialogError('');}} disabled={busy||lockedJoin}/></>}
                    {!combinedWindow&&<Alert severity="error">{uiText("Enter a valid shared schedule with a future return.")}</Alert>}
                    <Capacity total={target.total+total} occupied={target.total} vehicle={targetVehicle} label={tr('After joining','Sau khi ghép chuyến')}/>
                    
                    <Alert severity={recurringConfirmed?'success':'info'} action={<Button size="small" color="inherit" disabled={busy} onClick={()=>openJoinPopup(target.anchor.id)}>{tr('Change / confirm time','Chọn lại giờ')}</Button>}>
                      {recurringConfirmed?tr('Confirmed shared schedule','Đã xác nhận giờ ghép'):tr('Confirm the shared schedule before joining.','Xác nhận giờ trước khi ghép chuyến.')}: {compactSchedule(dateText(joinDeparture),dateText(joinReturn))}
                    </Alert>
                    <Button fullWidth variant="outlined" disabled={busy} onClick={()=>movingTrip?closeAction():switchTripMode('assign')}>{movingTrip?tr('Keep current trip','Giữ chuyến hiện tại'):tr('Create separate trip','Tạo chuyến riêng')}</Button>
                    {(!futureReservationJoin&&(resourceAwaitingEnd(joinActive,target.anchor.vehicleId,'vehicleId',target.key)||resourceAwaitingEnd(joinActive,target.anchor.driverId,'driverId',target.key)))?<Alert severity="error">{uiText(resourceLockMessage)}</Alert>:(conflicts(joinActive,combinedWindow,target.anchor.vehicleId,'vehicleId',target.key,Date.now())||conflicts(joinActive,combinedWindow,target.anchor.driverId,'driverId',target.key,Date.now()))&&<Alert severity="error">{uiText("Car or driver is busy during the expanded trip time.")}</Alert>}
                  </Stack>}
              </Box>;
            })}
          </Stack>
        </Stack>}
        {existing.length>0&&!candidates.some(c=>c.fits)&&<Alert severity="warning">{tr('Select a trip to review conflicts or choose another time.','Chọn chuyến để xem xung đột hoặc chọn giờ khác.')}</Alert>}
        {form.targetBookingId&&!selectedCandidate&&<Alert severity="warning">{tr('The selected trip is no longer available. Choose another trip.','Chuyến đã chọn không còn phù hợp. Vui lòng chọn chuyến khác.')}</Alert>}

      </>}
      {['pending','unable','self-return'].includes(mode) && <><TextField size="small" label={uiText("Reason")} required multiline minRows={2} maxRows={4} value={form.reason} onChange={e=>patch('reason',e.target.value)}/>{mode==='pending' && <><CompanyDateField size="small" required type="datetime-local" label={uiText("Response deadline")} InputLabelProps={{shrink:true}} value={form.responseDeadline} onChange={e=>patch('responseDeadline',e.target.value)}/><CompanyDateField size="small" type="datetime-local" label={uiText("Proposed pickup (optional)")} InputLabelProps={{shrink:true}} value={form.proposedPickupAt} onChange={e=>patch('proposedPickupAt',e.target.value)}/><CompanyDateField size="small" type="datetime-local" label={uiText("Proposed return (optional)")} InputLabelProps={{shrink:true}} value={form.proposedReturnAt} onChange={e=>patch('proposedReturnAt',e.target.value)}/>{!validTimes && <Alert severity="error">{uiText("Enter both proposed times, with return later than pickup.")}</Alert>}</>}</>}
    </Stack>{wideBuilder&&<Stack spacing={1.2} sx={{minWidth:0}}>{selectedRequests}{resourceEditor}</Stack>}</Box>;
  const HistoryView=tab===4?CarHistoryTable:TripHistoryTable;
  return <Box className="desktop-workspace">
    <CarTitle title={uiText("Car Assignments")} action={<Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" sx={{pt:1.5}}>
      <TextField select size="small" label={tr('Sort by','Sắp xếp')} sx={{minWidth:185}} value={order}
        onChange={e=>{setOrder(e.target.value);setPage(0);}}>
        <MenuItem value="activity">{tr('Latest activity','Thao tác mới nhất')}</MenuItem>
        <MenuItem value="schedule">{tr('Latest pickup first','Lịch đi mới nhất')}</MenuItem>
        <MenuItem value="created">{tr('Newest requests first','Mới tạo')}</MenuItem>
      </TextField>
      {canCreateDispatchRequest(user)&&<Button size="small" variant="contained" onClick={()=>setSpecialOpen(true)} disabled={busy}>{tr("Special request","Đặt xe đặc biệt")}</Button>}
      {canReset&&<Button color="error" variant="outlined" size="small" startIcon={<DeleteSweepOutlined/>} disabled={busy||approval.busy||loading||refreshing||Boolean(actionModal||deleting||rescheduling||approvalDecision||endingKey||details)} onClick={()=>{setResetConfirm('');setResetError('');setResetOpen(true);}}>{uiText("Clear all test data")}</Button>}
      <ReloadButton loading={loading || refreshing || busy} onClick={()=>{refresh();loadResources();setHistoryRevision(n=>n+1);}}/>
    </Stack>}/>
    <Dialog open={resetOpen} onClose={closeReset} maxWidth="xs" fullWidth>
      <DialogTitle sx={{display:'flex',alignItems:'center',gap:1}}><DeleteSweepOutlined color="error"/>{uiText("Clear all test data")}</DialogTitle>
      <DialogContent dividers><Stack gap={2}>
        <Alert severity="error">{uiText("Permanently delete all bookings, trips, history and booking notifications/emails, including active test trips.")}</Alert>
        <Typography variant="body2">{uiText("Cars, drivers, locations, users and email settings are kept.")}</Typography>
        <TextField autoFocus fullWidth size="small" autoComplete="off" label={uiText("Type CLEAR ALL to confirm.")} InputLabelProps={{shrink:true}} value={resetConfirm} onChange={e=>setResetConfirm(e.target.value)} disabled={busy} />
        {resetError&&<Alert severity="error">{uiText(resetError)}</Alert>}
      </Stack></DialogContent>
      <DialogActions><Button disabled={busy} onClick={closeReset}>{uiText("Cancel")}</Button><Button variant="contained" color="error" startIcon={<DeleteSweepOutlined/>} disabled={busy||!canReset||resetConfirm!=='CLEAR ALL'} onClick={clearTestData}>{uiText(busy?"Clearing...":"Clear all test data")}</Button></DialogActions>
    </Dialog>
    <Message error={approval.error||error} success={success}/>
    <AdminMetrics items={[{label:"Ready to assign",value:(!loaded)?"—":outbound.length,icon:PendingActionsOutlined,tone:"#B46A14"},{label:"Assigned / active trips",value:(!loaded)?"—":trips.length,icon:DirectionsCarOutlined},{label:"Pending approval",value:(!loaded)?"—":approvalCount,icon:PeopleAltOutlined,tone:"#A86612"},{label:tr("Completed trips","Chuyến đã hoàn thành"),value:dispatch?.completedTrips??"—",icon:HistoryRounded,tone:"#5C6B7A"}]}/>
    {dispatch?.pendingJoins?.length>0&&<Box sx={{maxHeight:120,overflow:'auto'}}>
      {dispatch.pendingJoins.map(p=><Alert key={p.submissionId} severity="info" action={<Button disabled={busy} onClick={()=>setRecallMerge(p)}>{tr('Recall','Thu hồi')}</Button>}>
        <b>{tr('Merge awaiting approval','Ghép chuyến chờ duyệt')}</b> · {p.route.join(' → ')} · {dateText(p.departureAt)} · {p.members.map(m=>m.requester).join(', ')}
        {' — '}{tr('Original schedules still apply.','Vẫn áp dụng lịch cũ.')}
      </Alert>)}
    </Box>}
    <CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderRadius:'4px'}}>
      <Tabs value={tab} onChange={(_,v)=>{if(v===3)setHistoryScope("CLOSED");setTab(v);setSearch('');setPage(0);setExpandedTrip(null);if(!([0,5].includes(tab)&&[0,5].includes(v)))setSelected([]);closeAction();}} variant="scrollable" scrollButtons="auto" sx={{ borderBottom: '1px solid', borderColor:'divider', mb:.75 }}>
        <Tab value={4} label={`${uiText("Pending Approval")} (${approvalCount})`}/>
        <Tab value={0} icon={<PendingActionsOutlined/>} iconPosition="start" label={`${uiText("Ready to Assign")} (${outbound.length})`}/>
        <Tab value={1} icon={<DirectionsCarOutlined/>} iconPosition="start" label={`${uiText("Assigned Trips")} (${trips.length})`}/>
        <Tab value={6} label={tr("Trip progress","Tiến độ hành trình")}/>
        <Tab value={5} icon={<SwapHorizRounded/>} iconPosition="start" label={`${uiText("Waiting for Return")} (${waiting.length})`}/>
        <Tab value={3} icon={<HistoryRounded/>} iconPosition="start" label={tr('Trip history','Lịch sử chuyến')+' ('+closedEntries+')'}/>
      </Tabs>
      {loading && <LinearProgress sx={{ mb:1 }}/>}
      {(tab<2||tab===5) && <Stack className="compact-field-row" flexWrap="wrap" direction="row" alignItems="center" gap={1} sx={{mb:.75,flexShrink:0}}>
        <TextField size="small" placeholder={uiText("Search requester, destination or car")} value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} inputProps={{'aria-label':'Search requests'}} InputProps={{startAdornment:<InputAdornment position="start"><SearchRounded fontSize="small"/></InputAdornment>}} sx={{flex:'1 1 300px',maxWidth:440,minWidth:0}}/>
        {(tab===0||tab===5) && <>{tab===0&&<CompanyDateField size="small" type="date" label={uiText("Pickup date")} InputLabelProps={{shrink:true}} value={day} onChange={e=>{setDay(e.target.value);setPage(0);}} sx={{width:175,flexShrink:0}}/>}
          <TextField select size="small" label={uiText("Destination")} SelectProps={{renderValue:d=>d?<LocationDisplay value={d} compact/>:uiText("All destinations")}} value={destination} onChange={e=>{setDestination(e.target.value);setPage(0);}} sx={{minWidth:160,maxWidth:320,flex:1}}><MenuItem value="">{uiText("All destinations")}</MenuItem>{[...new Set(pending.map(b=>b.destination).filter(Boolean))].sort().map(d=><MenuItem key={d} value={d} sx={{whiteSpace:"normal"}}><LocationDisplay value={d} compact/></MenuItem>)}</TextField>
          {(search||day||destination)&&<Button size="small" onClick={()=>{setSearch('');setDay('');setDestination('');setPage(0);}}>{uiText("Clear filters")}</Button>}</>}
      </Stack>}
      {(tab===0||tab===5) && <Box sx={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:1,alignItems:'stretch',flex:1,minHeight:0}}>
        <Box className="desktop-workspace">
          <Stack direction="row" alignItems="center" gap={.5} sx={{mb:.5}}><Typography variant="subtitle2">{filteredPending.length} {uiText(filteredPending.length===1?"request":"requests")}</Typography><HelpIcon text={tr("Select outbound and waiting-return requests across both tabs. The selection is retained; confirm one compatible route and schedule.","Có thể chọn yêu cầu chiều đi và chờ xe về ở cả hai tab. Hệ thống giữ lựa chọn; xác nhận chung tuyến và lịch phù hợp.")}/><Box sx={{flex:1}}/>{picked.length>0&&<><Chip size="small" color="primary" variant="outlined" icon={<PeopleAltOutlined/>} label={`${picked.length} ${uiText(picked.length===1?'request':'requests')} · ${passengerCount(picked)} ${uiText('pax')}`}/><Button size="small" disabled={busy} onClick={()=>{setSelected([]);closeAction();}}>{tr('Clear selection','Bỏ chọn')}</Button></>}<Button size="small" variant="contained" startIcon={<DirectionsCarOutlined/>} disabled={busy||!picked.length} onClick={()=>open(picked,'assign')}>{tr('Create trip','Tạo chuyến xe')}{picked.length?` (${picked.length})`:''}</Button></Stack>
          <Box className="desktop-data-body">
            {!visiblePending.length?<EmptyTable headers={[uiText("Route"),tr("Requester","Người đặt"),uiText("Schedule"),uiText("Passengers"),uiText("Actions")]} loading={loading} message={pending.length?uiText("No matching requests"):tab===5?tr('No returns','Không có chuyến về'):uiText("No requests ready to assign")}/>:<Box sx={{display:'grid',rowGap:.5,columnGap:.5,gridTemplateColumns:{xs:'minmax(0,1fr)',md:'auto minmax(0,1fr) auto'}}}>{visiblePending.map(b=>{
              const peers=groupPeers(b,allPending);const suggestions=matchingTrips([b],trips,vehicles,drivers,active);const onward=continuationCandidates(b,trips,active,routeLocations);return <Box key={b.id} sx={{display:"grid",gridColumn:"1 / -1",gridTemplateColumns:"subgrid",alignItems:"center",rowGap:.25,px:.75,py:.4,border:'1px solid',borderColor:selected.includes(b.id)?'primary.main':'divider',bgcolor:selected.includes(b.id)?'#E7EFF4':'background.paper',borderRadius:'4px'}}><Stack direction="row" alignItems="center" gap={.5}><Checkbox size="small" sx={{p:.5}} disabled={busy||(!selected.includes(b.id)&&!sameGroupingRoute([...picked,b]))} checked={selected.includes(b.id)} onChange={e=>toggle(b.id,e.target.checked)} inputProps={{'aria-label':`${uiText("Select request from")} ${b.requesterName}`}}/>{tab===5&&<Chip size="small" label={tr('Awaiting vehicle','Chờ phân xe')}/>}</Stack><Box sx={{minWidth:0}}><RouteLine pickup={b.pickupLocation} destination={b.destination}/><Stack direction="row" alignItems="center" gap={.5} sx={{minWidth:0}}><Button size="small" onClick={()=>setDetails(b)} title={`${b.requesterName} · ${b.requesterEmail||''}`} sx={{p:0,minHeight:24,maxWidth:'45%',textAlign:'left',minWidth:0}}><Box component="span" sx={oneLine}>{b.requesterName}</Box></Button><Typography variant="caption" sx={{...oneLine,flex:1}} title={dateText(b.preferredReturnAt||b.pickupAt)}>{waitingForReturn(b)?(b.preferredReturnAt?tr('Requested return','Hẹn về')+' '+dateText(b.preferredReturnAt):uiText("Arrived")+' '+dateText(b.waitingSince)):dateText(b.pickupAt)}</Typography></Stack></Box><Stack direction="row" gap={.5} alignItems="center" justifyContent="flex-end" flexWrap="wrap"><Chip size="small" icon={<PeopleAltOutlined/>} label={`${b.passengers} ${uiText("pax")}`}/>{b.recurringScheduleId&&<Chip size="small" variant="outlined" icon={allowsSharedTrip(b)?<PeopleAltOutlined/>:<LockOutlined/>} label={uiText(allowsSharedTrip(b)?"Recurring shared":"Recurring private")}/>}{editRequestAction(b)}<RequestMenu disabled={busy} returnWaiting={isReturnLeg(b)&&Boolean(b.waitingSince)} returnPlanned={isReturnLeg(b)} canJoin={readyForScheduling(b)&&suggestions.length>0} onSelect={value=>value==='reschedule'?setRescheduling(b):open([b],value)}/><MoreActions items={[canCancelDispatchRequest(b,user)&&{label:uiText('Cancel request'),danger:true,disabled:busy,onClick:()=>cancelDispatchRequest(b)}]}/>{deleteAction(b)}</Stack>{b.scheduleAutoAssignmentFailure&&b.recurringScheduleId&&<Typography variant="caption" color="warning.main" display="block" sx={{gridColumn:"1 / -1",pl:3.5}}>{b.scheduleAutoAssignmentFailure}</Typography>}{(peers.length>0||suggestions.length>0||onward.length>0)&&<Stack direction="row" gap={.5} flexWrap="wrap" alignItems="center" sx={{gridColumn:"1 / -1",pl:3.5}}>{onward.length>0&&<Button size="small" startIcon={<LinkRounded/>} disabled={busy} onClick={()=>{setDialogError('');setContinuation({request:b,trips:onward});}}>{tr("Join running trip","Ghép chuyến đang chạy")} ({onward.length})</Button>}{suggestions.length>0&&<Button size="small" startIcon={<DirectionsCarOutlined fontSize="small"/>} disabled={busy} onClick={()=>{open([b],'join');openJoinPopup(suggestions[0].trip.anchor.id);}}>{uiText("Matching trips")} ({suggestions.length})</Button>}{peers.length>0&&<Button size="small" disabled={busy} startIcon={<PeopleAltOutlined fontSize="small"/>} onClick={()=>{const group=[b];for(const peer of peers)if(sameGroupingRoute([...group,peer]))group.push(peer);open(group,'assign');}}>{uiText("Group requests")} ({peers.length+1})</Button>}</Stack>}</Box>;})}</Box>}</Box>
          <TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={filteredPending.length} page={pendingPage.page} rowsPerPage={pageSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setPage(v)} onRowsPerPageChange={e=>{setPageSize(Number(e.target.value));setPage(0);}} showFirstButton showLastButton disabled={loading}/>
        </Box>
      </Box>}
      {tab===6 && <TripProgress drivers={drivers} vehicles={vehicles} revision={historyRevision} locations={routeLocations} locationError={locationError}/>}
      {tab===1 && <Box className="desktop-workspace">
        <TableContainer className="desktop-data-body" sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px'}}>
          <Table className="table-status-fixed" data-dispatch-trips="true" stickyHeader size="small" aria-label={uiText("Assigned trips")} sx={{minWidth:1370,tableLayout:'fixed','& .MuiTableCell-root':{px:1,py:.75,verticalAlign:'middle'}}}>
            <TableHead><TableRow><TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>{[[uiText("Route"), undefined],[tr('Reason / Purpose','Lý do / Mục đích'),165],[uiText("Schedule"),165],[uiText("Car / Driver"),195],[uiText("Passengers"),105],[uiText("Status"),190],[uiText("Actions"),235]].map(([label,width])=><TableCell key={label} className={label===uiText("Status")?"table-status-column":undefined} sx={{width}}>{label}</TableCell>)}</TableRow></TableHead>
            <TableBody>{!tripPage.rows.length&&<EmptyTableRow colSpan={8} loading={loading} message={uiText("No assigned trips")}/>}{tripPage.rows.map((t,index)=>{
              const b=t.anchor,v=vehicles.find(x=>x.id===b.vehicleId),notStarted=t.members.every(m=>m.status==='ASSIGNED'&&!m.startedAt),expanded=expandedTrip===t.key;
              const due=companyInstant(t.window.pickupAt)<=Date.now(), expired=companyInstant(t.window.returnAt)<=Date.now(), runningConflict=resourceBlocksStart(active,t);
              const onwardBlocked=notStarted&&t.members.some(m=>m.continuationOfTripId&&(m.runningJoinKind?!active.some(a=>tripKey(a)===m.continuationOfTripId&&a.status==='IN_PROGRESS'):active.some(a=>tripKey(a)===m.continuationOfTripId)));
              const phase=groupReturnPhase(t.members,returnPhases);
              const early=canOfferEarlyReturn(t,phase);
              const returnBlocked=onwardBlocked||Boolean(phase&&phase!=='due'&&!early);
              const mixedRoute=!sameTripRoute(t.members);
              const reviewPending=t.members.filter(m=>m.dispatchApprovalPending===true);
              const awaitingReview=reviewPending.length>0;
              const draft=awaitingReview&&reviewPending.every(m=>m.dispatchDraft===true);
              const dispatchAction=(action)=>perform(()=>carApi.patch(`/car-bookings/${b.id}/${action}`,{versions:Object.fromEntries(t.members.map(m=>[m.id,m.version??null]))}),action==='submit-dispatch'?tr('Trip submitted for approval','Đã gửi duyệt chuyến'):tr('Plan recalled to draft','Đã thu hồi về bản nháp'));
              const recurring=t.members.some(m=>m.recurringScheduleId);
              
              return <Fragment key={t.key}><TableRow hover>
                <TableCell className="table-row-number" align="center">{tripPage.page * pageSize + index + 1}</TableCell>
                <TableCell><Stack direction="row" alignItems="center" gap={.75}><Box sx={{minWidth:0,flex:1}}><TableRoute pickup={b.pickupLocation} destination={b.destination}/>{t.members.every(isReturnLeg)&&<Chip size="small" variant="outlined" color="primary" label={tr("Return leg","Chiều về")}/>}{recurring&&<Chip size="small" variant="outlined" label={tr("Recurring","Định kỳ")}/>}{b.continuationOfTripId&&<Chip size="small" variant="outlined" label={b.runningJoinKind?tr("Linked passenger leg","Chặng đón dọc tuyến"):tr("Onward leg","Chặng nối tiếp")}/>}{b.tripRoute?.length>2?<RouteStops label={tr("Route","Hành trình")} stops={b.tripRoute.map(s=>s.name)}/>:mixedRoute&&<Typography variant="caption" color="warning.main" display="block">{uiText("Mixed-route trip (legacy)")}</Typography>}<Button size="small" aria-expanded={expanded} endIcon={expanded?<ExpandLessRounded/>:<ExpandMoreRounded/>} sx={{minHeight:24,p:0,justifyContent:'flex-start'}} onClick={()=>setExpandedTrip(expanded?null:t.key)}>{t.members.length>1?uiText("Shared trip")+" · ":""}{t.members.length} {uiText(t.members.length===1?'request':'requests')} · {t.total}{" " + uiText("pax")}</Button></Box></Stack></TableCell>
                <TableCell><PurposeCell value={tripPurposes(t.members)}/></TableCell>
                <TableCell><Typography variant="body2" sx={oneLine} title={dateText(t.window.pickupAt)}>{dateText(t.window.pickupAt)}</Typography><Typography variant="caption" color="text.secondary" sx={oneLine} title={dateText(t.window.returnAt)}>{"" + uiText("to") + " "}{dateText(t.window.returnAt)}</Typography></TableCell>
                <TableCell><Stack direction="row" alignItems="center" gap={.75}><VehiclePhoto vehicle={v} booking={v?undefined:b} width={54} height={34}/><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={650} sx={oneLine} title={`${b.assignedVehiclePlate||'—'} · ${b.assignedVehicleName||'—'}`}>{b.assignedVehiclePlate||'—'} · {b.assignedVehicleName||'—'}</Typography><Typography variant="caption" color="text.secondary" sx={oneLine} title={b.assignedDriverName}>{b.assignedDriverName||'—'}</Typography></Box></Stack></TableCell>
                <TableCell><Capacity total={t.total} vehicle={v} compact/></TableCell>
                <TableCell className="table-status-column"><Stack spacing={.35} alignItems="flex-start" sx={{minWidth:0}}><CarStatus status={draft?'DISPATCH_DRAFT':awaitingReview?'PENDING_DISPATCH_APPROVAL':notStarted?'ASSIGNED':'IN_PROGRESS'}/>
                {notStarted&&!awaitingReview&&<Typography variant="caption" color={runningConflict?'warning.main':'text.secondary'}>{runningConflict?(early?tr('Vehicle or driver unavailable','Xe hoặc tài xế bận'):tr('Previous trip still running','Chuyến trước chưa kết thúc')):tr('Confirmed schedule','Đã xác nhận lịch')}</Typography>}
                {(()=>{
                  const notes=[
                    onwardBlocked&&[b.runningJoinKind?tr("Original trip ended — reassign","Chuyến gốc đã kết thúc — cần phân lại"):tr("Waiting for previous trip to end","Chờ chặng trước kết thúc"),'warning'],
                    notStarted&&runningConflict&&[early?tr('Check the schedule or reassign.','Kiểm tra lịch hoặc phân lại.'):uiText("Resource still in use"),'error'],
                    early&&!runningConflict&&[tr('Scheduled pickup','Giờ đón')+' '+dateText(t.window.pickupAt),'normal'],
                    notStarted&&returnBlocked&&!onwardBlocked&&[returnStatusLabel(phase),phase==='checkSchedule'?'error':'normal'],
                    notStarted&&expired&&!awaitingReview&&[tr("Planned time ended — confirm manually","Quá giờ dự kiến — cần xác nhận thủ công"),'warning'],
                    !notStarted&&expired&&[uiText("Return overdue"),'error'],
                    notStarted&&phase==='due'&&!expired&&!awaitingReview&&!runningConflict&&!returnBlocked&&[returnStatusLabel(phase),'normal'],
                    notStarted&&!phase&&due&&!expired&&!awaitingReview&&!b.continuationOfTripId&&[uiText("Awaiting automatic start"),'warning'],
                    recurring&&!awaitingReview&&[tr("Automatic start by schedule","Tự bắt đầu theo lịch"),'normal'],
                    t.members.some(m=>plannedReturns.has(m.id))&&[tr('Return booked · expand for details','Đã giữ xe về · mở chi tiết'),'normal'],
                    b.sameReturnResources===true&&!plannedReturns.has(b.id)&&[tr('Return vehicle suggested','Xe chiều về dự kiến'),'normal'],
                    !notStarted&&t.members.some(m=>m.startedAutomatically===true)&&[uiText("Automatically started"),'normal']
                  ].filter(Boolean);
                  if(!notes.length)return null;
                  const [note,tone]=notes[0],NoteIcon=tone==='normal'?ScheduleRounded:WarningAmberRounded;
                  return <Tooltip title={<Box>{notes.map(([text],i)=><Typography key={i} variant="caption" display="block">{text}</Typography>)}</Box>} enterTouchDelay={0}><Stack component="span" tabIndex={0} direction="row" gap={.4} alignItems="center" sx={{maxWidth:'100%',minWidth:0,color:tone==='normal'?'text.secondary':`${tone}.main`}}><NoteIcon sx={{fontSize:14,flexShrink:0}}/><Typography variant="caption" sx={{...oneLine}}>{note}</Typography></Stack></Tooltip>;
                })()}</Stack></TableCell>
                <TableCell>
                  <TableActions><TripTimelineAction booking={b} compact={notStarted||canEnd} disabled={busy} onSaved={()=>{setHistoryRevision(n=>n+1);void refresh();}}/>{awaitingReview?<>{draft?<><Button size="small" variant="contained" startIcon={<SendOutlined/>} disabled={busy} onClick={()=>prepareDispatchApproval(t)}>{tr('Submit for Approval','Gửi duyệt phương án')}</Button><MoreActions items={[{label:tr('Merge into another assigned trip','Ghép sang chuyến khác'),disabled:busy||!joinSourceAllowed(t.members,active),onClick:()=>open(t.members,'join')},!b.continuationOfTripId&&{label:uiText('Change car / driver'),disabled:busy,onClick:()=>open(t.members,'change')},!b.continuationOfTripId&&{label:uiText('Adjust time'),disabled:busy,onClick:()=>setRescheduling(b)},{label:tr('Return to assignment','Chuyển về chờ phân xe'),disabled:busy,onClick:()=>returnToAssignment(t.members,true)}]}/></>:<><Button size="small" variant="outlined" startIcon={<UndoOutlined/>} disabled={busy} onClick={()=>dispatchAction('recall-dispatch')}>{tr('Recall','Thu hồi')}</Button></>}</>:notStarted?<>{early&&runningConflict?
                      <Button size="small" variant="outlined" color="warning" disabled={busy} onClick={()=>open(t.members,'change')}>{tr('Change vehicle / driver','Đổi xe / tài xế')}</Button>:
                      <Button size="small" variant="outlined" startIcon={<PlayCircleOutline/>} sx={{whiteSpace:'nowrap',px:.75,minWidth:'max-content',flexShrink:0}} disabled={busy||runningConflict||returnBlocked||(!early&&t.members.some(m=>m.continuationOfTripId||isReturnLeg(m)||m.recurringScheduleId)&&!due)} onClick={()=>early?setEarlyTrip(t):tripAction(b,'start')}>{early?tr('Start return early','Bắt đầu chiều về sớm'):uiText("Start Trip")}</Button>}
                      <MoreActions items={[
                      canManageCars(user)&&{label:tr('Return to assignment','Chuyển về chờ phân xe'),disabled:busy,onClick:()=>returnToAssignment(t.members,true)},
                      !b.continuationOfTripId&&{label:uiText('Adjust time'),disabled:busy,onClick:()=>setRescheduling(b)},
                      {label:tr('Merge into another assigned trip','Ghép sang chuyến khác'),disabled:busy||!joinSourceAllowed(t.members,active),onClick:()=>open(t.members,'join')},
                      !b.continuationOfTripId&&{label:uiText('Change car / driver'),disabled:busy,onClick:()=>open(t.members,'change')}
                    ]}/></>:canEnd?<Button size="small" variant="contained" color="success" startIcon={<FlagOutlined/>} sx={{whiteSpace:'nowrap',minWidth:'max-content',flexShrink:0}} disabled={busy} onClick={()=>setEndingKey(t.key)}>{uiText("End Trip")}</Button>:<Typography variant="caption" color="text.secondary">{uiText("Awaiting Admin")}</Typography>}
                  </TableActions>
                </TableCell>
              </TableRow>{expanded&&<TableRow><TableCell colSpan={8} sx={{bgcolor:'action.hover'}}><Table size="small" aria-label={uiText("Trip requests")} sx={{tableLayout:'fixed','& .MuiTableCell-root':{py:.5}}}><TableHead><TableRow><TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell><TableCell sx={{width:160}}>{uiText("Requester")}</TableCell><TableCell>{uiText("Route")}</TableCell><TableCell sx={{width:155}}>{tr('Reason / Purpose','Lý do / Mục đích')}</TableCell><TableCell sx={{width:185}}>{uiText("Schedule")}</TableCell><TableCell sx={{width:155}}>{uiText("Passengers")}</TableCell></TableRow></TableHead><TableBody>{newestFirst(t.members,order).map((m,index)=><TableRow key={m.id}><TableCell className="table-row-number" align="center">{index + 1}</TableCell><TableCell><Button size="small" onClick={()=>setDetails(m)} sx={{p:0,textAlign:'left'}}>{m.requesterName}</Button></TableCell><TableCell sx={{overflowWrap:'break-word'}}><TableRoute pickup={m.pickupLocation} destination={m.destination}/></TableCell><TableCell><PurposeCell value={m.purpose}/></TableCell><TableCell>{dateText(m.pickupAt)} – {dateText(m.returnAt)}</TableCell><TableCell><Stack direction="row" alignItems="center" gap={.5} flexWrap="wrap">{m.passengers}<MoreActions items={[
                    notStarted&&!awaitingReview&&!m.continuationOfTripId&&{label:uiText('Adjust time'),disabled:busy,onClick:()=>setRescheduling(m)},
                    notStarted&&!awaitingReview&&canManageCars(user)&&{label:isReturnLeg(m)?tr('Reassign this return','Phân lại chiều về'):tr('Return to assignment','Chuyển về chờ phân xe'),disabled:busy,onClick:()=>returnToAssignment([m])},
                    notStarted&&canCancelDispatchRequest(m,user)&&{label:uiText('Cancel'),danger:true,disabled:busy,onClick:()=>cancelDispatchRequest(m)},
                    notStarted&&canDeleteRequest(m,user)&&{label:uiText('Delete request'),kind:'delete',danger:true,disabled:busy||Boolean(deleting)||approval.busy,onClick:()=>setDeleting(m)}
                  ]}/></Stack></TableCell></TableRow>)}</TableBody></Table>{newestFirst(t.members,order).map(returnPreview)}<PassengerList bookings={t.members} user={user} onRemove={openPassengerRemoval} disabled={busy}/></TableCell></TableRow>}</Fragment>;
            })}</TableBody>
          </Table>
        </TableContainer>
        <TablePagination labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={tripPage.count} page={tripPage.page} rowsPerPage={pageSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>{setPage(v);setExpandedTrip(null);}} onRowsPerPageChange={e=>{setPageSize(Number(e.target.value));setPage(0);setExpandedTrip(null);}} labelRowsPerPage={uiText("Trips per page")} showFirstButton showLastButton disabled={loading}/>
      </Box>}
      {(tab===3||tab===4) && <HistoryView order={order} initialStatus={historyScope} key={tab===4?"approval":historyScope} monitor={true} approvalOnly={tab===4} tripAction={correctionAction} vehicles={vehicles} drivers={drivers} refreshToken={historyRefresh} actions={b=><TableActions>{b.status!=='COMPLETED'&&<TripTimelineAction booking={b} compact disabled={busy} onSaved={()=>{setHistoryRevision(n=>n+1);void refresh();}}/>}{hasUnverifiedLocations(b)&&canEditCarRequest(b,user)&&b.status!=='PENDING_APPROVAL'&&<Button size="small" onClick={()=>setEditing(b)}>{tr("Verify locations","Xác minh địa điểm")}</Button>}{futureStatus.includes(b.status)&&<Tooltip title={uiText("Adjust time")}><IconButton size="small" aria-label={uiText("Adjust time")} disabled={busy} onClick={()=>setRescheduling(b)}><EditCalendarOutlined fontSize="small"/></IconButton></Tooltip>}{b.status==='PENDING_APPROVAL'?<ApprovalActions booking={b} user={user} disabled={busy||Boolean(approvalDecision)||approval.blocked(b)} onDecision={decideApproval}/>:tab===3&&readyForScheduling(b)&&rows.some(r=>r.id===b.id&&readyForScheduling(r))?<Button size="small" onClick={()=>{setTab(isReturnLeg(b)?5:0);setSearch('');setDay('');setDestination('');setPage(0);open([b],'assign');}}>{uiText("Assign")}</Button>:null}<MoreActions items={[
          canRemovePassenger(b,user)&&{label:tr("Manage passengers","Quản lý hành khách"),disabled:busy,onClick:()=>setDetails(b)},
          tab===3&&pendingStatus.includes(b.status)&&rows.some(r=>r.id===b.id&&pendingStatus.includes(r.status))&&{label:uiText("Revise time"),disabled:busy,onClick:()=>open([b],'pending')},
          tab===3&&pendingStatus.includes(b.status)&&rows.some(r=>r.id===b.id&&pendingStatus.includes(r.status))&&{label:uiText("Close"),disabled:busy,onClick:()=>open([b],'unable')},
          canCancelDispatchRequest(b,user)&&{label:uiText('Cancel request'),danger:true,disabled:busy,onClick:()=>cancelDispatchRequest(b)},
          canDeleteRequest(b,user)&&{label:uiText('Delete request'),kind:'delete',danger:true,disabled:busy||Boolean(deleting)||approval.busy,onClick:()=>setDeleting(b)}
        ]}/></TableActions>}/>}
    </CarPanel>

    {specialOpen&&canCreateDispatchRequest(user)&&<NewCarRequestPage special onClose={()=>setSpecialOpen(false)} onSubmitted={()=>{setSpecialOpen(false);setTab(0);setSuccess(tr("Special request created; select resources.","Đã tạo yêu cầu đặc biệt; hãy bố trí xe và tài xế."));void refresh();}}/>}
    {editing&&<NewCarRequestPage key={editing.id} editing={editing} onClose={()=>setEditing(null)} onSubmitted={requestEdited}/>}
    {deleting&&<DeleteRequestDialog booking={deleting} user={user} onClose={()=>setDeleting(null)} onCompleted={()=>{setDeleting(null);setDetails(null);setSelected([]);setSuccess("Request deleted successfully.");setHistoryRevision(n=>n+1);void refresh();}}/>}
    {rescheduling&&<RescheduleDialog booking={rescheduling} onClose={()=>setRescheduling(null)} onCompleted={()=>{setRescheduling(null);setDetails(null);setSuccess('Schedule updated successfully.');setHistoryRevision(n=>n+1);void refresh();}}/>}
    {approvalDecision&&<ApprovalDialog decision={approvalDecision} user={user} onClose={()=>setApprovalDecision(null)} onCompleted={approvalCompleted}/>}
    <ConfirmDialog open={Boolean(returnConfirmation)} title={returnConfirmation?.returnOnly?tr('Reassign return','Phân lại chiều về'):tr('Return to assignment','Chuyển về chờ phân xe')} message={returnConfirmation?.returnOnly?
      (returnConfirmation.wholeTrip?tr('Move all requests back to Waiting for Return and release the car and driver?','Đưa tất cả yêu cầu về “Chờ xe về” và giải phóng xe, tài xế?'):
      tr('Move this request back to Waiting for Return? Other passengers keep their trip.','Đưa yêu cầu này về “Chờ xe về” để phân lại? Các khách khác vẫn giữ chuyến.')):
      returnConfirmation?.wholeTrip?tr('Return all requests in this trip to awaiting assignment and release its car and driver? Approval will be retained.','Chuyển toàn bộ yêu cầu của chuyến này về chờ phân xe và thu hồi xe, tài xế? Phê duyệt hiện tại vẫn được giữ nguyên.'):tr('Return this request to awaiting assignment? Other passengers keep their trip.','Chuyển yêu cầu này về chờ phân xe? Các khách khác vẫn giữ chuyến.')} confirmText={returnConfirmation?.returnOnly?tr('Reassign return','Phân lại chiều về'):tr('Return to assignment','Chuyển về chờ phân xe')} confirmColor="primary" onClose={()=>setReturnConfirmation(null)} onConfirm={confirmReturnToAssignment}/>
    {correcting&&<CompletedCorrection key={correcting.id} booking={correcting} vehicles={vehicles} drivers={drivers} locations={routeLocations||[]} onClose={()=>setCorrecting(null)}
      onSaved={()=>{setCorrecting(null);setSuccess(tr('Correction saved.','Đã lưu điều chỉnh và lịch sử.'));setHistoryRevision(n=>n+1);refresh();}}/>}
    <EndTripDialog user={user} rows={rows} trip={canEnd?trips.find(t=>t.key===endingKey):null} onClose={()=>setEndingKey(null)} onCompleted={()=>{setEndingKey(null);setSuccess('Trip completed. Car and driver released.');setHistoryRevision(n=>n+1);refresh();loadResources();}}/>
    <Dialog open={Boolean(reviewerSelection)} onClose={()=>!busy&&setReviewerSelection(null)} fullWidth maxWidth="xs"><DialogTitle>{tr('Select dispatch manager','Chọn quản lý điều phối')}</DialogTitle><DialogContent>{error&&<Alert severity="error" sx={{mb:1}}>{uiText(error)}</Alert>}<TextField fullWidth select size="small" value={chosenReviewer} onChange={e=>setChosenReviewer(e.target.value)} label={tr('Dispatch manager','Quản lý điều phối')} sx={{mt:1}}>{reviewerSelection?.reviewers.map(r=><MenuItem key={r.id} value={r.id}>{r.name} · {r.email}</MenuItem>)}</TextField></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setReviewerSelection(null)}>{uiText('Cancel')}</Button><Button variant="contained" disabled={busy||!chosenReviewer} onClick={()=>sendDispatchPlan(reviewerSelection.id,reviewerSelection.versions,chosenReviewer)}>{tr('Submit for Approval','Gửi duyệt phương án')}</Button></DialogActions></Dialog>
    <Dialog open={inline} onClose={dismissBuilder} disableEscapeKeyDown={busy} fullWidth maxWidth={false} aria-labelledby="trip-builder-title" PaperProps={{sx:{width:{xs:'calc(100% - 16px)',md:'90vw'},maxWidth:1500,height:'90dvh',maxHeight:'90dvh',m:{xs:1,md:2},borderRadius:2,display:'flex',overflow:'hidden'}}}>
      <DialogTitle id="trip-builder-title" sx={{py:1.25,px:2,flexShrink:0}}><Stack direction="row" gap={1} alignItems="center" flexWrap="wrap"><DirectionsCarOutlined color="primary"/><Typography variant="h6" fontWeight={700}>{uiText('Trip builder')}</Typography><Chip size="small" icon={<LinkRounded/>} label={`${members.length} ${uiText(members.length===1?'request':'requests')}`}/><Chip size="small" icon={<PeopleAltOutlined/>} label={`${total} ${uiText('pax')}`}/><Box sx={{flex:1}}/><IconButton size="small" aria-label={uiText('Close')} onClick={dismissBuilder} disabled={busy}><CloseRounded/></IconButton></Stack><Stack direction="row" gap={1} sx={{mt:1}}><Button size="small" disabled={busy} variant={mode==='assign'?'contained':'outlined'} onClick={()=>mode!=='assign'&&switchTripMode('assign')}>{tr('New trip','Tạo chuyến mới')}</Button><Button size="small" disabled={busy} variant={mode==='join'?'contained':'outlined'} startIcon={<LinkRounded/>} onClick={()=>mode!=='join'&&switchTripMode('join',candidates.length===1?candidates[0].trip.anchor.id:'')}>{tr('Join assigned trip','Đi chung chuyến đã phân xe')} ({candidates.length+runningCandidates.length})</Button></Stack></DialogTitle>
      <DialogContent dividers sx={{flex:1,minHeight:0,overflowY:'auto',overscrollBehavior:'contain',px:2,py:1}}>{inline&&editor}</DialogContent>
      <DialogActions sx={{flexShrink:0,px:2,py:1.25}}><Button disabled={busy} onClick={dismissBuilder}>{tr('Back','Quay lại')}</Button><Button startIcon={<SendOutlined/>} variant="contained" disabled={busy||invalid} onClick={submit}>{busy?uiText('Saving…'):mode==='join'?tr('Review merge','Kiểm tra ghép chuyến'):!members.every(isReturnLeg)?tr('Save Draft','Lưu nháp'):uiText('Confirm & Notify')}</Button></DialogActions>
    </Dialog>
    <Dialog open={Boolean(actionModal)} onClose={()=>!busy&&closeAction()} fullWidth maxWidth={wideBuilder?"lg":"sm"}><DialogTitle fontWeight={650}><Stack direction="row" alignItems="center" gap={1}><ResourceIcon/>{uiText(({assign:'Create trip',join:'Add to existing trip',change:'Change car / driver',pending:'Set request to pending',unable:'Unable to assign','self-return':'Self-arranged return'})[mode])}</Stack></DialogTitle><DialogContent dividers>{actionModal&&editor}</DialogContent><DialogActions><Button disabled={busy} onClick={closeAction}>{uiText("Cancel")}</Button><Button variant="contained" disabled={busy||invalid} color={mode==='unable'?'error':'primary'} onClick={submit}>{busy?uiText("Saving…"):mode==='join'?tr('Review merge','Kiểm tra ghép chuyến'):mode==='change'?uiText("Save changes"):mode==='assign'&&!members.every(isReturnLeg)?tr('Save Draft','Lưu nháp'):uiText("Confirm & Notify")}</Button></DialogActions></Dialog>
    <Dialog open={Boolean(details)} onClose={()=>setDetails(null)} fullWidth maxWidth="md"><DialogTitle>{uiText("Request details")}</DialogTitle><DialogContent dividers>{details&&<>{hasUnverifiedLocations(details)&&<Alert severity="warning" sx={{mb:1}}>{tr("Admin must verify the noted locations before dispatch.","Admin phải xác minh địa điểm ghi chú trước khi phân xe.")}{(details.waypoints||[]).filter(x=>x.id?.startsWith("__other__:")).map(x=><Typography key={x.id} variant="body2">{x.name}</Typography>)}</Alert>}<CompactRoute pickup={details.pickupLocation} destination={details.destination} status={<CarStatus status={requestDisplayStatus(details,Date.now(),true)}/>}/>{details.vehicleId&&<Stack direction="row" alignItems="center" gap={1} sx={{mb:1}}><VehiclePhoto booking={details} width={100} height={60}/><Typography variant="body2">{details.assignedVehicleName}</Typography></Stack>}<DetailGrid columns={3} fields={[["Requester",details.requesterName],["Department",details.department],["Manager",details.managerApprovalExempt?uiText("Not required"):details.managerEmail],["Trip type",uiText(journeyTypeLabel(details))],["Trip leg",journeyTypeLabel(details)==='Round Trip'?uiText(journeyLegLabel(details)):null],["Requested pickup",dateText(details.requestedPickupAt||showPickup(details))],["Preferred return pickup (optional)",dateText(details.preferredReturnAt)],["Pickup",dateText(showPickup(details))],["Estimated arrival",dateText(showArrival(details))],["Passengers",details.passengers],["Car",details.assignedVehiclePlate],["Driver",details.assignedDriverName],[details.startedAutomatically===true?"System start":"Actual start",details.startedAt&&dateText(details.startedAt)],["Actual completion",details.completedAt&&dateText(details.completedAt)],["Recorded at",details.completionRecordedAt&&dateText(details.completionRecordedAt)],["Purpose",details.purpose,true],["Completion note",details.completionNote,true],["Pending reason",details.pendingReason,true],["Assignment note",details.assignmentNote,true],["Reason for deletion",details.adminDeleteReason,true],["Deleted at",details.adminDeletedAt&&dateText(details.adminDeletedAt)]]}/>{returnPreview(details)}<PassengerList bookings={[details]} user={user} onRemove={openPassengerRemoval} disabled={busy}/></>}</DialogContent><DialogActions sx={{flexWrap:"wrap"}}>{details&&details.status==='PENDING_APPROVAL'&&<ApprovalActions booking={details} user={user} disabled={busy||Boolean(approvalDecision)||approval.blocked(details)} onDecision={decideApproval}/>}{details&&readyForScheduling(details)&&rows.some(r=>r.id===details.id&&readyForScheduling(r))&&<Button variant="contained" disabled={busy} onClick={()=>{const b=rows.find(r=>r.id===details.id&&readyForScheduling(r));if(!b)return;setDetails(null);setTab(isReturnLeg(b)?5:0);setSearch('');setDay('');setDestination('');setPage(0);open([b],'assign');}}>{uiText("Assign")}</Button>}{details&&canEditCarRequest(details,user)&&<Button startIcon={<EditOutlined/>} onClick={()=>{setEditing(details);setDetails(null);}}>{hasUnverifiedLocations(details)?tr("Verify locations","Xác minh địa điểm"):uiText("Edit request")}</Button>}{details&&!details.continuationOfTripId&&futureStatus.includes(details.status)&&<Button startIcon={<EditCalendarOutlined/>} onClick={()=>{setRescheduling(details);setDetails(null);}}>{uiText("Adjust time")}</Button>}{details&&<DeleteRequestAction booking={details} user={user} onDelete={b=>{setDetails(null);setDeleting(b);}}/>}{details&&<TripTimelineAction booking={details} onSaved={()=>{setHistoryRevision(n=>n+1);void refresh();}}/>}{details&&<HistoryButton bookingId={details.id}/>}<Button onClick={()=>setDetails(null)}>{uiText("Close")}</Button></DialogActions></Dialog>
    {recallMerge&&<ConfirmDialog open title={tr('Recall merge proposal?','Thu hồi đề xuất ghép chuyến?')}
      message={tr('Existing trips will keep their schedules.','Các chuyến hiện tại vẫn giữ nguyên lịch.')}
      onClose={()=>setRecallMerge(null)} confirmText={tr('Recall','Thu hồi')} onConfirm={async()=>{
        const id=recallMerge.submissionId;
        await perform(()=>carApi.patch('/car-bookings/join-proposals/'+encodeURIComponent(id)+'/recall'),tr('Proposal recalled.','Đã thu hồi đề xuất ghép.'));
        setRecallMerge(null);
      }}/>}
    {joinCheck&&<Dialog open fullWidth maxWidth="xs" onClose={()=>!busy&&setJoinCheck(null)}>
      <DialogTitle>{tr('Review shared trip','Kiểm tra phương án ghép')}</DialogTitle>
      <DialogContent dividers><Stack spacing={1.5}>
        <Alert severity={joinCheck.requiresReview?'warning':'success'}>
          <b>{joinCheck.requiresReview?tr('Approval required','Cần duyệt lại'):tr('No new approval required','Không cần duyệt lại')}</b>
          <Typography variant="body2">{joinReasonText(joinCheck.reason,tr)}</Typography>
        </Alert>
        <Typography fontWeight={700}>{joinCheck.route.join(' → ')}</Typography>
        <Typography>{joinCheck.vehicle} · {joinCheck.driver}</Typography>
        <Typography>{tr('Added requests','Yêu cầu ghép thêm')} · {joinCheck.names.join(', ')}</Typography>
        <Typography>{dateText(joinCheck.payload.departureAt)} – {dateText(joinCheck.payload.returnAt)}</Typography>
        {joinCheck.separateProposal&&<>
          <Typography variant="body2">{tr('Current bookings stay unchanged until approval. A started or changed trip invalidates this proposal.',
            'Lịch cũ vẫn có hiệu lực trong lúc chờ duyệt. Nếu chuyến đã khởi hành hoặc có thay đổi, đề xuất sẽ hết hiệu lực.')}</Typography>
          {joinCheck.reviewers.length?<TextField select required size="small" label={tr('Approver','Người duyệt')} value={joinCheck.reviewerId}
            onChange={e=>setJoinCheck({...joinCheck,reviewerId:e.target.value})}>
            {joinCheck.reviewers.map(r=><MenuItem key={r.id} value={r.id}>{r.name} · {r.email}</MenuItem>)}
          </TextField>:<Alert severity="error">{tr('No eligible approver.','Chưa có người duyệt đủ điều kiện.')}</Alert>}
        </>}
      </Stack></DialogContent>
      <DialogActions><Button disabled={busy} onClick={()=>setJoinCheck(null)}>{tr('Back','Quay lại')}</Button>
        <Button variant="contained" disabled={busy||(joinCheck.separateProposal&&!joinCheck.reviewerId)} onClick={commitMerge}>
          {joinCheck.separateProposal?tr('Submit proposal','Gửi duyệt đề xuất'):joinCheck.requiresReview?tr('Save draft','Lưu nháp'):tr('Confirm merge','Xác nhận ghép chuyến')}
        </Button>
      </DialogActions>
    </Dialog>}
    {earlyTrip&&<ConfirmDialog open title={tr('Start the return trip early?','Bắt đầu chiều về sớm hơn lịch hẹn?')}
      content={<Stack spacing={1}>
        <Typography fontWeight={700}>{earlyTrip.anchor.pickupLocation} → {earlyTrip.anchor.destination}</Typography>
        <Typography>{tr('Scheduled pickup','Giờ đón dự kiến')} · {dateText(earlyTrip.window.pickupAt)}</Typography>
        <Typography>{earlyTrip.anchor.assignedVehiclePlate||earlyTrip.anchor.vehicleId} · {earlyTrip.anchor.assignedDriverName||earlyTrip.anchor.driverId}</Typography>
        <Typography>{tr('Passengers','Hành khách')} · {earlyTrip.total}</Typography>
        <Typography>{tr('Confirm the driver and all passengers are ready. The current time will be recorded as departure.',
          'Chỉ xác nhận khi tài xế và tất cả hành khách đã sẵn sàng. Hệ thống sẽ ghi giờ hiện tại làm giờ khởi hành thực tế.')}</Typography>
      </Stack>}
      confirmColor="primary" confirmText={tr('Start now','Bắt đầu ngay')} onClose={()=>setEarlyTrip(null)}
      onConfirm={async()=>{
        const t=earlyTrip;
        await perform(()=>carApi.patch(`/car-bookings/${encodeURIComponent(t.anchor.id)}/start`,earlyReturnPayload(t)),'Trip started.');
        setEarlyTrip(null);
      }}/>}
    <ConfirmDialog open={Boolean(pickupConfirmation)} title={tr('Confirm actual pickup','Xác nhận đã đón khách')} message={tr('Confirm the driver has picked up these passengers at the requested stop. Do not confirm if the vehicle has already passed the stop.','Xác nhận tài xế đã đón đúng hành khách tại điểm đón. Không xác nhận nếu xe đã đi qua mà chưa đón khách.')} confirmColor="primary" confirmText={tr('Start Trip','Bắt đầu chặng')} onClose={()=>setPickupConfirmation(null)} onConfirm={async()=>{const b=pickupConfirmation;if(!b)return;await perform(()=>carApi.patch(`/car-bookings/${b.id}/start?pickupConfirmed=true${b.version!=null?'&version='+encodeURIComponent(b.version):''}`),'Trip started.');setPickupConfirmation(null);}}/>
    {continuation&&<ContinuationDialog request={continuation.request} candidates={continuation.trips} active={active} rows={rows} vehicles={vehicles} drivers={drivers} busy={busy} error={dialogError} onClose={()=>{setContinuation(null);setDialogError('');}} onConfirm={async (trip,pickupAt,returnAt,pickupPosition)=>{if(submitLock.current)return;submitLock.current=true;setBusy(true);setDialogError('');try{const result=await carApi.patch(`/car-bookings/${encodeURIComponent(continuation.request.id)}/join-trip`,{targetBookingId:trip.anchor.id,bookingIds:[continuation.request.id],departureAt:toLocalInput(pickupAt,true),returnAt:toLocalInput(returnAt,true),routeReviewed:true,scheduleChangeConfirmed:true,pickupPosition,preserveTargetWindow:false,versions:dispatchVersions([...trip.members,continuation.request])});setContinuation(null);setSelected([]);setSuccess(result?.dispatchDraft||result?.dispatchApprovalPending?tr('Linked leg draft saved. Submit for approval.','Đã lưu nháp chặng ghép. Hãy gửi duyệt.'):tr('Linked leg assigned. Approval reused.','Đã phân xe chặng ghép, giữ nguyên phê duyệt.'));closeAction();await refresh();}catch(e){setDialogError(e.message);void refresh();}finally{submitLock.current=false;setBusy(false);}}}/>}
    {popupCandidate&&!joinPassengerReview&&<JoinScheduleDialog key={joinConfirmationKey(members,popupCandidate.trip)} members={members} candidate={popupCandidate} active={active} drivers={drivers} busy={busy} onClose={()=>setJoinPopup(null)} onReviewPassengers={()=>setJoinPassengerReview(true)} onSeparate={(pickup,arrival)=>{setJoinPopup(null);setMode('assign');setForm({...defaultForm(),departureAt:pickup,confirmedReturnAt:arrival});}} onConfirm={({pickupAt,returnAt})=>{const t=popupCandidate.trip;setForm(f=>({...f,targetBookingId:t.anchor.id,routeReviewed:false,routeStopKeys:null,joinReviewedKey:joinConfirmationKey(members,t),joinPickupAt:pickupAt,joinReturnAt:returnAt,joinVersions:dispatchVersions([...t.members,...members])}));setJoinPopup(null);setDialogError('');}}/>}
    {popupCandidate&&joinPassengerReview&&<Dialog open fullWidth maxWidth="md" onClose={()=>!busy&&setJoinPassengerReview(false)}><DialogTitle>{tr('Review duplicate passengers','Kiểm tra hành khách trùng')}</DialogTitle><DialogContent dividers><Alert severity="warning">{tr('Confirm which request the passenger should remain in. Remove a duplicate only after confirmation. Single-passenger requests must be handled separately.','Xác nhận hành khách giữ ở yêu cầu nào. Chỉ xóa khách trùng khi đã xác nhận; yêu cầu chỉ có một khách phải xử lý riêng.')}</Alert><Typography sx={{mt:1}} fontWeight={700}>{tr('1. Existing trip','1. Chuyến đã phân xe')}</Typography><PassengerList bookings={popupCandidate.trip.members} user={user} onRemove={openPassengerRemoval} disabled={busy}/><Typography sx={{mt:2}} fontWeight={700}>{tr('2. Incoming request','2. Yêu cầu mới')}</Typography><PassengerList bookings={members} user={user} onRemove={openPassengerRemoval} disabled={busy}/></DialogContent><DialogActions><Button onClick={()=>setJoinPassengerReview(false)} disabled={busy}>{tr('Back to time selection','Quay lại chọn giờ')}</Button></DialogActions></Dialog>}
    <Dialog open={Boolean(passengerRemoval)} onClose={()=>!busy&&setPassengerRemoval(null)} fullWidth maxWidth="xs">
      <DialogTitle>{tr('Remove passenger','Xóa hành khách')}</DialogTitle>
      <DialogContent dividers><Stack spacing={2}>
        <Typography>{tr('Remove','Xóa')} <strong>{passengerRemoval?.booking.passengerDetails?.[passengerRemoval.index]?.fullName}</strong>?</Typography>
        <Typography variant="body2" color="text.secondary">{tr('One seat will be released. Approval, vehicle and driver remain unchanged. Removing from the outbound leg also updates an existing unstarted return leg.','Giải phóng một ghế, giữ nguyên phê duyệt, xe và tài xế. Xóa ở lượt đi cũng cập nhật lượt về đã tạo nhưng chưa bắt đầu.')}</Typography>
        <TextField autoFocus required fullWidth multiline minRows={2} label={tr('Reason','Lý do')} value={removalReason} onChange={e=>setRemovalReason(e.target.value)} inputProps={{maxLength:500}} disabled={busy}/>
        {removalError&&<Alert severity="error">{uiText(removalError)}</Alert>}
      </Stack></DialogContent>
      <DialogActions><Button disabled={busy} onClick={()=>setPassengerRemoval(null)}>{uiText('Cancel')}</Button><Button color="error" variant="contained" disabled={busy||!removalReason.trim()||!passengerRemoval} onClick={confirmPassengerRemoval}>{tr('Remove passenger','Xóa hành khách')}</Button></DialogActions>
    </Dialog>
    <ConfirmDialog
      open={Boolean(confirmAction)}
      title={confirmAction?.title}
      message={confirmAction?.message}
      confirmText={confirmAction?.confirmText}
      confirmColor={confirmAction?.confirmColor || 'error'}
      onClose={() => setConfirmAction(null)}
      onConfirm={async () => { const fn = confirmAction?.run; setConfirmAction(null); if (fn) await fn(); }}
    />
  </Box>;
}
