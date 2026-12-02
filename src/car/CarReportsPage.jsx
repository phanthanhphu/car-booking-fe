import { formatDateTime } from '../utils/date.js';
import { t as uiText, useLanguage } from '../i18n/language';
import { groupTrips, journeyKey, completedJourneys } from './carTripUtils';
import { AdminMetrics } from './CarAdminVisual';
import { AssignmentOutlined, CheckCircleOutlineOutlined, FilterAltOutlined } from '@mui/icons-material';
import { useState } from 'react';
import { Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { FileDownloadOutlined } from '@mui/icons-material';
import { CarPanel, CarTitle, SectionHeading, Message, useCarLoad, statusLabels } from './CarShared';
import CarBookingTable from './CarBookingTable';
const quote = (value) => { const raw=String(value ?? ""); const safe=/^[\s]*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw; return '"'+safe.replaceAll('"','""')+'"'; };
const statuses = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PENDING_ASSIGNMENT', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'UNABLE_TO_ASSIGN', 'CANCELLED'];
export default function CarReportsPage() {
  useLanguage();

  const { rows, error, loading, loaded } = useCarLoad('/car-bookings/admin');
  const [status, setStatus] = useState('ALL');
  const filtered = rows.filter((b) => status === 'ALL' || b.status === status);
  const served=rows.filter(b=>b.status==='COMPLETED');
  const completedTrips=groupTrips(served).length;
  function exportCsv() {
    const columns = ['roundTrip', 'waitingSince', 'preferredReturnAt', 'selfReturnAt', 'requesterName', 'requesterEmail', 'managerEmail', 'managerApprovalExempt', 'approvedAt', 'approvedById', 'pickupAt', 'returnAt', 'pickupLocation', 'destination', 'purpose', 'passengers', 'status', 'managerNote', 'pendingReason', 'closedReason', 'proposedPickupAt', 'proposedReturnAt', 'startedAt', 'startedAutomatically', 'completedAt', 'completionRecordedAt', 'completedById', 'completionNote', 'driverConfirmedCompletion'];
    const csv = '\uFEFF' + columns.join(',') + '\r\n' + filtered.map((row) => columns.map((c) => quote((c.endsWith('At') || c === 'waitingSince') && row[c] ? formatDateTime(row[c]) : row[c])).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'car_booking_report.csv'; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <Box className="desktop-workspace">
    <CarTitle title={uiText("Car Booking Reports")} action={<Button size="small" variant="contained" startIcon={<FileDownloadOutlined/>} disabled={!filtered.length || loading} onClick={exportCsv}>{uiText("Export CSV")}</Button>}/>
    <Message error={error}/>

    <AdminMetrics items={[{label:"All requests",value:(!loaded)?"—":new Set(rows.map(journeyKey)).size,icon:AssignmentOutlined},{label:"Completed requests",value:(!loaded)?"—":completedJourneys(rows),icon:CheckCircleOutlineOutlined,tone:"#13886E"},{label:"Completed trips",value:(!loaded)?"—":completedTrips,icon:AssignmentOutlined},{label:"Legs consolidated",value:(!loaded)?"—":Math.max(0,served.length-completedTrips),icon:FilterAltOutlined,tone:"#7057B5"}]}/>
    
    <CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderRadius:'6px'}}>
      
      <Stack className="compact-field-row" direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} gap={1} sx={{ mb: 1.5 }}>
        <TextField select size="small" label={uiText("Booking status")} value={status} onChange={(e) => setStatus(e.target.value)} sx={{ width: { xs: '100%', sm: 235 } }}>
          <MenuItem value="ALL">{uiText("All statuses")}</MenuItem>{statuses.map((s) => <MenuItem value={s} key={s}>{uiText(statusLabels[s] || s)}</MenuItem>)}
        </TextField>
        <Typography sx={{ color: 'text.secondary', fontSize: '.75rem' }}>{filtered.length}{" " + uiText("matching legs")}</Typography>
      </Stack>
      <CarBookingTable countLegs rows={filtered} showRequester loading={loading}/>
    </CarPanel>
  </Box>;
}
