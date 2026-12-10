import ManagerDirectorySelect from './ManagerDirectorySelect';
import CompanyDateField from '../components/CompanyDateField.jsx';
import { companyInstant } from '../utils/date.js';
import { resizePassengerDetails, normalizedPassengerDetails, initialPassengerDetails, defaultPassenger } from "./passengerDetails.js";
import PassengerEditor from "./PassengerEditor";
import { canEditCarRequest } from './approvalPermissions.js';
import { isCompanyManagerEmail } from './managerEmail.js';
import { APPROVER_NOT_FOUND } from './managerDirectory.js';
import { tr, t as uiText, useLanguage } from '../i18n/language';
import { useEffect, useState, useRef } from 'react';
import { useRealtimeRefresh } from './useRealtimeRefresh';
import { Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography, Divider, Avatar, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { PersonOutlineOutlined, SendOutlined, MyLocationOutlined, LocationOnOutlined, EventOutlined, GroupsOutlined, ArrowForwardRounded, SwapHorizRounded } from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { carApi, toLocalInput } from './CarShared';
const initial=()=>({pickupAt:toLocalInput(Date.now()+3600000),returnAt:'',roundTrip:false,preferredReturnAt:'',pickupLocationId:'',destinationId:'',purpose:'',managerEmail:'',passengers:1,passengerDetails:resizePassengerDetails([],1)});
const label=x=>x?`${x.name}${x.address?' — '+x.address:''}`:'';
function Section({icon:Icon,title,children}){
  useLanguage();
return <Box component="section" sx={{minWidth:0}}><Stack direction="row" gap={.75} alignItems="center" sx={{mb:1.25}}><Icon fontSize="small" color="primary"/><Typography fontWeight={650} variant="subtitle2">{uiText(title)}</Typography></Stack>{children}</Box>}
export default function NewCarRequestPage({initialSlot,onClose,onSubmitted,editing=null}){
  useLanguage();

 const submitLock=useRef(false);
 const {user}=useAuth();const requester=editing?{fullName:editing.requesterName,email:editing.requesterEmail,department:editing.department}:user;
 const [form,setForm]=useState(()=>({...initial(),...initialSlot,passengerDetails:initialPassengerDetails(null,initialSlot?.passengers||1,requester),...(editing?{pickupAt:toLocalInput(editing.pickupAt),returnAt:editing.roundTrip==null?toLocalInput(editing.returnAt):'',roundTrip:editing.roundTrip??false,preferredReturnAt:editing.preferredReturnAt?toLocalInput(editing.preferredReturnAt):'',pickupLocationId:editing.pickupLocationId||'',destinationId:editing.destinationId||'',purpose:editing.purpose||'',managerEmail:editing.managerEmail||'',passengers:editing.passengers,passengerDetails:initialPassengerDetails(editing.passengerDetails,editing.passengers,requester)}: {})})),[locations,setLocations]=useState([]),[locationState,setLocationState]=useState('loading'),[locationError,setLocationError]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{let alive=true;setLocationState('loading');setLocationError('');carApi.get('/car-locations').then(rows=>{if(alive){setLocations(rows);setLocationState('ready');}}).catch(e=>{if(alive){setLocationError(e.message);setLocationState('error');}});return()=>{alive=false;};},[reload]);
 useRealtimeRefresh(()=>setReload(n=>n+1),{pause:busy,types:['CAR_LOCATION_CHANGED','MAIL_CONFIG_CHANGED','USER_CHANGED']});
 useEffect(()=>{if(editing||!user?.email)return;let live=true;const original=defaultPassenger(user);carApi.get('/employees/passenger-me').then(profile=>{if(!live||!profile)return;setForm(f=>{if(JSON.stringify(f.passengerDetails[0])!==JSON.stringify(original))return f;return {...f,passengerDetails:f.passengerDetails.map((p,i)=>i===0?{...original,employeeId:profile.employeeId||''}:p)};});}).catch(()=>{});return()=>{live=false;};},[editing,user?.email]);
 const approvedEdit=Boolean(editing&&editing.status!=='PENDING_APPROVAL');
 const allowedEdit=!editing||canEditCarRequest(editing,user);
 const [policy,setPolicy]=useState(null),[policyError,setPolicyError]=useState('');
 const identity=JSON.stringify([user?.id,user?.email,reload]);
 useEffect(()=>{let alive=true;setPolicy(null);setPolicyError('');
   if(approvedEdit)return ()=>{alive=false;};
   carApi.get('/car-bookings/request-policy').then(result=>{
     if(!alive)return;
     if(typeof result?.managerEmailRequired!=='boolean')throw new Error('Unable to check manager approval policy.');
     setPolicy({identity,managerEmailRequired:result.managerEmailRequired});
   }).catch(e=>{if(alive)setPolicyError(e.message||'Unable to check manager approval policy.');});
   return()=>{alive=false;};
 },[identity,reload,approvedEdit]);
 const policyReady=approvedEdit||(policy!==null&&policy.identity===identity);
 const exempt=approvedEdit?Boolean(editing.managerApprovalExempt):policyReady&&!policy.managerEmailRequired;
 const [managerValidation,setManagerValidation]=useState(null);
 const managerEmail=form.managerEmail.trim();
 const managerValidated=Boolean(managerEmail&&managerValidation?.reload===reload&&managerValidation?.email?.toLowerCase()===managerEmail.toLowerCase());
 const validManagerEmail=isCompanyManagerEmail(managerEmail);
 const selfManager=Boolean(managerEmail&&user?.email&&managerEmail.toLowerCase()===user.email.trim().toLowerCase());
 const patch=(key,value)=>{setForm(f=>({...f,[key]:value,...(key==='passengers'?{passengerDetails:resizePassengerDetails(f.passengerDetails,value)}:{})}));setError('');};const field=key=>e=>patch(key,e.target.value);
 const from=locations.find(x=>x.id===form.pickupLocationId&&x.active&&x.pickupAllowed),to=locations.find(x=>x.id===form.destinationId&&x.active&&x.destinationAllowed);
 const same=Boolean(from&&to&&from.id===to.id);
 const pickupOptions=locations.filter(x=>x.active&&x.pickupAllowed),destinationOptions=locations.filter(x=>x.active&&x.destinationAllowed);
 async function submit(e){e.preventDefault();setError('');if(busy||submitLock.current)return;
   if(!allowedEdit){setError("You do not have permission to edit this request.");return;}
   if(!policyReady){setError("Unable to check manager approval policy.");return;}
   if(!approvedEdit&&!exempt&&(!validManagerEmail||selfManager)){setError(selfManager?'You cannot approve your own request.':'Enter a valid manager email ending in @youngonevn.com.');return;}
   if(!approvedEdit&&!exempt&&!managerValidated){setError(APPROVER_NOT_FOUND);return;}
   if(!from||!to||same){setError('Choose different pickup and destination locations.');return;}
   if(!form.pickupAt||(form.roundTrip&&form.preferredReturnAt&&!(companyInstant(form.preferredReturnAt)>companyInstant(form.pickupAt)))){setError('Preferred return pickup must be later than departure.');return;}
   if(companyInstant(form.pickupAt)<=Date.now()){setError('Pickup must be in the future.');return;}
   const passengers=Number(form.passengers);if(!Number.isInteger(passengers)||passengers<1||passengers>100){setError('Enter a whole number of passengers from 1 to 100.');return;}
   const passengerDetails=normalizedPassengerDetails(form.passengerDetails,passengers);if(!passengerDetails){setError(tr("Enter valid passenger names and optional department and email.","Nhập họ tên hợp lệ; phòng ban và email không bắt buộc."));return;}
   if(!form.purpose.trim()){setError('Enter the purpose of the trip.');return;}
   submitLock.current=true;setBusy(true);try{const date=s=>s.length===16?s+':00':s;const payload={pickupLocationId:from.id,destinationId:to.id,pickupAt:approvedEdit&&form.pickupAt===toLocalInput(editing.pickupAt)?editing.pickupAt:date(form.pickupAt),returnAt:null,roundTrip:form.roundTrip,preferredReturnAt:form.roundTrip&&form.preferredReturnAt?(approvedEdit&&editing.preferredReturnAt&&form.preferredReturnAt===toLocalInput(editing.preferredReturnAt)?editing.preferredReturnAt:date(form.preferredReturnAt)):null,purpose:form.purpose.trim(),managerEmail:approvedEdit?(editing.managerEmail||null):exempt?null:form.managerEmail.trim(),passengers,passengerDetails};const saved=editing?await carApi.patch(`/car-bookings/${encodeURIComponent(editing.id)}/edit`,{request:payload,version:editing.version??null}):await carApi.post('/car-bookings',payload);onSubmitted(saved);}catch(e){setError(e.message);if(exempt)setReload(x=>x+1);}finally{submitLock.current=false;setBusy(false);}
 }
 function locationSelect(key,options,value,title,Icon){return <Autocomplete options={options} value={value||null} onChange={(_,x)=>patch(key,x?.id||'')} getOptionLabel={x=>x.name||""} filterOptions={(opts,{inputValue})=>opts.filter(x=>label(x).toLowerCase().includes(inputValue.trim().toLowerCase()))} isOptionEqualToValue={(a,b)=>a.id===b.id} loading={locationState==='loading'} disabled={busy||locationState!=='ready'} noOptionsText={uiText("No matching locations")} loadingText={uiText("Loading…")} openText={uiText("Open")} closeText={uiText("Close")} clearText={uiText("Clear")} renderOption={(props,x)=><li {...props} key={x.id}><Stack direction="row" gap={1} alignItems="center"><Icon color="primary"/><Box><Typography variant="body2" fontWeight={700}>{x.name}</Typography><Typography variant="caption" color="text.secondary">{x.address}</Typography></Box></Stack></li>} renderInput={params=><TextField {...params} required label={title} helperText={value?.address||undefined} FormHelperTextProps={{sx:{fontSize:".75rem",fontWeight:400,overflowWrap:"anywhere",lineHeight:1.35}}} placeholder={uiText("Search name or address")} size="small" InputProps={{...params.InputProps,startAdornment:<><Icon fontSize="small" color="primary" sx={{mr:.5}}/>{params.InputProps.startAdornment}</>,endAdornment:<>{locationState==='loading'&&<CircularProgress size={15}/>} {params.InputProps.endAdornment}</>}}/>}/>;}
 const validTime=Boolean(form.pickupAt&&companyInstant(form.pickupAt)>Date.now()&&(!form.roundTrip||!form.preferredReturnAt||companyInstant(form.preferredReturnAt)>companyInstant(form.pickupAt)));
 const validPassengers=Number.isInteger(Number(form.passengers))&&Number(form.passengers)>=1&&Number(form.passengers)<=100;
 const canSubmit=Boolean(allowedEdit&&policyReady&&(approvedEdit||exempt||(validManagerEmail&&!selfManager&&managerValidated))&&locationState==='ready'&&from&&to&&!same&&validTime&&validPassengers&&normalizedPassengerDetails(form.passengerDetails,Number(form.passengers))&&form.purpose.trim()&&!busy);
 return <Dialog open onClose={busy?undefined:onClose} disableEscapeKeyDown={busy} fullWidth maxWidth="md" PaperProps={{sx:{width:880,maxWidth:'calc(100vw - 48px)'}}} aria-labelledby="new-car-title">
 <DialogTitle id="new-car-title">{uiText(editing?"Edit request":"New Car Request")}</DialogTitle>
 <DialogContent dividers sx={{p:2}}><Box component="form" id="new-car-request-form" onSubmit={submit}>
 <Stack spacing={1.75}>
 <Stack direction="row" alignItems="center" gap={1.25} sx={{minWidth:0,flexWrap:'wrap'}}>
 <Avatar sx={{width:36,height:36,bgcolor:'#E5EEF3',color:'primary.main'}}><PersonOutlineOutlined fontSize="small"/></Avatar>
 <Box sx={{flex:'1 1 240px',minWidth:0}}><Typography fontWeight={650}>{editing?.requesterName||user?.fullName||user?.name||user?.username||'Requester'}</Typography><Typography variant="caption" color="text.secondary" sx={{overflowWrap:'anywhere'}}>{editing?.requesterEmail||user?.email}</Typography>{requester?.department&&<Typography variant="caption" display="block" color="text.secondary">{requester.department}</Typography>}</Box>
 {exempt?<Alert severity="success" sx={{flex:'1 1 300px',py:0}}>{uiText("Manager approval not required")}</Alert>:policyReady?<ManagerDirectorySelect email={form.managerEmail} onSelect={v=>patch("managerEmail",v)} onValidationChange={setManagerValidation} disabled={busy} readOnly={approvedEdit} reload={reload} error={!approvedEdit&&Boolean(managerEmail&&(!validManagerEmail||selfManager))} helperText={approvedEdit?undefined:selfManager?uiText("You cannot approve your own request."):managerEmail&&!validManagerEmail?uiText("Enter a valid manager email ending in @youngonevn.com."):undefined}/>:!policyError?<CircularProgress size={20}/>:null}
 </Stack>
 {policyError&&<Alert severity="error" action={<Button color="inherit" size="small" onClick={()=>setReload(x=>x+1)}>{uiText("Retry")}</Button>}>{uiText(policyError)}</Alert>}
 {editing&&<Alert severity="info">{uiText(approvedEdit?"Approval is retained. Changes to the schedule, route, trip type or increased passengers require dispatch again.":"Updates the pending request.")}</Alert>}
 {error&&<Alert severity="error">{uiText(error)}</Alert>}
 <Divider/>
 <ToggleButtonGroup exclusive fullWidth size="small" value={form.roundTrip?'round':'one'} onChange={(_,value)=>{if(value)patch('roundTrip',value==='round');}} disabled={busy} aria-label={uiText("Trip type")}>
 <ToggleButton value="one"><ArrowForwardRounded sx={{mr:.75}}/>{uiText("One Way")}</ToggleButton><ToggleButton value="round"><SwapHorizRounded sx={{mr:.75}}/>{uiText("Round Trip")}</ToggleButton></ToggleButtonGroup>
 <Section icon={LocationOnOutlined} title={uiText("Route")}>
 {locationError&&<Alert severity="error" action={<Button color="inherit" size="small" onClick={()=>setReload(x=>x+1)}>{uiText("Retry")}</Button>} sx={{mb:1}}>{uiText(locationError)}</Alert>}
 {locationState==='ready'&&(!pickupOptions.length||!destinationOptions.length)&&<Alert severity="warning" sx={{mb:1}}>{uiText("No pickup or destination options available. Ask Admin to add locations.")}</Alert>}
 <Box className="compact-form-grid">{locationSelect('pickupLocationId',pickupOptions,from,'Pickup location',MyLocationOutlined)}{locationSelect('destinationId',destinationOptions,to,'Destination',LocationOnOutlined)}</Box>
 {same&&<Typography variant="caption" color="error.main" sx={{display:'block',mt:.5}}>{uiText("Pickup and destination must be different.")}</Typography>}
 </Section>
 <Section icon={EventOutlined} title={uiText("Schedule")}>
 <Box sx={{display:'grid',gridTemplateColumns:{xs:'minmax(0, 1fr)',sm:'repeat(2, minmax(0, 1fr))'},gap:'16px',alignItems:'start',pt:1.25,'& > *':{minWidth:0}}}>
 <CompanyDateField size="small" fullWidth required type="datetime-local" label={uiText("Pickup date and time")} InputLabelProps={{shrink:true}} value={form.pickupAt} onChange={field('pickupAt')} inputProps={{min:toLocalInput(Date.now())}} error={Boolean(form.pickupAt&&companyInstant(form.pickupAt)<=Date.now())} helperText={form.pickupAt&&companyInstant(form.pickupAt)<=Date.now()?uiText("Pickup must be in the future."):uiText("Overlap checks use a provisional one-hour trip until dispatch confirms the schedule.")} disabled={busy}/>
 <TextField fullWidth size="small" type="number" required label={uiText("Passengers")} value={form.passengers} inputProps={{min:1,max:100,step:1}} onChange={field('passengers')} error={!validPassengers} helperText={!validPassengers?uiText("Enter 1–100 whole passengers."):undefined} disabled={busy}/>
 {form.roundTrip&&<CompanyDateField size="small" fullWidth type="datetime-local" label={uiText("Preferred return pickup (optional)")} InputLabelProps={{shrink:true}} value={form.preferredReturnAt} onChange={field('preferredReturnAt')} inputProps={{min:form.pickupAt}} disabled={busy} error={Boolean(form.preferredReturnAt&&companyInstant(form.preferredReturnAt)<=companyInstant(form.pickupAt))}/>}
 </Box></Section>
 <TextField fullWidth size="small" required multiline minRows={1} maxRows={3} label={uiText("Purpose of trip")} value={form.purpose} onChange={field('purpose')} disabled={busy}/>
 {validPassengers&&<Section icon={GroupsOutlined} title={uiText("Passenger list")}>
 <Typography variant="caption" color="text.secondary" sx={{display:'block',mb:1}}>{tr('Passenger 1 defaults to the requester. You can change it when booking for someone else. Name is required; other fields are optional. Passengers with email can track the trip (read-only).','Hành khách 1 mặc định là người đặt. Có thể thay đổi khi đặt hộ. Họ tên bắt buộc; các trường khác không bắt buộc. Hành khách có email được theo dõi chuyến đi (chỉ xem).')}</Typography>
 <Box sx={{minWidth:0,maxWidth:"100%",overflowX:"auto",pb:.5}}><Stack spacing={.5}>{form.passengerDetails.map((row,i)=><PassengerEditor key={i} row={row} index={i} disabled={busy} onChange={value=>{setForm(old=>({...old,passengerDetails:old.passengerDetails.map((p,j)=>j===i?value:p)}));setError('');}}/>)}</Stack></Box>
 </Section>}
 </Stack></Box></DialogContent><DialogActions><Button disabled={busy} onClick={onClose}>{uiText("Cancel")}</Button><Button type="submit" form="new-car-request-form" variant="contained" startIcon={<SendOutlined/>} disabled={!canSubmit}>{busy?uiText("Submitting…"):uiText(editing?"Save changes":exempt?"Submit Request":"Submit for Approval")}</Button></DialogActions></Dialog>;
}
