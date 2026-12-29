import {downloadCsv,vehicleReport} from "./carOperationalReports";
import EmptyTable from "../components/EmptyTable";
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import DriverLeaveDialog from './DriverLeaveDialog';
import { driverLeaveToday, upcomingLeaveCount } from './driverLeave.js';
import { useStableLoad } from './useStableLoad';
import { resourceStatus } from './carTripUtils';
import { PAGE_SIZES, paginate } from './pagination';
import { AdminMetrics } from './CarAdminVisual';
import { DirectionsCarOutlined, PeopleAltOutlined, CheckCircleOutlineOutlined, DoNotDisturbOnOutlined } from '@mui/icons-material';
import { useEffect, useRef, useState } from 'react';
import VehiclePhoto, { prepareVehiclePhoto, prepareDriverPhoto } from './VehiclePhoto';
import DriverPhoto from './DriverPhoto';
import { Alert, Box, Button, Chip, MenuItem, IconButton, Tooltip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Switch, TablePagination, TextField, Typography } from '@mui/material';
import { AddRounded, EditOutlined, DeleteOutlineOutlined, GridViewRounded, ViewListRounded, EventSeatOutlined, PhoneOutlined, EventBusyOutlined } from '@mui/icons-material';
import DataTable from '../components/DataTable';
import ConfirmDialog from '../components/ConfirmDialog';
import { CarPanel, CarTitle, carApi, Message, ReloadButton } from './CarShared';
const defaults = {
  vehicles: { plateNumber: '', name: '', type: 'Sedan', seats: 4, active: true },
  drivers: { fullName: '', employeeCode: '', phone: '', email: '', licenseNumber: '', active: true }
};
const fields = {
  vehicles: [['plateNumber', 'License plate'], ['name', 'Car name / model'], ['type', 'Car type'], ['seats', 'Passenger seats']],
  drivers: [['fullName', 'Full name'], ['employeeCode', 'Employee code'], ['phone', 'Phone number'], ['licenseNumber', 'License number']]
};
// Use the same soft status chip in the vehicle and driver grid/table views.
const resourceStatuses = ['Available now', 'Reserved', 'On trip', 'Inactive'];
const resourceStatusColors = {
  'Available now': { bgcolor: '#EAF8F1', color: '#198754' },
  'On trip': { bgcolor: '#E5EEF3', color: '#2E5B7A' },
  Reserved: { bgcolor: '#FFF4DE', color: '#9A5B08' },
  Inactive: { bgcolor: '#F1F4F7', color: '#62738A' }
};
function ResourceStatusChip({ status }) {
  const colors = resourceStatusColors[status] || resourceStatusColors.Inactive;
  return <Chip size="small" label={uiText(status)}
    icon={status === 'Available now' ? <CheckCircleOutlineOutlined /> : undefined}
    sx={{ ...colors, fontWeight: 500, fontSize: '.75rem', height: 23, borderRadius: '4px',
      '& .MuiChip-icon': { color: 'inherit', fontSize: 14 },
      '& .MuiChip-label': { px: .9 } }} />;
}
export default function CarResourcesPage({ kind = 'vehicles' }) {
  useLanguage();

  const isVehicle = kind === 'vehicles';
  const [grid,setGrid]=useState(true), [query,setQuery]=useState(''), [stateFilter,setStateFilter]=useState('ALL'), [page,setPage]=useState(0), [size,setSize]=useState(10);
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [leaveDriver, setLeaveDriver] = useState(null);
  const [photoDraft,setPhotoDraft]=useState(undefined), [photoError,setPhotoError]=useState(''), [photoBusy,setPhotoBusy]=useState(false);
  const photoGeneration=useRef(0);
  function resetPhoto(){photoGeneration.current++;setPhotoDraft(undefined);setPhotoError('');setPhotoBusy(false);}
  async function choosePhoto(e){const file=e.target.files?.[0];e.target.value='';if(!file)return;const generation=++photoGeneration.current;setPhotoError('');setPhotoBusy(true);try{const photo=await (isVehicle?prepareVehiclePhoto(file):prepareDriverPhoto(file));if(generation===photoGeneration.current)setPhotoDraft(photo);}catch(err){if(generation===photoGeneration.current)setPhotoError(err.message||'Unable to read image.');}finally{if(generation===photoGeneration.current)setPhotoBusy(false);}}
  const [form, setForm] = useState({ ...defaults[kind] });
  const {data:rows,loaded,error,setError,loading,refreshing,refresh:load} = useStableLoad(`directory:${kind}`, async () => {
    const [directory,dispatch] = await Promise.all([carApi.get(`/car-resources/${kind}`),carApi.get('/car-bookings/admin/dispatch')]);
    return directory.map(r=>({...r,resourceStatus:resourceStatus(r,dispatch.rows,isVehicle?'vehicleId':'driverId')}));
  }, {initial:[],pause:Boolean(editing)||saving});
  useEffect(() => { resetPhoto();setEditing(null); setForm({ ...defaults[kind] }); setPage(0);setQuery('');setStateFilter('ALL'); }, [kind]);
  function open(row) { resetPhoto();setEditing(row || {}); setForm(row ? Object.fromEntries(Object.keys(defaults[kind]).map(k=>[k,row[k]])) : { ...defaults[kind] }); }
  async function save() {
    setSaving(true); setError('');setPhotoError('');
    try {
      const payload = { ...form, ...(isVehicle ? { seats: Number(form.seats) } : {}), ...(photoDraft===undefined?{}:{photoBase64:photoDraft}) };
      if (editing?.id) await carApi.put(`/car-resources/${kind}/${editing.id}`, payload);
      else await carApi.post(`/car-resources/${kind}`, payload);
      setEditing(null); setSuccess(`${isVehicle ? 'Car' : 'Driver'} saved successfully.`); await load();
    } catch (e) { setPhotoError(e.message); }
    finally { setSaving(false); }
  }
  function remove(row) {
    setDeleting(row);
  }
  async function confirmRemove() {
    if (!deleting) return;
    const row = deleting;
    setError('');
    try { await carApi.delete(`/car-resources/${kind}/${row.id}`); setDeleting(null); setSuccess('Resource deleted.'); await load(); }
    catch (e) { setDeleting(null); setError(e.message); }
  }
  const columns = [
    ...fields[kind].map(([key, label]) => ({ key, label, render: (r) => (key==='plateNumber'||key==='fullName')?<Stack direction="row" gap={1} alignItems="center">{isVehicle?<VehiclePhoto vehicle={r} width={54} height={34}/>:<DriverPhoto driver={r} size={44}/>}<Typography sx={{fontSize:'.82rem',fontWeight:650,overflowWrap:'anywhere'}}>{r[key]??'—'}</Typography></Stack>:<Typography sx={{ fontSize: '.8rem', overflowWrap: 'anywhere' }}>{r[key] ?? '—'}</Typography> })),
    { key: 'resourceStatus', label: 'Status', render: (r) => <ResourceStatusChip status={r.resourceStatus}/> },
    { key: 'actions', label: 'Actions', align: 'right', sortable: false, render: (r) => <Stack direction="row" spacing={.25} justifyContent="flex-end">
      {!isVehicle && <Button size="small" color="warning" startIcon={<EventBusyOutlined sx={{ fontSize: 15 }}/>} onClick={() => setLeaveDriver(r)}>{tr('Leave','Lịch nghỉ')}{upcomingLeaveCount(r)>0?` (${upcomingLeaveCount(r)})`:''}</Button>}
      <Button size="small" startIcon={<EditOutlined sx={{ fontSize: 15 }}/>} onClick={() => open(r)}>{uiText("Edit")}</Button>
      <Button size="small" color="error" onClick={() => remove(r)} aria-label={`Delete ${isVehicle ? r.plateNumber : r.fullName}`}><DeleteOutlineOutlined sx={{ fontSize: 17 }}/></Button>
    </Stack> }
  ];
  const valid = isVehicle ? Boolean(String(form.name || '').trim() && String(form.plateNumber || '').trim() && Number.isInteger(Number(form.seats)) && Number(form.seats) > 0) : Boolean(String(form.fullName || '').trim());
  const cards=rows.filter(r=>(stateFilter==='ALL'||r.resourceStatus===stateFilter)&&fields[kind].some(([key])=>String(r[key]??'').toLowerCase().includes(query.trim().toLowerCase())));
  const cardPage=paginate(cards,page,size);
  return <Box className="desktop-workspace">
    <CarTitle title={isVehicle ? uiText("Car Management") : uiText("Driver Management")} subtitle={isVehicle ? uiText("Manage your fleet, passenger capacity and car status.") : uiText("Maintain driver profiles and availability for assignments.")} action={<Stack direction="row" spacing={.8}><ReloadButton onClick={load} loading={loading||refreshing}/>{isVehicle&&<Button size="small" variant="outlined" disabled={!loaded||!rows?.length} onClick={()=>downloadCsv("vehicle_status.csv",["Biển số","Tên xe","Số ghế","Tình trạng","Hoạt động"],vehicleReport(rows))}>Xuất báo cáo tình trạng xe</Button>}<Button variant="contained" size="small" startIcon={<AddRounded/>} onClick={() => open(null)}>{isVehicle ? uiText("Add Car") : uiText("Add Driver")}</Button></Stack>}/>
    <Message error={error} success={success}/>

    <AdminMetrics items={[{label:isVehicle?"Total cars":"Total drivers",value:(!loaded)?"—":rows.length,icon:isVehicle?DirectionsCarOutlined:PeopleAltOutlined},{label:"Active records",value:(!loaded)?"—":rows.filter(r=>r.active).length,icon:CheckCircleOutlineOutlined,tone:"#13886E"},{label:"Inactive records",value:(!loaded)?"—":rows.filter(r=>!r.active).length,icon:DoNotDisturbOnOutlined,tone:"#7057B5"}]}/>
    <CarPanel content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderRadius:'6px'}}>

      <Stack direction="row" gap={1} sx={{p:1}}><Button size="small" variant={grid?'contained':'outlined'} startIcon={<GridViewRounded/>} onClick={()=>setGrid(true)}>{uiText("Grid view")}</Button><Button size="small" variant={!grid?'contained':'outlined'} startIcon={<ViewListRounded/>} onClick={()=>setGrid(false)}>{uiText("Table view")}</Button>{grid&&<><TextField placeholder={uiText("Search directory")} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} sx={{flex:1}}/><TextField select value={stateFilter} onChange={e=>{setStateFilter(e.target.value);setPage(0);}}><MenuItem value="ALL">{uiText("All records")}</MenuItem>{resourceStatuses.map(s=><MenuItem key={s} value={s}>{uiText(s)}</MenuItem>)}</TextField></>}</Stack>
      {grid?<Box className="desktop-data-body" sx={{display:'grid',alignContent:'start',gridTemplateColumns:{xs:'1fr',md:'repeat(2,minmax(0,1fr))',lg:'repeat(3,minmax(0,1fr))'},gap:1,p:1}}>{loading||!cards.length?<Box sx={{gridColumn:"1 / -1"}}><EmptyTable headers={columns.map(c=>uiText(c.label))} loading={loading} message={rows.length?uiText("No matching records."):uiText("No records yet.")}/></Box>:cardPage.rows.map(r=><Box key={r.id} sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px',p:.75,minWidth:0,overflowX:'hidden'}}><Stack direction="row" alignItems="center" gap={.75}>{isVehicle?<Box sx={{width:112,height:64,bgcolor:'#E5EEF3',display:'grid',placeItems:'center',flexShrink:0,borderRadius:'4px'}}><VehiclePhoto vehicle={r} width={112} height={64}/></Box>:<DriverPhoto driver={r} size={80}/>}<Box sx={{minWidth:0,flex:1}}><Typography fontWeight={650} noWrap title={isVehicle?r.name:r.fullName}>{isVehicle?r.name:r.fullName}</Typography><Typography variant="caption" color="text.secondary" noWrap component="div">{isVehicle?r.plateNumber:r.employeeCode}</Typography><Typography variant="body2" noWrap title={isVehicle?`${r.type} · ${r.seats} ${uiText("Passenger seats").toLowerCase()}`:r.phone||'No phone listed'}>{isVehicle?<><EventSeatOutlined sx={{fontSize:14,verticalAlign:'middle',mr:.35}}/>{r.seats} {uiText("seats")} · {r.type}</>:<><PhoneOutlined sx={{fontSize:14,verticalAlign:'middle',mr:.35}}/>{r.phone||'—'}</>}</Typography></Box></Stack><Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={.5} rowGap={.5} sx={{mt:.5}}><Stack direction="row" alignItems="center" flexWrap="wrap" gap={.5} sx={{minWidth:0}}><ResourceStatusChip status={r.resourceStatus}/>{!isVehicle&&driverLeaveToday(r)&&<Chip size="small" color="warning" variant="outlined" label={tr('On leave today','Nghỉ hôm nay')} sx={{height:23,fontSize:'.72rem'}}/>}</Stack><Stack direction="row" alignItems="center" sx={{ml:'auto',flexShrink:0}}>{!isVehicle&&<Tooltip title={tr('Leave schedule','Lịch nghỉ tài xế')}><IconButton size="small" color={upcomingLeaveCount(r)>0?'warning':'default'} aria-label={tr('Leave schedule','Lịch nghỉ tài xế')} onClick={()=>setLeaveDriver(r)}><EventBusyOutlined fontSize="small"/></IconButton></Tooltip>}<Tooltip title={uiText("Edit")}><IconButton size="small" aria-label={uiText("Edit")} onClick={()=>open(r)}><EditOutlined fontSize="small"/></IconButton></Tooltip><Tooltip title={uiText("Delete")}><IconButton size="small" color="error" aria-label={uiText("Delete")} onClick={()=>remove(r)}><DeleteOutlineOutlined fontSize="small"/></IconButton></Tooltip></Stack></Stack></Box>)}</Box>:<Box className="desktop-workspace"><DataTable rows={rows} loading={loading} columns={columns} searchFields={fields[kind].filter(([key]) => key !== 'seats').slice(0, 3).map(([key, label]) => ({ key, label }))} filters={[{ key: 'resourceStatus', label: 'Status', options: resourceStatuses }]} /></Box>}
      {grid&&<TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={cardPage.count} page={cardPage.page} rowsPerPage={size} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setPage(v)} onRowsPerPageChange={e=>{setSize(Number(e.target.value));setPage(0);}} showFirstButton showLastButton disabled={loading}/>}
    </CarPanel>
    <Dialog open={Boolean(editing)} onClose={() => {if(!saving){resetPhoto();setEditing(null);}}} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 650 }}>{uiText(editing?.id ? (isVehicle ? "Edit car" : "Edit driver") : (isVehicle ? "Add car" : "Add driver"))}</DialogTitle>
      <DialogContent dividers><Box className="compact-form-grid" sx={{py:.5}}>
        {fields[kind].map(([key, label]) => <TextField key={key} size="small" fullWidth required={isVehicle ? ['plateNumber', 'name', 'seats'].includes(key) : key === 'fullName'} label={uiText(label)} type={key === 'seats' ? 'number' : key === 'email' ? 'email' : 'text'} inputProps={key === 'seats' ? { min: 1, step: 1 } : undefined} value={form[key] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}/>)}
        {<Box sx={{gridColumn:'1 / -1',display:'flex',gap:1.5,alignItems:'center',border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1}}>{isVehicle?<VehiclePhoto vehicle={{...editing,...form}} draft={photoDraft} width={132} height={78}/>:<DriverPhoto driver={{...editing,...form}} draft={photoDraft} size={120}/>}<Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650}>{uiText(isVehicle?"Car photo":"Driver photo")}</Typography><Stack direction="row" gap={1} alignItems="center" sx={{mt:.5}}><Button component="label" variant="outlined" size="small" disabled={loading||photoBusy||saving}>{photoBusy?uiText("Processing…"):uiText("Upload / replace")}<input type="file" hidden disabled={saving||photoBusy} accept="image/jpeg,image/png,image/webp" onChange={choosePhoto}/></Button><Button size="small" disabled={loading||photoBusy||saving} onClick={()=>{setPhotoDraft('');setPhotoError('');}}>{uiText(isVehicle?"Use default":"Remove photo")}</Button></Stack><Typography variant="caption" color="text.secondary">{uiText("JPG, PNG, WebP · Max 5 MB")}</Typography></Box></Box>}
        {photoError&&<Alert severity="error" sx={{gridColumn:'1 / -1'}}>{uiText(photoError)}</Alert>}
        <FormControlLabel sx={{gridColumn:'1 / -1'}} label={uiText("Active for assignment")} control={<Switch checked={form.active !== false} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}/>}/>
      </Box></DialogContent>
      <DialogActions sx={{ p: 1.5 }}><Button disabled={saving} onClick={() => {resetPhoto();setEditing(null);}}>{uiText("Cancel")}</Button><Button disabled={saving || photoBusy || !valid} variant="contained" onClick={save}>{saving ? uiText("Saving...") : uiText("Save resource")}</Button></DialogActions>
    </Dialog>
    {!isVehicle && leaveDriver && <DriverLeaveDialog driver={rows.find(r=>r.id===leaveDriver.id)||leaveDriver} onClose={()=>setLeaveDriver(null)} onUpdated={async(updated)=>{setLeaveDriver(updated);await load();}}/>}
    <ConfirmDialog
      open={Boolean(deleting)}
      title={tr(isVehicle ? 'Delete car' : 'Delete driver', isVehicle ? 'Xóa xe' : 'Xóa tài xế')}
      message={deleting ? tr(
        `Delete ${isVehicle ? deleting.plateNumber : deleting.fullName}? Previously used resources cannot be deleted; deactivate them instead.`,
        `Xóa ${isVehicle ? deleting.plateNumber : deleting.fullName}? Dữ liệu đã từng sử dụng sẽ không thể xóa mà cần chuyển sang ngừng hoạt động.`
      ) : ''}
      confirmText={tr('Delete', 'Xóa')}
      confirmColor="error"
      onClose={() => setDeleting(null)}
      onConfirm={confirmRemove}
    />
  </Box>;
}
