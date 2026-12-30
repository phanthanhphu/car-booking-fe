import {Fragment,useEffect,useRef,useState} from 'react';
import {Alert,Box,Button,IconButton,MenuItem,Stack,Table,TableBody,TableCell,TableContainer,
  TableHead,TablePagination,TableRow,TextField,Tooltip,Typography} from '@mui/material';
import {ExpandLessRounded,ExpandMoreRounded,InfoOutlined} from '@mui/icons-material';
import {t as t,tr,useLanguage,paginationText,paginationAria} from '../i18n/language';
import {EmptyTableRow} from '../components/EmptyTable';
import {DetailsDialog,HistoryButton} from './CarBookingTable';
import {carApi,CarStatus,dateText,statusLabels} from './CarShared';
import {TableRoute,RouteStops} from './RouteDisplay';
import {PurposeCell,TableActions} from './TableControls';
import {PAGE_SIZES} from './pagination';
import {displayPickup,displayArrival,journeyLegLabel,requestDisplayStatus} from './carTripUtils';
import {historySummary} from './tripHistory';
import {useStableLoad} from './useStableLoad';

const empty={rows:[],totalElements:0,tripCount:0};
const filters=['CLOSED','ALL','COMPLETED','CANCELLED','REJECTED','UNABLE_TO_ASSIGN','IN_PROGRESS',
  'ASSIGNED','WAITING','PENDING_APPROVAL','APPROVED','PENDING_ASSIGNMENT','DISPATCH_DRAFT','PENDING_DISPATCH_APPROVAL'];
function Schedule({start,end}){
  return <><b>{dateText(start)}</b>{end&&<Typography display="block" variant="caption">{t('to')} {dateText(end)}</Typography>}</>;
}
export default function TripHistoryTable({initialStatus='CLOSED',order,actions,tripAction,refreshToken,vehicles,drivers}){
  useLanguage();
  const [status,setStatus]=useState(initialStatus),[search,setSearch]=useState(''),[q,setQ]=useState('');
  const [page,setPage]=useState(0),[size,setSize]=useState(10),[expanded,setExpanded]=useState(null);
  const [details,setDetails]=useState(null);
  const lastOrder=useRef(order),lastRefresh=useRef(refreshToken);
  const current=order===lastOrder.current?page:0;
  useEffect(()=>{if(lastOrder.current!==order){lastOrder.current=order;setPage(0);}},[order]);
  useEffect(()=>{const timer=setTimeout(()=>setQ(search.trim()),300);return()=>clearTimeout(timer);},[search]);
  const path='/car-bookings/admin/trip-history?'+new URLSearchParams({order,status,q,page:current,size});
  const {data,loading,loaded,error,refresh}=useStableLoad(path,()=>carApi.get(path),{initial:empty,pause:q!==search.trim()});
  useEffect(()=>{if(lastRefresh.current!==refreshToken){lastRefresh.current=refreshToken;refresh();}},[refreshToken,refresh]);
  useEffect(()=>{setExpanded(null);setDetails(null);},[path]);
  const last=Math.max(0,Math.ceil(data.totalElements/size)-1);
  useEffect(()=>{if(loaded&&page>last)setPage(last);},[loaded,last,page]);
  const labels={CLOSED:tr('Closed','Đã kết thúc'),ALL:t('All statuses'),WAITING:tr('Awaiting action','Chờ xử lý')};
  const vehicle=b=>[b.assignedVehiclePlate||vehicles.find(v=>v.id===b.vehicleId)?.plateNumber,b.assignedVehicleName].filter(Boolean).join(' — ')||tr('No vehicle assigned','Chưa phân xe');
  const driver=b=>b.assignedDriverName||drivers.find(d=>d.id===b.driverId)?.fullName||tr('No driver assigned','Chưa phân tài xế');
  const crew=b=><>{vehicle(b)}<Typography variant="caption" display="block">{driver(b)}</Typography></>;
  const controls=(b,edit=null)=><TableActions wrap>
    <Tooltip title={t('View request details')}><IconButton size="small" aria-label={t('View request details')} onClick={()=>setDetails(b.id)}><InfoOutlined fontSize="small"/></IconButton></Tooltip>
    <HistoryButton bookingId={b.id} compact/>{edit}{actions(b)}
  </TableActions>;
  const rows=data.rows.map(r=>historySummary(r,order));
  const active=details&&rows.flatMap(r=>r.members).find(m=>m.id===details);
  return <Box className="desktop-data-table" sx={{minWidth:0}}>
    {error&&<Alert severity="error">{t(error)}</Alert>}
    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{pt:1.5,mb:.75}}>
      <TextField size="small" sx={{width:320,maxWidth:'100%'}} value={search} placeholder={tr('Route, requester, vehicle, driver…','Hành trình, người đặt, biển số, tài xế…')}
        inputProps={{maxLength:200,'aria-label':tr('Search trip history','Tìm lịch sử chuyến')}} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      <TextField select size="small" sx={{minWidth:200}} value={status} label={t('Status')} onChange={e=>{setStatus(e.target.value);setPage(0);}}>
        {filters.map(f=><MenuItem key={f} value={f}>{labels[f]||t(statusLabels[f])}</MenuItem>)}
      </TextField>
      {loaded&&<Typography variant="body2" color="text.secondary" sx={{ml:'auto'}}>{data.tripCount} {tr('trips','chuyến')} · {data.totalElements-data.tripCount} {tr('standalone requests','yêu cầu riêng')}</Typography>}
    </Stack>
    <Box className="desktop-data-body">
      <TableContainer sx={{height:'100%',overflow:'auto'}}>
        <Table stickyHeader size="small" aria-label={tr('Trip history','Lịch sử chuyến')} sx={{minWidth:1130,tableLayout:'fixed',
          '& th':{bgcolor:'#F1F5F8',color:'#52677B',fontWeight:650},'& td,& th':{p:1,fontSize:'.79rem',overflowWrap:'anywhere'}}}>
          <TableHead><TableRow>{[t('No.'),t('Route'),tr('Reason / Purpose','Lý do / Mục đích'),t('Requester'),t('Schedule'),t('Car / Driver'),t('Status'),t('Actions')].map((x,i)=>
            <TableCell key={i} align={i===7?'right':'left'} sx={{width:[46,undefined,134,130,145,145,130,155][i]}}>{x}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {!rows.length&&<EmptyTableRow colSpan={8} loading={loading} message={error?'':t('No matching requests')}/>}
            {rows.map((r,i)=>{
              const b=r.members[0],shared=r.members.length>1,open=expanded===r.id;
              const toggle=()=>setExpanded(open?null:r.id);
              return <Fragment key={r.id}>
                <TableRow hover>
                  <TableCell>{current*size+i+1}</TableCell>
                  <TableCell><TableRoute pickup={r.pickup||tr('Multiple pickups','Nhiều điểm đón')} destination={r.destination||tr('Multiple destinations','Nhiều điểm trả')}/>
                    {r.via&&<RouteStops label={tr("Via","Qua")} stops={b.tripRoute.slice(1,-1).map(s=>s.name)}/>}
                    <Typography variant="caption">{r.leg?t(r.leg):t('Shared trip')} · </Typography>
                    {shared?<Button size="small" sx={{p:0}} aria-expanded={open} onClick={toggle} endIcon={open?<ExpandLessRounded/>:<ExpandMoreRounded/>}>
                      {r.members.length} {t('requests')} · {r.total} {t('pax')}</Button>:<Typography variant="caption">{r.total} {t('pax')}</Typography>}
                  </TableCell>
                  <TableCell><PurposeCell value={r.purposes.join(' · ')}/></TableCell>
                  <TableCell title={r.names.join(', ')}>{r.names[0]}{shared&&' +'+(r.names.length-1)}</TableCell>
                  <TableCell><Schedule start={r.times.pickupAt} end={r.times.returnAt}/></TableCell>
                  <TableCell>{crew(b)}</TableCell>
                  <TableCell>{r.states.map(s=><CarStatus key={s} status={s}/>)}</TableCell>
                  <TableCell align="right">{shared?<TableActions><Button size="small" onClick={toggle} aria-expanded={open}>{open?tr('Collapse','Thu gọn'):tr('View requests','Xem yêu cầu')}</Button>{tripAction?.(b)}</TableActions>:controls(b,tripAction?.(b))}</TableCell>
                </TableRow>
                {shared&&open&&r.members.map(m=><TableRow key={m.id} sx={{bgcolor:'#F3F8FC'}}>
                  <TableCell/>
                  <TableCell><TableRoute pickup={m.pickupLocation} destination={m.destination}/><Typography variant="caption">{t(journeyLegLabel(m))} · {m.passengers} {t('pax')}</Typography></TableCell>
                  <TableCell><PurposeCell value={m.purpose}/></TableCell>
                  <TableCell><b>{m.requesterName||m.requesterEmail}</b><Typography variant="caption" display="block">{m.managerEmail}</Typography></TableCell>
                  <TableCell><Schedule start={displayPickup(m)} end={displayArrival(m)}/></TableCell>
                  <TableCell>{crew(m)}</TableCell>
                  <TableCell><CarStatus status={requestDisplayStatus(m,Date.now(),true)}/></TableCell>
                  <TableCell align="right">{controls(m)}</TableCell>
                </TableRow>)}
              </Fragment>;
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
    <TablePagination component="div" count={data.totalElements} page={Math.min(current,last)} rowsPerPage={size} rowsPerPageOptions={PAGE_SIZES}
      onPageChange={(_,p)=>setPage(p)} onRowsPerPageChange={e=>{setSize(Number(e.target.value));setPage(0);}}
      labelRowsPerPage={t('Rows per page')} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} disabled={loading} showFirstButton showLastButton/>
    <DetailsDialog internalDispatch booking={active} onClose={()=>setDetails(null)} vehicleName={vehicle} driverName={driver}/>
  </Box>;
}
