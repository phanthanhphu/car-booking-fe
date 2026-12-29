import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Checkbox,Box,Chip,Divider,Drawer,IconButton,InputAdornment,Paper,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,FormControlLabel,MenuItem,Stack,TextField,Typography} from '@mui/material';
import {t as uiText,tr,useLanguage} from '../i18n/language';
import {auditDisplay} from './auditDisplay.js';
import CompanyDateField from '../components/CompanyDateField.jsx';
import {companyInstant,toLocalInput} from '../utils/date.js';
import {correctionTimes} from './completedTimes.js';
import VehiclePhoto from './VehiclePhoto';
import {timelineMinutes} from './tripTimeline';
import {AltRouteOutlined,CloseOutlined,SaveOutlined,LocationOnOutlined,FlagOutlined,PeopleAltOutlined,AccessTimeOutlined} from '@mui/icons-material';
import {carApi,dateText,CarStatus} from './CarShared';
import ConfirmDialog from '../components/ConfirmDialog';
import {EXPENSE_FIELDS,emptyExpenseDraft,parseExpenseDraft,expensesEqual,formatVndInput,parseVndInput} from './allowanceZones.js';

const timeLabel=n=>n==null?'—':`${Math.floor(n/60)} ${tr('h','giờ')} ${String(n%60).padStart(2,'0')} ${tr('min','phút')}`;
export default function CompletedCorrection({booking,vehicles,drivers,locations,onClose,onSaved}){
  useLanguage();
  const path=`/car-bookings/${encodeURIComponent(booking.id)}/completed-details`;
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [changes,setChanges]=useState({}),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  const [expenses,setExpenses]=useState(()=>emptyExpenseDraft(null));
  const [confirmDiscard,setConfirmDiscard]=useState(false);
  const [timeline,setTimeline]=useState(null);
  const lock=useRef(false),loadedAt=useRef(0);
  useEffect(()=>{
    let live=true;
    carApi.get(path).then(d=>{if(live){loadedAt.current=Date.now();setData(d);setExpenses(emptyExpenseDraft(d.expenses));}}).catch(e=>{if(live)setError(e.message);});
    carApi.get(path.replace('/completed-details','/timeline'))
      .then(t=>{if(live)setTimeline(t);}).catch(()=>{if(live)setTimeline(null);});
    return ()=>{live=false;};
  },[path]);
  const update=(key,value)=>{
    setChanges(old=>({...old,[key]:value}));
    setConfirmed(false);setError('');
  };
  const stops=data?.stops||[];
  const names=stops.map((_,i)=>i===0?tr('Pickup','Điểm đón'):i===stops.length-1?tr('Drop-off','Điểm trả'):`${tr('Stop','Điểm dừng')} ${i}`);
  const replacements={};
  const ids=stops.map((s,i)=>{
    const id=changes['stop'+i];
    const key=s.key;
    if(id&&id!==s.id)replacements[key]=id;
    return id?'id:'+id:key;
  });
  const duplicate=new Set(ids).size!==ids.length;
  const vehicleId=changes.vehicleId||data?.vehicleId,driverId=changes.driverId||data?.driverId;
  const now=data?companyInstant(data.serverNow)+Math.max(0,Date.now()-loadedAt.current):undefined;
  const times=correctionTimes(data,changes,now);
  const parsedExpenses=parseExpenseDraft(expenses);
  const expenseInvalid=Boolean(parsedExpenses?.error);
  const expensesChanged=Boolean(data)&&!expenseInvalid&&!expensesEqual(parsedExpenses,data.expenses||null);
  const changed=data&&(times.changed||vehicleId!==data.vehicleId||driverId!==data.driverId||Object.keys(replacements).length>0||expensesChanged);
  const valid=changed&&!times.errors.length&&!duplicate&&!expenseInvalid&&reason.trim()&&confirmed;
  async function save(){
    if(lock.current||!valid)return;
    lock.current=true;setBusy(true);setError('');
    try{
      await carApi.patch(path,{...(times.changed?{moments:times.moments}:{}),...(expensesChanged?{expenses:parsedExpenses||{washingFee:null,accommodationFee:null,parkingFee:null,botFee:null,fuelFee:null,fuelLiters:null}}:{}),vehicleId,driverId,replacements,versions:data.versions,timelineVersion:data.timelineVersion,reason:reason.trim(),confirmed});
      onSaved();
    }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}
  }
  const select=(key,label,current,values,name)=>(
    <TextField key={key} fullWidth size="small" select disabled={busy} label={label} value={changes[key]||''}
      InputLabelProps={{shrink:true}} SelectProps={{displayEmpty:true}} onChange={e=>update(key,e.target.value)}>
      <MenuItem value="">{current||'—'} · {tr('Current','Hiện tại')}</MenuItem>
      {values.filter(v=>v.active).map(v=><MenuItem key={v.id} value={v.id}>{name(v)}</MenuItem>)}
    </TextField>
  );
  function timeField(i,field,label){
    const moment=times.moments[i];
    if(!moment)return null;
    const err=times.errors.find(e=>e.key===moment.key&&(!e.field||e.field===field));
    const help=err?.code==='missing'?tr('Keep or correct this time.','Nhập lại giờ đã ghi nhận.'):
      err?.code==='future'?tr('Time cannot be in the future.','Giờ thực tế không được ở tương lai.'):
      err?tr('Check stop times.','Kiểm tra thứ tự giờ đến và giờ đi.'):undefined;
    return <CompanyDateField fullWidth size="small" type="datetime-local" label={label}
      value={toLocalInput(moment[field],true)} disabled={busy} required={Boolean(data.moments[i][field])}
      error={Boolean(err)} helperText={help} inputProps={{step:1,'aria-label':names[i]+' '+label}}
      onChange={e=>update(field+i,e.target.value)}/>;
  }
  function close(){
    if(busy)return;
    if(changed||reason.trim()){setConfirmDiscard(true);return;}
    onClose();
  }
  const currentTimeline=data&&timeline?.bookingVersions&&timeline.version===data.timelineVersion&&
    Object.keys(data.versions).length===Object.keys(timeline.bookingVersions).length&&
    Object.entries(data.versions).every(([id,v])=>timeline.bookingVersions[id]===v)?timeline:null;
  const points=stops.map((stop,i)=>({
    ...currentTimeline?.stops?.find(x=>x.key===stop.key),...stop,...times.moments[i],
    name:locations.find(x=>x.id===changes['stop'+i])?.name||stop.name
  }));
  const preview=(currentTimeline?.passengers||[]).map(p=>{
    const start=points.find(x=>x.key===p.pickupKey),end=points.find(x=>x.key===p.dropoffKey);
    return {...p,pickup:start?.name||p.pickup,destination:end?.name||p.destination,
      minutes:timelineMinutes(start?.departureAt,end?.arrivalAt)};
  });
  const vehicle=vehicles.find(v=>v.id===vehicleId);
  const driver=drivers.find(d=>d.id===driverId);
  return <Drawer anchor="right" variant="temporary" open onClose={close}
    sx={{zIndex:theme=>theme.zIndex.modal}}
    PaperProps={{role:'dialog','aria-modal':true,'aria-label':tr('Adjust trip','Điều chỉnh chuyến'),sx:{width:{xs:'100%',sm:660},maxWidth:'100vw',height:'100%',display:'flex',flexDirection:'column',overflow:'hidden'}}}>
    <Stack direction="row" alignItems="center" gap={1.25} sx={{p:2,flexShrink:0,bgcolor:'#eef5fa',borderBottom:1,borderColor:'divider'}}><Box sx={{p:1,borderRadius:2,bgcolor:'#dcecf7',color:'primary.main',display:'flex'}}><AltRouteOutlined/></Box><Box sx={{flex:1}}><Typography variant="h6" fontWeight={750}>{tr('Adjust trip','Điều chỉnh chuyến')}</Typography><Typography variant="caption" color="text.secondary">{tr('Vehicle, driver, stops and actual times','Xe, tài xế, điểm dừng và giờ thực tế')}</Typography></Box><IconButton aria-label={tr('Close','Đóng')} onClick={close} disabled={busy}><CloseOutlined/></IconButton></Stack>
    <Box sx={{flex:1,minHeight:0,overflowY:'auto',overflowX:'hidden',overscrollBehaviorY:'contain',p:2}}><Stack spacing={1.5}>
      {!data&&!error&&<Typography>{tr('Loading…','Đang tải…')}</Typography>}
      {data&&<>
        <Paper variant="outlined" sx={{p:1.5,borderRadius:2}}><Stack direction="row" alignItems="center" gap={1.5}><VehiclePhoto vehicle={vehicle} booking={booking} width={80} height={48}/><Box sx={{flex:1}}><Typography fontWeight={750}>{vehicle?.plateNumber||data.plate} · {vehicle?.name||booking.assignedVehicleName}</Typography><Typography variant="caption" color="text.secondary">{driver?.fullName||data.driverName}{booking.pickupAt?` · ${dateText(booking.pickupAt)}`:''}</Typography></Box><CarStatus status={booking.status}/></Stack></Paper>
        <Alert severity={Object.keys(data.versions).length>1?'warning':'info'}>
          {tr('Requests on this trip','Số yêu cầu trên chuyến này')} <b>{Object.keys(data.versions).length}</b>. {tr('Vehicle and driver changes apply to the whole trip. Replacing a stop changes it for everyone using it.','Đổi xe hoặc tài xế sẽ áp dụng cho cả chuyến. Đổi điểm dừng sẽ cập nhật mọi yêu cầu dùng điểm đó.')}
        </Alert>
        <Stack direction={{xs:'column',sm:'row'}} gap={1.5}>
        {select('vehicleId',tr('Vehicle','Xe'),data.plate,vehicles.filter(v=>v.id!==data.vehicleId),v=>v.plateNumber+' · '+v.name)}
        {select('driverId',tr('Driver','Tài xế'),data.driverName,drivers.filter(v=>v.id!==data.driverId),d=>d.fullName)}
        </Stack>
      <Stack direction="row" gap={.75} alignItems="center"><LocationOnOutlined color="primary" fontSize="small"/><Typography fontWeight={650} variant="body2">{points.map(s=>s.name).join(' → ')}</Typography></Stack>
      {points.map((s,i)=><Stack key={s.key} direction="row" gap={1.2} alignItems="stretch"><Stack alignItems="center" sx={{width:32,flexShrink:0}}><Box sx={{width:30,height:30,borderRadius:'50%',bgcolor:i===0?'#2E5B7A':i===stops.length-1?'#6854A5':'#3786B5',color:'white',display:'grid',placeItems:'center',fontWeight:700}}>{i+1}</Box>{i<stops.length-1&&<Box sx={{flex:1,width:2,bgcolor:'#c4d9e7',minHeight:20}}/>}</Stack><Paper variant="outlined" sx={{p:1.5,flex:1,minWidth:0,borderRadius:2,bgcolor:'#f8fbfd'}}><Stack spacing={1}><Stack direction="row" gap={1} alignItems="center">{i===stops.length-1?<FlagOutlined color="primary"/>:<LocationOnOutlined color="primary"/>}<Box sx={{flex:1,minWidth:0}}><Typography fontWeight={700}>{s.name}</Typography><Typography variant="caption" color="text.secondary">{i===0?tr('Starting point','Điểm xuất phát'):i===stops.length-1?tr('Final stop','Điểm kết thúc'):tr('Intermediate stop','Điểm trung gian')}</Typography></Box></Stack>{(s.plannedArrivalAt||s.plannedDepartureAt)&&<Typography variant="caption" color="text.secondary">{s.plannedArrivalAt&&`${tr('Planned arrival','Dự kiến đến')}: ${dateText(s.plannedArrivalAt)} `}{s.plannedDepartureAt&&`${tr('Planned departure','Dự kiến đi')}: ${dateText(s.plannedDepartureAt)}`}</Typography>}<Stack direction="row" flexWrap="wrap" gap={.5}>{s.pickups?.map((p,j)=><Chip key={'p'+j} icon={<PeopleAltOutlined/>} size="small" color="primary" variant="outlined" label={`${tr('Pickup','Đón')}: ${p}`}/>)}{s.dropoffs?.map((p,j)=><Chip key={'d'+j} icon={<PeopleAltOutlined/>} size="small" color="success" variant="outlined" label={`${tr('Drop off','Trả')}: ${p}`}/>)}</Stack>
          {select('stop'+i,names[i],s.name,locations.filter(l=>l.id!==s.id&&(!s.pickup||l.pickupAllowed)&&(!s.dropoff||l.destinationAllowed)),l=>[l.name,l.address].filter(Boolean).join(' — '))}
          <Stack direction={{xs:'column',sm:'row'}} gap={1.5}>
            {i>0&&timeField(i,'arrivalAt',tr('Actual arrival','Giờ đến thực tế'))}
            {i<stops.length-1&&timeField(i,'departureAt',tr('Actual departure','Giờ đi thực tế'))}
          </Stack>
{i>0&&i<stops.length-1&&timelineMinutes(s.arrivalAt,s.departureAt)!=null&&<Typography variant="caption" color="text.secondary"><AccessTimeOutlined sx={{fontSize:14,verticalAlign:'middle',mr:.5}}/>{tr('Stop duration','Thời gian dừng')}: {timeLabel(timelineMinutes(s.arrivalAt,s.departureAt))}</Typography>}</Stack></Paper></Stack>)}
      {preview.length>0&&<Paper variant="outlined" sx={{borderRadius:2,overflow:'hidden'}}><Stack direction="row" alignItems="center" gap={1} sx={{p:1.25,bgcolor:'#eaf3f9'}}><PeopleAltOutlined color="primary"/><Typography variant="body2" fontWeight={750}>{tr('Actual travel time by passenger','Tổng hợp thời gian đi xe từng hành khách')}</Typography></Stack><TableContainer><Table size="small" sx={{minWidth:460}}><TableHead><TableRow><TableCell className="table-row-number" align="center" scope="col">{tr('No.','STT')}</TableCell>{[tr('Passenger','Hành khách'),tr('Pickup','Điểm lên xe'),tr('Drop-off','Điểm xuống xe'),tr('Travel time','Thời gian')].map(h=><TableCell key={h} sx={{fontWeight:650,whiteSpace:'nowrap'}}>{h}</TableCell>)}</TableRow></TableHead><TableBody>{preview.map((p,i)=><TableRow key={`${p.bookingId}-${i}`}><TableCell className="table-row-number" align="center">{i+1}</TableCell><TableCell>{p.name}</TableCell><TableCell>{p.pickup}</TableCell><TableCell>{p.destination}</TableCell><TableCell sx={{whiteSpace:'nowrap'}}>{timeLabel(p.minutes)}</TableCell></TableRow>)}</TableBody></Table></TableContainer></Paper>}
      <Paper variant="outlined" sx={{p:1.5,borderRadius:2}}>
        <Typography variant="subtitle2" fontWeight={700} sx={{mb:1}}>{tr('Trip expenses (Travel Allowance)','Chi phí phát sinh (Công tác phí)')}</Typography>
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'},gap:1.25}}>
          {EXPENSE_FIELDS.map(f=>{
            const isLiters=f.key==='fuelLiters';
            return <TextField key={f.key} size="small" type={isLiters?'number':'text'} label={tr(f.en,f.vi)}
              value={isLiters?expenses[f.key]:formatVndInput(expenses[f.key])} disabled={busy}
              inputProps={isLiters?{min:0,step:f.step||'0.01'}:{inputMode:'numeric'}}
              InputLabelProps={{shrink:true}}
              InputProps={{endAdornment:<InputAdornment position="end"><Typography variant="caption" color="text.secondary" fontWeight={600}>{isLiters?tr('L','lít'):tr('VND','VNĐ')}</Typography></InputAdornment>}}
              onChange={e=>{const next=isLiters?e.target.value:parseVndInput(e.target.value);setExpenses(old=>({...old,[f.key]:next}));setConfirmed(false);setError('');}}/>;
          })}
        </Box>
        {expenseInvalid&&<Alert severity="error" sx={{mt:1}}>{tr('Expense values must be non-negative numbers.','Chi phí phải là số không âm.')}</Alert>}
      </Paper>
      <Typography variant="body2" color="text.secondary">{tr('Vietnam time. The approved schedule stays unchanged.','Giờ Việt Nam. Lịch đã duyệt vẫn được giữ nguyên.')}</Typography>
        {duplicate&&<Alert severity="error">{tr('Stops must be distinct.','Các điểm dừng không được trùng nhau.')}</Alert>}
        <TextField label={tr('Reason for correction','Lý do điều chỉnh')} required multiline minRows={2} disabled={busy} inputProps={{maxLength:500}} value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/>
        <FormControlLabel control={<Checkbox disabled={busy||!changed||duplicate||!reason.trim()} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>} label={tr('I verified the actual trip details with the driver.','Tôi đã đối chiếu thông tin thực tế với tài xế.')}/>
        <details><summary style={{cursor:"pointer"}}>{tr('Correction history','Lịch sử chỉnh sửa')}</summary>
        {!data.corrections.length&&<Typography variant="body2">{tr('No corrections yet.','Chưa có chỉnh sửa.')}</Typography>}
        {data.corrections.map(e=><Stack key={e.id} sx={{overflowWrap:'anywhere'}}>
          <Typography variant="body2" fontWeight={600}>{dateText(e.createdAt)} · {e.actorName||e.actorId}</Typography>
          <Typography variant="caption">{auditDisplay(e.details)}</Typography>
        </Stack>)}</details>
      </>}
    </Stack></Box>
    {error&&<Alert severity="error" sx={{flexShrink:0}}>{uiText(error)}</Alert>}
    <Divider/>
    <Stack direction="row" justifyContent="flex-end" gap={1} sx={{p:1.5,flexShrink:0}}>
      <Button disabled={busy} onClick={close}>{tr('Close','Đóng')}</Button>
      <Button variant="contained" startIcon={<SaveOutlined/>} disabled={busy||!valid} onClick={save}>
        {busy?tr('Saving…','Đang lưu…'):tr('Save correction','Lưu điều chỉnh')}
      </Button>
    </Stack>
    <ConfirmDialog
      open={confirmDiscard}
      title={tr('Discard changes','Bỏ thay đổi')}
      message={tr('Discard unsaved changes?','Bỏ các thay đổi chưa lưu?')}
      confirmText={tr('Discard','Bỏ thay đổi')}
      confirmColor="warning"
      onClose={() => setConfirmDiscard(false)}
      onConfirm={() => { setConfirmDiscard(false); onClose(); }}
    />
  </Drawer>;
}
