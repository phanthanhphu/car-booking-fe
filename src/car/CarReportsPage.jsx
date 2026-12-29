import { formatDate, formatDateTime } from '../utils/date.js';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { APP_BRANDING } from '../constants/branding';
import { downloadCarReportExcel, allowanceFileName, saveExcel } from './carReportExcel';
import { groupTrips, journeyKey, completedJourneys } from './carTripUtils';
import { AdminMetrics } from './CarAdminVisual';
import { AssignmentOutlined, CheckCircleOutlineOutlined, FilterAltOutlined } from '@mui/icons-material';
import { useMemo, useState } from 'react';
import { filterReport, optionsFor, resetFilters, allowanceTrips, eligible } from './reportData.js';
import { buildAllowanceExcel } from './allowanceExcel.js';
import CompanyDateField from '../components/CompanyDateField';
import { Box, Button, Stack, MenuItem, Tab, Tabs, TextField, Tooltip } from '@mui/material';
import { FileDownloadOutlined } from '@mui/icons-material';
import { CarPanel, CarTitle, Message, useCarLoad, statusLabels } from './CarShared';
import CarBookingTable from './CarBookingTable';
import AllowanceExpensesTable, { applyAllowanceDraft } from './AllowanceExpensesTable';
import AllowanceDataTab from './AllowanceDataTab';
import CompletedCorrection from './CompletedCorrection';
const statuses = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PENDING_ASSIGNMENT', 'DISPATCH_DRAFT', 'PENDING_DISPATCH_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'UNABLE_TO_ASSIGN', 'CANCELLED'];
export default function CarReportsPage() {
  const language = useLanguage();
  const [exportError, setExportError] = useState('');

  const { rows, error, loading, loaded, refresh } = useCarLoad('/car-bookings/admin');
  const { rows: locations } = useCarLoad('/car-locations?all=true');
  const { rows: policies, loading: policiesLoading, error: policiesError, refresh: refreshPolicies } = useCarLoad('/car-allowance-policies');
  const { rows: fleetVehicles } = useCarLoad('/car-resources/vehicles');
  const { rows: fleetDrivers } = useCarLoad('/car-resources/drivers');
  const [tab, setTab] = useState(0);
  const [expenseDrafts, setExpenseDrafts] = useState({});
  const [editingTrip, setEditingTrip] = useState(null);
  const [filters,setFilters]=useState(resetFilters);
  const [page,setPage]=useState(0);
  const {search,status,from,to,vehicle,driver}=filters;
  const update=patch=>{
    setFilters(old=>({...old,...patch}));
    setExportError('');
    setPage(0);
  };
  const vehicles=useMemo(()=>optionsFor(rows,'vehicle'),[rows]);
  const drivers=useMemo(()=>optionsFor(rows,'driver'),[rows]);
  const filtered=useMemo(()=>filterReport(rows,filters),[rows,filters]);
  const served=useMemo(()=>filtered.filter(eligible),[filtered]);
  const allowanceRows=useMemo(()=>allowanceTrips(served,locations,policies),[served,locations,policies]);
  const completedTrips=allowanceRows.length;
  const invalid=Boolean(from && to && from>to);
  const disabled=loading || !loaded || !!error || invalid;
  function exportExcel(allowance){
    setExportError('');
    try {
      if(allowance){
        const exportRows=allowanceRows.map(t=>applyAllowanceDraft(t,expenseDrafts[t.id]));
        saveExcel(buildAllowanceExcel(exportRows,{...filters,language}), allowanceFileName(language));
      } else {
        downloadCarReportExcel(filtered, {
          language, formatDateTime, branding: APP_BRANDING.reportHeader, search,
          formatStatus: code=>uiText(statusLabels[code] || code),
          period: [
            from && tr('Pickup from ','Ngày đón từ ')+formatDate(from),
            to && tr('to ','đến ')+formatDate(to)
          ].filter(Boolean).join(' '),
          scope: [
            vehicle && vehicles.find(([id])=>id===vehicle)?.[1],
            driver && drivers.find(([id])=>id===driver)?.[1]
          ].filter(Boolean).join(' | '),
          statusLabel: status==='ALL'?uiText('All statuses'):uiText(statusLabels[status]||status)
        });
      }
    } catch(e){
      console.error('Car report export failed',e);
      setExportError(tr('Could not export Excel. Please narrow the filters and retry.', 'Không thể xuất Excel. Vui lòng thu hẹp bộ lọc và thử lại.'));
    }
  }
  function resourceFilter(key,label,items,value){
    return <TextField select size="small" label={label} value={value} onChange={e=>update({[key]:e.target.value})}
      sx={{width:{xs:'100%',sm:190}}}>
      <MenuItem value="">{tr('All','Tất cả')}</MenuItem>
      {items.map(([id,name])=><MenuItem value={id} key={id}>{name}</MenuItem>)}
    </TextField>;
  }
  const tripExportButton=<Button size="small" variant="contained" startIcon={<FileDownloadOutlined/>}
    disabled={disabled||!filtered.length} onClick={()=>exportExcel(false)}>
    {tr('Export Trip Statistics (.xlsx)','Xuất thống kê (.xlsx)')}
  </Button>;
  const allowanceExportButton=<Tooltip title={tr('Completed trips only, grouped by trip ID (uses active filters)','Chỉ xuất chuyến hoàn thành theo bộ lọc hiện tại, gom theo mã chuyến')}>
    <span><Button size="small" variant="contained" startIcon={<FileDownloadOutlined/>}
      disabled={disabled||!served.length} onClick={()=>exportExcel(true)}>
      {tr('Export Travel Allowance (.xlsx)','Xuất công tác phí (.xlsx)')}
    </Button></span>
  </Tooltip>;
  const controls=<>
    <CompanyDateField size="small" label={tr('Pickup from','Ngày đón từ')} value={from}
      inputProps={{max:to||undefined}} onChange={e=>update({from:e.target.value})} sx={{width:{xs:'100%',sm:165}}}/>
    <CompanyDateField size="small" label={tr('Pickup to','Đến ngày')} value={to}
      inputProps={{min:from||undefined}} onChange={e=>update({to:e.target.value})} sx={{width:{xs:'100%',sm:165}}}/>
    {resourceFilter('vehicle',tr('Vehicle','Xe'),vehicles,vehicle)}
    {resourceFilter('driver',tr('Driver','Tài xế'),drivers,driver)}
    <Button size="small" variant="outlined" onClick={()=>update(resetFilters)}>{tr('Reset','Đặt lại')}</Button>
  </>;
  const statsControls=<>{controls}{tripExportButton}</>;
  const allowanceControls=<>
    <TextField size="small" placeholder={tr('Search route, driver, plate…','Tìm hành trình, tài xế, biển số…')}
      value={search} onChange={e=>update({search:e.target.value})} sx={{width:{xs:'100%',sm:220}}}/>
    {controls}
  </>;
  return <Box className="desktop-workspace">
    <CarTitle title={uiText("Car Booking Reports")}/>
    <Message error={error || exportError || (invalid && tr('Invalid date range','Ngày bắt đầu phải trước hoặc bằng ngày kết thúc'))}/>
    <AdminMetrics items={[
      {label:"All requests",value:loaded?new Set(filtered.map(journeyKey)).size:"—",icon:AssignmentOutlined},
      {label:"Completed requests",value:loaded?completedJourneys(filtered):"—",icon:CheckCircleOutlineOutlined,tone:"#13886E"},
      {label:"Completed trips",value:loaded?completedTrips:"—",icon:AssignmentOutlined},
      {label:"Legs consolidated",value:loaded?Math.max(0,served.length-completedTrips):"—",icon:FilterAltOutlined,tone:"#7057B5"}
    ]}/>
    <CarPanel sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderRadius:'6px'}}>
      <Tabs value={tab} onChange={(_,v)=>setTab(v)} sx={{borderBottom:'1px solid',borderColor:'divider',mb:.5,flexShrink:0}}>
        <Tab label={tr('Trip Statistics','Thống kê chuyến đi')}/>
        <Tab label={`${tr('Travel Allowance (Expenses)','Công tác phí (Nhập chi phí)')} (${loaded?completedTrips:'—'})`}/>
        <Tab label={`${tr('Allowance Rates','Định mức công tác phí')} (${policies.length})`}/>
      </Tabs>
      {tab===0&&<CarBookingTable internalDispatch countLegs rows={rows} showRequester loading={loading}
        localFilters={{search,status,controls:statsControls,page,setPage,statuses,filteredRows: filtered,
          placeholder:tr('Route, requester, driver, plate…','Tuyến, người đặt, tài xế, biển số…'),
          setSearch:value=>update({search:value}),setStatus:value=>update({status:value})}}/>}
      {tab===1&&<AllowanceExpensesTable trips={allowanceRows} loading={loading} controls={allowanceControls}
        exportAction={allowanceExportButton} drafts={expenseDrafts} setDrafts={setExpenseDrafts} onSaved={refresh} onEditTrip={setEditingTrip}/>}
      {tab===2&&<AllowanceDataTab policies={policies} loading={policiesLoading} error={policiesError} onChanged={refreshPolicies}/>}
    </CarPanel>
    {editingTrip&&<CompletedCorrection booking={editingTrip} vehicles={fleetVehicles} drivers={fleetDrivers} locations={locations}
      onClose={()=>setEditingTrip(null)} onSaved={()=>{setEditingTrip(null);void refresh();}}/>}
  </Box>;
}
