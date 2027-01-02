import {TripTimelineAction} from "./TripTimelineDrawer";
import { PurposeCell, MoreActions, TableActions } from './TableControls';
import { TableRoute, TableRouteMeta } from './RouteDisplay';
import { companyInstant } from '../utils/date.js';
import PassengerList from "./PassengerList";
import { canCancelMyRequest, canEditMyRequest, myRequestDisplayStatus, sameRequestVersion } from './myRequestState.js';
import { auditDisplay } from './auditDisplay.js';
import NewCarRequestPage from './NewCarRequestPage';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { tr, t as uiText, useLanguage } from '../i18n/language';
import VehiclePhoto from './VehiclePhoto';
import { Tabs, Tab } from '@mui/material';
import { proposalExpired, journeyLegLabel, journeyTypeLabel, displayPickup, pickupSortTime, displayArrival } from './carTripUtils';
import { CompactRoute, DetailGrid } from './CompactDetails';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import MainCard from '../components/MainCard';
import PageHeader from '../components/PageHeader';
import DataTable from '../components/DataTable';
import { formatDateTime } from '../utils/date';
import { useAuth } from '../context/AuthContext';
import { canManageCars } from '../auth/roles.js';
import { carApi, CarStatus, statusLabels, Message, ReloadButton, useCarLoad } from './CarShared';

const statusOptions = Object.entries(statusLabels).filter(([key])=>key!=='DISPATCH_DRAFT').map(([value, label]) => ({ value, label }));
const show = (value) => value == null || value === '' ? '-' : value;
const route = (row) => `${show(row.pickupLocation)} → ${show(row.destination)}`;
const vehicle = (row) => (row.dispatchApprovalPending||row.dispatchDraft)?'-':[row.assignedVehicleName, row.assignedVehiclePlate].filter(Boolean).join(' · ') || '-';
const hasProposal = (row) => row.status === 'PENDING_ASSIGNMENT' && Boolean(row.proposedPickupAt && row.proposedReturnAt) && !proposalExpired(row);
const actionLabels = { cancel: 'Cancel Request', 'accept-proposal': 'Accept Proposed Time', 'decline-proposal': 'Decline Proposed Time' };

function CarRequestHistory({ bookingId, updatedAt }) {
  useLanguage();

  const [state, setState] = useState({ loading: true, rows: [], error: '' });
  useEffect(() => {
    if (!bookingId) return undefined;
    let active = true;
    setState({ loading: true, rows: [], error: '' });
    carApi.get(`/car-bookings/${encodeURIComponent(bookingId)}/history`)
      .then((rows) => { if (active) setState({ loading: false, rows: Array.isArray(rows) ? rows : [], error: '' }); })
      .catch((error) => { if (active) setState({ loading: false, rows: [], error: error.message || 'Unable to load history.' }); });
    return () => { active = false; };
  }, [bookingId, updatedAt]);
  return <Box sx={{ mt: 1.5, pt: 1.2, borderTop: '1px solid #E5ECF3' }}>

    {state.loading && <Stack direction="row" alignItems="center" gap={1}><CircularProgress size={15}/><Typography variant="caption">{uiText("Loading history...")}</Typography></Stack>}
    {state.error && <Alert severity="warning" sx={{ fontSize: '.78rem' }}>{uiText(state.error)}</Alert>}
    {!state.loading && !state.error && !state.rows.length && <Typography variant="caption" color="text.secondary">{uiText("No recorded actions.")}</Typography>}
    <Stack spacing={1}>{state.rows.map((item, i) => <Box key={item.id || i} sx={{ pl: 1.25, borderLeft: '3px solid #9DBDEF', overflowWrap: 'anywhere' }}>
      <Typography sx={{ fontSize: '.78rem', fontWeight: 650, color: '#29496D' }}>{uiText(item.action)===item.action?String(item.action||'').replaceAll('_',' '):uiText(item.action)} · {item.actorName || 'System'}</Typography>
      <Typography sx={{ fontSize: '.78rem', color: '#7287A0' }}>{formatDateTime(item.createdAt)}</Typography>
      {auditDisplay(item.details) && <Typography sx={{ fontSize: '.7rem', color: '#5D7188', whiteSpace: 'pre-wrap' }}>{auditDisplay(item.details).replace(/;\s*(After:)/g,";\n$1")}</Typography>}
    </Box>)}</Stack>
  </Box>;
}

export default function MyCarBookingsPage() {
  useLanguage();

  const navigate = useNavigate();
  const location = useLocation();
  const { user, isReadOnly, canCreateBooking } = useAuth();
  const readOnly = isReadOnly || user?.role === 'VIEWER';
  const canManageFleet = canManageCars(user);
  const { rows, loading, refreshing, error, setError, refresh } = useCarLoad(canManageFleet ? '/car-bookings/admin' : '/car-bookings/mine', {pollMs:5000});
  const sharedLoad=useCarLoad('/car-bookings/shared');
  const sharedData=useMemo(()=>(Array.isArray(sharedLoad.rows)?sharedLoad.rows:[]).map(row=>({...row,pickupSortTime:pickupSortTime(row),sharedReadOnly:true,route:route(row),vehicle:vehicle(row),driver:(row.dispatchApprovalPending||row.dispatchDraft)?'-':row.assignedDriverName||'-'})),[sharedLoad.rows]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing,setEditing]=useState(null);
  const [viewId, setViewId] = useState(null);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState(location.state?.submitted ? 'Your request was submitted to your Manager. Email will be sent when SMTP is configured.' : '');
  const data = useMemo(() => (Array.isArray(rows) ? rows : []).map((row) => ({ ...row, pickupSortTime: pickupSortTime(row), ownerFilter: row.requesterId === user?.id ? 'MINE' : 'OTHERS', displayStatus: myRequestDisplayStatus(row), route: route(row), vehicle: vehicle(row), vehicleFilter: (row.dispatchApprovalPending||row.dispatchDraft)?'__unassigned__':row.vehicleId || row.assignedVehiclePlate || (vehicle(row) === '-' ? '__unassigned__' : vehicle(row)), driver: (row.dispatchApprovalPending||row.dispatchDraft)?'-':row.assignedDriverName || '-' })), [rows, user?.id]);
  const vehicleOptions = useMemo(() => [...new Map(data.map((row) => [row.vehicleFilter, { value: row.vehicleFilter, label: row.vehicle === '-' ? 'Not assigned' : row.vehicle }])).values()].sort((a,b) => a.label.localeCompare(b.label)), [data]);
  const upcoming=data.filter(r=>!r.dispatchApprovalPending&&!r.dispatchDraft&&['ASSIGNED','IN_PROGRESS'].includes(r.status)).sort((a,b)=>a.pickupSortTime-b.pickupSortTime).filter(r=>r.status==='IN_PROGRESS'||companyInstant(r.returnAt)>Date.now());
  const view = data.find((row) => row.id === viewId)||sharedData.find(row=>row.id===viewId);
  useEffect(() => {
    const id = searchParams.get('booking');
    if (id && (data.some(row=>row.id===id)||sharedData.some(row=>row.id===id))) {
      if(!data.some(row=>row.id===id))setTripTab(2);
      setViewId(id);
      setSearchParams((previous) => { const next = new URLSearchParams(previous); next.delete('booking'); return next; }, { replace: true });
    }
  }, [searchParams, data, sharedData, setSearchParams]);
  const cancelAllowed = row => canCancelMyRequest(row,user);
  const targetLive=target?data.find(r=>r.id===target.row.id):null;
  const targetValid=Boolean(targetLive&&targetLive.version===target?.row.version&&(target?.action==='cancel'?cancelAllowed(targetLive):hasProposal(targetLive)&&companyInstant(targetLive.responseDeadline)>Date.now()));
  // Recheck server state before opening a mutation dialog: a manager may have
  // rejected this request since the last background refresh.
  const checkAction = async (row,allowed,open) => {
    if (readOnly || submitLock.current || !allowed(row)) return;
    submitLock.current=true;setBusy(true);setError('');
    try {
      const latest=await carApi.get(`/car-bookings/${encodeURIComponent(row.id)}`);
      if (!sameRequestVersion(row,latest)||!allowed(latest)) {
        await refresh();setError(uiText('Request changed. Close and reopen this action.'));return;
      }
      open();
    } catch(e) { await refresh();setError(e.message||'Unable to refresh data.'); }
    finally {submitLock.current=false;setBusy(false);}
  };
  const openEdit = row => checkAction(row,b=>canEditMyRequest(b,user),()=>{setEditing(row);setViewId(null);});
  const openAction = (row, action) => {
    if(row.sharedReadOnly||row.requesterId!==user?.id)return;
    return checkAction(row,b=>!b.sharedReadOnly&&b.requesterId===user?.id&&(action==='cancel'?cancelAllowed(b):hasProposal(b)),()=>{setActionError('');setTarget({row,action});});
  };
  // A rejection arriving while the edit dialog is open invalidates it.
  useEffect(()=>{if(editing){const current=data.find(b=>b.id===editing.id);if(current&&!canEditMyRequest(current,user)){setEditing(null);setError(uiText('Request changed. Close and reopen this action.'));}}},[editing,data,user,setError]);
  const closeAction = () => { if (!submitLock.current) { setTarget(null); setActionError(''); } };
  async function confirmAction() {
    if (!target || !targetValid || readOnly || target.row.sharedReadOnly || target.row.requesterId!==user?.id || submitLock.current) return;
    submitLock.current = true; setBusy(true); setActionError(''); setError(''); setSuccess('');
    try {
      await carApi.patch(`/car-bookings/${encodeURIComponent(target.row.id)}/${target.action}`,{version:target.row.version??null});
      setTarget(null);
      setSuccess(target.action === 'cancel' ? 'Car request cancelled.' : `Proposed time ${target.action === 'accept-proposal' ? 'accepted' : 'declined'}. Admin notified.`);
      await refresh();
    } catch (e) { if(e.status===409||e.status===403||e.code==='STALE_BOOKING'||e.code==='INVALID_STATUS'||e.code==='FORBIDDEN')await refresh();setActionError(e.message || 'Unable to update request.'); }
    finally { submitLock.current = false; setBusy(false); }
  }
  const [tripTab,setTripTab]=useState(0);
  const actionIcons = (row) => <TableActions>
    <Tooltip title={uiText("View")}><IconButton aria-label={uiText("View request")} size="small" onClick={() => setViewId(row.id)}><VisibilityOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>
    {!readOnly && canEditMyRequest(row,user) && <Tooltip title={uiText("Edit request")}><IconButton aria-label={uiText("Edit request")} size="small" disabled={busy} onClick={()=>openEdit(row)}><EditOutlined sx={{fontSize:17}}/></IconButton></Tooltip>}
    {!readOnly && row.requesterId === user?.id && hasProposal(row) && <>
      <Tooltip title={uiText("Accept proposed time")}><IconButton aria-label={uiText("Accept proposed time")} size="small" color="success" onClick={() => openAction(row, 'accept-proposal')}><CheckOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>
      <Tooltip title={uiText("Decline proposed time")}><IconButton aria-label={uiText("Decline proposed time")} size="small" color="warning" onClick={() => openAction(row, 'decline-proposal')}><CloseOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>
    </>}
    <MoreActions items={[!readOnly&&cancelAllowed(row)&&{label:uiText('Cancel request'),danger:true,disabled:busy,onClick:()=>openAction(row,'cancel')} ]}/>
  </TableActions>;
  return <Box className="desktop-workspace">
    <PageHeader
      title={canManageFleet ? tr('Car Requests', 'Danh sách yêu cầu đặt xe') : (readOnly ? uiText("My Car Requests (read-only)") : uiText("My Car Requests"))}
      subtitle={canManageFleet ? tr('All company car booking requests. Filter by scope to view only your own requests.', 'Toàn bộ yêu cầu đặt xe của công ty. Chọn bộ lọc Phạm vi để xem riêng yêu cầu của bạn.') : (readOnly ? uiText("Your car request history (read-only)") : uiText("Complete list of your car booking requests"))}
      actions={<Stack direction="row" spacing={1}><ReloadButton onClick={()=>{void refresh();void sharedLoad.refresh();}} loading={loading||refreshing||sharedLoad.loading||sharedLoad.refreshing}/>{!readOnly && canCreateBooking && <Button variant="contained" size="small" startIcon={<AddOutlined/>} onClick={() => navigate('/car-calendar?new=1')}>{uiText("New Request")}</Button>}</Stack>}/>
    <Message error={error} success={success}/>
    <Tabs value={tripTab} onChange={(_,v)=>setTripTab(v)} sx={{flexShrink:0}}><Tab label={uiText("All Legs")}/><Tab label={`${uiText("Upcoming")} (${upcoming.length})`}/><Tab label={`${tr("Shared Trips","Chuyến đi chung")} (${sharedData.length})`}/></Tabs>
    {tripTab===1&&<MainCard content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <DataTable rows={upcoming} loading={loading} searchable={false} emptyMessage={uiText('No upcoming trips.')} tableMinWidth={1200} fixedLayout columns={[
        {key:'route',label:'Route',render:r=><Box><TableRoute pickup={r.pickupLocation} destination={r.destination}/><TableRouteMeta leg={uiText(journeyLegLabel(r))}/></Box>},
        {key:'purpose',label:'Reason / Purpose',width:155,render:r=><PurposeCell value={r.purpose}/>},
        {key:'pickupSortTime',label:'Pickup Time',width:140,render:r=>formatDateTime(displayPickup(r))},
        {key:'returnAt',label:'Estimated arrival',width:140,render:r=>formatDateTime(displayArrival(r))},
        {key:'vehicle',label:'Car / Driver',width:175,render:r=><Stack direction="row" alignItems="center" gap={.5}>{r.vehicleId&&<VehiclePhoto booking={r} width={54} height={34}/>}<Box sx={{minWidth:0}}><Typography variant="body2">{r.vehicle}</Typography><Typography variant="caption" color="text.secondary">{r.driver}</Typography></Box></Stack>},
        {key:'passengers',label:'People',width:75,align:'center'},
        {key:'status',label:'Status',render:r=><CarStatus status={myRequestDisplayStatus(r)}/>},
        {key:'actions',label:'Actions',width:100,sortable:false,render:r=><Button size="small" onClick={()=>setViewId(r.id)}>{uiText('Details')}</Button>}
      ]}/>
    </MainCard>}
    {tripTab===0&&<MainCard content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <DataTable loading={loading} rows={data} tableMinWidth={canManageFleet ? 1630 : 1500} fixedLayout
        searchFields={canManageFleet ? [{ key: 'route', label: 'Route' }, { key: 'purpose', label: 'Purpose' }, { key: 'requesterName', label: 'Requester' }] : [{ key: 'route', label: 'Route' }, { key: 'purpose', label: 'Purpose' }]}
        filters={[
          ...(canManageFleet ? [{ key: 'ownerFilter', label: tr('Scope', 'Phạm vi'), options: [{ value: 'MINE', label: tr('My requests', 'Yêu cầu của tôi') }, { value: 'OTHERS', label: tr('Other users', 'Người dùng khác') }], width: 165 }] : []),
          { key: 'displayStatus', label: 'Statuses', options: statusOptions, width: 175 },
          { key: 'vehicleFilter', label: 'Cars', options: vehicleOptions, width: 175 }
        ]}
        columns={[
          { key: 'route', label: 'Route', render: (row) => <Box sx={{minWidth:0}}><Button variant="text" size="small" onClick={() => setViewId(row.id)} sx={{ p: 0, width:'100%', minWidth:0, textAlign:'left', justifyContent:'flex-start', textTransform:'none' }}><TableRoute pickup={row.pickupLocation} destination={row.destination}/></Button><TableRouteMeta leg={uiText(journeyLegLabel(row))} /></Box> },
          ...(canManageFleet ? [{ key: 'requesterName', label: 'Requester', width: 130, cellSx: { overflowWrap: 'break-word' } }] : []),
          {key:"purpose",label:"Reason / Purpose",width:165,render:row=><PurposeCell value={row.purpose}/>},
          { key: 'vehicle', label: 'Car', width:100, cellSx:{overflowWrap:'break-word'} },
          { key: 'driver', label: 'Driver', width:100, cellSx:{overflowWrap:'break-word'} },
          { key: 'pickupSortTime', label: 'Pickup Time', width:125, cellSx:{whiteSpace:'nowrap'}, render: (row) => formatDateTime(displayPickup(row)) },
          { key: 'returnAt', label: 'Estimated arrival', width:145, cellSx:{whiteSpace:'nowrap'}, render: (row) => formatDateTime(displayArrival(row)) },
          { key: 'passengers', label: 'People', width:76, align: 'center' },
          { key: 'createdAt', label: 'Requested At', width:125, cellSx:{whiteSpace:'nowrap'}, render: (row) => formatDateTime(row.createdAt) },
          { key: 'status', label: 'Status', render: (row) => <CarStatus status={myRequestDisplayStatus(row)}/> },
          { key: 'actions', label: 'Actions', width:210, sortable: false, align: 'right', render: actionIcons }
        ]}/>
    </MainCard>}
    {tripTab===2&&<MainCard content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <Alert severity="info">{tr('Trips booked by another employee that include your email. You can view the trip but cannot change it.','Chuyến xe do nhân viên khác đặt có email của bạn. Bạn chỉ được xem, không được thay đổi.')}</Alert>
      <Message error={sharedLoad.error}/>
      <DataTable loading={sharedLoad.loading} rows={sharedData} tableMinWidth={1340} fixedLayout searchFields={[{key:'route',label:'Route'},{key:'requesterName',label:'Requester'}]} columns={[
        {key:'route',label:'Route',render:r=><Button size="small" onClick={()=>setViewId(r.id)} sx={{p:0,width:'100%',minWidth:0,textTransform:'none',textAlign:'left',justifyContent:'flex-start'}}><TableRoute pickup={r.pickupLocation} destination={r.destination}/></Button>},
        {key:'purpose',label:'Reason / Purpose',width:165,render:r=><PurposeCell value={r.purpose}/>},{key:'requesterName',label:'Requester',width:125},{key:'pickupSortTime',label:'Pickup Time',width:135,render:r=>formatDateTime(displayPickup(r))},{key:'returnAt',label:'Estimated arrival',width:145,render:r=>formatDateTime(displayArrival(r))},
        {key:'vehicle',label:'Car',width:95},{key:'driver',label:'Driver',width:95},{key:'status',label:'Status',render:r=><CarStatus status={myRequestDisplayStatus(r)}/>},
        {key:'actions',label:'Actions',width:100,sortable:false,render:r=><Button size="small" onClick={()=>setViewId(r.id)}>{uiText('View')}</Button>}
      ]}/>
    </MainCard>}
    <Dialog open={Boolean(view)} onClose={() => setViewId(null)} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontSize: '.95rem', fontWeight: 650 }}>{uiText("Car Request Details")}</DialogTitle>
      <DialogContent dividers>{view && <>
        <CompactRoute pickup={view.pickupLocation} destination={view.destination} status={<CarStatus status={myRequestDisplayStatus(view)}/>}/>
        {view.vehicleId&&!view.dispatchApprovalPending&&<Stack direction="row" alignItems="center" gap={1} sx={{mb:1}}><VehiclePhoto booking={view} width={100} height={60}/><Typography variant="body2">{view.assignedVehicleName}</Typography></Stack>}
        {view.sharedReadOnly?<><Alert severity="info" sx={{mb:1}}>{tr('Read-only passenger access','Quyền hành khách – chỉ xem')}</Alert><DetailGrid columns={3} fields={[
          ['Requester',view.requesterName],['Trip type',uiText(journeyTypeLabel(view))],['Trip leg',journeyTypeLabel(view)==='Round Trip'?uiText(journeyLegLabel(view)):null],['Passengers',view.passengers],['Pickup time',formatDateTime(displayPickup(view))],['Estimated arrival',formatDateTime(displayArrival(view))],['Car',view.vehicle],['Driver',view.driver],['Driver phone',view.assignedDriverPhone],['Proposed pickup',formatDateTime(view.proposedPickupAt)],['Proposed return',formatDateTime(view.proposedReturnAt)],['Response deadline',formatDateTime(view.responseDeadline)],['Started at',formatDateTime(view.startedAt)],['Completed at',formatDateTime(view.completedAt)]
        ]}/></>:<><DetailGrid columns={3} fields={[
          ['Purpose' , view.purpose,true], ['Requester', view.requesterName], ['Requester email', view.requesterEmail], ['Department', view.department], ['Manager email', view.managerApprovalExempt?uiText("Not required"):view.managerEmail],
          ['Trip type',uiText(journeyTypeLabel(view))],['Trip leg',journeyTypeLabel(view)==='Round Trip'?uiText(journeyLegLabel(view)):null], ['Pickup time', formatDateTime(displayPickup(view))], ['Estimated arrival', formatDateTime(displayArrival(view))], ['Passengers', view.passengers], ['Requested at', formatDateTime(view.createdAt)], ['Approved at', formatDateTime(view.approvedAt)], ['Rejected at', view.rejectedAt&&formatDateTime(view.rejectedAt)], ['Manager note / rejection reason', view.managerNote,true],
          ['Car', view.vehicle], ['Driver', view.driver], ['Driver phone', view.dispatchApprovalPending?null:view.assignedDriverPhone], ['Assigned at', view.dispatchApprovalPending?null:formatDateTime(view.assignedAt)], ['Assignment note', view.dispatchApprovalPending?null:view.assignmentNote,true], [tr('Dispatch review note','Ý kiến duyệt phương án'),view.dispatchReviewNote,true], ['Pending reason', view.pendingReason,true], ['Reason for deletion',view.adminDeleteReason,true], ['Deleted at',view.adminDeletedAt&&formatDateTime(view.adminDeletedAt)], ['Response deadline', formatDateTime(view.responseDeadline)], ['Proposed pickup', formatDateTime(view.proposedPickupAt)], ['Proposed return', formatDateTime(view.proposedReturnAt)], [view.startedAutomatically===true?'System start':'Started at', formatDateTime(view.startedAt)], [view.completedAutomatically===true?'System completion (scheduled)':'Completed at', formatDateTime(view.completedAt)], ['Cancelled at', formatDateTime(view.cancelledAt)], ['Closure reason', view.closedReason,true]
        ]}/>
        <PassengerList bookings={[view]}/>
        <Box component="details" sx={{mt:1.5,pt:1,borderTop:'1px solid',borderColor:'divider'}}><Typography component="summary" variant="body2" fontWeight={650} sx={{cursor:'pointer'}}>{uiText("Activity history")}</Typography><CarRequestHistory bookingId={view.id} updatedAt={view.updatedAt}/></Box></>}
      </>}</DialogContent>
      <DialogActions>{view&&<TripTimelineAction booking={view} readOnly/>}{view&&!view.sharedReadOnly&&!readOnly&&canEditMyRequest(view,user)&&<Button startIcon={<EditOutlined/>} disabled={busy} onClick={()=>openEdit(view)}>{uiText("Edit request")}</Button>}{view && !view.sharedReadOnly && !readOnly && hasProposal(view) && <><Button color="success" onClick={() => openAction(view, 'accept-proposal')}>{uiText("Accept time")}</Button><Button color="warning" onClick={() => openAction(view, 'decline-proposal')}>{uiText("Decline")}</Button></>}<Button onClick={() => setViewId(null)}>{uiText("Close")}</Button></DialogActions>
    </Dialog>
    {editing&&<NewCarRequestPage key={editing.id} editing={editing} onClose={()=>setEditing(null)} onSubmitted={()=>{setEditing(null);setSuccess('Request updated successfully.');void refresh();}}/>}
    <Dialog open={Boolean(target)} onClose={busy ? undefined : closeAction} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontSize: '.95rem', fontWeight: 650 }}>{target ? uiText(actionLabels[target.action]) : ''}</DialogTitle>
      <DialogContent sx={{ pt: 1, pb: 1.5 }}>{target && <Stack spacing={1}>
        <Typography sx={{ fontSize: '.81rem', color: '#5C6B7A' }}>{target.action === 'cancel' ? uiText("Cancel this car request? The request history will be retained.") : uiText("Confirm your response to the proposed schedule. Admin will be notified.")}</Typography>
        <DetailGrid fields={target.action === 'cancel' ? [['Route', target.row.route], [tr('Pickup time','Giờ đón'), formatDateTime(target.row.pickupAt)]] : [['Route', target.row.route], ['Current pickup', formatDateTime(target.row.pickupAt)], ['Current return', formatDateTime(target.row.returnAt)], ['Proposed pickup', formatDateTime(target.row.proposedPickupAt)], ['Proposed return', formatDateTime(target.row.proposedReturnAt)], ['Response deadline', formatDateTime(target.row.responseDeadline)]]}/>
        {!targetValid&&<Alert severity="warning">{tr("Request changed. Close and reopen this action.","Yêu cầu đã thay đổi. Đóng và mở lại thao tác.")}</Alert>}
        {actionError && <Alert severity="error">{uiText(actionError)}</Alert>}
      </Stack>}</DialogContent>
      <DialogActions><Button disabled={busy} onClick={closeAction}>{uiText("Back")}</Button><Button disabled={busy || readOnly || !targetValid} variant="contained" color={target?.action === 'accept-proposal' ? 'success' : 'warning'} onClick={confirmAction}>{busy ? uiText("Processing...") : target ? uiText(actionLabels[target.action]) : uiText("Confirm")}</Button></DialogActions>
    </Dialog>
  </Box>;
}
