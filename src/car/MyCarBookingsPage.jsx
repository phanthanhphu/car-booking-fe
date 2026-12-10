import RouteDisplay from './RouteDisplay';
import { companyInstant } from '../utils/date.js';
import PassengerList from "./PassengerList";
import { canEditCarRequest } from './approvalPermissions.js';
import { auditDisplay } from './auditDisplay.js';
import NewCarRequestPage from './NewCarRequestPage';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { tr, t as uiText, useLanguage, paginationText, paginationAria } from '../i18n/language';
import VehiclePhoto from './VehiclePhoto';
import { Tabs, Tab, TablePagination } from '@mui/material';
import { proposalExpired, requestDisplayStatus, journeyLegLabel, journeyTypeLabel, showPickup, showArrival, isReturnLeg } from './carTripUtils';
import { CompactRoute, DetailGrid } from './CompactDetails';
import { PAGE_SIZES, paginate } from './pagination';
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
import { carApi, CarStatus, statusLabels, Message, ReloadButton, useCarLoad, futureStatus } from './CarShared';

const statusOptions = Object.entries(statusLabels).map(([value, label]) => ({ value, label }));
const show = (value) => value == null || value === '' ? '-' : value;
const route = (row) => `${show(row.pickupLocation)} → ${show(row.destination)}`;
const vehicle = (row) => [row.assignedVehicleName, row.assignedVehiclePlate].filter(Boolean).join(' · ') || '-';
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
    {state.error && <Alert severity="warning" sx={{ fontSize: '.78rem' }}>{state.error}</Alert>}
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
  const { rows, loading, refreshing, error, setError, refresh } = useCarLoad('/car-bookings/mine');
  const sharedLoad=useCarLoad('/car-bookings/shared');
  const sharedData=useMemo(()=>(Array.isArray(sharedLoad.rows)?sharedLoad.rows:[]).map(row=>({...row,sharedReadOnly:true,route:route(row),vehicle:vehicle(row),driver:row.assignedDriverName||'-'})),[sharedLoad.rows]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing,setEditing]=useState(null);
  const [viewId, setViewId] = useState(null);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState(location.state?.submitted ? 'Your request was submitted to your Manager. Email will be sent when SMTP is configured.' : '');
  const data = useMemo(() => (Array.isArray(rows) ? rows : []).map((row) => ({ ...row, displayStatus: requestDisplayStatus(row), route: route(row), vehicle: vehicle(row), vehicleFilter: row.vehicleId || row.assignedVehiclePlate || (vehicle(row) === '-' ? '__unassigned__' : vehicle(row)), driver: row.assignedDriverName || '-' })), [rows]);
  const vehicleOptions = useMemo(() => [...new Map(data.map((row) => [row.vehicleFilter, { value: row.vehicleFilter, label: row.vehicle === '-' ? 'Not assigned' : row.vehicle }])).values()].sort((a,b) => a.label.localeCompare(b.label)), [data]);
  const upcoming=data.filter(r=>['ASSIGNED','IN_PROGRESS'].includes(r.status)).sort((a,b)=>companyInstant(a.pickupAt)-companyInstant(b.pickupAt)).filter(r=>r.status==='IN_PROGRESS'||companyInstant(r.returnAt)>Date.now());
  const view = data.find((row) => row.id === viewId)||sharedData.find(row=>row.id===viewId);
  useEffect(() => {
    const id = searchParams.get('booking');
    if (id && (data.some(row=>row.id===id)||sharedData.some(row=>row.id===id))) {
      if(!data.some(row=>row.id===id))setTripTab(2);
      setViewId(id);
      setSearchParams((previous) => { const next = new URLSearchParams(previous); next.delete('booking'); return next; }, { replace: true });
    }
  }, [searchParams, data, sharedData, setSearchParams]);
  const openAction = (row, action) => { if(row.sharedReadOnly||row.requesterId!==user?.id)return;setActionError(''); setTarget({ row, action }); };
  const closeAction = () => { if (!submitLock.current) { setTarget(null); setActionError(''); } };
  async function confirmAction() {
    if (!target || readOnly || target.row.sharedReadOnly || target.row.requesterId!==user?.id || submitLock.current) return;
    submitLock.current = true; setBusy(true); setActionError(''); setError(''); setSuccess('');
    try {
      await carApi.patch(`/car-bookings/${encodeURIComponent(target.row.id)}/${target.action}`);
      setTarget(null);
      setSuccess(target.action === 'cancel' ? 'Car request cancelled.' : `Proposed time ${target.action === 'accept-proposal' ? 'accepted' : 'declined'}. Admin notified.`);
      await refresh();
    } catch (e) { setActionError(e.message || 'Unable to update request.'); }
    finally { submitLock.current = false; setBusy(false); }
  }
  const [tripTab,setTripTab]=useState(0);
  const [upPage,setUpPage]=useState(0), [upSize,setUpSize]=useState(10);
  const upcomingPage=paginate(upcoming,upPage,upSize);
  const actionIcons = (row) => <Stack direction="row" justifyContent="flex-end" spacing={.1}>
    <Tooltip title={uiText("View")}><IconButton aria-label={uiText("View request")} size="small" onClick={() => setViewId(row.id)}><VisibilityOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>
    {!readOnly && canEditCarRequest(row,user) && <Tooltip title={uiText("Edit request")}><IconButton aria-label={uiText("Edit request")} size="small" disabled={busy} onClick={()=>setEditing(row)}><EditOutlined sx={{fontSize:17}}/></IconButton></Tooltip>}
    {!readOnly && hasProposal(row) && <>
      <Tooltip title={uiText("Accept proposed time")}><IconButton aria-label={uiText("Accept proposed time")} size="small" color="success" onClick={() => openAction(row, 'accept-proposal')}><CheckOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>
      <Tooltip title={uiText("Decline proposed time")}><IconButton aria-label={uiText("Decline proposed time")} size="small" color="warning" onClick={() => openAction(row, 'decline-proposal')}><CloseOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>
    </>}
    {!readOnly && !isReturnLeg(row) && futureStatus.includes(row.status) && <Tooltip title={uiText("Cancel")}><IconButton aria-label={uiText("Cancel request")} size="small" color="warning" onClick={() => openAction(row, 'cancel')}><CancelOutlined sx={{ fontSize: 17 }}/></IconButton></Tooltip>}
  </Stack>;
  return <Box className="desktop-workspace">
    <PageHeader title={readOnly?uiText("My Car Requests (read-only)"):uiText("My Car Requests")} subtitle={readOnly ? uiText("Your car request history (read-only)") : uiText("Complete list of your car booking requests")} actions={<Stack direction="row" spacing={1}><ReloadButton onClick={()=>{void refresh();void sharedLoad.refresh();}} loading={loading||refreshing||sharedLoad.loading||sharedLoad.refreshing}/>{!readOnly && canCreateBooking && <Button variant="contained" size="small" startIcon={<AddOutlined/>} onClick={() => navigate('/car-calendar?new=1')}>{uiText("New Request")}</Button>}</Stack>}/>
    <Message error={error} success={success}/>
    <Tabs value={tripTab} onChange={(_,v)=>setTripTab(v)} sx={{flexShrink:0}}><Tab label={uiText("All Legs")}/><Tab label={`${uiText("Upcoming")} (${upcoming.length})`}/><Tab label={`${tr("Shared Trips","Chuyến đi chung")} (${sharedData.length})`}/></Tabs>
    {tripTab===1&&<Box className="desktop-workspace"><Box className="desktop-data-body">{!loading&&upcoming.length>0&&<Box sx={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:1,alignContent:'start'}}>{upcomingPage.rows.map(r=><Box key={r.id} sx={{bgcolor:'background.paper',border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1,minWidth:0}}><Stack direction="row" alignItems="center" justifyContent="space-between" gap={.5}><CarStatus status={r.status}/><Typography variant="caption">{r.passengers}{" " + uiText("pax")}</Typography></Stack><Box sx={{mt:.5}}><RouteDisplay pickup={r.pickupLocation} destination={r.destination} compact/></Box><Typography variant="caption" component="div" noWrap>{formatDateTime(r.pickupAt)}</Typography><Stack direction="row" alignItems="center" gap={.5}>{r.vehicleId&&<VehiclePhoto booking={r} width={62} height={38}/>}<Typography variant="caption" color="text.secondary" noWrap sx={{flex:1,minWidth:0}} title={`${r.vehicle} · ${r.driver}`}>{r.vehicle} · {r.driver}</Typography><Button size="small" onClick={()=>setViewId(r.id)}>{uiText("Details")}</Button></Stack></Box>)}</Box>}{!loading&&upcoming.length===0&&<Typography sx={{p:1}}>{uiText("No upcoming trips.")}</Typography>}</Box><TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={upcomingPage.count} page={upcomingPage.page} rowsPerPage={upSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setUpPage(v)} onRowsPerPageChange={e=>{setUpSize(Number(e.target.value));setUpPage(0);}} showFirstButton showLastButton disabled={loading}/></Box>}
    {tripTab===0&&<MainCard content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <DataTable loading={loading} rows={data}
        searchFields={[{ key: 'route', label: 'Route' }, { key: 'purpose', label: 'Purpose' }]}
        filters={[{ key: 'displayStatus', label: 'Statuses', options: statusOptions, width: 175 }, { key: 'vehicleFilter', label: 'Cars', options: vehicleOptions, width: 175 }]}
        columns={[
          { key: 'route', label: 'Route', render: (row) => <Box sx={{ minWidth: 155, maxWidth: 275, overflowWrap: 'anywhere' }}><Button variant="text" size="small" onClick={() => setViewId(row.id)} sx={{ p: 0, textAlign: 'left', justifyContent: 'flex-start', textTransform: 'none', fontWeight: 700 }}><RouteDisplay pickup={row.pickupLocation} destination={row.destination} compact/></Button><Typography variant="caption" display="block">{uiText(journeyLegLabel(row))}</Typography><Typography sx={{ fontSize: '.7rem', color: '#5C6B7A', mt: .2, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 1, overflow: 'hidden' }}>{row.purpose}</Typography></Box> },
          { key: 'vehicle', label: 'Car' },
          { key: 'driver', label: 'Driver' },
          { key: 'pickupAt', label: 'Pickup Time', render: (row) => formatDateTime(showPickup(row)) },
          { key: 'returnAt', label: 'Estimated arrival', render: (row) => formatDateTime(showArrival(row)) },
          { key: 'passengers', label: 'People', align: 'center' },
          { key: 'createdAt', label: 'Requested At', render: (row) => formatDateTime(row.createdAt) },
          { key: 'status', label: 'Status', render: (row) => <CarStatus status={requestDisplayStatus(row)}/> },
          { key: 'actions', label: 'Actions', sortable: false, align: 'right', render: actionIcons }
        ]}/>
    </MainCard>}
    {tripTab===2&&<MainCard content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <Alert severity="info">{tr('Trips booked by another employee that include your email. You can view the trip but cannot change it.','Chuyến xe do nhân viên khác đặt có email của bạn. Bạn chỉ được xem, không được thay đổi.')}</Alert>
      <Message error={sharedLoad.error}/>
      <DataTable loading={sharedLoad.loading} rows={sharedData} searchFields={[{key:'route',label:'Route'},{key:'requesterName',label:'Requester'}]} columns={[
        {key:'route',label:'Route',render:r=><Button size="small" onClick={()=>setViewId(r.id)} sx={{textTransform:'none',textAlign:'left'}}><RouteDisplay pickup={r.pickupLocation} destination={r.destination} compact/></Button>},
        {key:'requesterName',label:'Requester'},{key:'pickupAt',label:'Pickup Time',render:r=>formatDateTime(showPickup(r))},{key:'returnAt',label:'Estimated arrival',render:r=>formatDateTime(showArrival(r))},
        {key:'vehicle',label:'Car'},{key:'driver',label:'Driver'},{key:'status',label:'Status',render:r=><CarStatus status={requestDisplayStatus(r)}/>},
        {key:'actions',label:'Actions',sortable:false,render:r=><Button size="small" onClick={()=>setViewId(r.id)}>{uiText('View')}</Button>}
      ]}/>
    </MainCard>}
    <Dialog open={Boolean(view)} onClose={() => setViewId(null)} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontSize: '.95rem', fontWeight: 650 }}>{uiText("Car Request Details")}</DialogTitle>
      <DialogContent dividers>{view && <>
        <CompactRoute pickup={view.pickupLocation} destination={view.destination} status={<CarStatus status={requestDisplayStatus(view)}/>}/>
        {view.vehicleId&&<Stack direction="row" alignItems="center" gap={1} sx={{mb:1}}><VehiclePhoto booking={view} width={100} height={60}/><Typography variant="body2">{view.assignedVehicleName}</Typography></Stack>}
        {view.sharedReadOnly?<><Alert severity="info" sx={{mb:1}}>{tr('Read-only passenger access','Quyền hành khách – chỉ xem')}</Alert><DetailGrid columns={3} fields={[
          ['Requester',view.requesterName],['Trip type',uiText(journeyTypeLabel(view))],['Trip leg',journeyTypeLabel(view)==='Round Trip'?uiText(journeyLegLabel(view)):null],['Passengers',view.passengers],['Pickup time',formatDateTime(showPickup(view))],['Estimated arrival',formatDateTime(showArrival(view))],['Car',view.vehicle],['Driver',view.driver],['Driver phone',view.assignedDriverPhone],['Proposed pickup',formatDateTime(view.proposedPickupAt)],['Proposed return',formatDateTime(view.proposedReturnAt)],['Response deadline',formatDateTime(view.responseDeadline)],['Started at',formatDateTime(view.startedAt)],['Completed at',formatDateTime(view.completedAt)]
        ]}/></>:<><DetailGrid columns={3} fields={[
          ['Purpose' , view.purpose,true], ['Requester', view.requesterName], ['Requester email', view.requesterEmail], ['Department', view.department], ['Manager email', view.managerApprovalExempt?uiText("Not required"):view.managerEmail],
          ['Trip type',uiText(journeyTypeLabel(view))],['Trip leg',journeyTypeLabel(view)==='Round Trip'?uiText(journeyLegLabel(view)):null], ['Pickup time', formatDateTime(showPickup(view))], ['Estimated arrival', formatDateTime(showArrival(view))], ['Passengers', view.passengers], ['Requested at', formatDateTime(view.createdAt)], ['Approved at', formatDateTime(view.approvedAt)], ['Manager note / rejection reason', view.managerNote,true],
          ['Car', view.vehicle], ['Driver', view.driver], ['Driver phone', view.assignedDriverPhone], ['Assigned at', formatDateTime(view.assignedAt)], ['Assignment note', view.assignmentNote,true], ['Pending reason', view.pendingReason,true], ['Reason for deletion',view.adminDeleteReason,true], ['Deleted at',view.adminDeletedAt&&formatDateTime(view.adminDeletedAt)], ['Response deadline', formatDateTime(view.responseDeadline)], ['Proposed pickup', formatDateTime(view.proposedPickupAt)], ['Proposed return', formatDateTime(view.proposedReturnAt)], [view.startedAutomatically===true?'System start':'Started at', formatDateTime(view.startedAt)], [view.completedAutomatically===true?'System completion (scheduled)':'Completed at', formatDateTime(view.completedAt)], ['Cancelled at', formatDateTime(view.cancelledAt)], ['Closure reason', view.closedReason,true]
        ]}/>
        <PassengerList bookings={[view]}/>
        <Box component="details" sx={{mt:1.5,pt:1,borderTop:'1px solid',borderColor:'divider'}}><Typography component="summary" variant="body2" fontWeight={650} sx={{cursor:'pointer'}}>{uiText("Activity history")}</Typography><CarRequestHistory bookingId={view.id} updatedAt={view.updatedAt}/></Box></>}
      </>}</DialogContent>
      <DialogActions>{view&&!view.sharedReadOnly&&!readOnly&&canEditCarRequest(view,user)&&<Button startIcon={<EditOutlined/>} onClick={()=>{setEditing(view);setViewId(null);}}>{uiText("Edit request")}</Button>}{view && !view.sharedReadOnly && !readOnly && hasProposal(view) && <><Button color="success" onClick={() => openAction(view, 'accept-proposal')}>{uiText("Accept time")}</Button><Button color="warning" onClick={() => openAction(view, 'decline-proposal')}>{uiText("Decline")}</Button></>}<Button onClick={() => setViewId(null)}>{uiText("Close")}</Button></DialogActions>
    </Dialog>
    {editing&&<NewCarRequestPage key={editing.id} editing={editing} onClose={()=>setEditing(null)} onSubmitted={()=>{setEditing(null);setSuccess('Request updated successfully.');void refresh();}}/>}
    <Dialog open={Boolean(target)} onClose={busy ? undefined : closeAction} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontSize: '.95rem', fontWeight: 650 }}>{target ? uiText(actionLabels[target.action]) : ''}</DialogTitle>
      <DialogContent sx={{ pt: 1, pb: 1.5 }}>{target && <Stack spacing={1}>
        <Typography sx={{ fontSize: '.81rem', color: '#5C6B7A' }}>{target.action === 'cancel' ? uiText("Cancel this car request? The request history will be retained.") : uiText("Confirm your response to the proposed schedule. Admin will be notified.")}</Typography>
        <DetailGrid fields={target.action === 'cancel' ? [['Route', target.row.route], ['Pickup', formatDateTime(target.row.pickupAt)]] : [['Route', target.row.route], ['Current pickup', formatDateTime(target.row.pickupAt)], ['Current return', formatDateTime(target.row.returnAt)], ['Proposed pickup', formatDateTime(target.row.proposedPickupAt)], ['Proposed return', formatDateTime(target.row.proposedReturnAt)], ['Response deadline', formatDateTime(target.row.responseDeadline)]]}/>
        {actionError && <Alert severity="error">{uiText(actionError)}</Alert>}
      </Stack>}</DialogContent>
      <DialogActions><Button disabled={busy} onClick={closeAction}>{uiText("Back")}</Button><Button disabled={busy || readOnly} variant="contained" color={target?.action === 'accept-proposal' ? 'success' : 'warning'} onClick={confirmAction}>{busy ? uiText("Processing...") : target ? actionLabels[target.action] : uiText("Confirm")}</Button></DialogActions>
    </Dialog>
  </Box>;
}
