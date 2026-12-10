import { formatDateTime } from '../utils/date.js';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { APP_BRANDING } from '../constants/branding';
import { downloadCarReportExcel } from './carReportExcel';
import { groupTrips, journeyKey, completedJourneys } from './carTripUtils';
import { AdminMetrics } from './CarAdminVisual';
import { AssignmentOutlined, CheckCircleOutlineOutlined, FilterAltOutlined } from '@mui/icons-material';
import { useMemo, useState } from 'react';
import { filterCarBookingRows } from './carBookingFilters.js';
import { Box, Button } from '@mui/material';
import { FileDownloadOutlined } from '@mui/icons-material';
import { CarPanel, CarTitle, Message, useCarLoad, statusLabels } from './CarShared';
import CarBookingTable from './CarBookingTable';
const statuses = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PENDING_ASSIGNMENT', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'UNABLE_TO_ASSIGN', 'CANCELLED'];
export default function CarReportsPage() {
  const language = useLanguage();
  const [exportError, setExportError] = useState('');

  const { rows, error, loading, loaded } = useCarLoad('/car-bookings/admin');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => filterCarBookingRows(rows, { search, status }), [rows, search, status]);
  const served=rows.filter(b=>b.status==='COMPLETED');
  const completedTrips=groupTrips(served).length;
  function exportExcel() {
    setExportError('');
    try {
      downloadCarReportExcel(filtered, {
        language, formatDateTime, branding: APP_BRANDING.reportHeader, search,
        statusLabel: status === 'ALL' ? uiText('All statuses') : uiText(statusLabels[status] || status)
      });
    } catch (e) {
      console.error('Car report export failed', e);
      setExportError(tr('Could not export Excel. Please try again or narrow the status filter.', 'Không thể xuất Excel. Vui lòng thử lại hoặc thu hẹp bộ lọc trạng thái.'));
    }
  }
  return <Box className="desktop-workspace">
    <CarTitle title={uiText("Car Booking Reports")} action={<Button size="small" variant="contained" startIcon={<FileDownloadOutlined/>} disabled={!filtered.length || loading} onClick={exportExcel}>{tr("Export Excel", "Xuất Excel")}</Button>}/>
    <Message error={error || exportError}/>

    <AdminMetrics items={[{label:"All requests",value:(!loaded)?"—":new Set(rows.map(journeyKey)).size,icon:AssignmentOutlined},{label:"Completed requests",value:(!loaded)?"—":completedJourneys(rows),icon:CheckCircleOutlineOutlined,tone:"#13886E"},{label:"Completed trips",value:(!loaded)?"—":completedTrips,icon:AssignmentOutlined},{label:"Legs consolidated",value:(!loaded)?"—":Math.max(0,served.length-completedTrips),icon:FilterAltOutlined,tone:"#7057B5"}]}/>
    
    <CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderRadius:'6px'}}>
      
      <CarBookingTable countLegs rows={rows} showRequester loading={loading}
        localFilters={{ search, status, setSearch, setStatus, statuses, filteredRows: filtered }}/>
    </CarPanel>
  </Box>;
}
