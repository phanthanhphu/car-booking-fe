import { LocationDisplay } from '../../car/RouteDisplay';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Autocomplete,Box,Button,Checkbox,Dialog,DialogActions,DialogContent,DialogTitle,Stack,TextField,Typography} from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import DataTable from '../../components/DataTable';
import {tr,t as uiText,useLanguage} from '../../i18n/language';
import {request} from '../../routes/globalApi';
import {retainEqual} from '../../car/stableRefresh';
import {useRealtimeRefresh} from '../../car/useRealtimeRefresh';
import {accountMap,approvalAccountStatus,canAssignApprover,canRevokeApprover} from './approverAccounts';
const base='/api/admin/users/approvers';
const pendingPath='/api/car-bookings/admin/pending-without-approver';
const label=e=>`${e.fullName||e.email} — ${e.email}${e.designation?' · '+e.designation:''}`;
export default function RequestApproversTab(){
  useLanguage();
  const [rows,setRows]=useState([]),[employees,setEmployees]=useState([]),[pending,setPending]=useState([]),[accountRows,setAccountRows]=useState([]);
  const accounts=useMemo(()=>accountMap(accountRows),[accountRows]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[dialog,setDialog]=useState(null),[chosen,setChosen]=useState([]),[target,setTarget]=useState(null),[showPending,setShowPending]=useState(false);
  const [selected,setSelected]=useState([]);
  const seq=useRef(0),lock=useRef(false);
  const maxSelection=2000;
  async function load(){const n=++seq.current;try{const [a,b,c,users]=await Promise.all([request(base),request('/api/admin/users/employees'),request(pendingPath),request('/api/admin/users')]);if(![a,b,c,users].every(Array.isArray))throw new Error(tr('Invalid response','Dữ liệu không hợp lệ'));if(n===seq.current){setRows(old=>retainEqual(old,a));setEmployees(old=>retainEqual(old,b));setPending(old=>retainEqual(old,c));setAccountRows(old=>retainEqual(old,users));const valid=new Set(a.filter(e=>canRevokeApprover(e,b)).map(e=>e.email));setSelected(old=>retainEqual(old,old.filter(email=>valid.has(email))));setError('');}}catch(e){if(n===seq.current)setError(e.message);}finally{if(n===seq.current)setLoading(false);}}
  useEffect(()=>{void load();return()=>{seq.current++;};},[]);
  useRealtimeRefresh(load,{pause:busy||Boolean(dialog),types:['USER_CHANGED','CAR_BOOKING_CHANGED','CAR_APPROVAL_CHANGED']});
  function open(type,row){setChosen([]);setTarget(null);setError('');setDialog({type,row,removeRows:type==='remove'?(row?[row]:rows.filter(r=>selected.includes(r.email)&&canRevokeApprover(r,employees))):[]});}
  function toggleSelection(email,checked){setSelected(old=>checked?(old.includes(email)||old.length>=maxSelection?old:[...old,email]):old.filter(x=>x!==email));}
  async function submit(){if(lock.current||!dialog)return;const {type,row}=dialog;lock.current=true;setBusy(true);setError('');try{
    if(type==='reassign'){if(!target)return;await request(`/api/car-bookings/${encodeURIComponent(row.id)}/reassign-approver`,{method:'PATCH',body:JSON.stringify({email:target.email,version:row.version??null})});}
    else {const emails=type==='remove'?dialog.removeRows.map(e=>e.email):chosen.map(e=>e.email);if(!emails.length)return;await request(base,{method:'PUT',body:JSON.stringify({emails,granted:type==='add'})});if(type==='remove'){const revoked=new Set(emails);setSelected(old=>retainEqual(old,old.filter(email=>!revoked.has(email))));}}
    setDialog(null);await load();
  }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
  const fields=[['fullName','Full name','Họ và tên'],['email','Email','Email'],['designation','Designation','Chức vụ'],['company','Company','Công ty'],['department','Department','Phòng ban']];
  const columns=[{key:'select',label:tr('Select','Chọn'),sortable:false,align:'center',render:r=><Checkbox size="small" checked={selected.includes(r.email)} disabled={busy||loading||!canRevokeApprover(r,employees)||(!selected.includes(r.email)&&selected.length>=maxSelection)} onChange={(_,checked)=>toggleSelection(r.email,checked)} inputProps={{'aria-label':tr('Select ','Chọn ')+label(r)}}/>},...fields.map(([key,en,vi])=>({key,label:tr(en,vi),render:r=>r[key]||'—'})),{key:'approvalStatus',label:tr('Status','Trạng thái'),sortable:false,render:r=>({READY:tr('Active','Đang hoạt động'),MISSING:tr('Assigned · Awaiting login','Đã cấp · Chờ đăng nhập'),UNAVAILABLE:tr('Unavailable','Không khả dụng')})[approvalAccountStatus(r,accounts)]},{key:'actions',label:tr('Actions','Thao tác'),sortable:false,align:'right',render:r=>canRevokeApprover(r,employees)?<Button color="error" size="small" disabled={busy||loading} onClick={()=>open('remove',r)}>{tr('Remove','Thu hồi')}</Button>:<Typography variant="caption" color="text.secondary">{tr('Change role in User Management','Đổi quyền tại quản lý tài khoản')}</Typography>}];
  const pendingColumns=[{key:'requesterName',label:tr('Requester','Người yêu cầu')},{key:'destination',label:tr('Destination','Điểm đến'),render:r=><LocationDisplay value={r.destination} compact/>},{key:'pickupAt',label:tr('Departure','Giờ đi')},{key:'managerEmail',label:tr('Previous approver','Người phê duyệt cũ')},{key:'actions',label:tr('Actions','Thao tác'),sortable:false,render:r=><Button size="small" variant="outlined" disabled={busy} onClick={()=>open('reassign',r)}>{tr('Reassign','Chuyển người duyệt')}</Button>}];
  return <Box sx={{display:'flex',flexDirection:'column',flex:1,minHeight:0,minWidth:0}}>
    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{p:1.5}}>
      <Typography variant="subtitle2" sx={{flex:1}}>{tr('Request approvers','Người phê duyệt yêu cầu')} ({rows.length})</Typography>
      <Button size="small" variant="contained" startIcon={<AddOutlined/>} disabled={busy||loading} onClick={()=>open('add')}>{tr('Add new','Thêm mới')}</Button>
      {!(showPending&&pending.length>0)&&<><Button size="small" variant="contained" color="error" disabled={busy||loading||!selected.length} onClick={()=>open('remove')}>{tr('Revoke','Thu hồi')} ({selected.length})</Button>
      {selected.length>0&&<Button size="small" disabled={busy||loading} onClick={()=>setSelected([])}>{tr('Clear selection','Bỏ chọn')}</Button>}</>}
      <Button size="small" disabled={busy||loading} startIcon={<RefreshOutlined/>} onClick={()=>void load()}>{uiText('Refresh')}</Button>
    </Stack>
    {selected.length>0&&!(showPending&&pending.length>0)&&<Typography variant="caption" color="text.secondary" sx={{mx:1.5,mb:.5}}>{tr('Selection is kept across pages and filters.','Giữ lựa chọn khi chuyển trang hoặc lọc.')} {selected.length>=maxSelection&&tr('Maximum 2000 per action.','Tối đa 2000 người mỗi lần.')}</Typography>}
    {error&&!dialog&&<Alert severity="error" sx={{mx:1.5,mb:1}}>{uiText(error)}</Alert>}
    {pending.length>0&&<Alert severity="warning" sx={{mx:1.5,mb:1}} action={<Button color="inherit" size="small" onClick={()=>setShowPending(v=>!v)}>{showPending?tr('Back to approvers','Danh sách người duyệt'):tr('Review requests','Xem yêu cầu')}</Button>}>{pending.length} {tr('pending requests have no eligible approver.','yêu cầu đang chờ nhưng người duyệt không còn đủ quyền.')}</Alert>}
    {showPending&&pending.length>0?<DataTable key="pending" rows={pending} getKey={r=>r.id} columns={pendingColumns} loading={loading}/>:<DataTable key="approvers" rows={rows} getKey={r=>r.email} columns={columns} loading={loading} searchFields={fields.slice(0,2).map(([key,en,vi])=>({key,label:tr(en,vi)}))} filters={fields.slice(2).map(([key,en,vi])=>({key,label:tr(en,vi),options:[...new Set(rows.map(r=>r[key]).filter(Boolean))].sort()}))}/>}
    <Dialog open={Boolean(dialog)} onClose={busy?undefined:()=>setDialog(null)} fullWidth maxWidth="sm">
      <DialogTitle>{dialog?.type==='remove'?tr('Revoke request approval','Thu hồi quyền phê duyệt'):dialog?.type==='reassign'?tr('Reassign approver','Chuyển người phê duyệt'):tr('Assign request approval','Cấp quyền phê duyệt')}</DialogTitle>
      <DialogContent dividers><Stack gap={1.5}>{error&&<Alert severity="error">{uiText(error)}</Alert>}
        {dialog?.type==='remove'?<><Typography fontWeight={600}>{tr('Revoke approval for','Thu hồi quyền phê duyệt của')} {dialog.removeRows.length} {tr('employee(s)?','nhân viên?')}</Typography><Box component="ul" sx={{maxHeight:240,overflowY:'auto',my:0,pl:3}}>{dialog.removeRows.map(e=><li key={e.email}><Typography variant="body2">{label(e)}</Typography></li>)}</Box><Typography color="text.secondary" variant="body2">{tr('The employee stays in the directory. Pending requests can be reassigned; previous decisions are preserved.','Nhân viên vẫn nằm trong danh mục. Có thể chuyển các yêu cầu đang chờ; giữ nguyên lịch sử đã duyệt.')}</Typography></>:dialog?.type==='reassign'?<><Typography>{dialog.row.requesterName}</Typography><LocationDisplay value={dialog.row.destination}/><Autocomplete options={rows.filter(e=>approvalAccountStatus(e,accounts)!=='UNAVAILABLE'&&e.email.toLowerCase()!==String(dialog.row.requesterEmail||'').trim().toLowerCase())} value={target} onChange={(_,v)=>setTarget(v)} getOptionLabel={label} isOptionEqualToValue={(a,b)=>a.email===b.email} disabled={busy} renderInput={p=><TextField {...p} label={tr('New approver','Người phê duyệt mới')}/>}/></>:<Autocomplete multiple options={employees.filter(e=>canAssignApprover(e,accounts))} value={chosen} onChange={(_,v)=>setChosen(v.slice(0,2000))} getOptionLabel={label} isOptionEqualToValue={(a,b)=>a.email===b.email} disabled={busy} renderInput={p=><TextField {...p} label={tr('Choose employees','Chọn nhân viên')} helperText={tr('Permission can be granted before the first login with a matching email.','Có thể cấp quyền trước khi nhân viên đăng nhập lần đầu bằng email trùng khớp.')}/>}/>}
      </Stack></DialogContent>
      <DialogActions><Button disabled={busy} onClick={()=>setDialog(null)}>{uiText('Cancel')}</Button><Button variant="contained" color={dialog?.type==='remove'?'error':'primary'} disabled={busy||!dialog||(dialog.type==='remove'&&!dialog.removeRows.length)||(dialog.type==='add'&&!chosen.length)||(dialog.type==='reassign'&&!target)} onClick={()=>void submit()}>{dialog?.type==='remove'?tr('Remove','Thu hồi'):uiText('Save')}</Button></DialogActions>
    </Dialog>
  </Box>;
}
