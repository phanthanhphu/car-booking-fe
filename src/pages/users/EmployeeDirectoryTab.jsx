import {useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Box,Button,Checkbox,Chip,Dialog,DialogActions,DialogContent,DialogTitle,IconButton,Stack,TextField,Tooltip,Typography} from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import DataTable from '../../components/DataTable';
import {tr,t as uiText,useLanguage} from '../../i18n/language';
import {request} from '../../routes/globalApi';
import {retainEqual} from '../../car/stableRefresh';
import {useRealtimeRefresh} from '../../car/useRealtimeRefresh';
import {accountMap,approvalAccountStatus,canAssignApprover} from './approverAccounts';
const base='/api/admin/users/employees';
const empty={fullName:'',email:'',designation:'',company:'',department:'',employeeId:''};
const fields=[['fullName','Full name','Họ và tên'],['employeeId','Employee ID','Mã nhân viên'],['email','Email','Email'],['designation','Designation','Chức danh'],['company','Company','Công ty'],['department','Department','Phòng ban']];
export default function EmployeeDirectoryTab(){
  useLanguage();
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null),[edit,setEdit]=useState(null),[form,setForm]=useState(empty),[remove,setRemove]=useState(null);
  const [selected,setSelected]=useState([]),[accountRows,setAccountRows]=useState([]);
  const accounts=useMemo(()=>accountMap(accountRows),[accountRows]);
  const file=useRef(null),seq=useRef(0),lock=useRef(false);
  async function load(){const n=++seq.current;try{const [data,users]=await Promise.all([request(base),request("/api/admin/users")]);if(!Array.isArray(data)||!Array.isArray(users))throw new Error(tr('Invalid employee directory response.','Dữ liệu danh mục nhân viên không hợp lệ.'));if(n===seq.current){setRows(old=>retainEqual(old,data));setAccountRows(old=>retainEqual(old,users));const valid=new Set(data.map(r=>r.email));setSelected(old=>retainEqual(old,old.filter(email=>valid.has(email))));setError('');}}catch(e){if(n===seq.current)setError(e.message);}finally{if(n===seq.current)setLoading(false);}}
  useEffect(()=>{void load();return()=>{seq.current++;};},[]);
  useRealtimeRefresh(load,{pause:busy||Boolean(edit)||Boolean(remove),types:['USER_CHANGED']});
  function open(row){setError('');setEdit(row?{email:row.email}:{});setForm(row?{...row}:{...empty});}
  async function perform(fn){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();await load();}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
  async function save(e){e.preventDefault();await perform(async()=>{await request(edit.email?`${base}/${encodeURIComponent(edit.email)}`:base,{method:edit.email?'PUT':'POST',body:JSON.stringify(form)});setEdit(null);});}
  async function upload(e){const f=e.target.files?.[0];e.target.value='';if(!f)return;setResult(null);if(!/\.xlsx$/i.test(f.name)||f.size>10*1024*1024){setError(tr('Choose an .xlsx file up to 10 MB.','Chọn file .xlsx tối đa 10 MB.'));return;}
    await perform(async()=>{setResult(await request(`${base}/import`,{method:'POST',headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},body:f}));});}
  const selection=new Set(selected);
  const blocked=rows.filter(r=>selection.has(r.email)&&!canAssignApprover(r,accounts));
  const cannotAssign=busy||loading||!selected.length||blocked.length>0;
  function reason(row){
    const status=approvalAccountStatus(row,accounts);
    if(status==='MISSING') return tr('Already pending','Đã cấp quyền, đang chờ đăng nhập');
    if(status==='UNAVAILABLE') return tr('Account disabled or role ineligible','Tài khoản bị khóa hoặc vai trò không phù hợp');
    return tr('Already assigned','Đã có quyền phê duyệt');
  }
  async function assign(){if(cannotAssign)return;await perform(async()=>{await request("/api/admin/users/approvers",{method:"PUT",body:JSON.stringify({emails:selected,granted:true})});setSelected([]);});}
  const columns=[{key:"select",label:tr("Select","Chọn"),sortable:false,render:r=><Checkbox size="small" disabled={busy||loading||!r.email||(!selected.includes(r.email)&&selected.length>=2000)} checked={selected.includes(r.email)} onChange={(_,checked)=>setSelected(old=>checked?(old.includes(r.email)||old.length>=2000?old:[...old,r.email]):old.filter(x=>x!==r.email))} inputProps={{"aria-label":r.email}}/>},...fields.map(([key,en,vi])=>({key,label:tr(en,vi),render:r=>r[key]||'—'})),{key:'approvalGranted',label:tr('Approval permission','Quyền phê duyệt'),render:r=>{const status=approvalAccountStatus(r,accounts);const granted=r.approvalGranted||accounts.get(String(r.email||'').trim().toLowerCase())?.requestApprover===true;return <Chip size="small" color={granted&&status==='READY'?'success':'default'} label={status==='MISSING'?(granted?tr('Pending account','Đã cấp · Chờ đăng nhập'):tr('No account','Chưa có tài khoản')):status==='UNAVAILABLE'?tr('Account unavailable','Tài khoản không khả dụng'):granted?tr('Assigned','Đã cấp'):tr('Not assigned','Chưa cấp')}/>;}},{key:'actions',label:'Actions',align:'right',sortable:false,render:r=><Stack direction="row" justifyContent="flex-end"><Tooltip title={uiText('Edit')}><IconButton size="small" disabled={busy} onClick={()=>open(r)}><EditOutlined fontSize="small"/></IconButton></Tooltip><Tooltip title={uiText('Delete')}><IconButton size="small" color="error" disabled={busy} onClick={()=>{setError('');setRemove(r);}}><DeleteOutlineOutlined fontSize="small"/></IconButton></Tooltip></Stack>}];
  return <Box sx={{display:'flex',flexDirection:'column',flex:1,minHeight:0,minWidth:0}}>
    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{p:1.5}}>
      <Typography variant="subtitle2" sx={{flex:1}}>{tr('Employee directory','Danh mục nhân viên')} ({rows.length})</Typography>
      <input ref={file} hidden type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={upload}/>
      <Button size="small" variant="outlined" disabled={busy} startIcon={<UploadFileOutlined/>} onClick={()=>file.current?.click()}>{tr('Upload Excel','Upload Excel')}</Button>
      <Button size="small" variant="contained" disabled={busy} startIcon={<AddOutlined/>} onClick={()=>open(null)}>{tr('Add new','Thêm mới')}</Button>
      <Button size="small" variant="contained" disabled={cannotAssign} onClick={()=>void assign()}>{tr("Assign request approval","Cấp quyền phê duyệt")} ({selected.length})</Button>
      <Button size="small" disabled={busy||loading} startIcon={<RefreshOutlined/>} onClick={()=>void load()}>{uiText('Refresh')}</Button>
    </Stack>
    {rows.some(r=>selection.has(r.email)&&!r.approvalGranted&&approvalAccountStatus(r,accounts)==='MISSING')&&
      <Alert severity="info" sx={{mx:1.5,mb:1}}>{tr('Permission will apply when an eligible account signs in with the same email.','Sau khi cấp quyền, nhân viên có thể nhận yêu cầu ngay và phê duyệt khi đăng nhập Domain bằng email trùng khớp.')}</Alert>}
    {blocked.length>0&&<Alert severity="warning" sx={{mx:1.5,mb:1}} action={
      <Button color="inherit" size="small" disabled={busy||loading} onClick={()=>{
        const excluded=new Set(blocked.map(r=>r.email));
        setSelected(old=>retainEqual(old,old.filter(email=>!excluded.has(email))));
      }}>{tr('Deselect ineligible','Bỏ chọn các dòng này')}</Button>
    }>
      {tr('Cannot grant approval to','Không thể cấp quyền cho')} {blocked.length}/{selected.length} {tr('selected employees','nhân viên đã chọn')}.
      <Box sx={{maxHeight:100,overflow:'auto'}}>{blocked.map(r=><div key={r.email}>{r.fullName} ({r.email}) — {reason(r)}</div>)}</Box>
    </Alert>}
    {error&&!edit&&!remove&&<Alert severity="error" sx={{mx:1.5,mb:1}} onClose={()=>setError('')}>{uiText(error)}</Alert>}
    {result&&<Alert severity={result.invalid?'warning':'success'} sx={{mx:1.5,mb:1}} onClose={()=>setResult(null)}>{tr('Added','Thêm mới')}: {result.added} · {tr('Updated','Cập nhật')}: {result.updated} · {tr('Skipped Y','Bỏ qua Y')}: {result.skippedResigned} · {tr('Invalid','Dòng lỗi')}: {result.invalid}{Boolean(result.errors?.length)&&<Box component="ul" sx={{maxHeight:120,overflow:'auto',my:.5,pl:2}}>{result.errors.map((x,i)=><li key={i}>{x}</li>)}</Box>}</Alert>}
    <DataTable rows={rows} getKey={r=>r.email} loading={loading} columns={columns} searchFields={fields.filter(([k])=>['fullName','employeeId','email','designation'].includes(k)).map(([key,en,vi])=>({key,label:tr(en,vi)}))} filters={['designation','company','department'].map(key=>({key,label:key==='designation'?tr('Designation','Chức vụ'):key==='company'?tr('Company','Công ty'):tr('Department','Phòng ban'),options:[...new Set(rows.map(r=>r[key]).filter(Boolean))].sort()}))}/>
    <Dialog open={Boolean(edit)} onClose={busy?undefined:()=>setEdit(null)} fullWidth maxWidth="sm"><Box component="form" onSubmit={save}><DialogTitle>{edit?.email?tr('Edit employee','Sửa nhân viên'):tr('Add employee','Thêm nhân viên')}</DialogTitle><DialogContent dividers><Stack spacing={1.5}>{error&&<Alert severity="error">{uiText(error)}</Alert>}{fields.map(([key,en,vi])=><TextField key={key} label={tr(en,vi)} value={form[key]||''} size="small" required={key==='email'||key==='fullName'} type={key==='email'?'email':'text'} disabled={busy||(key==='email'&&Boolean(edit?.email))} inputProps={{maxLength:key==='email'?254:250}} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/>)}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setEdit(null)}>{uiText('Cancel')}</Button><Button disabled={busy} type="submit" variant="contained">{uiText('Save')}</Button></DialogActions></Box></Dialog>
    <Dialog open={Boolean(remove)} onClose={busy?undefined:()=>setRemove(null)} fullWidth maxWidth="xs"><DialogTitle>{tr('Delete employee','Xóa nhân viên')}</DialogTitle><DialogContent><Typography>{remove?.fullName} — {remove?.email}</Typography><Typography variant="body2" color="text.secondary">{tr('Remove from the directory only. Login accounts and booking history are preserved.','Chỉ xóa khỏi danh mục. Giữ nguyên tài khoản đăng nhập và lịch sử đặt xe.')}</Typography>{error&&<Alert severity="error">{uiText(error)}</Alert>}</DialogContent><DialogActions><Button disabled={busy} onClick={()=>setRemove(null)}>{uiText('Cancel')}</Button><Button disabled={busy} color="error" onClick={()=>void perform(async()=>{await request(`${base}/${encodeURIComponent(remove.email)}`,{method:'DELETE'});setRemove(null);})}>{uiText('Delete')}</Button></DialogActions></Dialog>
  </Box>;
}
