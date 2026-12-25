import {TripTimelineAction} from "./TripTimelineDrawer";
import { EmptyTableRow } from "../components/EmptyTable";
import { PurposeCell, TableActions } from './TableControls';
import RouteDisplay, { TableRoute, TableRouteMeta } from './RouteDisplay';
import CompanyDateField from '../components/CompanyDateField';
import { approvalOutcome, approvalOutcomeTime, approvalHistoryLabels, filterApprovalHistory } from './approvalHistory.js';
import ApprovalRequestSummary from './ApprovalRequestSummary';
import { approvalTripType } from './approvalSummary.js';
import PassengerList from "./PassengerList";
import { auditDisplay } from './auditDisplay.js';
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import { CompactRoute, DetailGrid } from './CompactDetails';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid,
  IconButton, InputAdornment, MenuItem, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TablePagination, TableRow, TextField, Tooltip, Typography, useMediaQuery
} from '@mui/material';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import RouteOutlined from '@mui/icons-material/RouteOutlined';
import { CarStatus, CarEmpty, carApi, dateText, statusLabels } from './CarShared';

import { requestDisplayStatus, displayPickup, displayArrival, journeyLegLabel, journeyTypeLabel } from './carTripUtils';
import { PAGE_SIZES, paginate } from './pagination';
import { filterCarBookingRows } from './carBookingFilters.js';

function LabeledValue({ label, children }) {
  useLanguage();

  return <Box sx={{ minWidth: 0 }}><Typography sx={{ fontSize: '.7rem', fontWeight: 650, color: '#8292A5', mb: .25 }}>{uiText(label)}</Typography>
    <Typography component="div" sx={{ color: '#24415C', fontSize: '.82rem', fontWeight: 650, overflowWrap: 'anywhere' }}>{children || '—'}</Typography></Box>;
}
export function HistoryButton({ bookingId, compact = false }) {
  useLanguage();

  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function load() {
    setOpen(true); setLoading(true); setEvents([]); setError('');
    try { setEvents(await carApi.get(`/car-bookings/${bookingId}/history`)); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  return <>
    {compact ? <Tooltip title={uiText("View activity history")}><IconButton size="small" onClick={load} aria-label={uiText("View activity history")}><HistoryOutlined sx={{ fontSize: 19 }}/></IconButton></Tooltip> : <Button startIcon={<HistoryOutlined sx={{ fontSize: 16 }} />} onClick={load} size="small" sx={{ whiteSpace: 'nowrap' }}>{uiText("History")}</Button>}
    <Dialog fullWidth maxWidth="sm" open={open} onClose={() => setOpen(false)} aria-labelledby="car-history-title">
      <DialogTitle id="car-history-title" sx={{ fontWeight: 650 }}>{uiText("Request activity history")}</DialogTitle>
      <DialogContent dividers>
        {error && <Typography color="error">{uiText(error)}</Typography>}
        {loading && <Typography color="text.secondary">{uiText("Loading history...")}</Typography>}
        <Stack spacing={0}>{events.map((x, i) => <Box key={x.id || i} sx={{ py: .8, pl: 2, ml: 1, borderLeft: '2px solid #DFE8F3', position: 'relative', '&:before': { content: '""', position: 'absolute', left: -5, top: 20, width: 8, height: 8, borderRadius: '50%', bgcolor: '#4583C7' } }}>
          <Typography sx={{ fontWeight: 650, fontSize: '.84rem' }}>{uiText(x.action)}</Typography>
          <Typography sx={{ fontSize: '.8125rem', color: 'text.secondary', mb: .35 }}>{dateText(x.createdAt)} · {x.actorName || 'System'}</Typography>
          {auditDisplay(x.details) && <Typography sx={{ fontSize: '.79rem', overflowWrap: 'anywhere', whiteSpace:'pre-wrap' }}>{uiText(auditDisplay(x.details)).replace(/;\s*(After:)/g,";\n$1")}</Typography>}
        </Box>)}</Stack>
        {!events.length && !error && !loading && <CarEmpty title={uiText("No activity recorded")} description={uiText("Activity will appear here when the request is updated.")} />}
      </DialogContent>
      <DialogActions><Button onClick={() => setOpen(false)}>{uiText("Close")}</Button></DialogActions>
    </Dialog>
  </>;
}

export function DetailsDialog({ booking, onClose, vehicleName = b => [b.assignedVehiclePlate, b.assignedVehicleName].filter(Boolean).join(" — ") || uiText("Not assigned"), driverName = b => b.assignedDriverName || uiText("Not assigned"), footerActions = null, approvalView = false, internalDispatch = false }) {
  useLanguage();

  return <Dialog fullWidth maxWidth="md" open={Boolean(booking)} onClose={onClose} aria-labelledby="car-details-title">
    <DialogTitle id="car-details-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, fontWeight: 650, color: '#1E3A52' }}>{"" + uiText("Request details") + " "}<IconButton size="small" aria-label={uiText("Close details")} onClick={onClose}><CloseOutlined /></IconButton>
    </DialogTitle>
    {booking && <DialogContent dividers>
      {approvalView ? <ApprovalRequestSummary booking={booking} showStatus/> : <>
      <CompactRoute pickup={booking.pickupLocation} destination={booking.destination} status={<CarStatus status={requestDisplayStatus(booking,Date.now(),internalDispatch)}/>}/>{booking.waypoints?.length>0&&<Typography variant="body2">{[booking.pickupLocation,...booking.waypoints.map(s=>s.name),booking.destination].join(" → ")}</Typography>}{!booking.dispatchApprovalPending&&booking.tripRoute?.length>2&&<Typography variant="caption" display="block">{booking.tripRoute.map(s=>s.name).join(" → ")}</Typography>}
      <DetailGrid columns={3} fields={[["Requester",booking.requesterName||booking.requesterEmail],["Manager email",booking.managerApprovalExempt?uiText("Not required"):booking.managerEmail],["Passengers",booking.passengers],["Trip type",uiText(journeyTypeLabel(booking))],["Trip leg",journeyTypeLabel(booking)==='Round Trip'?uiText(journeyLegLabel(booking)):null],["Pickup",dateText(displayPickup(booking))],["Estimated arrival",dateText(displayArrival(booking))],[booking.startedAutomatically===true?"System start":"Actual start",booking.startedAt&&dateText(booking.startedAt)],[booking.completedAutomatically===true?"System completion (scheduled)":"Actual completion",booking.completedAt&&dateText(booking.completedAt)],["Car",vehicleName(booking)],["Driver",driverName(booking)],["Purpose",booking.purpose,true],["Manager decision note",booking.managerNote,true],["Assignment note",booking.assignmentNote,true],["Pending reason",booking.pendingReason,true],["Closure reason",booking.closedReason,true],["Reason for deletion",booking.adminDeleteReason,true],["Deleted at",booking.adminDeletedAt&&dateText(booking.adminDeletedAt)],["Proposed time",booking.proposedPickupAt&&`${dateText(booking.proposedPickupAt)} – ${dateText(booking.proposedReturnAt)}`,true]]}/>
      <PassengerList bookings={[booking]}/>
      </>}
    </DialogContent>}
    <DialogActions sx={{ px: 2.5, py: 1.5, flexWrap: "wrap" }}>{booking && footerActions}{booking&&<TripTimelineAction booking={booking} readOnly/>}<Button onClick={onClose} variant="outlined">{uiText("Close")}</Button></DialogActions>
  </Dialog>;
}

export default function CarBookingTable({ countLegs = false, rows = [], actions = null, detailActions = () => null, vehicles = [], drivers = [], showRequester = false, showManager = false, handleDeepLink = true, showFilters = true, loading = false, emptyTitle = 'No car requests yet', remote = null, localFilters = null, approvalView = false, hideStatusFilter = false, approvalHistory = false, actionWidth, internalDispatch = false }) {
  useLanguage();

  const mobile = useMediaQuery('(max-width:899px)');
  const [localSearch, setLocalSearch] = useState('');
  const [localStatus, setLocalStatus] = useState('ALL');
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
  const [localPage, setLocalPage] = useState(0);
  const [localSize, setLocalSize] = useState(10);
  const {search=localSearch, status=localStatus, page=localPage, size=localSize, setSearch=setLocalSearch, setStatus=setLocalStatus, setPage=setLocalPage, setSize=setLocalSize} = remote || localFilters || {};
  const [details, setDetails] = useState(null);
  const [params, setParams] = useSearchParams();
  const linkedId = params.get('booking');
  useEffect(() => {
    if (!handleDeepLink || !linkedId || loading) return;
    const row = rows.find(r => r.id === linkedId);
    if (!row) return;
    setDetails(row);
    setParams(previous => { const next = new URLSearchParams(previous); next.delete('booking'); return next; }, {replace:true});
  }, [handleDeepLink, linkedId, rows, loading, setParams]);
  const vehicleName = (b) => {
    if(!internalDispatch&&b.dispatchApprovalPending)return uiText("Not assigned");
    const v = vehicles.find((item) => item.id === b.vehicleId);
    return v ? `${v.plateNumber} — ${v.name}` : b.assignedVehiclePlate ? `${b.assignedVehiclePlate}${b.assignedVehicleName ? ` — ${b.assignedVehicleName}` : ''}` : uiText('Not assigned');
  };
  const driverName = (b) => !internalDispatch&&b.dispatchApprovalPending?uiText("Not assigned"):drivers.find((d) => d.id === b.driverId)?.fullName || b.assignedDriverName || uiText('Not assigned');
  const localStatuses = useMemo(() => [...new Set(rows.map((r) => r.status).filter(Boolean))], [rows]);
  const statuses = approvalHistory ? Object.keys(approvalHistoryLabels) : remote?.statuses || localFilters?.statuses || localStatuses;
  // A report may supply its exact filtered dataset; pagination is still local.
  const standardFiltered = useMemo(() => localFilters?.filteredRows ?? filterCarBookingRows(rows, { search, status }), [rows, search, status, localFilters?.filteredRows]);
  const historyFiltered = useMemo(()=>approvalHistory ? filterApprovalHistory(rows,{search,status,from,to}) : [],[approvalHistory,rows,search,status,from,to]);
  const filtered = approvalHistory ? historyFiltered : standardFiltered;
  const local = paginate(filtered, page, size);
  const count = remote ? remote.count : filtered.length;
  const actualPage = remote ? Math.min(page, Math.max(0, Math.ceil(count / size) - 1)) : local.page;
  const current = remote ? rows : local.rows;
  // Only Route receives surplus space in the fixed table layout.
  const actionsWidth = actionWidth ?? (actions ? (approvalHistory ? 124 : approvalView ? 284 : 300) : 88);
  const statusWidth = 112;
  const tableMinWidth = 44 + 280 + 155 + (showRequester ? 155 : 0) + (approvalView ? 100 : 135) + 145 + statusWidth + actionsWidth;
  const activeDetails = details && rows.find(b=>b.id===details.id);
  const detailButton = (b, compact = false) => <Tooltip title={uiText("View full request details")}>{compact ? <IconButton size="small" onClick={() => setDetails(b)} aria-label={uiText("View request details")}><InfoOutlined sx={{ fontSize: 19 }}/></IconButton> : <Button size="small" startIcon={<InfoOutlined sx={{ fontSize: 16 }}/>} onClick={() => setDetails(b)}>{uiText("Details")}</Button>}</Tooltip>;
  
  const displayStatus = b => approvalHistory ? <Stack spacing={.35} alignItems="flex-start"><Chip size="small" label={uiText(approvalHistoryLabels[approvalOutcome(b)]||'No recorded approval')} color={approvalOutcome(b)==='APPROVED'?'success':approvalOutcome(b)==='REJECTED'?'error':'default'} variant="outlined" sx={{maxWidth:'100%',height:'auto','& .MuiChip-label':{whiteSpace:'normal',py:.25}}}/>{approvalOutcomeTime(b)&&<Typography variant="caption">{dateText(approvalOutcomeTime(b))}</Typography>}<CarStatus status={requestDisplayStatus(b,Date.now(),internalDispatch)}/></Stack> : <CarStatus status={requestDisplayStatus(b,Date.now(),internalDispatch)}/>;
  return <Box className="desktop-data-table" sx={{ minWidth: 0, maxWidth: '100%' }}>
    {showFilters && <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ xs: 'stretch', md: 'center' }} justifyContent="space-between" gap={1} sx={{ mb: .65, ...(localFilters?.controls && { pt: '12px' }) }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={localFilters?.controls ? 0 : 1}
        useFlexGap={Boolean(approvalHistory || localFilters?.controls)}
        sx={{
          flex: 1, minWidth: 0,
          ...(approvalHistory && { flexWrap: 'wrap' }),
          // The table clips overflow. Reserve space above each row for floating labels.
          ...(localFilters?.controls && {
            columnGap: '8px', rowGap: '16px', flexWrap: { xs: 'nowrap', sm: 'wrap' },
            '& > .MuiFormControl-root': { minWidth: 0, maxWidth: '100%' },
          })
        }}>
        <TextField size="small" placeholder={localFilters?.placeholder || uiText("Search route, requester, manager...")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} sx={{ minWidth: 0, width: { xs: '100%', sm: 280 }, maxWidth: '100%' }} inputProps={{ 'aria-label': 'Search car requests', maxLength: 200 }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchOutlined sx={{ fontSize: 18, color: '#8495A7' }}/></InputAdornment> }}/>
        {!hideStatusFilter&&<TextField size="small" select disabled={Boolean(remote?.fixedStatus)} value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} sx={localFilters?.controls ? { width: { xs: '100%', sm: 185 } } : { minWidth: { xs: 0, sm: 185 } }} inputProps={{ 'aria-label': 'Filter request status' }}>
          <MenuItem value="ALL">{uiText("All statuses")}</MenuItem>{statuses.map((s) => <MenuItem key={s} value={s}>{remote&&s==='PENDING_ASSIGNMENT'?uiText("Pending assignment / proposal"):uiText(approvalHistory ? approvalHistoryLabels[s] : statusLabels[s] || s)}</MenuItem>)}
        </TextField>}
        {localFilters?.controls}
        {approvalHistory&&<><CompanyDateField size="small" label={uiText('From decision date')} value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}} inputProps={{max:to||undefined}} sx={{width:{xs:'100%',sm:165}}}/><CompanyDateField size="small" label={uiText('To decision date')} value={to} onChange={e=>{setTo(e.target.value);setPage(0);}} inputProps={{min:from||undefined}} sx={{width:{xs:'100%',sm:165}}}/></>}
      </Stack>
      <Typography sx={{ fontSize: '.8125rem', color: '#8190A1', flexShrink: 0 }}>{count} {uiText(countLegs?(count===1?'leg':'legs'):(count===1?'request':'requests'))}</Typography>
    </Stack>}
    <Box className="desktop-data-body">{mobile && !loading && current.length > 0 ? (
      <Stack spacing={1}>{current.map((b) => <Box key={b.id} sx={{ p: .75, border: '1px solid #E5EBF3', borderRadius: '4px', bgcolor: '#fff', minWidth: 0 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: .5 }}>
          <Box sx={{ minWidth: 0, flex: 1 }}><RouteDisplay pickup={b.pickupLocation} destination={b.destination} compact/><Typography variant="caption" display="block">{uiText(approvalView?approvalTripType(b):journeyLegLabel(b))}</Typography>{!approvalView&&<Typography sx={{ fontSize: '.8125rem', color: 'text.secondary', mt: .2 }}>{b.passengers || 1}{" " + uiText("passengers")}</Typography>}{b.purpose&&<PurposeCell value={b.purpose}/>}</Box>
          {displayStatus(b)}
        </Stack>
        <Grid container spacing={1.15} sx={{ mb: 1.1 }}>
          <Grid item xs={6}><LabeledValue label={uiText(approvalView?"Departure time":"Pickup")}>{dateText(displayPickup(b))}</LabeledValue></Grid>
          {(!approvalView||displayArrival(b))&&<Grid item xs={6}><LabeledValue label={uiText("Estimated arrival")}>{dateText(displayArrival(b))}</LabeledValue></Grid>}
          {showRequester && <Grid item xs={12}><LabeledValue label={uiText("Requester")}>{b.requesterName}{approvalView&&showManager&&<Typography variant="caption" display="block" sx={{overflowWrap:"anywhere"}}>{b.managerApprovalExempt?uiText("Not required"):b.managerEmail}</Typography>}</LabeledValue></Grid>}
          {!approvalView&&['ASSIGNED','IN_PROGRESS','COMPLETED'].includes(b.status) && <Grid item xs={12}><LabeledValue label={uiText("Car / Driver")}>{vehicleName(b)} · {driverName(b)}</LabeledValue></Grid>}
        </Grid>
        <Divider sx={{ mb: .8 }}/>
        <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" justifyContent="flex-end" gap={.65} sx={{ '& .MuiButton-root': { fontSize: '.8125rem', minHeight: 30 } }}>
          {detailButton(b)}<HistoryButton bookingId={b.id}/>{actions?.(b)}
        </Stack>
      </Box>)}</Stack>
    ) : (
      <TableContainer sx={{ border: '1px solid #D9E1E8', borderRadius: '4px', maxWidth: '100%', overflowX: 'auto' }}>
        <Table className="table-status-fixed" stickyHeader size="small" sx={{ minWidth: tableMinWidth, tableLayout: 'fixed', '& th': { bgcolor: '#F7F9FC', color: '#52677B', fontWeight: 650, fontSize: '.8125rem', py: .8 }, '& td': { verticalAlign: 'middle', py: .65, px:1, fontSize: '.75rem' } }}>
          <TableHead><TableRow>
            <TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>
            <TableCell>{uiText("Route")}</TableCell>
            <TableCell sx={{ width: 155 }}>{tr('Reason / Purpose','Lý do / Mục đích')}</TableCell>
            {showRequester && <TableCell sx={{ width: 155 }}>{showManager?uiText("Requester / Manager"):uiText("Requester")}</TableCell>}
            {approvalView&&<TableCell sx={{width:100}}>{uiText("Trip type")}</TableCell>}
            <TableCell sx={{ width: 145 }}>{uiText("Schedule")}</TableCell>
            {!approvalView&&<TableCell sx={{ width: 135 }}>{uiText("Car / Driver")}</TableCell>}
            <TableCell className="table-status-column" sx={{ width: statusWidth }}>{uiText("Status")}</TableCell>
            <TableCell align="right" sx={{ width: actionsWidth, whiteSpace:'nowrap' }}>{uiText("Actions")}</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {(loading || !current.length) && <EmptyTableRow colSpan={7 + (showRequester ? 1 : 0)} loading={loading} message={rows.length ? uiText("No matching requests") : uiText(emptyTitle)}/>}
            {!loading && current.map((b, index) => <TableRow key={b.id} hover>
            <TableCell className="table-row-number" align="center">{actualPage * size + index + 1}</TableCell>
            <TableCell onClick={approvalView?()=>setDetails(b):undefined} sx={approvalView?{cursor:"pointer"}:undefined}><TableRoute pickup={b.pickupLocation} destination={b.destination}/><TableRouteMeta leg={!approvalView?uiText(journeyLegLabel(b)):null} /></TableCell>
            <TableCell><PurposeCell value={b.purpose}/></TableCell>
            {showRequester && <TableCell><Typography sx={{ overflowWrap: 'anywhere', fontWeight: 650, fontSize: '.75rem' }}>{b.requesterName || '—'}</Typography>{showManager&&<Typography variant="caption" sx={{display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={b.managerApprovalExempt?uiText("Not required"):b.managerEmail}>{b.managerApprovalExempt?uiText("Not required"):b.managerEmail}</Typography>}</TableCell>}
            {approvalView&&<TableCell><Typography variant="body2" sx={{fontWeight:600,fontSize:".8125rem"}}>{uiText(approvalTripType(b))}</Typography></TableCell>}
            <TableCell><Typography sx={{ fontSize: '.8125rem', fontWeight: 650 }}>{dateText(displayPickup(b))}</Typography>{(!approvalView||displayArrival(b))&&<Typography sx={{ fontSize: '.8125rem', color: 'text.secondary', mt: .25 }}>{"" + uiText("to") + " "}{dateText(displayArrival(b))}</Typography>}</TableCell>
            {!approvalView&&<TableCell><Typography sx={{ fontSize: '.8125rem', overflowWrap: 'anywhere' }}>{vehicleName(b)}</Typography><Typography sx={{ fontSize: '.7rem', color: 'text.secondary', mt: .2, overflowWrap: 'anywhere' }}>{driverName(b)}</Typography></TableCell>}
            <TableCell className="table-status-column">{displayStatus(b)}</TableCell>
            <TableCell align="right"><TableActions wrap>{detailButton(b, true)}<HistoryButton bookingId={b.id} compact/>{actions?.(b)}</TableActions></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </TableContainer>
    )}</Box>
    <TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={count} page={actualPage} rowsPerPage={size} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} rowsPerPageOptions={PAGE_SIZES} showFirstButton showLastButton disabled={loading} sx={{ borderTop: '1px solid #EDF1F5', mt: .25, '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { fontSize: '.82rem' } }}/>
    <DetailsDialog internalDispatch={internalDispatch} booking={activeDetails} approvalView={approvalView} onClose={() => setDetails(null)} vehicleName={vehicleName} driverName={driverName} footerActions={activeDetails?detailActions(activeDetails,()=>setDetails(null)):null}/>
  </Box>;
}
