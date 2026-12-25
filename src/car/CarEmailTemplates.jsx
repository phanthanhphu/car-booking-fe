import {CarHelp} from './CarShared';
import { t as uiText, useLanguage } from '../i18n/language';
import { useEffect, useState } from 'react';
import { useStableLoad } from './useStableLoad';
import { Alert, Box, Button, Card, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { EditOutlined, PreviewOutlined, RefreshOutlined, SaveOutlined } from '@mui/icons-material';
import { CarPanel, SectionHeading, Message, carApi } from './CarShared';
import ConfirmDialog from '../components/ConfirmDialog';
const root = '/admin/mail/car-templates';
const detailKeys = [ ['requester','Requester'], ['requesterEmail','Requester email'], ['manager','Manager email'], ['route','Route'], ['pickupLocation','Pickup location'], ['destination','Destination'], ['pickup','Pickup time'], ['journeyType','Trip type'], ['journeyLeg','Trip leg'], ['return','Return time'], ['purpose','Purpose'], ['passengers','Passengers'], ['vehicle','Car'], ['driver','Driver'], ['driverPhone','Driver phone'], ['status','Status'], ['reason','Reason'], ['deadline','Response deadline'], ['proposedPickup','Proposed pickup'], ['proposedReturn','Proposed return'] ];
function Preview({data}) {
  useLanguage();

  return <Box sx={{ border: '1px solid #E5ECF3', borderRadius: '4px', overflow: 'hidden',display:'flex',flexDirection:'column',flex:1,minHeight:0 }}>
    <Box sx={{ px: 1.25, py: .75, bgcolor: '#F7F9FC', borderBottom: '1px solid #E5ECF3' }}><Typography color="text.secondary" variant="caption">{uiText("Subject")}</Typography><Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{data?.subject || '—'}</Typography></Box>
    <iframe title={uiText("Sample email preview")} sandbox="" srcDoc={data?.html || ''} style={{ width: '100%', flex: '1 1 0', minHeight: 0, border: 0, display: 'block', background: 'white' }} />
  </Box>;
}
function EventEditor({selected, events}) {
  useLanguage();

  const [draft,setDraft] = useState(null);
  const [draftPreview,setDraftPreview] = useState(null);
  const [busy,setBusy] = useState(false);
  const [success,setSuccess] = useState('');
  const [dialogError,setDialogError] = useState('');
  const [confirmReset,setConfirmReset] = useState(false);
  const [previewStale,setPreviewStale] = useState(false);
  const {data:editor,loading,error,refresh}=useStableLoad(`${root}/${selected}`,()=>carApi.get(`${root}/${selected}`),{pause:busy||Boolean(draft)});
  const event=events.find(e=>e.id===selected);
  function open(){setDraft({...editor.fields});setDraftPreview(editor.preview);setDialogError('');setPreviewStale(false);setSuccess('');}
  function close(){if(!busy){setDraft(null);setDialogError('');}}
  function edit(key,value){setDraft(f=>({...f,[key]:value}));setPreviewStale(true);}
  async function action(kind, confirmed=false){
    if(busy||!draft)return;
    if(kind==='reset'&&!confirmed){setConfirmReset(true);return;}
    setBusy(true);setDialogError('');
    try {
      if(kind==='preview'){setDraftPreview(await carApi.post(`${root}/${selected}/preview`,{fields:draft}));setPreviewStale(false);}
      else {
        kind==='reset'?await carApi.delete(`${root}/${selected}`):await carApi.put(`${root}/${selected}`,{fields:draft});
        await refresh();setDraft(null);setSuccess(kind==='reset'?'Email template restored to default.':'Email template saved. New emails will use the updated content.');
      }
    }catch(e){setDialogError(e.message);}finally{setBusy(false);}
  }
  const field=(key,label,multiline=false,helperText)=> <TextField key={key} fullWidth size="small" label={uiText(label)} value={draft?.[key]??''} onChange={e=>edit(key,e.target.value)} disabled={busy} multiline={multiline} minRows={multiline?2:undefined} helperText={uiText(helperText)} inputProps={{maxLength:key==='subject'?500:4000}}/>;
  const section=(title,children)=><Box component="details" sx={{borderBottom:'1px solid',borderColor:'divider',py:.75,flexShrink:0}} open={title.startsWith('01')}><Typography component="summary" sx={{fontWeight:650,color:'text.primary',cursor:'pointer',mb:1}}>{uiText(title)}</Typography><Stack spacing={1.25} sx={{pt:.5,pb:.75}}>{children}</Stack></Box>;
  return <>
    <Message error={error} success={success}/>
    <Card variant="outlined" sx={{borderRadius:'4px',overflow:'hidden',minWidth:0,flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <Box sx={{p:1,borderBottom:'1px solid #E6EBF2',bgcolor:'#F8FAFD'}}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{mb:1}}>
          <Chip size="small" label={`${uiText(event?.audience||"Notification")} · ${uiText("Notification")}`} color={event?.audience==='Requester'?'success':'primary'}/>
          <Button size="small" variant="outlined" startIcon={<EditOutlined/>} disabled={!editor||loading||busy} onClick={open}>{uiText("Edit template")}</Button>
        </Stack>
        <Typography fontSize=".75rem" fontWeight={700} sx={{overflowWrap:'anywhere'}}>{editor?.preview?.subject||event?.heading}</Typography>
        {editor&&<Typography variant="caption" color="text.secondary">{editor.customized?uiText("Customized"):uiText("Default")}</Typography>}
      </Box>
      {loading?<Box sx={{py:5,textAlign:'center'}}><CircularProgress size={28}/></Box>:editor&&<iframe title={`${event?.audience} preview`} sandbox="" srcDoc={editor.preview?.html||''} style={{width:'100%',flex:'1 1 0',minHeight:0,border:0,display:'block',background:'#F1F5F7'}}/>}
    </Card>
    <Dialog open={Boolean(draft)} onClose={close} fullWidth maxWidth="lg" PaperProps={{sx:{height:'min(740px, calc(100vh - 48px))'}}}>
      <DialogTitle sx={{fontWeight:650}}>{"" + uiText("Edit Email Template —") + " "}{uiText(event?.audience||editor?.audience)}</DialogTitle>
      {draft&&<DialogContent dividers sx={{display:'flex',flexDirection:'column',minHeight:0,overflow:'hidden'}}>
        <Message error={dialogError}/>
        <Stack direction="row" alignItems="center" gap={.5}><CarHelp text="Use placeholders for trip data. Blank text hides content. Preview does not send email."/></Stack>
        <Box component="details" sx={{mb:1,flexShrink:0,maxHeight:100,overflow:'auto'}}><Typography component="summary" variant="body2" sx={{cursor:'pointer'}}>{uiText("Available placeholders")}</Typography><Stack direction="row" useFlexGap flexWrap="wrap" gap={.5} sx={{mt:.5}}>{editor.tokens.map(t=><Chip key={t} size="small" variant="outlined" label={`{${t}}`}/>)}</Stack></Box>
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'minmax(0,1fr)',md:'minmax(0,1fr) minmax(0,1fr)'},gap:1.5,alignItems:'stretch',flex:1,minHeight:0}}>
          <Stack spacing={1} sx={{minHeight:0,overflowY:'auto',pr:1,pt:.5}}>
            {section('01 · Subject',field('subject','Subject',false,'Required. Example: [Car Booking] {heading}'))}
            {section('02 · Brand',[field('brandTitle','Title'),field('brandSubtitle','Content / Subtitle')])}
            {section('03 · Message',[field('heading','Title'),field('greeting','Greeting'),field('intro','Content',true,'Keep {message} to include the original event-specific information.')])}
            {section('04 · Trip details',<>{field('detailsTitle','Section title')}{field('passengerListTitle','Passenger list',false,'Leave blank to hide the passenger list.')}{detailKeys.map(([k,label])=><Box key={k}><Divider sx={{my:1.1}}/><Typography sx={{fontSize:12,fontWeight:700,color:'#1E3A52',mb:1}}>{uiText(label)}</Typography><Stack spacing={1.1}>{field(`${k}Label`,'Title')}{field(`${k}Value`,'Content',false,k==='route'?'The route is displayed as separate pickup and destination fields. Clear the route and both location values to hide it.':undefined)}</Stack></Box>)}</>)}
            {section('05 · Closing message',field('outro','Content',true))}
            {section('06 · Action button',[field('buttonText','Button title'),field('buttonUrl','Dynamic link',false,'Use {bookingUrl}, {websiteUrl} or a valid HTTP(S) URL.')])}
            {section('07 · Footer',field('footer','Content',true))}
          </Stack>
          <Box sx={{display:'flex',flexDirection:'column',minHeight:0,minWidth:0}}>
            <SectionHeading title={previewStale?uiText("Preview · update needed"):uiText("Email preview")} right={<Button size="small" variant="outlined" startIcon={<PreviewOutlined/>} disabled={busy||!draft.subject?.trim()} onClick={()=>action('preview')}>{uiText("Preview")}</Button>}/>
            <Preview data={draftPreview}/>
          </Box>
        </Box>
      </DialogContent>}
      <DialogActions sx={{p:1.5,flexWrap:'wrap'}}><Button color="error" variant="outlined" startIcon={<RefreshOutlined/>} disabled={busy||!editor?.customized} onClick={()=>action('reset')}>{uiText("Restore default")}</Button><Box sx={{flex:1}}/><Button onClick={close} disabled={busy}>{uiText("Cancel")}</Button><Button variant="contained" startIcon={<SaveOutlined/>} disabled={busy||!draft?.subject?.trim()} onClick={()=>action('save')}>{busy?uiText("Processing..."):uiText("Save template")}</Button></DialogActions>
    </Dialog>
    <ConfirmDialog
      open={confirmReset}
      title={uiText("Restore default")}
      message={uiText("Restore this email template to its default content?")}
      confirmText={uiText("Restore")}
      confirmColor="warning"
      onClose={() => setConfirmReset(false)}
      onConfirm={async () => { setConfirmReset(false); await action('reset', true); }}
    />
  </>;
}

const groups=[
 ['New request / Pending approval',['SUBMITTED','MANAGER_REVIEW']],
 ['Shared Trips',['PASSENGER_UPDATE','PASSENGER_REMOVED','PASSENGER_LIST_CHANGED']],
 ['Request approved',['APPROVED','READY_TO_ASSIGN']],
 ['Request rejected',['REJECTED']],
 ['Car and driver assigned',['ASSIGNED','DRIVER_ASSIGNED','DRIVER_REASSIGNED','ASSIGNMENT_WITHDRAWN']],
 ['Schedule updated',['SCHEDULE_UPDATED']],
 ['Pending assignment',['PENDING']],
 ['Proposed time accepted',['PROPOSAL_ACCEPTED']],
 ['Proposed time declined',['PROPOSAL_DECLINED']],
 ['Unable to assign',['UNABLE_TO_ASSIGN']],
 ['Request cancelled',['CANCELLED','CANCELLED_MANAGER','CANCELLED_ADMIN','DRIVER_CANCELLED']]
];
export default function CarEmailTemplates(){
  useLanguage();

 const [group,setGroup]=useState(0);const [selected,setSelected]=useState(groups[0][1][0]);const [events,setEvents]=useState([]);const [error,setError]=useState('');
 useEffect(()=>{let active=true;carApi.get(root).then(d=>{if(active)setEvents(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 return <CarPanel sx={{display:'flex',flexDirection:'column',flex:1,minHeight:0}}>
 <Message error={error}/><Stack className="compact-field-row" direction="row" alignItems="center" gap={1} sx={{mb:1,flexShrink:0}}><TextField select label={uiText("Booking event")} size="small" value={group} onChange={e=>{const i=Number(e.target.value);setGroup(i);setSelected(groups[i][1][0]);}} sx={{minWidth:265}}>{groups.map(([label],i)=><MenuItem value={i} key={label}>{uiText(label)}</MenuItem>)}</TextField><TextField select label={uiText("Template")} size="small" value={selected} onChange={e=>setSelected(e.target.value)} sx={{minWidth:230}}>{groups[group][1].map(id=><MenuItem value={id} key={id}>{uiText(events.find(e=>e.id===id)?.audience||'Notification')} · {uiText(id) === id ? id.replaceAll('_',' ').toLowerCase() : uiText(id)}</MenuItem>)}</TextField><Typography variant="caption" color="text.secondary">{uiText("Unified email layout · sample preview · no email sent")}</Typography></Stack>
 <EventEditor key={selected} selected={selected} events={events}/></CarPanel>;
}
