import EmptyTable, { EmptyTableRow } from "../components/EmptyTable";
import { PurposeCell, tripPurposes } from './TableControls';
import { LocationDisplay, TableRoute } from './RouteDisplay';
import CompanyDateField from '../components/CompanyDateField.jsx';
import { companyInstant, formatDate } from '../utils/date.js';
import VehiclePhoto from './VehiclePhoto';
import { canEndCarTrip } from '../auth/roles';
import { canReviewCars, canManageCars, canViewAllDashboard } from '../auth/roles.js';
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import companyPhoto from '../assets/images/background/car_booking_login.jpg';
import { canAssign, isRunning, isOverdue, resourceStatus, requestDisplayStatus, waitingForReturn, journeyKey, completedJourneys, showPickup } from './carTripUtils';
import EndTripDialog from './EndTripDialog';
import { Table,TableHead,TableBody,TableRow,TableCell,TableContainer,TablePagination, Skeleton, ButtonBase } from '@mui/material';
import { paginate, PAGE_SIZES } from './pagination';
import { Tabs, Tab } from '@mui/material';
import { groupTrips } from './carTripUtils';
import { ChevronRightOutlined } from '@mui/icons-material';
import { useMemo, useState } from 'react';
import { useStableLoad } from './useStableLoad';
import { Box, Button, Grid, Paper, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DirectionsCarOutlined from '@mui/icons-material/DirectionsCarOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import PendingActionsOutlined from '@mui/icons-material/PendingActionsOutlined';
import AssignmentTurnedInOutlined from '@mui/icons-material/AssignmentTurnedInOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import MainCard from '../components/MainCard';
import PageHeader from '../components/PageHeader';
import FilterToolbar from '../components/FilterToolbar';
import DataTable from '../components/DataTable';
import { DASHBOARD_CHART_COLORS as chartColors } from '../constants/ui';
import { useAuth } from '../context/AuthContext';
import { carApi, CarStatus, Message, ReloadButton, dateText } from './CarShared';
import { monthRange, filterPeriod, mergeBookings, summarize, trendDays } from './carDashboardStats';

function Kpi({ label, value, icon: Icon, tone, helper, onClick, loading }) {
  useLanguage();

  const body=<Stack direction="row" alignItems="center" gap={1.15} sx={{width:'100%',minWidth:0,textAlign:'left'}}>
    <Box sx={{width:36,height:36,display:'grid',placeItems:'center',borderRadius:'4px',bgcolor:`${tone}12`,color:tone,flexShrink:0}}><Icon sx={{fontSize:22}}/></Box>
    <Box sx={{flex:1,minWidth:0}}><Typography sx={{fontSize:13,color:'text.secondary',fontWeight:500}}>{uiText(label)}</Typography>{loading?<Skeleton width={42} height={29}/>:<Typography sx={{fontSize:25,lineHeight:1.15,fontWeight:650,color:'text.primary',fontVariantNumeric:'tabular-nums'}}>{value}</Typography>}{helper&&<Typography variant="caption" color="text.secondary">{helper}</Typography>}</Box>
    {onClick&&<ChevronRightOutlined sx={{fontSize:18,color:'text.secondary'}}/>}
  </Stack>;
  return <Paper variant="outlined" sx={{minWidth:0,minHeight:76,display:'flex',borderRadius:'4px',overflow:'hidden'}}>{onClick?<ButtonBase onClick={onClick} sx={{p:1.2,width:'100%','&:hover':{bgcolor:'#F0F5F8'}}}>{body}</ButtonBase>:<Box sx={{p:1.2,width:'100%'}}>{body}</Box>}</Paper>;
}

function SectionTitle({ title, subtitle }) {
  useLanguage();

  return <Box sx={{ px: 1.4, py: 1.05, borderBottom: '1px solid #E4EBF2' }}><Typography sx={{ fontSize: '.82rem', fontWeight: 650, color: '#1E3A52' }}>{uiText(title)}</Typography>{subtitle && <Typography sx={{ mt: .12, fontSize: '.8rem', color: '#5C6B7A' }}>{uiText(subtitle)}</Typography>}</Box>;
}


const displayDay = (date) => date ? formatDate(date) : '—';
const empty = () => <Typography sx={{ p: 1.5, fontSize: '.82rem', color: '#5C6B7A' }}>{uiText("No data in selected period.")}</Typography>;

function TrendChart({ data }) {
  useLanguage();

  const max = Math.max(1, ...data.map(item => item.count));
  if (!data.length) return empty();
  return <Box sx={{ px: 1.5, pt: 1.2, pb: 1.25 }}>
    <Stack direction="row" alignItems="flex-end" spacing={.7} sx={{ height: 96, borderBottom: '1px solid #E5ECF3', backgroundImage: 'linear-gradient(to top, #EEF3F8 1px, transparent 1px)', backgroundSize: '100% 44px' }}>
      {data.map(item => <Box key={item.date} title={`${displayDay(item.date)}: ${item.count} ${uiText("Legs").toLowerCase()}`} aria-label={`${displayDay(item.date)}: ${item.count} ${uiText("Legs").toLowerCase()}`} sx={{ flex: 1, minWidth: 8, maxWidth: 34, height: `${item.count === 0 ? 2 : Math.max(10, item.count / max * 82)}px`, borderRadius: '4px 4px 0 0', bgcolor: '#2E5B7A', opacity: .88, '&:hover': { opacity: 1, transform: 'translateY(-2px)' } }}/>) }
    </Stack>
    <Stack direction="row" justifyContent="space-between" sx={{ mt: .55 }}><Typography sx={{ fontSize: '.78rem', color: '#5C6B7A' }}>{displayDay(data[0].date)}</Typography><Typography sx={{ fontSize: '.78rem', color: '#5C6B7A' }}>{displayDay(data[data.length-1].date)}</Typography></Stack>
  </Box>;
}
function RankingChart({ data }) {
  useLanguage();

  if (!data.length) return empty();
  const max = Math.max(1, ...data.map(item => item.count));
  return <Stack spacing={1.05} sx={{ p: 1.45 }}>{data.slice(0,6).map((item,index) => <Box key={item.key}><Stack direction="row" justifyContent="space-between" gap={1} sx={{ mb: .35 }}><Typography sx={{ fontSize: '.82rem', color: '#425A72', fontWeight: 650, overflowWrap:'anywhere' }}>{item.label}</Typography><Typography sx={{ fontSize: '.8rem', color: '#5C6B7A', fontWeight: 700 }}>{item.count}</Typography></Stack><Box sx={{ height: 8, bgcolor: '#EDF2F7', borderRadius: '4px', overflow: 'hidden' }}><Box sx={{ width: `${item.count / max * 100}%`, height: 1, borderRadius: '4px', bgcolor: chartColors[index % chartColors.length] }}/></Box></Box>)}</Stack>;
}
function StatusDonut({ segments, total }) {
  useLanguage();

  let angle = 0;
  const gradient = segments.filter(s => s.count > 0).map(s => { const start = angle; angle += s.count / Math.max(1,total) * 360; return `${s.color} ${start}deg ${angle}deg`; }).join(',');
  return <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" spacing={2} sx={{ p: 1.5 }}>
    <Box role="img" aria-label={`${total} ${uiText("Legs").toLowerCase()} · ${uiText("Status")}`} sx={{ width:118,height:118,borderRadius:'50%',background:total ? `conic-gradient(${gradient})` : '#E5ECF3',display:'grid',placeItems:'center',flex:'0 0 auto' }}><Box sx={{ width:78,height:78,bgcolor:'#FFF',borderRadius:'50%',display:'grid',placeItems:'center' }}><Box sx={{ textAlign:'center' }}><Typography sx={{ fontSize:'1.15rem',fontWeight:650,color:'#1E3A52' }}>{total}</Typography><Typography sx={{ fontSize:'.75rem',color:'#5C6B7A' }}>{uiText("Legs")}</Typography></Box></Box></Box>
    <Box sx={{flex:1,minWidth:0,display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:.65}}>{segments.map(s => <Stack key={s.key} direction="row" spacing={.7} alignItems="center"><Box sx={{ width:8,height:8,borderRadius:'50%',bgcolor:s.color,flexShrink:0 }}/><Typography sx={{ fontSize:'.78rem',color:'#5C6B7A',flex:1,overflowWrap:'anywhere' }}>{uiText(s.label)}</Typography><Typography sx={{ fontSize:'.8125rem',fontWeight:650,color:'#1E3A52' }}>{s.count}</Typography></Stack>)}</Box>
  </Stack>;
}

export default function CarDashboardPage() {
  useLanguage();

  const navigate = useNavigate();
  const { user } = useAuth();
  const admin = canManageCars(user);
  const viewAllDashboard = canViewAllDashboard(user);
  const manager = !admin && canReviewCars(user);
  const scope = `${user?.id || ''}:${user?.role || ''}:${manager}:${viewAllDashboard}`;
  const [dashboardTab,setDashboardTab]=useState(0);
  const activeTab = !admin && !viewAllDashboard && dashboardTab > 1 ? 0 : !admin && dashboardTab > 2 ? 0 : dashboardTab;
  const [endKey,setEndKey]=useState(null),[tripPage,setTripPage]=useState(0),[tripSize,setTripSize]=useState(10);
  const [period, setPeriod] = useState(monthRange);
  const { from, to } = period;
  const { data:current, loading, refreshing, error, refresh } = useStableLoad(`dashboard:${scope}`, async () => {
    const requests = admin ? ['/car-bookings/admin'] : viewAllDashboard ? ['/car-bookings/dashboard'] : manager ? ['/car-bookings/mine','/car-bookings/manager'] : ['/car-bookings/mine'];
    const [bookings, vehicles] = await Promise.all([
      Promise.all(requests.map(path => carApi.get(path))),
      admin ? carApi.get('/car-resources/vehicles') : Promise.resolve(null)
    ]);
    if (!bookings.every(Array.isArray)) throw new Error('Invalid booking response.');
    if (admin && !Array.isArray(vehicles)) throw new Error('Invalid car response.');
    return { rows:mergeBookings(...bookings), vehicles };
  }, { enabled:Boolean(user?.id), pollMs:15000, tick:admin });
  const rows = current?.rows || [];
  const invalid = Boolean(from && to && from > to);
  const filtered = useMemo(()=>filterPeriod(rows,from,to),[rows,from,to]);
  const stats = useMemo(()=>summarize(filtered,admin),[filtered,admin]);
  const trend = useMemo(()=>trendDays(filtered,from,to),[filtered,from,to]);
  const {counts, vehicleRanking, driverRanking, requesterRanking, segments} = stats;
  const count = key => counts[key] || 0;
  const display = n => invalid || !current ? '—' : n;
  const tableRows = useMemo(()=>filtered.map(row=>({...row,route:`${row.pickupLocation || '—'} → ${row.destination || '—'}`,vehicle:[row.assignedVehiclePlate,row.assignedVehicleName].filter(Boolean).join(' — ') || '—',driver:row.assignedDriverName || '—'})).sort((a,b)=>String(b.pickupAt||'').localeCompare(String(a.pickupAt||''))),[filtered]);
  const upcoming=groupTrips(rows.filter(b=>['ASSIGNED','IN_PROGRESS'].includes(b.status))).filter(t=>t.members.every(b=>b.status==='ASSIGNED'&&!b.dispatchApprovalPending&&!b.dispatchDraft)&&companyInstant(t.window.pickupAt)>=Date.now()).sort((a,b)=>companyInstant(a.window.pickupAt)-companyInstant(b.window.pickupAt)).slice(0,3);
  const running=groupTrips(rows.filter(b=>['ASSIGNED','IN_PROGRESS'].includes(b.status))).filter(isRunning).sort((a,b)=>companyInstant(a.window.returnAt)-companyInstant(b.window.returnAt));
  const overdue=running.filter(t=>isOverdue(t));
  const runningPage=paginate(running,tripPage,tripSize);
  const available=current?.vehicles?.filter(v=>resourceStatus(v,rows,'vehicleId')==='Available now').length;
  const pendingNow=rows.filter(b=>b.status==='PENDING_APPROVAL').length;
  const readyNow=rows.filter(b=>canAssign(b,Date.now(),true)&&!waitingForReturn(b)).length;
  const waitingNow=rows.filter(waitingForReturn).length;
  const tiles = admin ? [
    {label:'Pending approval',value:pendingNow,icon:PendingActionsOutlined,tone:'#A86612',onClick:()=>navigate('/car-assignments?tab=approval')},
    {label:'Ready to assign',value:readyNow,icon:AssignmentTurnedInOutlined,tone:'#2E5B7A',onClick:()=>navigate('/car-assignments')},
    {label:'Waiting for Return',value:waitingNow,icon:PendingActionsOutlined,tone:'#A86612',onClick:()=>navigate('/car-assignments?tab=return')},
    {label:'Available cars now',value:available??'—',icon:DirectionsCarOutlined,tone:'#237A50',onClick:()=>navigate('/vehicles')},
    {label:'Running trips',value:running.length,icon:EventAvailableOutlined,tone:'#2E6FA3',onClick:()=>setDashboardTab(3)}
  ] : [
    {label:'Requests',value:new Set(filtered.map(journeyKey)).size,icon:EventAvailableOutlined,tone:'#2E5B7A',onClick:()=>setDashboardTab(1)},
    {label:'Pending approval',value:count('PENDING_APPROVAL'),icon:PendingActionsOutlined,tone:'#A86612'},
    {label:'Assigned / in progress',value:count('ASSIGNED')+count('IN_PROGRESS'),icon:DirectionsCarOutlined,tone:'#2E6FA3'},
    {label:'Completed',value:completedJourneys(filtered),icon:CheckCircleOutlineOutlined,tone:'#237A50'}
  ];
  return <Box className="desktop-workspace corporate-dashboard">
    <PageHeader title={admin ? uiText("Fleet Overview") : viewAllDashboard ? tr("Company Car Booking Overview", "Tổng quan đặt xe toàn công ty") : tr("My Car Booking Overview", "Tổng quan đặt xe của tôi")} actions={<Stack direction="row" spacing={1} alignItems="center"><ReloadButton loading={loading||refreshing} onClick={refresh}/><Button onClick={()=>navigate('/car-calendar')} startIcon={<CalendarMonthOutlined/>} variant="contained">{viewAllDashboard ? uiText("Car Calendar") : tr("My Car Calendar", "Lịch đặt xe của tôi")}</Button></Stack>}/>
    <Message error={error}/>
    {admin&&<Typography variant="subtitle2" color="text.secondary" sx={{mb:.6}}>{uiText("Current operations")}</Typography>}
    {!admin&&<Box sx={{display:'flex',alignItems:'center',gap:1.5,mb:1,border:'1px solid #D9E1E8',borderRadius:'4px',overflow:'hidden',bgcolor:'background.paper'}}><Box component="img" src={companyPhoto} alt={uiText("Youngone company campus")} sx={{width:136,height:58,objectFit:'cover',flexShrink:0}}/><Typography fontWeight={600} sx={{flex:1}}>{uiText("My business travel")}</Typography><Button sx={{mr:1.2}} variant="outlined" onClick={()=>navigate('/my-car-bookings')}>{uiText("My Requests")}</Button></Box>}
    {admin&&<Box sx={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:1,mb:1}}>{tiles.map(t=><Kpi key={t.label} {...t} loading={loading&&!current} value={current?t.value:'—'}/>)}</Box>}
    <MainCard sx={{mb:1}}><FilterToolbar actions={<Button size="small" variant="outlined" startIcon={<RestartAltOutlined/>} onClick={()=>setPeriod(monthRange())}>{uiText("This month")}</Button>}>
      <Typography variant="body2" fontWeight={600}>{uiText("Reporting period")}</Typography>
      <CompanyDateField label={uiText("From date")} type="date" size="small" value={from} onChange={e=>setPeriod(p=>({...p,from:e.target.value}))} InputLabelProps={{shrink:true}} error={invalid}/>
      <CompanyDateField label={uiText("To date")} type="date" size="small" value={to} onChange={e=>setPeriod(p=>({...p,to:e.target.value}))} InputLabelProps={{shrink:true}} error={invalid}/>
    </FilterToolbar></MainCard>
    {invalid && <Typography color="error" sx={{mb:1}}>{uiText("From date must not be later than to date.")}</Typography>}
    {!admin&&<Box sx={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:1,mb:.75}}>{tiles.map(t=><Kpi key={t.label} {...t} loading={loading&&!current} value={display(t.value)}/>)}</Box>}
    {loading&&!current&&<Box role="status" aria-label={uiText("Loading dashboard data")} sx={{mb:1}}><Skeleton height={36}/></Box>}
    <Tabs value={activeTab} onChange={(_,v)=>setDashboardTab(v)} sx={{flexShrink:0}}><Tab label={uiText("Overview")}/><Tab label={uiText("Bookings")}/>{(admin || viewAllDashboard)&&<Tab label={uiText("Rankings")}/>}{admin&&<Tab label={`${uiText("Running trips")} (${running.length})`}/>}</Tabs>
    {!invalid && current && activeTab===0 && <Box className="desktop-data-body" sx={{pt:1}}>
      {admin&&<Box sx={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:1,mb:1}}>
        <MainCard content={false}><SectionTitle title={uiText("Needs attention")}/><Box sx={{px:1}}>{[[uiText("Awaiting requester confirmation"),rows.filter(b=>requestDisplayStatus(b)==='AWAITING_USER_CONFIRMATION').length,'/car-assignments?tab=all','#A86612'],[uiText("Expired proposals"),rows.filter(b=>requestDisplayStatus(b)==='PROPOSAL_EXPIRED').length,'/car-assignments?tab=all','#A86612'],[uiText("Overdue trips"),overdue.length,'running','#C0393F']].map(([name,n,path,tone])=><Button key={name} fullWidth onClick={()=>path==='running'?setDashboardTab(3):navigate(path)} sx={{justifyContent:'flex-start',color:'text.primary',gap:1,borderBottom:'1px solid #E7ECF0',py:.55}}><Box sx={{width:7,height:7,borderRadius:'50%',bgcolor:tone,flexShrink:0}}/>{uiText(name)}<Box sx={{flex:1}}/><Typography fontWeight={650} color={tone}>{n}</Typography><ChevronRightOutlined fontSize="small"/></Button>)}</Box></MainCard>
        <MainCard content={false}><SectionTitle title={uiText("Upcoming assigned trips")}/><Box sx={{px:1.5}}>{upcoming.length?upcoming.map(t=><Stack key={t.key} direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{py:.55,borderBottom:'1px solid #E7ECF0',minWidth:0}}><VehiclePhoto booking={t.anchor} width={60} height={36}/><Box sx={{minWidth:0,flex:1}}><LocationDisplay value={t.anchor.destination} compact/>{t.members.length>1&&<Typography variant="caption">{uiText("Shared trip")}</Typography>}<Typography variant="caption" color="text.secondary">{t.anchor.assignedVehiclePlate} · {t.total}{" " + uiText("pax")}</Typography></Box><Typography variant="caption" sx={{flexShrink:0}}>{dateText(t.window.pickupAt)}</Typography></Stack>):<EmptyTable headers={[uiText("Destination"),uiText("Car"),uiText("Passengers"),uiText("Pickup Time")]} loading={loading} message={uiText("No upcoming assigned trips.")}/>}</Box></MainCard>
      </Box>}
      {admin&&<Stack direction="row" flexWrap="wrap" gap={2} sx={{px:1,py:.75,mb:1,bgcolor:'#E7EFF4',borderRadius:'4px',color:'text.primary'}}><Typography variant="body2">{"" + uiText("Trip legs in period:") + " "}<b>{filtered.length}</b></Typography><Typography variant="body2">{"" + uiText("Cars used:") + " "}<b>{vehicleRanking.length}</b></Typography><Typography variant="body2">{"" + uiText("Completed requests:") + " "}<b>{completedJourneys(filtered)}</b></Typography></Stack>}
      <Box sx={{display:'grid',gridTemplateColumns:'minmax(0,1.15fr) minmax(0,1fr)',gap:1}}><MainCard content={false}><SectionTitle title={uiText("Leg trend")} subtitle={uiText("Last 14 days of selected period")}/><TrendChart data={trend}/></MainCard><MainCard content={false}><SectionTitle title={uiText("Leg status")}/><StatusDonut segments={segments} total={filtered.length}/></MainCard></Box>
    </Box>}
    {admin&&activeTab===3&&<Box className="desktop-workspace"><Stack direction="row" gap={2} sx={{px:1,py:.5}}><Typography variant="body2">{"" + uiText("Available cars now:") + " "}<b>{available??'—'}</b></Typography><Typography variant="body2">{"" + uiText("Running:") + " "}<b>{running.length}</b></Typography><Typography color={overdue.length?'error.main':'text.secondary'} variant="body2">{"" + uiText("Overdue:") + " "}<b>{overdue.length}</b></Typography></Stack><TableContainer className="desktop-data-body"><Table size="small" stickyHeader><TableHead><TableRow><TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>{[uiText("Route"),tr("Reason / Purpose","Lý do / Mục đích"),uiText("Car / Driver"),uiText("Trip start"),uiText("Expected return"),uiText("Status"),uiText("Action")].map(x=><TableCell key={x} className={x===uiText("Status")?"table-status-column":undefined} sx={x===uiText("Action")||x===uiText("Status")?{width:'1%',whiteSpace:'nowrap'}:undefined}>{x}</TableCell>)}</TableRow></TableHead><TableBody>{!running.length&&<EmptyTableRow colSpan={8} loading={loading} message={uiText("No running trips")}/>}{runningPage.rows.map((t,index)=><TableRow key={t.key}><TableCell className="table-row-number" align="center">{runningPage.page * tripSize + index + 1}</TableCell><TableCell sx={{minWidth:360}}><TableRoute pickup={t.anchor.pickupLocation} destination={t.anchor.destination}/>{t.members.length>1?` · ${uiText("Shared")}`:''}</TableCell><TableCell sx={{width:170,maxWidth:170}}><PurposeCell value={tripPurposes(t.members)}/></TableCell><TableCell>{t.anchor.assignedVehiclePlate}<Typography display="block" variant="caption">{t.anchor.assignedDriverName}</Typography></TableCell><TableCell>{dateText(t.anchor.startedAt)}{t.anchor.startedAutomatically===true&&<Typography display="block" variant="caption">{uiText("Automatically started")}</Typography>}</TableCell><TableCell>{dateText(t.window.returnAt)}</TableCell><TableCell className="table-status-column"><Typography color={isOverdue(t)?'error.main':'primary.main'} variant="body2">{isOverdue(t)?uiText("Overdue"):uiText("In progress")}</Typography></TableCell><TableCell>{canEndCarTrip(user)?<Button size="small" variant="contained" color="success" onClick={()=>setEndKey(t.key)}>{uiText("End Trip")}</Button>:<Typography variant="caption">{uiText("Awaiting Admin")}</Typography>}</TableCell></TableRow>)}</TableBody></Table></TableContainer><TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={runningPage.count} page={runningPage.page} rowsPerPage={tripSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setTripPage(v)} onRowsPerPageChange={e=>{setTripSize(Number(e.target.value));setTripPage(0);}} showFirstButton showLastButton/></Box>}
    {admin&&<EndTripDialog user={user} rows={rows} trip={canEndCarTrip(user)?running.find(t=>t.key===endKey):null} onClose={()=>setEndKey(null)} onCompleted={()=>{setEndKey(null);refresh();}}/>}
    {(admin || viewAllDashboard) && !invalid && current && activeTab===2 && <Box className="desktop-data-body" sx={{p:1}}><Grid container spacing={2}><Grid item xs={4}><SectionTitle title={uiText("Car usage")}/><RankingChart data={vehicleRanking}/></Grid><Grid item xs={4}><SectionTitle title={uiText("Top drivers")}/><RankingChart data={driverRanking}/></Grid><Grid item xs={4}><SectionTitle title={uiText("Requesters")}/><RankingChart data={requesterRanking}/></Grid></Grid></Box>}
    {!invalid && current && activeTab===1 &&       <MainCard content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
        <DataTable rows={tableRows} loading={loading} initialPageSize={5} tableMinWidth={1120} fixedLayout searchFields={[{key:'route',label:'Route'},{key:'requesterName',label:'Requester'}]} filters={[{key:'vehicle',label:'Car',options:[...new Set(tableRows.map(r=>r.vehicle))]},{key:'status',label:'Status',options:[...new Set(tableRows.map(r=>r.status))].filter(Boolean)}]} columns={[
          {key:'route',label:'Route',render:row=><TableRoute pickup={row.pickupLocation} destination={row.destination}/>},{key:'purpose',label:'Reason / Purpose',width:165,render:row=><PurposeCell value={row.purpose}/>},{key:'requesterName',label:'Requester',width:135},{key:'vehicle',label:'Car',width:115},{key:'driver',label:'Driver',width:115},{key:'pickupAt',label:'Pickup',width:145,render:row=>dateText(showPickup(row))},{key:'status',label:'Status',render:row=><CarStatus status={requestDisplayStatus(row,Date.now(),admin)}/>}
        ]}/>
      </MainCard>}
  </Box>;
}