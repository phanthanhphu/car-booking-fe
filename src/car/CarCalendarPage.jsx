import { immediateAssignmentLink } from './dispatchRequestFlow.js';
import {TripTimelineAction} from "./TripTimelineDrawer";
import { formatDate } from '../utils/date.js';
import { canCreateBooking, canViewAllDashboard } from '../auth/roles.js';
import { t as uiText, tr, locale, useLanguage } from '../i18n/language';
import { useStableLoad } from './useStableLoad';
import CalendarEvent from './CalendarEvent';
import VehiclePhoto from './VehiclePhoto';
import { CompactRoute, DetailGrid } from './CompactDetails';
import { calendarRows, calendarDayKey as dateKey, calendarAddDays as addDays, calendarWeekStart as weekStart, calendarSlotAt as slotAt, calendarInput, calendarSlotIsPast, dayEvents } from './sharedCalendar.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { AddRounded, ChevronLeftOutlined, ChevronRightOutlined, TodayOutlined } from '@mui/icons-material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CarPanel, CarTitle, carApi, Message, ReloadButton, dateText, timeShort, CarStatus, statusLabels } from './CarShared';
import NewCarRequestPage from './NewCarRequestPage';

const SLOT = 30;
const HOUR_HEIGHT = 64;
const HEIGHT = 24 * HOUR_HEIGHT;
const label = (value, options) => options.weekday ? new Date(`${value}T12:00:00`).toLocaleDateString(locale(), options) : formatDate(value);
const statuses = ['PENDING_APPROVAL', 'APPROVED', 'PENDING_ASSIGNMENT', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED'];
const colors = { PENDING_DISPATCH_APPROVAL: '#B7791F', PENDING_APPROVAL: '#B7791F', APPROVED: '#7C63B5', PENDING_ASSIGNMENT: '#B7791F', ASSIGNED: '#238464', IN_PROGRESS: '#2E5B7A', COMPLETED: '#64748B' };
const nextSlot = () => new Date((Math.floor(Date.now() / (SLOT * 60000)) + 1) * SLOT * 60000);
const makeSlot = (start) => ({ pickupAt: calendarInput(start), returnAt: calendarInput(new Date(+start + 3600000)) });

export default function CarCalendarPage() {
  useLanguage();

  const { user } = useAuth();
  const canCreate = canCreateBooking(user);
  const viewAll = canViewAllDashboard(user);
  const [params, setParams] = useSearchParams();
  const navigate=useNavigate();
  const [start, setStart] = useState(() => weekStart(dateKey(new Date())));
  const [success, setSuccess] = useState('');
  const [notice, setNotice] = useState('');
  const [createSlot, setCreateSlot] = useState(null);
  const [viewId, setViewId] = useState(null);
  const scrollRef = useRef(null);
  const enabled=Boolean(user?.id && user?.role && user.enabled!==false && user.active!==false);
  const {data:rows,error,loading,refreshing,refresh} = useStableLoad(`calendar:${user?.id}:${user?.role}:${user?.canViewAllDashboard===true}:${start}`,
    () => carApi.get(`/car-bookings/calendar?start=${encodeURIComponent(start)}`),
    {initial:[], enabled, pollMs:15000});
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 7 * HOUR_HEIGHT; }, []);
  useEffect(()=>{setViewId(null);},[start,user?.id,user?.role,enabled]);
  useEffect(() => {
    if (params.get('new') !== '1') return;
    if (canCreate) { const slot = nextSlot(); setStart(weekStart(dateKey(slot))); setCreateSlot(makeSlot(slot)); }
    const cleaned = new URLSearchParams(params); cleaned.delete('new'); setParams(cleaned, { replace: true });
  }, [params, canCreate, setParams]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const scheduled = useMemo(()=>calendarRows(rows),[rows]);
  const view=scheduled.find(b=>b.id===viewId||b.memberIds?.includes(viewId))||null;
  useEffect(()=>{if(viewId && !loading && !view)setViewId(null);},[viewId,view,loading]);
  const events = useMemo(() => days.map((day) => dayEvents(scheduled, day, HEIGHT)), [days, scheduled]);
  function openSlot(slot) {
    if (!canCreate) return;
    if (calendarSlotIsPast(slot)) { setNotice('Please select a pickup time in the future.'); return; }
    setNotice(''); setCreateSlot(makeSlot(slot)); setSuccess('');
  }
  function submitted(saved,intent) {
    if(intent==='assign'&&saved?.id){setCreateSlot(null);navigate(immediateAssignmentLink(saved.id));return;}
    setCreateSlot(null); setSuccess(saved?.status==='APPROVED'?'Your car request was submitted and is awaiting vehicle assignment.':saved?.status==='PENDING_APPROVAL'?'Your request was submitted to your Manager for approval.':'Car request submitted successfully.'); refresh();
  }
  return <Box className="desktop-workspace">
    <CarTitle
      title={viewAll ? uiText("Car Calendar") : tr("My Car Calendar", "Lịch đặt xe của tôi")}
      subtitle={viewAll
        ? (canCreate ? tr("View the company car calendar or select a time to request a car.", "Xem lịch đặt xe chung hoặc chọn khung giờ để đặt xe.") : tr("View the company car calendar.", "Xem lịch đặt xe toàn công ty."))
        : (canCreate ? tr("View your car calendar or select a time to request a car.", "Xem lịch đặt xe của bạn hoặc chọn khung giờ để đặt xe.") : tr("View your car calendar.", "Xem lịch đặt xe của bạn."))}
      action={<Stack direction="row" gap={1}><ReloadButton onClick={refresh} loading={loading||refreshing}/>{canCreate && <Button variant="contained" size="small" startIcon={<AddRounded/>} onClick={() => { const slot = nextSlot(); setStart(weekStart(dateKey(slot))); openSlot(slot); }}>{uiText("New Car Request")}</Button>}</Stack>}/>
    
    <Message error={error} success={success}/>
    <CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={1} sx={{ mb: .5 }}>
        <Typography sx={{ fontWeight: 650, color: '#1E3A52' }}>{label(start, { month: 'short', day: 'numeric', year: 'numeric' })} – {label(days[6], { month: 'short', day: 'numeric', year: 'numeric' })}</Typography>
        <Stack direction="row" gap={.7}>
          <Button size="small" startIcon={<TodayOutlined/>} onClick={() => setStart(weekStart(dateKey(new Date())))}>{uiText("Today")}</Button>
          <Button size="small" variant="outlined" aria-label={uiText("Previous week")} onClick={() => setStart(addDays(start, -7))}><ChevronLeftOutlined/></Button>
          <Button size="small" variant="outlined" aria-label={uiText("Next week")} onClick={() => setStart(addDays(start, 7))}><ChevronRightOutlined/></Button>
        </Stack>
      </Stack>
      <Typography color="text.secondary" sx={{ fontSize: '.75rem', mb: .5 }}>{uiText("Request ≠ car reservation.")}</Typography>
      <Stack direction="row" flexWrap="wrap" gap={1.2} sx={{ mb: .5 }}><Stack direction="row" alignItems="center" gap={.5}><Box sx={{width:10,height:10,border:"2px solid #2E5B7A",borderRadius:"2px"}}/><Typography sx={{fontSize:".75rem",color:"text.secondary"}}>{uiText("Your trip")}</Typography></Stack>{statuses.map((status) => <Stack key={status} direction="row" alignItems="center" gap={.5}><Box sx={{width:8,height:8,bgcolor:colors[status],borderRadius:'2px'}}/><Typography sx={{fontSize:'.75rem',color:'text.secondary'}}>{uiText(statusLabels[status])}</Typography></Stack>)}</Stack>
      <Box ref={scrollRef} className="desktop-data-body" sx={{ overflow: 'auto', border: '1px solid #E1E8F0', borderRadius: '4px' }}>
        <Box sx={{ minWidth: 890, display: 'grid', gridTemplateColumns: `62px ${events.map(day=>`minmax(${Math.max(118, ...day.map(e=>e.lanes*100))}px,1fr)`).join(" ")}` }}>
          <Box sx={{ position: 'sticky', top: 0, zIndex: 3, bgcolor: '#F6F9FC', borderBottom: '1px solid #E1E8F0' }}/>
          {days.map((day) => <Box key={day} sx={{ position: 'sticky', top: 0, zIndex: 3, p: 1, textAlign: 'center', bgcolor: day === dateKey(new Date()) ? '#E5EEF3' : '#F6F9FC', borderLeft: '1px solid #E1E8F0', borderBottom: '1px solid #E1E8F0' }}><Typography sx={{ fontSize: '.78rem', fontWeight: 700 }}>{label(day, { weekday: 'short' })}</Typography><Typography sx={{ fontSize: '.9rem', fontWeight: 650, color: '#1E3A52' }}>{label(day, { day: '2-digit', month: 'short' })}</Typography></Box>)}
          <Box sx={{ position: 'relative', height: HEIGHT, bgcolor: '#F8FAFC' }}>{Array.from({ length: 24 }, (_, h) => <Typography key={h} sx={{ position: 'absolute', top: h * HOUR_HEIGHT + 3, right: 8, fontSize: '.78rem', color: '#5C6B7A' }}>{String(h).padStart(2, '0')}:00</Typography>)}</Box>
          {days.map((day, i) => <Box key={day} sx={{ height: HEIGHT, position: 'relative', borderLeft: '1px solid #E1E8F0' }}>
            {Array.from({ length: 48 }, (_, n) => {
              const time = slotAt(day, n * SLOT), past = calendarSlotIsPast(time);
              return <Box key={n} component="button" type="button" disabled={!canCreate} aria-label={`${uiText("Request a car on")} ${formatDate(day)} ${uiText("at")} ${timeShort(time)}`} onClick={() => openSlot(time)} sx={{ display: 'block', width: '100%', height: HOUR_HEIGHT / 2, p: 0, border: 0, borderBottom: n % 2 ? '1px solid #E1E8F0' : '1px dashed #EDF2F7', bgcolor: past ? '#F7F9FC' : '#fff', cursor: canCreate ? 'pointer' : 'default', '&:hover': canCreate ? { bgcolor: past ? '#EDF1F5' : '#E8F2FF' } : {}, '&:focus-visible': { outline: '2px solid #2E5B7A', outlineOffset: -2 } }}/>;
            })}
            {events[i].map((event) => <CalendarEvent key={event.booking.id} event={event} color={colors[event.booking.displayStatus] || colors[event.booking.status] || '#64748B'} onOpen={b=>setViewId(b.selectionId||b.id)}/>)}
          </Box>)}
        </Box>
      </Box>
    </CarPanel>
    <Dialog open={Boolean(notice)} onClose={() => setNotice('')} fullWidth maxWidth="xs" aria-labelledby="calendar-notice-title" aria-describedby="calendar-notice-description">
      <DialogTitle id="calendar-notice-title">{uiText("Notification")}</DialogTitle>
      <DialogContent dividers>
        <Alert severity="warning" id="calendar-notice-description" sx={{ alignItems: 'center' }}>{uiText(notice)}</Alert>
      </DialogContent>
      <DialogActions><Button variant="contained" autoFocus onClick={() => setNotice('')}>{uiText("Close")}</Button></DialogActions>
    </Dialog>
    {createSlot && canCreate && <NewCarRequestPage initialSlot={createSlot} onClose={() => setCreateSlot(null)} onSubmitted={submitted}/>}
    <Dialog open={Boolean(view)} onClose={() => setViewId(null)} fullWidth maxWidth="md">
      <DialogTitle>{uiText("Trip Details")}</DialogTitle>
      <DialogContent dividers>{view && <><CompactRoute pickup={view.pickupLocation} destination={view.destination} status={<CarStatus status={view.displayStatus||view.status}/>}/>{view.assignedVehicleName&&<Stack direction="row" alignItems="center" gap={1} sx={{mb:1}}><VehiclePhoto booking={view.photoBookingId?{id:view.photoBookingId,vehicleId:true,assignedVehicleName:view.assignedVehicleName}:undefined} vehicle={!view.photoBookingId?{name:view.assignedVehicleName}:undefined} width={100} height={60}/><Typography variant="body2">{view.assignedVehicleName}</Typography></Stack>}<DetailGrid columns={3} fields={[["Requester",view.requesterName],["Passengers",view.passengers],["Purpose",view.purpose,true],["Planned pickup",dateText(view.plannedPickupAt||view.pickupAt)],["Estimated arrival",dateText(view.returnAt)],[view.startedAutomatically===true?"System start":"Actual start",view.startedAt&&dateText(view.startedAt)],[view.completedAutomatically===true?"System completion (scheduled)":"Actual completion",view.completedAt&&dateText(view.completedAt)],["Car",view.assignedVehiclePlate],["Driver",view.assignedDriverName]]}/></>}</DialogContent>
      <DialogActions>{view?.photoBookingId&&<TripTimelineAction booking={{id:view.photoBookingId,status:view.status,vehicleId:view.vehicleId||view.assignedVehiclePlate,dispatchApprovalPending:view.dispatchApprovalPending}} readOnly/>}<Button onClick={() => setViewId(null)}>{uiText("Close")}</Button></DialogActions>
    </Dialog>
  </Box>;
}
