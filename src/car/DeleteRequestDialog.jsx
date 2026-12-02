import {RequestSummary} from './CompactDetails';
import {useRef,useState} from 'react';
import {Alert,Button,Dialog,DialogActions,DialogContent,DialogTitle,Stack,TextField,Typography,IconButton,Tooltip} from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {t as uiText,useLanguage} from '../i18n/language';
import {carApi,dateText} from './CarShared';
import {canDeleteRequest} from './deletePermissions';
export function DeleteRequestAction({booking,user,onDelete,disabled=false}){
 useLanguage();
 return canDeleteRequest(booking,user)?<Tooltip title={uiText('Delete request')}><IconButton size="small" color="error" aria-label={uiText('Delete request')} disabled={disabled} onClick={()=>onDelete(booking)}><DeleteOutline fontSize="small"/></IconButton></Tooltip>:null;
}
export default function DeleteRequestDialog({booking,user,onClose,onCompleted}){
 useLanguage();
 const [reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false);
 const valid=canDeleteRequest(booking,user)&&reason.trim().length>0&&reason.trim().length<=500;
 async function submit(e){e.preventDefault();if(!valid||lock.current)return;lock.current=true;setBusy(true);setError('');try{await carApi.patch(`/car-bookings/${encodeURIComponent(booking.id)}/delete`,{reason:reason.trim(),version:booking.version??null});}catch(e){setError(e.message);lock.current=false;setBusy(false);return;}onCompleted();}
 return <Dialog open fullWidth maxWidth="sm" onClose={()=>!busy&&onClose()} disableEscapeKeyDown={busy} aria-labelledby="delete-request-title"><DialogTitle id="delete-request-title">{uiText('Delete request')}</DialogTitle><DialogContent dividers><Stack component="form" id="delete-request-form" spacing={2} onSubmit={submit}><RequestSummary booking={booking}><Typography variant="caption" color="text.secondary">{dateText(booking.pickupAt)} – {dateText(booking.returnAt)}</Typography></RequestSummary><Alert severity="warning">{uiText('Removed from active list. History kept; requester notified.')}{booking.status==='ASSIGNED'&&<> {uiText('Other passengers keep their trip.')}</>}</Alert>{error&&<Alert severity="error">{uiText(error)}</Alert>}<TextField required size="small" multiline minRows={2} label={uiText('Reason for deletion')} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy} inputProps={{maxLength:500}}/></Stack></DialogContent><DialogActions><Button disabled={busy} onClick={onClose}>{uiText('Cancel')}</Button><Button color="error" variant="contained" type="submit" form="delete-request-form" disabled={!valid||busy} startIcon={<DeleteOutline/>}>{uiText(busy?'Deleting…':'Delete request')}</Button></DialogActions></Dialog>;
}
