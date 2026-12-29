import { useRef, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, Collapse, Stack, TextField, Typography } from '@mui/material';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { carApi, useCarLoad, dateText } from './CarShared';

// Only mounted for ADMIN. Notes are never copied into directory records automatically.
export default function LocationSuggestionsPanel({locations, onAddLocation, directoryBusy}) {
  useLanguage();
  const {rows,refresh,error:loadError,loading}=useCarLoad('/car-location-suggestions');
  const [expanded,setExpanded]=useState(false),[selected,setSelected]=useState(null),[locationId,setLocationId]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const lock=useRef(false);
  const item=rows.find(r=>r.id===selected);
  const options=item?locations.filter(x=>x.active&&(item.kind==='PICKUP'?x.pickupAllowed:x.destinationAllowed)):[];
  const verified=options.find(x=>x.id===locationId)||null;
  function review(r){setSelected(r.id);setLocationId('');setReason('');setError('');setSuccess('');}
  async function resolve(decision){
    if(!item||lock.current||directoryBusy||loadError||loading||(decision==='APPROVED'&&!verified)||(decision==='REJECTED'&&!reason.trim()))return;
    lock.current=true;setBusy(true);setError('');setSuccess('');
    try{await carApi.post(`/car-location-suggestions/${encodeURIComponent(item.id)}/resolve`,{version:item.version,decision,locationId:decision==='APPROVED'?verified.id:null,note:reason.trim()});setSelected(null);setSuccess(tr('Requester notified.','Đã thông báo cho User.'));await refresh();}catch(e){setError(e.message);await refresh();}finally{setBusy(false);lock.current=false;}
  }
  return <Box sx={{border:'1px solid',borderColor:'divider',borderRadius:1,p:1,flexShrink:0}}>
    <Stack direction="row" gap={1} alignItems="center"><Button size="small" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}>{tr('Location requests','Yêu cầu bổ sung địa điểm')}</Button><Chip size="small" color={rows.length?'warning':'default'} label={loading?'…':rows.length}/><Box sx={{flex:1}}/><Button size="small" onClick={refresh} disabled={busy||loading}>{tr('Refresh','Làm mới')}</Button></Stack>
    {loadError&&<Alert severity="error">{uiText(loadError)}</Alert>}{success&&<Alert severity="success">{uiText(success)}</Alert>}{error&&<Alert severity="error">{uiText(error)}</Alert>}
    <Collapse in={expanded}><Stack spacing={1} sx={{maxHeight:320,overflowY:'auto',mt:1}}>
      {!loading&&!rows.length&&<Typography variant="body2" color="text.secondary">{tr('No pending requests.','Không có yêu cầu đang chờ.')}</Typography>}
      {rows.map(r=><Box key={r.id} sx={{border:'1px solid',borderColor:'divider',borderRadius:1,p:1}}>
        <Stack direction="row" gap={1} alignItems="center"><Typography variant="subtitle2" sx={{flex:1}}>{r.requesterName||r.requesterEmail} · {r.kind==='PICKUP'?tr('Pickup','Điểm đón'):tr('Destination','Điểm đến')}</Typography><Button size="small" disabled={busy} onClick={()=>review(r)}>{tr('Review','Xử lý')}</Button></Stack>
        <Typography variant="body2" sx={{overflowWrap:'anywhere',whiteSpace:'pre-wrap'}}>{r.note}</Typography><Typography variant="caption" color="text.secondary">{dateText(r.createdAt)}</Typography>
        {item?.id===r.id&&<Stack spacing={1} sx={{mt:1}}><Alert severity="info">{tr('Verify the address first. Select an existing location, or add the verified address to the directory.','Xác minh địa chỉ trước. Chọn địa điểm có sẵn hoặc thêm địa chỉ đã xác minh vào danh mục.')}</Alert>
          <Autocomplete size="small" options={options} value={verified} disabled={busy||directoryBusy} onChange={(_,x)=>setLocationId(x?.id||'')} isOptionEqualToValue={(a,b)=>a.id===b.id} getOptionLabel={x=>`${x.name} — ${x.address||''}`} renderInput={params=><TextField {...params} label={tr('Verified location','Địa điểm đã xác minh')}/>}/>
          <Button size="small" variant="outlined" disabled={busy||directoryBusy} onClick={onAddLocation}>{tr('Add new location','Thêm địa điểm mới')}</Button>
          <TextField size="small" multiline label={tr('Note / rejection reason','Ghi chú / lý do từ chối')} value={reason} onChange={e=>setReason(e.target.value)} inputProps={{maxLength:500}} disabled={busy}/>
          <Stack direction="row" flexWrap="wrap" gap={1} justifyContent="flex-end"><Button size="small" disabled={busy} onClick={()=>setSelected(null)}>{tr('Close','Đóng')}</Button><Button size="small" color="error" disabled={busy||directoryBusy||!reason.trim()||!!loadError} onClick={()=>resolve('REJECTED')}>{tr('Reject','Từ chối')}</Button><Button size="small" variant="contained" disabled={busy||directoryBusy||!verified||!!loadError} onClick={()=>resolve('APPROVED')}>{tr('Confirm & notify','Xác nhận và thông báo')}</Button></Stack>
        </Stack>}
      </Box>)}
    </Stack></Collapse>
  </Box>;
}
