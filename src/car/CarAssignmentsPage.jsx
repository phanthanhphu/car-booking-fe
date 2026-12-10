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
import CarHistoryTable from './CarHistoryTable';
import {canAssign, requestDisplayStatus, waitingForReturn, isReturnLeg, journeyLegLabel, journeyTypeLabel, showPickup, showArrival} from './carTripUtils';
import { AdminMetrics, ResourceIcon } from './CarAdminVisual';
import { Avatar, InputAdornment, IconButton, Tooltip } from '@mui/material';
import { PendingActionsOutlined, DirectionsCarOutlined, PeopleAltOutlined, HistoryRounded, SearchRounded, SwapHorizRounded, ExpandMoreRounded, ExpandLessRounded, MoreHorizRounded, EventSeatOutlined, PersonOutlineRounded, MyLocationOutlined, LocationOnOutlined, ArrowForwardRounded, ScheduleRounded, CloseRounded, InfoOutlined, LinkRounded, LockOutlined, CheckCircleOutlineRounded, RadioButtonUnchecked, RadioButtonChecked, SendOutlined } from '@mui/icons-material';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useStableLoad } from './useStableLoad';
import { Alert, Box, Button, ButtonBase, Checkbox, FormControlLabel, Chip, Dialog, DialogActions, Divider, DialogContent, DialogTitle, LinearProgress, Menu, MenuItem, Stack, Tab, Tabs, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination, TextField, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { CarPanel, CarTitle, CarStatus, CarEmpty, carApi, Message, ReloadButton, useCarLoad, toLocalInput, dateText, futureStatus } from './CarShared';
import { HistoryButton } from './CarBookingTable';
import { tripKey, compatible, sameTripRoute, groupTrips, passengerCount, capacityError, conflicts, resourceAvailability, resourceAwaitingEnd, resourceBlocksStart, tripWindow, confirmedAssignmentWindow, confirmedScheduleErrors, suggestedAssignmentReturn, sameGroupingRoute, sameGroupingDay, groupPeers, matchingTrips, joinWindow, assignmentDayAllowed, joinDayAllowed, defaultJoinArrival, groupingDay, allowsSharedTrip, protectedGroupWindow, sharedGroupAllowed, joinConfirmationKey, joinSourceAllowed } from './carTripUtils';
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
const defaultForm = () => ({ vehicleId: '', driverId: '', targetBookingId: '', note: '', departureAt: null, confirmedReturnAt: null, routeReviewed: false, joinReviewedKey: '', reason: '', responseDeadline: toLocalInput(Date.now() + 24 * 3600000), proposedPickupAt: '', proposedReturnAt: '' });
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
    {error && <Typography color="error.main" variant="caption" sx={{display:'block',mt:.4}}>{uiText(error)}</Typography>}
  </Box>;
}
function HelpIcon({text}) {return <Tooltip title={uiText(text)} enterTouchDelay={0}><IconButton size="small" aria-label={uiText(text)} sx={{p:.4,color:'text.secondary'}}><InfoOutlined fontSize="small"/></IconButton></Tooltip>}
function ResourceState({reason}) {const join=reason==='Add to Trip', warning=reason==='Busy now — future reservation only', blocked=Boolean(reason&&!join&&!warning);return <Chip size="small" icon={join?<LinkRounded/>:blocked?<LockOutlined/>:warning?<ScheduleRounded/>:<CheckCircleOutlineRounded/>} label={uiText(reason||'Available')} sx={{flexShrink:0,height:24,fontSize:11,bgcolor:blocked?'#FDECEC':warning?'#FFF3E2':'#EAF8F2',color:blocked?'#B42318':warning?'#925509':'#0D805D','& .MuiChip-icon':{color:'inherit',fontSize:15}}}/>}

function DriverAvatar({name}) {return <Avatar sx={{width:32,height:32,bgcolor:'#E7EFF4',color:'#2E5B7A',fontSize:12,fontWeight:650}}>{String(name||'').trim().split(/\s+/).filter(Boolean).slice(-2).map(x=>x[0].toUpperCase()).join('')||<PersonOutlineRounded fontSize="small"/>}</Avatar>}
function RouteLine({pickup,destination}) {return <Stack direction="row" alignItems="center" gap={.5} sx={{minWidth:0}}><MyLocationOutlined sx={{fontSize:16,color:'primary.main',flexShrink:0}}/><Typography variant="body2" fontWeight={650} sx={{minWidth:0,overflowWrap:'anywhere'}}>{pickup}</Typography><ArrowForwardRounded sx={{fontSize:15,color:'text.secondary',flexShrink:0}}/><LocationOnOutlined sx={{fontSize:17,color:'success.main',flexShrink:0}}/><Typography variant="body2" fontWeight={650} sx={{minWidth:0,overflowWrap:'anywhere'}}>{destination}</Typography></Stack>}
function RequestMenu({disabled,canJoin,onSelect,returnWaiting=false,returnPlanned=false}) {
  const [anchor,setAnchor]=useState(null);
  const close=()=>setAnchor(null);
  const choose=value=>{close();onSelect(value);};
  return <><Tooltip title={uiText("Actions")}><span><IconButton size="small" aria-label={uiText("Actions")} aria-haspopup="menu" aria-expanded={Boolean(anchor)} disabled={disabled} onClick={e=>setAnchor(e.currentTarget)}><MoreHorizRounded/></IconButton></span></Tooltip><Menu anchorEl={anchor} open={Boolean(anchor)} onClose={close} MenuListProps={{'aria-label':uiText("Actions")}}><MenuItem onClick={()=>choose('reschedule')}><EditCalendarOutlined fontSize="small" sx={{mr:1}}/>{uiText("Adjust time")}</MenuItem><MenuItem disabled={!canJoin} onClick={()=>choose('join')}><LinkRounded fontSize="small" sx={{mr:1}}/>{uiText("Add to existing trip")}</MenuItem>{returnWaiting?<MenuItem onClick={()=>choose('self-return')}>{uiText("Self-arranged return")}</MenuItem>:returnPlanned?null:<><MenuItem onClick={()=>choose('pending')}>{uiText("Set pending")}</MenuItem><MenuItem onClick={()=>choose('unable')}>{uiText("Unable to assign")}</MenuItem></>}</Menu></>;
}
const oneLine = {display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0};
export default function CarAssignmentsPage() {
  useLanguage();

  const {user}=useAuth();
  const canEnd=canEndCarTrip(user);
  const {refreshNotifications}=useAppData();
  const [resetOpen,setResetOpen]=useState(false);
  const [resetConfirm,setResetConfirm]=useState('');
  const [resetError,setResetError]=useState('');
  const [rescheduling,setRescheduling]=useState(null);
  const [deleting,setDeleting]=useState(null);
  const deleteAction=b=><DeleteRequestAction booking={b} user={user} disabled={Boolean(deleting)||approval.busy} onDelete={setDeleting}/>;
  const [approvalDecision,setApprovalDecision]=useState(null);
  const { rows: dispatch, loading, loaded, refreshing, error, setError, refresh } = useCarLoad('/car-bookings/admin/dispatch', {tick:true});
  const [historyRevision,setHistoryRevision]=useState(0);
  const historyRefresh=useMemo(()=>({dispatch,historyRevision}),[dispatch,historyRevision]);
  const rows = useMemo(()=> (dispatch?.rows || EMPTY_ROWS).map(b=>b.recurringScheduleId?{...b,allowSharedTrip:dispatch?.sharedSchedulePermissions?.[b.recurringScheduleId]===true}:b),[dispatch]);
  const closedCount = dispatch?.closedCount ?? 0;
  const {data:resources,loaded:resourcesReady,error:resourceError,refresh:loadResources}=useStableLoad('assignment-resources',async()=>{const [vehicles,drivers]=await Promise.all([carApi.get('/car-resources/vehicles'),carApi.get('/car-resources/drivers')]);return {vehicles,drivers};});
  const vehicles=resources?.vehicles||EMPTY_ROWS, drivers=resources?.drivers||EMPTY_ROWS;
  useEffect(()=>{if(resourceError)setError(resourceError);},[resourceError,setError]);
  const [tab, setTab] = useState(0), [search, setSearch] = useState(''), [selected, setSelected] = useState([]);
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
  const allPending = rows.filter(readyForScheduling);
  const waiting=allPending.filter(waitingForReturn);
  const outbound=allPending.filter(b=>!waitingForReturn(b)).sort((a,b)=>companyInstant(a.pickupAt)-companyInstant(b.pickupAt));
  const pending=tab===5?waiting:outbound;
  const approvalCount = dispatch?.pendingApprovalCount ?? 0;
  const active = rows.filter(b => activeStatus.includes(b.status));
  const trips = groupTrips(active);
  const picked = pending.filter(b => selected.includes(b.id));
  const query = search.trim().toLowerCase();
  const matches = b => !query || [b.requesterName, b.requesterEmail, b.destination, b.pickupLocation, b.department, b.assignedVehiclePlate].filter(Boolean).join(' ').toLowerCase().includes(query);
  const filteredPending=pending.filter(b=>matches(b)&&(tab===5||!day||(b.pickupAt&&toLocalInput(b.pickupAt).slice(0,10)===day))&&(!destination||b.destination===destination));
  const pendingPage = paginate(filteredPending, page, pageSize);
  const visiblePending = pendingPage.rows;
  const filteredTrips = trips.filter(t=>t.members.some(matches));
  const tripPage = paginate(filteredTrips, page, pageSize);
  const inline=(tab===0||tab===5)&&!actionModal;
  const modal=actionModal||(inline&&picked.length?picked.map(b=>b.id):null);
  const activeVehicles = vehicles.filter(v => v.active), activeDrivers = drivers.filter(d => d.active);
  const linkedId = params.get('booking');
  const linkedTab=params.get("tab");
  useEffect(()=>{if(linkedId)return;if(linkedTab==="return")setTab(5);if(linkedTab==="approval")setTab(4);if(linkedTab==="all")setTab(3);if(linkedTab==="assigned")setTab(1);if(linkedTab){setParams(prev=>{const next=new URLSearchParams(prev);next.delete("tab");return next;},{replace:true});}},[linkedTab,linkedId,setParams]);
  useEffect(() => { if (!linkedId || loading) return; let live=true;
    const reveal=b=>{if(!live)return;setTab(activeStatus.includes(b.status)?1:closedStatus.includes(b.status)?2:b.status==='PENDING_APPROVAL'?4:readyForScheduling(b)?(waitingForReturn(b)?5:0):3);setPage(0);setDetails(b);setParams(prev=>{const next=new URLSearchParams(prev);next.delete('booking');next.delete('tab');return next;},{replace:true});};
    carApi.get(`/car-bookings/${encodeURIComponent(linkedId)}`).then(reveal).catch(e=>{if(live){setError(e.message);setParams(prev=>{const next=new URLSearchParams(prev);if(next.get("booking")===linkedId){next.delete("booking");next.delete("tab");}return next;},{replace:true});}});
    return ()=>{live=false;}; }, [linkedId,loading,setParams,setError]);
  const patch = (key,value) => { setForm(f=>({...f,[key]:value,...(key==='targetBookingId'?{routeReviewed:false,joinReviewedKey:'',departureAt:null,confirmedReturnAt:null}:{})})); setDialogError(''); };
  function open(items,m) { if(m==='assign'){setSelected(items.map(b=>b.id));setModal(null);}else setModal(items.map(b=>b.id)); setMode(m); setForm(m==='change'?{...defaultForm(),vehicleId:items[0].vehicleId||'',driverId:items[0].driverId||''}:defaultForm()); setDialogError(''); }
  function closeAction(){setModal(null);setMode('assign');setForm(defaultForm());setDialogError('');}
  function toggle(id,checked){if(!checked&&selected.length===1)closeAction();setSelected(old=>{if(!checked)return old.filter(x=>x!==id);const next=[...new Set([...old,id])];return sameGroupingRoute(pending.filter(b=>next.includes(b.id)))?next:old;});setForm(f=>({...f,routeReviewed:false,joinReviewedKey:'',...(!selected.length||(!checked&&selected.length===1)?{departureAt:null,confirmedReturnAt:null}:{})}));setDialogError('');}
  const members = (modal || []).map(id => rows.find(b=>b.id===id)).filter(Boolean);
  const anchor = members[0], total = passengerCount(members);
  const requestedWindow = tripWindow(members);
  const fixedPickup=members.find(b=>groupingDay(b));
  const fixedGroup=protectedGroupWindow(members);
  const departureAt = fixedGroup?toLocalInput(fixedGroup.pickupAt):form.departureAt ?? (fixedPickup ? toLocalInput(showPickup(fixedPickup)||fixedPickup.pickupAt) : requestedWindow?.pickupAt ? toLocalInput(Math.max(...members.map(b=>companyInstant(b.waitingSince||b.pickupAt)),Date.now()+15*60000)) : '');
  const confirmedReturnAt = fixedGroup?toLocalInput(fixedGroup.returnAt):form.confirmedReturnAt ?? suggestedAssignmentReturn(members,departureAt);
  const scheduleErrors=confirmedScheduleErrors(departureAt,confirmedReturnAt);
  const tripRange = mode==='assign' ? confirmedAssignmentWindow(members,departureAt,confirmedReturnAt) : requestedWindow;
  const target = trips.find(t=>t.members.some(b=>b.id===form.targetBookingId));
  const targetVehicle = vehicles.find(v=>v.id===target?.anchor.vehicleId);
  const vehicle = vehicles.find(v=>v.id===form.vehicleId);
  const driver = drivers.find(d=>d.id===form.driverId);
  const candidates=matchingTrips(members,trips,vehicles,drivers,active);
  const existing=mode==='join'?candidates.map(c=>c.trip):[];
  const selectedCandidate=candidates.find(c=>c.trip===target);
  const joinReviewKey=joinConfirmationKey(members,target);
  const movingTrip=members.some(b=>b.status==='ASSIGNED');
  const joinActive=active.filter(b=>!members.some(m=>m.id===b.id));
  const joinTimeChanged=Boolean(joinReviewKey&&joinRequiresTimeReview(members,target));
  // Same schedule: the final Confirm shared trip click suffices. Changed schedule: explicit acceptance first.
  const recurringConfirmed=Boolean(joinReviewKey&&(!joinTimeChanged||form.joinReviewedKey===joinReviewKey));
  function switchTripMode(next,targetId='') {
    setMode(next);setForm({...defaultForm(),targetBookingId:targetId});setDialogError('');
  }
  const lockedJoin=Boolean(target);
  const joinDeparture=lockedJoin?toLocalInput(target.window.pickupAt):form.departureAt??(target?toLocalInput(target.window.pickupAt):'');
  const joinReturn=lockedJoin?toLocalInput(defaultJoinArrival(target)):form.confirmedReturnAt??(target?toLocalInput(defaultJoinArrival(target)):'');
  const reviewMembers = mode==='join'&&target?[...target.members,...members]:members;
  const routeMismatch = ['assign','join'].includes(mode)&&!sameTripRoute(reviewMembers);
  const dayMismatch=mode==='assign'?Boolean(members.length&&departureAt&&!assignmentDayAllowed(members,departureAt)):mode==='join'&&target?!joinDayAllowed(members,target,joinDeparture):false;
  const needsReview = ['assign','join'].includes(mode)&&!routeMismatch&&(reviewMembers.some(b=>!compatible(reviewMembers[0],b))||(mode==='join'&&target&&( companyInstant(joinDeparture)!==companyInstant(target.window.pickupAt)||companyInstant(joinReturn)!==companyInstant(target.window.returnAt))));
  const combinedWindow=mode==='assign'?tripRange:mode==='join'&&target?joinWindow(members,target,lockedJoin?target.window.pickupAt:joinDeparture,lockedJoin?target.window.returnAt:joinReturn):tripWindow(reviewMembers);
  const modalLive = modal && members.length===modal.length && members.every(b=>mode==='change'?b.status==='ASSIGNED':mode==='assign'?readyForScheduling(b):mode==='join'?(movingTrip?joinSourceAllowed(members,active):readyForScheduling(b)):pendingStatus.includes(b.status));
  const excludedTrip = mode==='change'?tripKey(anchor):null;
  const futureReservationJoin=Boolean(combinedWindow&&companyInstant(combinedWindow.pickupAt)>Date.now());
  const vehicleAvailability = v => resourceAvailability(active,tripRange,v.id,'vehicleId',excludedTrip,Date.now());
  const driverAvailability = d => resourceAvailability(active,tripRange,d.id,'driverId',excludedTrip,Date.now());
  const vehicleAwaitingEnd = v => vehicleAvailability(v).reason==='Awaiting End Trip';
  const driverAwaitingEnd = d => driverAvailability(d).reason==='Awaiting End Trip';
  const blockedVehicle = v => vehicleAvailability(v).blocked;
  const blockedDriver = d => driverAvailability(d).blocked;
  const resourceLockMessage = "Car or driver has an unfinished trip. End the trip before assigning these resources for an immediate departure.";
  const selectedDriver = driver;
  const vehicleReason=v=>!v.active?'Inactive':capacityError(total,v.seats)?'Not enough seats':vehicleAvailability(v).reason;
  const driverReason=d=>!d.active?'Inactive':driverAvailability(d).reason;
  const noVehicles=resourcesReady&&total>0&&!activeVehicles.some(v=>!blockedVehicle(v)&&!capacityError(total,v.seats));
  const noDrivers=resourcesReady&&!activeDrivers.some(d=>!blockedDriver(d));
  const futureResourceWarning=Boolean((vehicle&&vehicleAvailability(vehicle).reason==='Busy now — future reservation only')||(driver&&driverAvailability(driver).reason==='Busy now — future reservation only'));
  const validTimes = (!form.proposedPickupAt && !form.proposedReturnAt) || (form.proposedPickupAt && form.proposedReturnAt && companyInstant(form.proposedReturnAt)>companyInstant(form.proposedPickupAt));
  let invalid = !modalLive || routeMismatch || dayMismatch || (['assign','join'].includes(mode)&&!sharedGroupAllowed(reviewMembers)) || (mode==='assign'&&!tripRange) || (mode==='join'&&!combinedWindow);
  if (mode==='assign' || mode==='change') invalid ||= (needsReview&&!form.routeReviewed) || !vehicle?.active || !selectedDriver?.active || Boolean(vehicle && capacityError(total,vehicle.seats)) || Boolean(vehicle && blockedVehicle(vehicle)) || Boolean(selectedDriver && blockedDriver(selectedDriver));
  else if (mode==='join') invalid ||= (joinReviewKey?!recurringConfirmed:needsReview&&!form.routeReviewed) || !target || !existing.includes(target) || !candidates.find(c=>c.trip===target)?.fits || !targetVehicle?.active || !drivers.find(d=>d.id===target?.anchor.driverId)?.active || Boolean(targetVehicle && capacityError(target.total+total,targetVehicle.seats)) || Boolean(target && (conflicts(joinActive,combinedWindow,target.anchor.vehicleId,'vehicleId',target.key,Date.now())||conflicts(joinActive,combinedWindow,target.anchor.driverId,'driverId',target.key,Date.now())));
  else invalid ||= !form.reason.trim() || (mode==='pending' && (!form.responseDeadline || !validTimes || companyInstant(form.responseDeadline)<=Date.now() || (form.proposedPickupAt && companyInstant(form.responseDeadline)>companyInstant(form.proposedPickupAt))));
  async function perform(fn, message, inDialog=false) { if(submitLock.current)return;submitLock.current=true;setBusy(true); setError(''); setDialogError(''); setSuccess(''); try { await fn(); setSuccess(message); closeAction(); setSelected([]); await Promise.all([refresh(),loadResources()]); setHistoryRevision(n=>n+1); } catch(e) { if(inDialog)setDialogError(e.message);else setError(e.message); } finally { submitLock.current=false;setBusy(false); } }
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
  function submit() {
    if (invalid || busy || !anchor) return;
    const path=`/car-bookings/${anchor.id}`;
    if(mode==='self-return') return perform(()=>carApi.patch(`${path}/self-return`,{reason:form.reason.trim(),version:anchor.version??null}),'Request completed.',true);
    if(mode==='assign') return perform(()=>carApi.post('/car-bookings/assign-trip',{bookingIds:members.map(b=>b.id),vehicleId:form.vehicleId,driverId:form.driverId,note:form.note,routeReviewed:form.routeReviewed,departureAt:departureAt+':00',returnAt:confirmedReturnAt+':00'}),'Trip assigned successfully.',true);
    if(mode==='join') return perform(()=>carApi.patch(`${path}/join-trip`,{targetBookingId:form.targetBookingId,routeReviewed:joinReviewKey?recurringConfirmed:form.routeReviewed,bookingIds:members.map(b=>b.id),preserveTargetWindow:true,departureAt:lockedJoin?target.window.pickupAt:joinDeparture+':00',returnAt:lockedJoin?target.window.returnAt:joinReturn+':00'}),'Request added to trip.',true);
    if(mode==='change') return perform(()=>carApi.patch(`${path}/change-trip-resources`,{vehicleId:form.vehicleId,driverId:form.driverId}),'Trip car / driver updated.',true);
    const payload=mode==='pending'?{reason:form.reason.trim(),responseDeadline:form.responseDeadline?form.responseDeadline+':00':null,proposedPickupAt:form.proposedPickupAt?form.proposedPickupAt+':00':null,proposedReturnAt:form.proposedReturnAt?form.proposedReturnAt+':00':null}:{reason:form.reason.trim()};
    return perform(()=>carApi.patch(`${path}/${mode}`,payload),'Request updated.',true);
  }
  function returnToAssignment(items,wholeTrip=false){
    if(busy||!canManageCars(user)||!items.length||items.some(m=>m.status!=='ASSIGNED'||m.startedAt||m.adminDeletedAt))return;
    // Keep the versions displayed when confirmation was opened. The backend rejects stale changes.
    setReturnConfirmation({id:items[0].id,versions:Object.fromEntries(items.map(m=>[m.id,m.version??null])),wholeTrip});
  }
  async function confirmReturnToAssignment(){
    if(!returnConfirmation||busy||submitLock.current||!canManageCars(user))return;
    const {id,versions,wholeTrip}=returnConfirmation;
    await perform(async()=>{
      const result=await carApi.patch(`/car-bookings/${encodeURIComponent(id)}/return-to-assignment`,{versions,wholeTrip});
      setDetails(null);setExpandedTrip(null);setSearch('');setDay('');setDestination('');setPage(0);
      setTab(result.every(waitingForReturn)?5:0);
    },'Request returned to assignment.');
    setReturnConfirmation(null);
  }
  const tripAction=(b,action)=>perform(()=>carApi.patch(`/car-bookings/${b.id}/${action}`),'Trip started.');
  const editor=<Stack spacing={1.1} sx={{pt:.75,pb:.75}}>
      {['assign','join'].includes(mode)&&!sharedGroupAllowed(reviewMembers)&&<Alert severity="error">{uiText("This recurring schedule does not allow shared trips.")}</Alert>}
      {((mode==='assign'&&fixedGroup)||(mode==='join'&&lockedJoin&&!joinReviewKey))&&<Alert severity="info">{uiText("Shared trips must keep the recurring booking departure and arrival times.")}</Alert>}
      {mode==='assign'&&members.some(b=>b.preferredVehicleId||b.preferredDriverId)&&<Alert severity="info">{members.filter(b=>b.preferredVehicleId||b.preferredDriverId).map(b=><Typography key={b.id} variant="caption" display="block">{b.requesterName}: {b.preferredVehicleId&&`${uiText("Preferred car")}: ${vehicles.find(v=>v.id===b.preferredVehicleId)?.plateNumber||'—'} `}{b.preferredDriverId&&`${uiText("Preferred driver")}: ${drivers.find(d=>d.id===b.preferredDriverId)?.fullName||'—'}`}</Typography>)}</Alert>}
      {anchor && <Box sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1,bgcolor:'#F6F9FB'}}><RouteLine pickup={anchor.pickupLocation} destination={anchor.destination}/><Box sx={{maxHeight:132,overflowY:'auto',mt:.5}}>{(mode==='join'?members:reviewMembers).map(b=><Stack key={b.id} direction="row" alignItems="center" gap={.75} sx={{py:.5,borderTop:'1px solid',borderColor:'divider'}}><DriverAvatar name={b.requesterName}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'anywhere'}}>{b.requesterName}</Typography><Typography variant="caption" sx={{display:'block',color:'text.secondary',overflowWrap:'anywhere'}}>{waitingForReturn(b)?(showPickup(b)?`${uiText("Preferred pickup")}: ${dateText(showPickup(b))}`:uiText("Time not confirmed")):b.status==='ASSIGNED'?`${uiText("Confirmed departure")}: ${dateText(b.pickupAt)}`:`${uiText("Requested pickup")}: ${dateText(b.requestedPickupAt||b.pickupAt)}`}</Typography></Box>{!(inline&&mode==='join'&&members.length===1)&&<Chip size="small" icon={<PeopleAltOutlined/>} label={`${b.passengers} ${uiText("pax")}`} sx={{flexShrink:0}}/>}{inline&&members.some(m=>m.id===b.id)&&editRequestAction(b)}{inline&&mode==='assign'&&<Tooltip title={uiText("Remove")}><span><IconButton size="small" aria-label={uiText("Remove")} disabled={busy} onClick={()=>toggle(b.id,false)}><CloseRounded fontSize="small"/></IconButton></span></Tooltip>}</Stack>)}</Box></Box>}
      {modal && !modalLive && <Alert severity="warning">{uiText("Request status changed. Close this dialog and refresh.")}</Alert>}{routeMismatch&&<Alert severity="error">{uiText("Only requests with the same pickup location and destination can share a trip.")}</Alert>}{dayMismatch&&<Alert severity="error">{uiText("Travel dates must match. Adjust the request date before grouping.")}</Alert>}{needsReview&&mode!=='join'&&<Alert severity="warning"><Typography variant="body2" fontWeight={700}>{uiText("Different travel times")}</Typography><FormControlLabel control={<Checkbox checked={form.routeReviewed} onChange={e=>patch('routeReviewed',e.target.checked)}/>} label={uiText("Shared schedule confirmed")}/></Alert>}{dialogError && <Alert severity="error">{uiText(dialogError)}</Alert>}
      {mode==='assign'&&<><Stack direction="row" alignItems="center" gap={.5}><ScheduleRounded color="primary" fontSize="small"/><Typography variant="subtitle2">{uiText("Confirmed schedule")}</Typography></Stack><Box sx={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,235px),1fr))',gap:1.25,pt:.5}}><CompanyDateField required size="small" fullWidth type="datetime-local" label={uiText("Departure")} InputLabelProps={{shrink:true}} value={departureAt} onChange={e=>{setForm(f=>({...f,departureAt:e.target.value,confirmedReturnAt:null,routeReviewed:false}));setDialogError('');}} disabled={busy||Boolean(fixedGroup)} error={Boolean(anchor&&scheduleErrors.departure)} helperText={scheduleErrors.departure?uiText(scheduleErrors.departure):undefined}/><CompanyDateField required size="small" fullWidth type="datetime-local" label={uiText("Estimated arrival")} InputLabelProps={{shrink:true}} value={confirmedReturnAt} onChange={e=>{patch('confirmedReturnAt',e.target.value);patch('routeReviewed',false);}} disabled={busy||Boolean(fixedGroup)} error={Boolean(anchor&&scheduleErrors.return)} helperText={scheduleErrors.return?uiText(scheduleErrors.return):undefined}/></Box></>}

      {(mode==='assign'||mode==='change') && <><Stack direction="row" alignItems="center" gap={.5}><DirectionsCarOutlined color="primary" fontSize="small"/><Typography variant="subtitle2">{uiText("Car / Driver")}</Typography><HelpIcon text={tr("Future non-overlapping reservations are allowed; actual start requires completed previous trips.","Có thể đặt trước nếu không trùng lịch; chỉ khởi hành khi chuyến trước đã kết thúc.")}/></Stack><TextField select size="small" fullWidth label={uiText("Car")} value={form.vehicleId} onChange={e=>patch('vehicleId',e.target.value)} SelectProps={{renderValue:id=>{const v=vehicles.find(x=>x.id===id);return v?<Stack direction="row" alignItems="center" gap={.75}><VehiclePhoto vehicle={v} width={96} height={54}/><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={650} sx={oneLine}>{v.name}</Typography><Typography variant="caption" sx={oneLine}>{v.plateNumber} · {v.seats} {uiText("seats")}</Typography><Box sx={{mt:.25}}><ResourceState reason={vehicleReason(v)}/></Box></Box></Stack>:uiText("Inactive");},MenuProps:{PaperProps:{sx:{maxHeight:360}}}}}>{activeVehicles.map(v=><MenuItem key={v.id} value={v.id} disabled={blockedVehicle(v)||Boolean(capacityError(total,v.seats))} sx={{whiteSpace:'normal',gap:1,py:.8,minHeight:64,'&.Mui-disabled':{opacity:.75}}}><VehiclePhoto vehicle={v} width={88} height={50}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'anywhere'}}>{v.name}</Typography><Stack direction="row" alignItems="center" gap={.5} flexWrap="wrap"><Typography variant="caption">{v.plateNumber}</Typography><EventSeatOutlined sx={{fontSize:15,color:'text.secondary'}}/><Typography variant="caption">{v.seats} {uiText("seats")}</Typography></Stack></Box><ResourceState reason={vehicleReason(v)}/></MenuItem>)}</TextField><Capacity total={total} vehicle={vehicle}/>{!vehicle&&noVehicles&&<Alert severity="warning" sx={{py:0}}>{uiText("No suitable car")}</Alert>}<TextField select size="small" fullWidth label={uiText("Driver")} value={form.driverId} onChange={e=>patch('driverId',e.target.value)} SelectProps={{renderValue:id=>{const d=drivers.find(x=>x.id===id);return d?<Stack direction="row" alignItems="center" gap={.75}><DriverAvatar name={d.fullName}/><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" sx={oneLine}>{d.fullName}</Typography><ResourceState reason={driverReason(d)}/></Box></Stack>:uiText("Inactive");},MenuProps:{PaperProps:{sx:{maxHeight:320}}}}}>{activeDrivers.map(d=><MenuItem key={d.id} value={d.id} disabled={blockedDriver(d)} sx={{gap:1,whiteSpace:'normal','&.Mui-disabled':{opacity:.75}}}><DriverAvatar name={d.fullName}/><Typography variant="body2" sx={{flex:1,minWidth:0,overflowWrap:'anywhere'}}>{d.fullName}</Typography><ResourceState reason={driverReason(d)}/></MenuItem>)}</TextField>{!driver&&noDrivers&&<Alert severity="warning" sx={{py:0}}>{uiText("No available driver")}</Alert>}{((vehicle&&vehicleAwaitingEnd(vehicle))||(driver&&driverAwaitingEnd(driver)))?<Alert severity="error">{uiText(resourceLockMessage)}</Alert>:tripRange&&((vehicle&&blockedVehicle(vehicle))||(driver&&blockedDriver(driver)))&&<Alert severity="error">{uiText("Car or driver is busy during the confirmed schedule.")}</Alert>}{futureResourceWarning&&<Alert severity="warning">{uiText("Resource is busy now. Future reservation only; the previous trip must end before departure.")}</Alert>}{mode==='assign'?<TextField size="small" label={uiText("Note (optional)")} multiline minRows={1} maxRows={4} value={form.note} onChange={e=>patch('note',e.target.value)}/>:<Chip size="small" icon={<LinkRounded/>} label={uiText("Applies to whole trip")} sx={{alignSelf:'flex-start'}}/>}</>}
      {mode==='join' && <>
        {movingTrip&&<Alert severity="info">{tr('Move all passengers from the current trip to the selected trip. The old assignment is released only after confirmation.','Chuyển toàn bộ khách của chuyến hiện tại sang chuyến đã chọn. Xe/tài xế cũ chỉ được giải phóng khỏi chuyến này sau khi xác nhận.')}</Alert>}
        {!existing.length ? <Alert severity="info"><Typography variant="body2" fontWeight={700}>{tr('No matching assigned trip','Chưa có chuyến phù hợp để đi chung')}</Typography><Typography variant="body2">{tr('The trip must be on the same date, same pickup and destination, and not yet started. Different pickup times are allowed after confirmation.','Cần cùng ngày, cùng điểm đón và điểm đến, chuyến chưa khởi hành. Khác giờ vẫn ghép được nếu khách đồng ý.')}</Typography><Button size="small" variant="outlined" sx={{mt:1}} disabled={busy} onClick={()=>movingTrip?closeAction():switchTripMode('assign')}>{movingTrip?tr('Keep current trip','Giữ chuyến hiện tại'):tr('Create a separate trip','Tạo chuyến riêng')}</Button></Alert> : <Stack spacing={.75}>
          <Typography variant="subtitle2" fontWeight={700}>{tr('Choose existing trip','Chọn chuyến đi chung')} ({candidates.length})</Typography>
          <Typography variant="caption" color="text.secondary">{tr('Only trips with the same pickup, destination and travel date are shown. Different times require confirmation.','Chỉ hiện chuyến cùng điểm đón, điểm đến và ngày đi. Khác giờ cần xác nhận.')}</Typography>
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
                <ButtonBase type="button" aria-pressed={chosen} aria-expanded={chosen} disabled={busy||!c.fits}
                  onClick={()=>{if(!chosen)patch('targetBookingId',t.anchor.id);}}
                  sx={{display:'block',width:'100%',textAlign:'left',borderRadius:'4px',p:1,color:'text.primary','&:hover':{bgcolor:'action.hover'},'&.Mui-focusVisible':{outline:'2px solid',outlineColor:'primary.main',outlineOffset:2},'&.Mui-disabled':{bgcolor:'action.hover',color:'text.secondary'}}}>
                <Stack spacing={.5}>
                  <Stack direction="row" alignItems="center" gap={.75}>
                    {chosen?<RadioButtonChecked color="primary" fontSize="small"/>:<RadioButtonUnchecked color="action" fontSize="small"/>}
                    <VehiclePhoto vehicle={c.vehicle} width={70} height={42}/>
                    <Box sx={{flex:1,minWidth:0}}>
                      <Typography variant="body2" fontWeight={700} sx={{overflowWrap:'anywhere'}}>{t.anchor.assignedVehiclePlate} · {c.vehicle?.name||t.anchor.assignedVehicleName||''}</Typography>
                      <Typography variant="caption" display="block">{uiText('Driver')}: {drivers.find(d=>d.id===t.anchor.driverId)?.fullName||t.anchor.assignedDriverName||'—'}</Typography>
                    </Box>
                  </Stack>
                  {(recurring||recommended||!c.fits||c.scheduleConflict||c.awaitingEnd)&&<Stack direction="row" gap={.5} flexWrap="wrap" alignItems="center">
                    {recurring&&<Chip size="small" variant="outlined" label={tr('Recurring','Định kỳ')}/>}
                    {recommended&&<Typography variant="caption" color="success.main" fontWeight={700}>{tr('Recommended','Đề xuất')}</Typography>}
                    {!c.fits&&<Typography variant="caption" color="error.main" fontWeight={700}>{reason}</Typography>}
                    {c.fits&&c.awaitingEnd&&<Typography variant="caption" color="warning.main">{uiText("Busy now — future reservation only")}</Typography>}{c.fits&&c.scheduleConflict&&<Typography variant="caption" color="warning.main">{tr('Check schedule conflict','Cần kiểm tra xung đột lịch')}</Typography>}
                  </Stack>}
                  <RouteLine pickup={t.anchor.pickupLocation} destination={t.anchor.destination}/>
                  <Typography variant="caption" color={joinRequiresTimeReview(members,t)?'warning.main':'success.main'} fontWeight={650}>{joinRequiresTimeReview(members,t)?tr('Different time — confirmation required','Khác giờ — cần xác nhận'):tr('Same schedule','Trùng giờ đi/đến')}</Typography>
                  <Typography variant="body2" fontWeight={650}>{tr('Pickup','Giờ đi')}: {dateText(t.window.pickupAt)}</Typography>
                  <Typography variant="caption" color="text.secondary">{tr('Arrival','Giờ đến')}: {dateText(t.window.returnAt)}</Typography>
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
                    {Number.isInteger(Number(targetVehicle?.seats))&&Number(targetVehicle.seats)>0&&Number(targetVehicle.seats)<=20&&<Typography variant="caption" color="text.secondary">{tr('Blue: existing passengers · Green: added passengers · Light: free seats','Xanh dương: khách hiện tại · Xanh lá: khách ghép thêm · Nhạt: ghế trống')}</Typography>}
                    {joinReviewKey&&!joinTimeChanged&&<Alert severity="success" sx={{py:0}}>{tr('Same pickup and arrival times. Select Confirm shared trip to save.','Trùng giờ đi và giờ đến. Bấm Xác nhận ghép chuyến để lưu.')}</Alert>}
                    {joinReviewKey&&joinTimeChanged&&<Box sx={{border:'1px solid',borderColor:recurringConfirmed?'success.main':'primary.main',borderRadius:'4px',p:1.25}}>
                      <Stack spacing={1}>
                        <Stack direction="row" alignItems="center" gap={.75}><ScheduleRounded color="primary" fontSize="small"/><Typography variant="subtitle2" fontWeight={700}>{tr('Change pickup and arrival to the selected trip?','Bạn có muốn đổi giờ đi theo chuyến đã chọn?')}</Typography></Stack>
                        <Box sx={{bgcolor:'action.hover',borderRadius:'4px',p:1}}>
                          <Typography variant="caption" fontWeight={700} color="text.secondary">{tr('Current passenger schedule','Lịch hiện tại của khách')}</Typography>
                          {members.map(b=><Box key={b.id} sx={{mt:.5}}><Typography variant="body2" fontWeight={650}>{b.requesterName} · {b.passengers} {uiText('pax')}</Typography><Typography variant="body2">{tr('Pickup','Giờ đi')}: {dateText(b.status==='ASSIGNED'?b.pickupAt:b.requestedPickupAt||b.pickupAt)}</Typography><Typography variant="body2">{tr('Arrival','Giờ đến')}: {dateText(b.status==='ASSIGNED'?b.returnAt:b.requestedReturnAt||b.returnAt)}</Typography></Box>)}
                        </Box>
                        <Box sx={{bgcolor:'#EAF3F8',borderRadius:'4px',p:1,color:'#193E58'}}>
                          <Stack direction="row" alignItems="center" gap={.5}><LockOutlined fontSize="small"/><Typography variant="caption" fontWeight={700}>{tr('Fixed schedule after joining','Lịch cố định sau khi ghép')}</Typography></Stack>
                          <Typography variant="body2" fontWeight={700}>{tr('Pickup','Giờ đi')}: {dateText(target.window.pickupAt)}</Typography>
                          <Typography variant="body2">{tr('Arrival','Giờ đến')}: {dateText(target.window.returnAt)}</Typography>
                        </Box>
                        <Typography variant="body2">{tr('Only the incoming requests adopt these times. The selected trip, car and driver stay unchanged. Confirm only after all incoming passengers agree.','Chỉ đổi giờ của khách ghép. Giữ nguyên giờ, xe và tài xế của chuyến đã chọn. Chỉ đồng ý sau khi tất cả khách ghép đã chấp nhận giờ này.')}</Typography>
                        {recurringConfirmed?<Alert severity="success" sx={{py:0}} action={<Button size="small" color="inherit" disabled={busy} onClick={()=>patch('joinReviewedKey','')}>{tr('Undo','Bỏ xác nhận')}</Button>}>{tr('Time accepted. Select Confirm shared trip to save.','Đã đồng ý giờ đi. Bấm Xác nhận ghép chuyến để lưu.')}</Alert>:<Button fullWidth variant="contained" startIcon={<CheckCircleOutlineRounded/>} disabled={busy||!selectedCandidate?.fits||!combinedWindow} onClick={()=>patch('joinReviewedKey',joinReviewKey)}>{tr('Agree to this trip time','Đồng ý đi theo giờ này')}</Button>}
                        <Button fullWidth variant="outlined" disabled={busy} onClick={()=>movingTrip?closeAction():switchTripMode('assign')}>{movingTrip?tr('Cannot travel at this time — keep current trip','Không đi được giờ này – Giữ chuyến hiện tại'):tr('Cannot travel at this time — create separate trip','Không đi được giờ này – Tạo chuyến riêng')}</Button>
                      </Stack>
                    </Box>}
                    {(!futureReservationJoin&&(resourceAwaitingEnd(joinActive,target.anchor.vehicleId,'vehicleId',target.key)||resourceAwaitingEnd(joinActive,target.anchor.driverId,'driverId',target.key)))?<Alert severity="error">{uiText(resourceLockMessage)}</Alert>:(conflicts(joinActive,combinedWindow,target.anchor.vehicleId,'vehicleId',target.key,Date.now())||conflicts(joinActive,combinedWindow,target.anchor.driverId,'driverId',target.key,Date.now()))&&<Alert severity="error">{uiText("Car or driver is busy during the expanded trip time.")}</Alert>}
                  </Stack>}
              </Box>;
            })}
          </Stack>
        </Stack>}
        {existing.length>0&&!candidates.some(c=>c.fits)&&<Alert severity="warning">{tr('Matching trips exist, but none is available due to passenger schedules, seats or resources.','Có chuyến cùng tuyến và ngày, nhưng bị trùng lịch hành khách, không đủ ghế hoặc xe/tài xế không khả dụng.')}</Alert>}
        {form.targetBookingId&&!selectedCandidate&&<Alert severity="warning">{tr('The selected trip is no longer available. Choose another trip.','Chuyến đã chọn không còn phù hợp. Vui lòng chọn chuyến khác.')}</Alert>}

      </>}
      {['pending','unable','self-return'].includes(mode) && <><TextField size="small" label={uiText("Reason")} required multiline minRows={2} maxRows={4} value={form.reason} onChange={e=>patch('reason',e.target.value)}/>{mode==='pending' && <><CompanyDateField size="small" required type="datetime-local" label={uiText("Response deadline")} InputLabelProps={{shrink:true}} value={form.responseDeadline} onChange={e=>patch('responseDeadline',e.target.value)}/><CompanyDateField size="small" type="datetime-local" label={uiText("Proposed pickup (optional)")} InputLabelProps={{shrink:true}} value={form.proposedPickupAt} onChange={e=>patch('proposedPickupAt',e.target.value)}/><CompanyDateField size="small" type="datetime-local" label={uiText("Proposed return (optional)")} InputLabelProps={{shrink:true}} value={form.proposedReturnAt} onChange={e=>patch('proposedReturnAt',e.target.value)}/>{!validTimes && <Alert severity="error">{uiText("Enter both proposed times, with return later than pickup.")}</Alert>}</>}</>}
    </Stack>;
  return <Box className="desktop-workspace">
    <CarTitle title={uiText("Car Assignments")} action={<Stack direction="row" gap={1} alignItems="center">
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
    <AdminMetrics items={[{label:"Ready to assign",value:(!loaded)?"—":outbound.length,icon:PendingActionsOutlined,tone:"#B46A14"},{label:"Assigned / active trips",value:(!loaded)?"—":trips.length,icon:DirectionsCarOutlined},{label:"Pending approval",value:(!loaded)?"—":approvalCount,icon:PeopleAltOutlined,tone:"#A86612"},{label:"Closed legs",value:(!loaded)?"—":closedCount,icon:HistoryRounded,tone:"#5C6B7A"}]}/>
    <CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderRadius:'4px'}}>
      <Tabs value={tab} onChange={(_,v)=>{setTab(v);setSearch('');setPage(0);setExpandedTrip(null);setSelected([]);closeAction();}} variant="scrollable" scrollButtons="auto" sx={{ borderBottom: '1px solid', borderColor:'divider', mb:.75 }}>
        <Tab value={4} label={`${uiText("Pending Approval")} (${approvalCount})`}/>
        <Tab value={0} icon={<PendingActionsOutlined/>} iconPosition="start" label={`${uiText("Ready to Assign")} (${outbound.length})`}/>
        <Tab value={1} icon={<DirectionsCarOutlined/>} iconPosition="start" label={`${uiText("Assigned Trips")} (${trips.length})`}/>
        <Tab value={5} icon={<SwapHorizRounded/>} iconPosition="start" label={`${uiText("Waiting for Return")} (${waiting.length})`}/>
        <Tab value={2} icon={<HistoryRounded/>} iconPosition="start" label={`${uiText("History")} (${closedCount})`}/>
        <Tab value={3} label={`${uiText("All Legs")} (${rows.length+approvalCount+closedCount})`}/>
      </Tabs>
      {loading && <LinearProgress sx={{ mb:1 }}/>}
      {(tab<2||tab===5) && <Stack className="compact-field-row" direction="row" alignItems="center" gap={1} sx={{mb:.75,flexShrink:0}}>
        <TextField size="small" placeholder={uiText("Search requester, destination or car")} value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} inputProps={{'aria-label':'Search requests'}} InputProps={{startAdornment:<InputAdornment position="start"><SearchRounded fontSize="small"/></InputAdornment>}} sx={{flex:'1 1 300px',maxWidth:440,minWidth:0}}/>
        {(tab===0||tab===5) && <>{tab===0&&<CompanyDateField size="small" type="date" label={uiText("Pickup date")} InputLabelProps={{shrink:true}} value={day} onChange={e=>{setDay(e.target.value);setPage(0);}} sx={{width:175,flexShrink:0}}/>}
          <TextField select size="small" label={uiText("Destination")} value={destination} onChange={e=>{setDestination(e.target.value);setPage(0);}} sx={{minWidth:160,maxWidth:320,flex:1}}><MenuItem value="">{uiText("All destinations")}</MenuItem>{[...new Set(pending.map(b=>b.destination).filter(Boolean))].sort().map(d=><MenuItem key={d} value={d}>{d}</MenuItem>)}</TextField>
          {(search||day||destination)&&<Button size="small" onClick={()=>{setSearch('');setDay('');setDestination('');setPage(0);}}>{uiText("Clear filters")}</Button>}</>}
      </Stack>}
      {(tab===0||tab===5) && <Box sx={{display:'grid',gridTemplateColumns:picked.length?'minmax(0,1.35fr) minmax(340px,1fr)':'minmax(0,1fr)',gap:1,alignItems:'stretch',flex:1,minHeight:0}}>
        <Box className="desktop-workspace">
          <Stack direction="row" alignItems="center" gap={.5} sx={{mb:.5}}><Typography variant="subtitle2">{filteredPending.length} {uiText(filteredPending.length===1?"request":"requests")}</Typography>{tab===5?null:<HelpIcon text="Only requests with the same departure date, pickup location and destination can share a trip."/>}</Stack>
          <Box className="desktop-data-body">{!visiblePending.length?<CarEmpty title={pending.length?uiText("No matching requests"):uiText(tab===5?"No passengers waiting for return":"No requests ready to assign")}/>:<Stack spacing={.5}>{visiblePending.map(b=>{const peers=groupPeers(b,pending);const suggestions=matchingTrips([b],trips,vehicles,drivers,active).filter(c=>c.fits);return <Box key={b.id} sx={{px:.75,py:.4,border:'1px solid',borderColor:selected.includes(b.id)?'primary.main':'divider',bgcolor:selected.includes(b.id)?'#E7EFF4':'background.paper',borderRadius:'4px'}}><Stack direction="row" alignItems="center" gap={.5}><Checkbox size="small" sx={{p:.5}} disabled={busy||(!selected.includes(b.id)&&!sameGroupingRoute([...picked,b]))} checked={selected.includes(b.id)} onChange={e=>toggle(b.id,e.target.checked)} inputProps={{'aria-label':`${uiText("Select request from")} ${b.requesterName}`}}/><Box sx={{flex:1,minWidth:0}}><RouteLine pickup={b.pickupLocation} destination={b.destination}/><Stack direction="row" alignItems="center" gap={.5} sx={{minWidth:0}}><Button size="small" onClick={()=>setDetails(b)} title={`${b.requesterName} · ${b.requesterEmail||''}`} sx={{p:0,minHeight:24,maxWidth:'45%',textAlign:'left',minWidth:0}}><Box component="span" sx={oneLine}>{b.requesterName}</Box></Button><Typography variant="caption" sx={{...oneLine,flex:1}} title={waitingForReturn(b)?dateText(b.waitingSince):dateText(b.pickupAt)}>{waitingForReturn(b)?`${uiText("Arrived")}: ${dateText(b.waitingSince)}`:dateText(b.pickupAt)}</Typography></Stack></Box><Chip size="small" icon={<PeopleAltOutlined/>} label={`${b.passengers} ${uiText("pax")}`}/>{b.recurringScheduleId&&<Chip size="small" variant="outlined" icon={allowsSharedTrip(b)?<PeopleAltOutlined/>:<LockOutlined/>} label={uiText(allowsSharedTrip(b)?"Recurring shared":"Recurring private")}/>}{editRequestAction(b)}<RequestMenu disabled={busy} returnWaiting={isReturnLeg(b)&&Boolean(b.waitingSince)} returnPlanned={isReturnLeg(b)} canJoin={readyForScheduling(b)&&suggestions.length>0} onSelect={value=>value==='reschedule'?setRescheduling(b):open([b],value)}/>{deleteAction(b)}</Stack>{b.scheduleAutoAssignmentFailure&&b.recurringScheduleId&&<Typography variant="caption" color="warning.main" display="block" sx={{pl:3.5}}>{b.scheduleAutoAssignmentFailure}</Typography>}{(peers.length>0||suggestions.length>0)&&<Stack direction="row" gap={.5} flexWrap="wrap" alignItems="center" sx={{pl:3.5}}>{suggestions.length>0&&<Button size="small" startIcon={<DirectionsCarOutlined fontSize="small"/>} disabled={busy} onClick={()=>{open([b],'join');patch('targetBookingId',suggestions[0].trip.anchor.id);}}>{uiText("Matching trips")} ({suggestions.length})</Button>}{peers.length>0&&<Button size="small" disabled={busy} startIcon={<PeopleAltOutlined fontSize="small"/>} onClick={()=>{const group=[b];for(const peer of peers)if(sameGroupingRoute([...group,peer]))group.push(peer);open(group,'assign');}}>{uiText("Group requests")} ({peers.length+1})</Button>}</Stack>}</Box>;})}</Stack>}</Box>
          <TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={filteredPending.length} page={pendingPage.page} rowsPerPage={pageSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setPage(v)} onRowsPerPageChange={e=>{setPageSize(Number(e.target.value));setPage(0);}} showFirstButton showLastButton disabled={loading}/>
        </Box>
        {picked.length>0&&<Box sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1,minHeight:0,display:'flex',flexDirection:'column',overflow:'hidden',bgcolor:'background.paper'}}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{mb:.75}}><Stack direction="row" alignItems="center" gap={.75}><DirectionsCarOutlined color="primary"/><Typography variant="h6" fontWeight={650}>{uiText("Trip builder")}</Typography></Stack><Tooltip title={uiText("Clear")}><span><IconButton size="small" aria-label={uiText("Clear")} disabled={busy||!picked.length} onClick={()=>{setSelected([]);closeAction();}}><CloseRounded/></IconButton></span></Tooltip></Stack>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{mb:.5}}><Stack direction="row" gap={.5}><Chip size="small" icon={<LinkRounded/>} label={`${picked.length} ${uiText(picked.length===1?"request":"requests")}`}/><Chip size="small" icon={<PeopleAltOutlined/>} label={`${passengerCount(picked)} ${uiText("pax")}`}/></Stack>{picked.some(b=>!visiblePending.includes(b))&&<Typography variant="caption">{picked.filter(b=>!visiblePending.includes(b)).length}{" " + uiText("outside current page")}</Typography>}</Stack>
          <Box className="desktop-data-body compact-field-scroll">{inline&&<>
            <Stack direction="row" gap={1} sx={{mb:1}}>
              <Button fullWidth size="small" disabled={busy} variant={mode==='assign'?'contained':'outlined'} onClick={()=>switchTripMode('assign')}>{tr('New trip','Tạo chuyến mới')}</Button>
              <Button fullWidth size="small" disabled={busy} variant={mode==='join'?'contained':'outlined'} startIcon={<LinkRounded/>} onClick={()=>switchTripMode('join',candidates.filter(c=>c.fits).length===1?candidates.find(c=>c.fits).trip.anchor.id:'')}>{tr('Join assigned trip','Đi chung chuyến đã phân xe')} ({candidates.length})</Button>
            </Stack>{editor}</>}</Box>{picked.length>0&&<Button fullWidth variant="contained" sx={{mt:.5,flexShrink:0}} startIcon={<SendOutlined/>} disabled={!inline||busy||invalid} onClick={submit}>{busy?uiText("Saving…"):mode==='join'?tr('Confirm shared trip','Xác nhận ghép chuyến'):uiText("Confirm & Notify")}</Button>}
        </Box>}
      </Box>}
      {tab===1 && <Box className="desktop-workspace">
        <TableContainer className="desktop-data-body" sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px'}}>
          <Table stickyHeader size="small" aria-label={uiText("Assigned trips")} sx={{minWidth:1100,tableLayout:'fixed','& .MuiTableCell-root':{px:1,py:.75,verticalAlign:'middle'}}}>
            <TableHead><TableRow>{[[uiText("Route"), '24%'],[uiText("Schedule"),'17%'],[uiText("Car / Driver"),'18%'],[uiText("Passengers"),'11%'],[uiText("Status"),'11%'],[uiText("Actions"),'19%']].map(([label,width])=><TableCell key={label} sx={{width}}>{label}</TableCell>)}</TableRow></TableHead>
            <TableBody>{!tripPage.rows.length&&<TableRow><TableCell colSpan={6}><CarEmpty title={uiText("No assigned trips")}/></TableCell></TableRow>}{tripPage.rows.map(t=>{
              const b=t.anchor,v=vehicles.find(x=>x.id===b.vehicleId),notStarted=t.members.every(m=>m.status==='ASSIGNED'&&!m.startedAt),expanded=expandedTrip===t.key;
              const due=companyInstant(t.window.pickupAt)<=Date.now(), expired=companyInstant(t.window.returnAt)<=Date.now(), runningConflict=resourceBlocksStart(active,t);
              const returnBlocked=t.members.some(m=>m.advanceScheduledReturn===true&&(!m.waitingSince||companyInstant(m.waitingSince)>Date.now()||companyInstant(m.waitingSince)>companyInstant(m.pickupAt)));
              const mixedRoute=!sameTripRoute(t.members);
              const recurring=t.members.some(m=>m.recurringScheduleId);
              const route=`${b.pickupLocation} → ${b.destination}`;
              return <Fragment key={t.key}><TableRow hover>
                <TableCell><Stack direction="row" alignItems="center" gap={.75}><ResourceIcon compact/><Box sx={{minWidth:0,flex:1}}><Typography variant="body2" fontWeight={700} title={route} sx={oneLine}>{route}</Typography>{recurring&&<Chip size="small" variant="outlined" label={tr("Recurring","Định kỳ")}/>}{mixedRoute&&<Typography variant="caption" color="warning.main" display="block">{uiText("Mixed-route trip (legacy)")}</Typography>}<Button size="small" aria-expanded={expanded} endIcon={expanded?<ExpandLessRounded/>:<ExpandMoreRounded/>} sx={{minHeight:24,p:0,justifyContent:'flex-start'}} onClick={()=>setExpandedTrip(expanded?null:t.key)}>{t.members.length>1?uiText("Shared trip")+" · ":""}{t.members.length} {uiText(t.members.length===1?'request':'requests')} · {t.total}{" " + uiText("pax")}</Button></Box></Stack></TableCell>
                <TableCell><Typography variant="body2" sx={oneLine} title={dateText(t.window.pickupAt)}>{dateText(t.window.pickupAt)}</Typography><Typography variant="caption" color="text.secondary" sx={oneLine} title={dateText(t.window.returnAt)}>{"" + uiText("to") + " "}{dateText(t.window.returnAt)}</Typography></TableCell>
                <TableCell><Stack direction="row" alignItems="center" gap={.75}><VehiclePhoto vehicle={v} booking={v?undefined:b} width={54} height={34}/><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={650} sx={oneLine} title={`${b.assignedVehiclePlate||'—'} · ${b.assignedVehicleName||'—'}`}>{b.assignedVehiclePlate||'—'} · {b.assignedVehicleName||'—'}</Typography><Typography variant="caption" color="text.secondary" sx={oneLine} title={b.assignedDriverName}>{b.assignedDriverName||'—'}</Typography></Box></Stack></TableCell>
                <TableCell><Capacity total={t.total} vehicle={v} compact/></TableCell>
                <TableCell><CarStatus status={notStarted?'ASSIGNED':'IN_PROGRESS'}/>{recurring&&<Typography variant="caption" color="text.secondary" display="block">{tr("Automatic start / end by schedule","Tự bắt đầu / kết thúc theo lịch")}</Typography>}{notStarted&&due&&<Typography variant="caption" color="warning.main" display="block">{uiText("Awaiting automatic start")}</Typography>}{!notStarted&&expired&&<Typography variant="caption" color="error.main" display="block">{uiText("Return overdue")}</Typography>}{!notStarted&&t.members.some(m=>m.startedAutomatically===true)&&<Typography variant="caption" color="text.secondary" display="block">{uiText("Automatically started")}</Typography>}{notStarted&&returnBlocked&&<Typography variant="caption" color="warning.main" display="block">{tr('Waiting for outbound completion','Chờ kết thúc chặng đi')}</Typography>}{notStarted&&runningConflict&&<Typography variant="caption" color="error.main" display="block">{uiText("Resource still in use")}</Typography>}</TableCell>
                <TableCell>
                  <Box sx={{display:'flex',alignItems:'center',justifyContent:'flex-end',flexWrap:'wrap',gap:.5}}>
                    {notStarted?<>
                      <Button size="small" variant="outlined" sx={{whiteSpace:'nowrap',px:.75,minWidth:'max-content',flexShrink:0}} disabled={busy||runningConflict||returnBlocked} onClick={()=>tripAction(b,'start')}>{uiText("Start Trip")}</Button>
                      {canManageCars(user)&&<Button size="small" variant="outlined" color="primary" startIcon={<PendingActionsOutlined fontSize="small"/>} disabled={busy} onClick={()=>returnToAssignment(t.members,true)} sx={{whiteSpace:'normal',textAlign:'left',px:.75}}>{tr('Return to assignment','Chuyển về chờ phân xe')}</Button>}
                      <Box sx={{display:'inline-flex',alignItems:'center',flexShrink:0,gap:.25,'& > span':{display:'inline-flex',flexShrink:0}}}>
                        <Tooltip title={uiText("Adjust time")}><span><IconButton size="small" disabled={busy} aria-label={uiText("Adjust time")} onClick={()=>setRescheduling(b)}><EditCalendarOutlined fontSize="small"/></IconButton></span></Tooltip>
                        <Tooltip title={tr('Merge into another assigned trip','Ghép sang chuyến khác')}><span><IconButton size="small" color="primary" aria-label={tr('Merge into another assigned trip','Ghép sang chuyến khác')} disabled={busy||!joinSourceAllowed(t.members,active)} onClick={()=>open(t.members,'join')}><LinkRounded fontSize="small"/></IconButton></span></Tooltip>
                        <Tooltip title={uiText("Change car / driver")}><span><IconButton size="small" aria-label={uiText("Change car / driver")} disabled={busy} onClick={()=>open(t.members,'change')}><SwapHorizRounded fontSize="small"/></IconButton></span></Tooltip>
                      </Box>
                    </>:canEnd?<Button size="small" variant="contained" color="success" sx={{whiteSpace:'nowrap',minWidth:'max-content',flexShrink:0}} disabled={busy} onClick={()=>setEndingKey(t.key)}>{uiText("End Trip")}</Button>:<Typography variant="caption" color="text.secondary">{uiText("Awaiting Admin")}</Typography>}
                  </Box>
                </TableCell>
              </TableRow>{expanded&&<TableRow><TableCell colSpan={6} sx={{bgcolor:'action.hover'}}><Table size="small" aria-label={uiText("Trip requests")} sx={{tableLayout:'fixed','& .MuiTableCell-root':{py:.5}}}><TableHead><TableRow><TableCell sx={{width:'20%'}}>{uiText("Requester")}</TableCell><TableCell sx={{width:'40%'}}>{uiText("Route")}</TableCell><TableCell sx={{width:'30%'}}>{uiText("Schedule")}</TableCell><TableCell>{uiText("Passengers")}</TableCell></TableRow></TableHead><TableBody>{t.members.map(m=><TableRow key={m.id}><TableCell><Button size="small" onClick={()=>setDetails(m)} sx={{p:0,textAlign:'left'}}>{m.requesterName}</Button></TableCell><TableCell sx={{overflowWrap:'anywhere'}}>{m.pickupLocation} → {m.destination}</TableCell><TableCell>{dateText(m.pickupAt)} – {dateText(m.returnAt)}</TableCell><TableCell><Stack direction="row" alignItems="center" gap={.5}>{m.passengers}{notStarted&&<Tooltip title={uiText("Adjust time")}><IconButton size="small" aria-label={uiText("Adjust time")} disabled={busy} onClick={()=>setRescheduling(m)}><EditCalendarOutlined fontSize="small"/></IconButton></Tooltip>}{notStarted&&canManageCars(user)&&<Button size="small" disabled={busy} onClick={()=>returnToAssignment([m])}>{tr('Return to assignment','Chuyển về chờ phân xe')}</Button>}{notStarted&&!isReturnLeg(m)&&<Button size="small" color="error" disabled={busy} onClick={()=>{if(window.confirm(uiText("Cancel this request only? Other passengers will keep their trip.")))perform(()=>carApi.patch(`/car-bookings/${m.id}/cancel`),'Request cancelled.');}}>{uiText("Cancel")}</Button>}{notStarted&&deleteAction(m)}</Stack></TableCell></TableRow>)}</TableBody></Table><PassengerList bookings={t.members} user={user} onRemove={openPassengerRemoval} disabled={busy}/></TableCell></TableRow>}</Fragment>;
            })}</TableBody>
          </Table>
        </TableContainer>
        <TablePagination labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={tripPage.count} page={tripPage.page} rowsPerPage={pageSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>{setPage(v);setExpandedTrip(null);}} onRowsPerPageChange={e=>{setPageSize(Number(e.target.value));setPage(0);setExpandedTrip(null);}} labelRowsPerPage={uiText("Trips per page")} showFirstButton showLastButton disabled={loading}/>
      </Box>}
      {tab===2 && <CarHistoryTable key="history" vehicles={vehicles} drivers={drivers} refreshToken={historyRefresh} actions={deleteAction}/>}
      {(tab===3||tab===4) && <CarHistoryTable key={tab} monitor={true} approvalOnly={tab===4} vehicles={vehicles} drivers={drivers} refreshToken={historyRefresh} actions={b=><Stack direction="row" alignItems="center" justifyContent="flex-end" flexWrap="wrap" gap={.25}>{canRemovePassenger(b,user)&&<Button size="small" disabled={busy} onClick={()=>setDetails(b)}>{tr("Manage passengers","Quản lý hành khách")}</Button>}{futureStatus.includes(b.status)&&<Tooltip title={uiText("Adjust time")}><IconButton size="small" aria-label={uiText("Adjust time")} disabled={busy} onClick={()=>setRescheduling(b)}><EditCalendarOutlined fontSize="small"/></IconButton></Tooltip>}{b.status==='PENDING_APPROVAL'?<ApprovalActions booking={b} user={user} disabled={busy||Boolean(approvalDecision)||approval.blocked(b)} onDecision={decideApproval}/>:tab===3&&readyForScheduling(b)&&rows.some(r=>r.id===b.id&&readyForScheduling(r))?<Button size="small" onClick={()=>{setTab(waitingForReturn(b)?5:0);setSearch('');setDay('');setDestination('');setPage(0);open([b],'assign');}}>{uiText("Assign")}</Button>:tab===3&&pendingStatus.includes(b.status)&&rows.some(r=>r.id===b.id&&pendingStatus.includes(r.status))?<Stack direction="row" gap={.25}><Button size="small" onClick={()=>open([b],'pending')}>{uiText("Revise time")}</Button><Button size="small" color="error" onClick={()=>open([b],'unable')}>{uiText("Close")}</Button></Stack>:null}{deleteAction(b)}</Stack>}/>}
    </CarPanel>
    {editing&&<NewCarRequestPage key={editing.id} editing={editing} onClose={()=>setEditing(null)} onSubmitted={requestEdited}/>}
    {deleting&&<DeleteRequestDialog booking={deleting} user={user} onClose={()=>setDeleting(null)} onCompleted={()=>{setDeleting(null);setDetails(null);setSelected([]);setSuccess("Request deleted successfully.");setHistoryRevision(n=>n+1);void refresh();}}/>}
    {rescheduling&&<RescheduleDialog booking={rescheduling} onClose={()=>setRescheduling(null)} onCompleted={()=>{setRescheduling(null);setDetails(null);setSuccess('Schedule updated successfully.');setHistoryRevision(n=>n+1);void refresh();}}/>}
    {approvalDecision&&<ApprovalDialog decision={approvalDecision} user={user} onClose={()=>setApprovalDecision(null)} onCompleted={approvalCompleted}/>}
    <ConfirmDialog open={Boolean(returnConfirmation)} title={tr('Return to assignment','Chuyển về chờ phân xe')} message={returnConfirmation?.wholeTrip?tr('Return all requests in this trip to awaiting assignment and release its car and driver? Approval will be retained.','Chuyển toàn bộ yêu cầu của chuyến này về chờ phân xe và thu hồi xe, tài xế? Phê duyệt hiện tại vẫn được giữ nguyên.'):tr('Return this request to awaiting assignment? Other passengers keep their trip.','Chuyển yêu cầu này về chờ phân xe? Các khách khác vẫn giữ chuyến.')} confirmText={tr('Return to assignment','Chuyển về chờ phân xe')} confirmColor="primary" onClose={()=>setReturnConfirmation(null)} onConfirm={confirmReturnToAssignment}/>
    <EndTripDialog user={user} trip={canEnd?trips.find(t=>t.key===endingKey):null} onClose={()=>setEndingKey(null)} onCompleted={()=>{setEndingKey(null);setSuccess('Trip completed. Car and driver released.');setHistoryRevision(n=>n+1);refresh();loadResources();}}/>
    <Dialog open={Boolean(actionModal)} onClose={()=>!busy&&closeAction()} fullWidth maxWidth="sm"><DialogTitle fontWeight={650}><Stack direction="row" alignItems="center" gap={1}><ResourceIcon/>{uiText(({assign:'Create trip',join:'Add to existing trip',change:'Change car / driver',pending:'Set request to pending',unable:'Unable to assign','self-return':'Self-arranged return'})[mode])}</Stack></DialogTitle><DialogContent dividers>{actionModal&&editor}</DialogContent><DialogActions><Button disabled={busy} onClick={closeAction}>{uiText("Cancel")}</Button><Button variant="contained" disabled={busy||invalid} color={mode==='unable'?'error':'primary'} onClick={submit}>{busy?uiText("Saving…"):mode==='join'?tr('Confirm shared trip','Xác nhận ghép chuyến'):mode==='change'?uiText("Save changes"):uiText("Confirm & Notify")}</Button></DialogActions></Dialog>
    <Dialog open={Boolean(details)} onClose={()=>setDetails(null)} fullWidth maxWidth="md"><DialogTitle>{uiText("Request details")}</DialogTitle><DialogContent dividers>{details&&<><CompactRoute pickup={details.pickupLocation} destination={details.destination} status={<CarStatus status={requestDisplayStatus(details)}/>}/>{details.vehicleId&&<Stack direction="row" alignItems="center" gap={1} sx={{mb:1}}><VehiclePhoto booking={details} width={100} height={60}/><Typography variant="body2">{details.assignedVehicleName}</Typography></Stack>}<DetailGrid columns={3} fields={[["Requester",details.requesterName],["Department",details.department],["Manager",details.managerApprovalExempt?uiText("Not required"):details.managerEmail],["Trip type",uiText(journeyTypeLabel(details))],["Trip leg",journeyTypeLabel(details)==='Round Trip'?uiText(journeyLegLabel(details)):null],["Requested pickup",dateText(details.requestedPickupAt||showPickup(details))],["Preferred return pickup (optional)",dateText(details.preferredReturnAt)],["Pickup",dateText(showPickup(details))],["Estimated arrival",dateText(showArrival(details))],["Passengers",details.passengers],["Car",details.assignedVehiclePlate],["Driver",details.assignedDriverName],[details.startedAutomatically===true?"System start":"Actual start",details.startedAt&&dateText(details.startedAt)],["Actual completion",details.completedAt&&dateText(details.completedAt)],["Recorded at",details.completionRecordedAt&&dateText(details.completionRecordedAt)],["Purpose",details.purpose,true],["Completion note",details.completionNote,true],["Pending reason",details.pendingReason,true],["Assignment note",details.assignmentNote,true],["Reason for deletion",details.adminDeleteReason,true],["Deleted at",details.adminDeletedAt&&dateText(details.adminDeletedAt)]]}/><PassengerList bookings={[details]} user={user} onRemove={openPassengerRemoval} disabled={busy}/></>}</DialogContent><DialogActions sx={{flexWrap:"wrap"}}>{details&&details.status==='PENDING_APPROVAL'&&<ApprovalActions booking={details} user={user} disabled={busy||Boolean(approvalDecision)||approval.blocked(details)} onDecision={decideApproval}/>}{details&&readyForScheduling(details)&&rows.some(r=>r.id===details.id&&readyForScheduling(r))&&<Button variant="contained" disabled={busy} onClick={()=>{const b=rows.find(r=>r.id===details.id&&readyForScheduling(r));if(!b)return;setDetails(null);setTab(waitingForReturn(b)?5:0);setSearch('');setDay('');setDestination('');setPage(0);open([b],'assign');}}>{uiText("Assign")}</Button>}{details&&canEditCarRequest(details,user)&&<Button startIcon={<EditOutlined/>} onClick={()=>{setEditing(details);setDetails(null);}}>{uiText("Edit request")}</Button>}{details&&futureStatus.includes(details.status)&&<Button startIcon={<EditCalendarOutlined/>} onClick={()=>{setRescheduling(details);setDetails(null);}}>{uiText("Adjust time")}</Button>}{details&&<DeleteRequestAction booking={details} user={user} onDelete={b=>{setDetails(null);setDeleting(b);}}/>}{details&&<HistoryButton bookingId={details.id}/>}<Button onClick={()=>setDetails(null)}>{uiText("Close")}</Button></DialogActions></Dialog>
    <Dialog open={Boolean(passengerRemoval)} onClose={()=>!busy&&setPassengerRemoval(null)} fullWidth maxWidth="xs">
      <DialogTitle>{tr('Remove passenger','Xóa hành khách')}</DialogTitle>
      <DialogContent dividers><Stack spacing={2}>
        <Typography>{tr('Remove','Xóa')} <strong>{passengerRemoval?.booking.passengerDetails?.[passengerRemoval.index]?.fullName}</strong>?</Typography>
        <Typography variant="body2" color="text.secondary">{tr('One seat will be released. Approval, vehicle and driver remain unchanged. Removing from the outbound leg also updates an existing unstarted return leg.','Giải phóng một ghế, giữ nguyên phê duyệt, xe và tài xế. Xóa ở lượt đi cũng cập nhật lượt về đã tạo nhưng chưa bắt đầu.')}</Typography>
        <TextField autoFocus required fullWidth multiline minRows={2} label={tr('Reason','Lý do')} value={removalReason} onChange={e=>setRemovalReason(e.target.value)} inputProps={{maxLength:500}} disabled={busy}/>
        {removalError&&<Alert severity="error">{removalError}</Alert>}
      </Stack></DialogContent>
      <DialogActions><Button disabled={busy} onClick={()=>setPassengerRemoval(null)}>{uiText('Cancel')}</Button><Button color="error" variant="contained" disabled={busy||!removalReason.trim()||!passengerRemoval} onClick={confirmPassengerRemoval}>{tr('Remove passenger','Xóa hành khách')}</Button></DialogActions>
    </Dialog>
  </Box>;
}
