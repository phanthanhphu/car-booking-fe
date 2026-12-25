import {returnReview,closeBlock,outboundRound,fourTimeError,roundTripPayload} from './roundTripFinish.js';
import {toLocalInput} from '../utils/date.js';
import CompanyDateField from '../components/CompanyDateField.jsx';
import {CompactRoute} from './CompactDetails';
import VehiclePhoto from './VehiclePhoto';
import {ArrowForwardRounded,SwapHorizRounded,LockOutlined} from '@mui/icons-material';
import {canEndCarTrip} from '../auth/roles';
import {t as uiText,tr,useLanguage} from '../i18n/language';
import {useState,useEffect,useRef} from 'react';
import {Alert,Box,Button,Chip,Dialog,DialogActions,DialogContent,DialogTitle,Radio,RadioGroup,Stack,TextField,Typography} from '@mui/material';
import {carApi,dateText} from './CarShared';
import {completionBounds,completionError,completionPayload} from './endTripForm';
import {EXPENSE_FIELDS,emptyExpenseDraft,parseExpenseDraft} from './allowanceZones.js';

function blockMessage(code){
  return ({
    mixed:tr('Some passengers are on a different leg.','Chuyến ghép có khách đi một chiều hoặc đang về.'),
    recurring:tr('Recurring trips are completed separately.','Chuyến định kỳ cần kết thúc từng chiều.'),
    route:tr('Linked or multi-stop trips require separate legs.','Chuyến có nhiều điểm, khác tuyến hoặc nối chặng.'),
    dates:tr('Passengers return on different dates.','Các khách có ngày về khác nhau.'),
    separate:tr('The return has a separate plan.','Chiều về có phương án riêng.')
  })[code];
}

export default function EndTripDialog({trip,user,onClose,onCompleted,rows=[]}){
  useLanguage();
  if(!trip||!canEndCarTrip(user))return null;
  return <FinishForm key={trip.key} trip={trip} rows={rows} onClose={onClose} onCompleted={onCompleted}/>;
}

function FinishForm({trip,rows,onClose,onCompleted}){
  const b=trip.anchor, url=`/car-bookings/${encodeURIComponent(b.id)}`;
  const outbound=trip.members.some(outboundRound);
  const [mode,setMode]=useState(outbound?'':'single');
  const review=returnReview(trip.members,rows);
  const {plan,crew,different,token}=review;
  const [accepted,setAccepted]=useState('');
  const both=mode==='both', blocked=outbound?closeBlock(trip.members,rows,review):'';
  const [time,setTime]=useState(''),[note,setNote]=useState(''),[error,setError]=useState('');
  const [expenses,setExpenses]=useState(()=>emptyExpenseDraft(null));
  const [busy,setBusy]=useState(false),lock=useRef(false);
  const [start,setStart]=useState(''),[arrival,setArrival]=useState(''),[departure,setDeparture]=useState('');
  const [snapshot,setSnapshot]=useState(null),[retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!both||blocked)return;
    let live=true;
    setSnapshot(null);
    carApi.get(url+'/timeline').then(data=>{
      if(!live)return;
      setStart(toLocalInput(data.stops[0]?.departureAt,true));
      setArrival(toLocalInput(data.stops.at(-1)?.arrivalAt,true));
      setSnapshot(data);
    }).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[both,url,blocked,retry]);
  const stale=both&&snapshot&&(snapshot.stops.length!==2||Object.keys(snapshot.bookingVersions||{}).length!==trip.members.length||
    trip.members.some(m=>snapshot.bookingVersions?.[m.id]!==m.version));
  const parsedExpenses=parseExpenseDraft(expenses);
  const expenseInvalid=Boolean(parsedExpenses?.error);
  const issue=both&&fourTimeError(plan,start,arrival,departure,time);
  const invalid=both?(blocked||!snapshot||stale||issue||(different&&accepted!==token)):completionError(trip.members,time);
  const validationError=!mode||invalid||expenseInvalid;
  const bounds=completionBounds(trip.members);
  const outboundLabel=tr('Finish outbound only','Chỉ kết thúc chiều đi');
  const bothLabel=tr('Complete both legs','Kết thúc cả hai chiều');
  const confirm=!mode?tr('Confirm','Xác nhận'):both?tr('Confirm both legs','Xác nhận kết thúc cả hai chiều'):
    outbound?tr('Confirm outbound','Xác nhận kết thúc chiều đi'):uiText('Confirm & End Trip');
  function choose(value){
    if(value===mode||busy||(value==='both'&&blocked))return;
    setAccepted('');setMode(value);setTime('');setError('');setSnapshot(null);setStart('');setArrival('');setDeparture('');
  }
  async function save(){
    if(lock.current)return;
    if(validationError||(both?fourTimeError(plan,start,arrival,departure,time):completionError(trip.members,time)))return;
    lock.current=true;setBusy(true);setError('');
    try{
      if(both){
        await carApi.patch(url+'/finish-round-trip',{
          ...roundTripPayload(trip.members,arrival,departure,time,note),
          returnVersions:review.versions,confirmDifferentReturn:different&&accepted===token,
          outboundDepartureAt:completionPayload(start,'').completedAt,timelineVersion:snapshot.version??null,
          ...(parsedExpenses?{expenses:parsedExpenses}:{})
        });
      }else await carApi.patch(url+'/finish',{...completionPayload(time,note),...(parsedExpenses?{expenses:parsedExpenses}:{})});
      onCompleted();
    }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}
  }
  function option(value,label,description,Icon,reason){
    const selected=mode===value&&!reason;
    return <Box component="label" sx={{display:'flex',alignItems:'center',gap:1,border:1,p:1,borderRadius:1.5,
      cursor:reason||busy?'default':'pointer',borderColor:selected?'primary.main':'divider',
      bgcolor:reason?'action.hover':selected?'action.selected':'background.paper'}}>
      <Radio value={value} size="small" disabled={busy||Boolean(reason)} inputProps={{'aria-label':label}}/>
      {reason?<LockOutlined color="action"/>:<Icon color="primary"/>}
      <Box><Typography fontWeight={700} color={selected?'primary.main':reason?'text.secondary':'text.primary'}>{label}</Typography>
        <Typography variant="body2" color={reason?'warning.dark':'text.secondary'}>{reason||description}</Typography></Box>
    </Box>;
  }
  function field(label,value,set,required=true){
    return <CompanyDateField fullWidth required={required} size="small" type="datetime-local" label={label}
      inputProps={{step:1,max:bounds.max,...(!both?{min:bounds.min}:{})}} InputLabelProps={{shrink:true}}
      value={value} onChange={e=>{set(e.target.value);setError('');}} disabled={busy}/>;
  }
  return <Dialog open onClose={()=>!busy&&onClose()} fullWidth maxWidth={outbound?'sm':'xs'}>
    <DialogTitle>{uiText('End Trip')} {outbound&&<Chip size="small" label={tr('Round trip','Khứ hồi')}/>}</DialogTitle>
    <DialogContent dividers><Stack gap={1.5}>
      <CompactRoute pickup={b.pickupLocation} destination={b.destination}/>
      <Stack direction="row" alignItems="center" gap={1}>
        <VehiclePhoto booking={b} width={76} height={45}/>
        <Box sx={{flex:1}}><Typography fontWeight={650}>{b.assignedVehiclePlate}</Typography><Typography variant="body2">{b.assignedDriverName}</Typography></Box>
        <Chip size="small" label={trip.total+' '+uiText('pax')}/>
      </Stack>
      <Typography variant="caption">{uiText(b.startedAutomatically?'System start:':'Actual start:')} {dateText(b.startedAt)} · {uiText('Estimated arrival')} {dateText(trip.window.returnAt)}</Typography>
      {outbound&&<>
        {plan.map(m=><Typography key={m.id} variant="body2">{m.requesterName} · {tr('Return pickup','Đón về')} {dateText(m.confirmedReturnPickupAt||m.preferredReturnAt)}</Typography>)}
        <Typography fontWeight={700}>{tr('Which leg did the driver complete?','Tài xế đã hoàn thành chặng nào?')}</Typography>
        <RadioGroup value={blocked&&both?'':mode} onChange={e=>choose(e.target.value)} sx={{gap:1}}>
          {option('out',outboundLabel,tr('Keep return bookings. Release the vehicle and driver.','Giữ lịch đón về. Xe và tài xế có thể nhận chuyến khác.'),ArrowForwardRounded)}
          {option('both',bothLabel,tr('All passengers are back. No return pickup remains.','Tài xế đã đưa tất cả khách về. Không còn lượt đón nào cho chuyến này.'),SwapHorizRounded,blockMessage(blocked))}
        </RadioGroup>
        <Typography variant="body2" color="primary.main">{tr('If the driver is waiting, close this dialog to keep the trip running.','Nếu xe ở lại chờ khách, nhấn “Đóng” để giữ chuyến đang chạy.')}</Typography>
      </>}
      {both&&!blocked&&!snapshot&&!error&&<Typography>{tr('Loading actual times…','Đang tải giờ thực tế…')}</Typography>}
      {both&&snapshot&&!blocked&&<>
        <Typography variant="subtitle2">{tr('Outbound','Chiều đi')} · {b.pickupLocation} → {b.destination}</Typography>
        <Typography variant="body2">{b.assignedVehiclePlate||b.vehicleId} · {b.assignedDriverName||b.driverId}</Typography>
        <Stack direction={{xs:'column',sm:'row'}} gap={1.5}>
          {field(tr('Departure','Giờ xuất phát'),start,setStart)}
          {field(tr('Arrival','Giờ đến'),arrival,setArrival)}
        </Stack>
        <Typography variant="subtitle2">{tr('Return','Chiều về')} · {b.destination} → {b.pickupLocation}</Typography>
        {different?<Alert severity="warning">
          <Typography fontWeight={700}>{crew.assignedVehiclePlate||crew.vehicleId} · {crew.assignedDriverName||crew.driverId}</Typography>
          <Box component="label" sx={{display:'flex',alignItems:'center',gap:1}}>
            <input type="checkbox" checked={accepted===token} disabled={busy}
              onChange={e=>setAccepted(e.target.checked?token:'')}/>
            {tr('I confirm this vehicle and driver brought the passengers back.','Tôi xác nhận xe và tài xế này đã đón khách về.')}
          </Box>
        </Alert>:<Typography variant="body2">{tr('Same vehicle and driver as outbound','Dùng xe và tài xế chiều đi')} · {b.assignedVehiclePlate||b.vehicleId} · {b.assignedDriverName||b.driverId}</Typography>}
        <Stack direction={{xs:'column',sm:'row'}} gap={1.5}>
          {field(tr('Departure','Giờ đón về'),departure,setDeparture)}
          {field(tr('Arrival (optional)','Giờ về đến nơi (tùy chọn)'),time,setTime,false)}
        </Stack>
        {stale&&<Alert severity="error">{tr('Trip changed. Close and reopen.','Chuyến đã thay đổi. Đóng và mở lại để kiểm tra.')}</Alert>}
        {issue==='order'&&<Alert severity="error">{tr('Check the time order. Actual times cannot be in the future.','Kiểm tra thứ tự giờ đi, giờ đến và giờ về. Giờ thực tế không được ở tương lai.')}</Alert>}
        {issue==='date'&&<Alert severity="warning">{tr('Return date differs. Complete the legs separately.','Ngày đón về khác lịch đã đặt. Vui lòng kết thúc từng chiều riêng.')}</Alert>}
      </>}
      {mode&&!both&&field(outbound?tr('Outbound arrival (optional)','Giờ kết thúc chiều đi (tùy chọn)'):uiText('Actual completion (optional)'),time,setTime,false)}
      {mode&&!both&&invalid&&<Alert severity="error">{uiText(invalid)}</Alert>}
      {mode&&!(both&&blocked)&&<>
        <Typography variant="caption">{tr('Blank final arrival uses current Vietnam time.','Để trống giờ kết thúc cuối cùng để dùng giờ Việt Nam hiện tại.')}</Typography>
        <TextField size="small" label={uiText('Note (optional)')} multiline minRows={1} maxRows={3} value={note} inputProps={{maxLength:500}} onChange={e=>setNote(e.target.value)} disabled={busy}/>
        <Box sx={{border:1,borderColor:'divider',borderRadius:1.5,p:1.25}}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{display:'block',mb:1}}>{tr('Trip expenses (optional — for Travel Allowance report)','Chi phí phát sinh chuyến đi (tùy chọn — xuất báo cáo công tác phí)')}</Typography>
          <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'},gap:1}}>
            {EXPENSE_FIELDS.map(f=><TextField key={f.key} size="small" type="number" label={tr(f.en,f.vi)} value={expenses[f.key]} disabled={busy}
              inputProps={{min:0,step:f.step||'1000'}} InputLabelProps={{shrink:true}}
              onChange={e=>{setExpenses(old=>({...old,[f.key]:e.target.value}));setError('');}}/>)}
          </Box>
          {expenseInvalid&&<Alert severity="error" sx={{mt:1}}>{tr('Expense values must be non-negative numbers.','Chi phí phải là số không âm.')}</Alert>}
        </Box>
        <Typography variant="caption" color="text.secondary">{uiText("By confirming, you confirm that the driver reported the trip completed.")}</Typography>
      </>}
      {error&&<Alert severity="error" action={both&&!snapshot?<Button onClick={()=>{setError('');setRetry(x=>x+1);}}>{tr('Retry','Thử lại')}</Button>:null}>{uiText(error)}</Alert>}
    </Stack></DialogContent>
    <DialogActions><Button onClick={onClose} disabled={busy}>{tr('Close','Đóng')}</Button>
      <Button color="success" variant="contained" disabled={busy||Boolean(validationError)} onClick={save}>{busy?uiText('Saving…'):confirm}</Button>
    </DialogActions>
  </Dialog>;
}
