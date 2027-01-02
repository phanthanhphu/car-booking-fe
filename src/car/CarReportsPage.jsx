import { t as uiText, tr, useLanguage } from '../i18n/language';
import { allowanceFileName, driverSummaryFileName, saveExcel } from './carReportExcel';
import { journeyKey, completedJourneys } from './carTripUtils';
import { AdminMetrics } from './CarAdminVisual';
import { AssignmentOutlined, CheckCircleOutlineOutlined, FilterAltOutlined } from '@mui/icons-material';
import { useMemo, useState } from 'react';
import { filterReportDrivers, filterReport, optionsFor, resetFilters, allowanceTrips, eligible } from './reportData.js';
import { buildAllowanceExcel } from './allowanceExcel.js';
import { buildDriverSummaryExcel } from './driverSummaryReport.js';
import CompanyDateField from '../components/CompanyDateField';
import { Box, Button, MenuItem, Tab, Tabs, TextField, Tooltip } from '@mui/material';
import { FileDownloadOutlined } from '@mui/icons-material';
import { CarPanel, CarTitle, Message, useCarLoad } from './CarShared';
import AllowanceExpensesTable, { applyAllowanceDraft } from './AllowanceExpensesTable';
import AllowanceDataTab from './AllowanceDataTab';
import DriverSummaryTable from './DriverSummaryTable';
import CompletedCorrection from './CompletedCorrection';
export default function CarReportsPage() {
  const language = useLanguage();
  const [exportError, setExportError] = useState('');

  const { rows, error, loading, loaded, refresh } = useCarLoad('/car-bookings/admin');
  const { rows: locations } = useCarLoad('/car-locations?all=true');
  const { rows: policies, loading: policiesLoading, error: policiesError, refresh: refreshPolicies } = useCarLoad('/car-allowance-policies');
  const { rows: fleetVehicles } = useCarLoad('/car-resources/vehicles');
  const { rows: allDrivers } = useCarLoad('/car-resources/drivers');
  const [tab, setTab] = useState(0);
  const [expenseDrafts, setExpenseDrafts] = useState({});
  const [editingTrip, setEditingTrip] = useState(null);
  const [filters,setFilters]=useState(resetFilters);
  const {search,from,to,vehicle,driver}=filters;
  const fleetDrivers = useMemo(() => filterReportDrivers(allDrivers, driver), [allDrivers, driver]);
  const update=patch=>{
    setFilters(old=>({...old,...patch}));
    setExportError('');
  };
  const vehicles=useMemo(()=>optionsFor(rows,'vehicle'),[rows]);
  const drivers=useMemo(()=>optionsFor(rows,'driver'),[rows]);
  const filtered=useMemo(()=>filterReport(rows,filters),[rows,filters]);
  const served=useMemo(()=>filtered.filter(eligible),[filtered]);
  const allowanceRows=useMemo(()=>allowanceTrips(served,locations,policies),[served,locations,policies]);
  const completedTrips=allowanceRows.length;
  const invalid=Boolean(from && to && from>to);
  const disabled=loading || !loaded || !!error || invalid;
  function exportExcel(mode){
    setExportError('');
    try {
      if(mode==='allowance'){
        const exportRows=allowanceRows.map(t=>applyAllowanceDraft(t,expenseDrafts[t.id]));
        saveExcel(buildAllowanceExcel(exportRows,{...filters,language,policies,fleetDrivers}), allowanceFileName(language));
      } else {
        saveExcel(buildDriverSummaryExcel(allowanceRows,{...filters,language,policies,fleetDrivers}), driverSummaryFileName(language));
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
  const summaryExportButton=<Button size="small" variant="contained" startIcon={<FileDownloadOutlined/>}
    disabled={disabled||!served.length} onClick={()=>exportExcel('summary')}>
    {tr('Export Trip Statistics (.xlsx)','Xuất thống kê (.xlsx)')}
  </Button>;
  const allowanceExportButton=<Tooltip title={tr('Completed trips only, grouped by trip ID (includes Driver Summary sheet)','Chỉ xuất chuyến hoàn thành theo bộ lọc hiện tại (kèm sheet Tổng hợp tài xế)')}>
    <span><Button size="small" variant="contained" startIcon={<FileDownloadOutlined/>}
      disabled={disabled||!served.length} onClick={()=>exportExcel('allowance')}>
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
      {tab===0&&<DriverSummaryTable trips={allowanceRows} policies={policies} fleetDrivers={fleetDrivers} from={from} to={to} loading={loading} controls={allowanceControls}
        exportAction={summaryExportButton}/>}
      {tab===1&&<AllowanceExpensesTable trips={allowanceRows} loading={loading} controls={allowanceControls}
        exportAction={allowanceExportButton} drafts={expenseDrafts} setDrafts={setExpenseDrafts} onSaved={refresh} onEditTrip={setEditingTrip}/>}
      {tab===2&&<AllowanceDataTab policies={policies} loading={policiesLoading} error={policiesError} onChanged={refreshPolicies}/>}
    </CarPanel>
    {editingTrip&&<CompletedCorrection booking={editingTrip} vehicles={fleetVehicles} drivers={allDrivers} locations={locations}
      onClose={()=>setEditingTrip(null)} onSaved={()=>{setEditingTrip(null);void refresh();}}/>}
  </Box>;
}
