import {decisionPath,isJoinPlan,joinReasonText} from './joinReview.js';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip, Stack, Tab, Tabs, MenuItem, TablePagination, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { CheckCircleOutlineRounded, HighlightOffRounded, VisibilityOutlined, ScheduleRounded, DirectionsCarOutlined, CalendarTodayOutlined, DescriptionOutlined, PeopleAltOutlined, PersonOutlineRounded, AltRouteOutlined, CloseRounded, HistoryRounded, ArrowUpwardRounded, ArrowDownwardRounded } from '@mui/icons-material';
import { CarPanel, CarTitle, Message, ReloadButton, useCarLoad, carApi, dateText, dateShort, timeShort } from './CarShared';
import { t as uiText, tr, useLanguage, paginationText, paginationAria } from '../i18n/language';
import { approvalQueue, filterApprovalQueue, isDispatchApprovalLink } from './unifiedApprovalQueue.js';
import { approvalHistoryLabels } from './approvalHistory.js';
import { approvalTripType } from './approvalSummary.js';
import { showPickup, showArrival } from './carTripUtils.js';
import { paginate, PAGE_SIZES } from './pagination.js';
import VehiclePhoto from './VehiclePhoto';
const total=p=>p.members.reduce((n,m)=>n+m.passengers,0);
const columns=[['Route',AltRouteOutlined,undefined],['Schedule',CalendarTodayOutlined,166],['Car / Driver',DirectionsCarOutlined,230],['Requests',DescriptionOutlined,96],['Passengers',PeopleAltOutlined,108],['Status',ScheduleRounded,115],['Actions',null,255]];
const compactButton={minHeight:32,px:1,borderRadius:1.5,whiteSpace:'nowrap','& .MuiButton-startIcon':{mr:.5,ml:0}};
function RouteTimeline({plan,detail=false}){
  const points=plan.route||[], times=plan.plannedStops||[];
  const unique=name=>points.filter(x=>x===name).length===1;
  return <Stack spacing={0} sx={{minWidth:0}}>{points.map((name,i)=>{
    const moment=times.length===points.length?times[i]:null;
    const arrival=moment?.arrivalAt||(i===points.length-1?plan.arrivalAt:null);
    const departure=moment?.departureAt||(i===0?plan.departureAt:null);
    // The approval snapshot contains requesters and counts, not actual passenger identities.
    // Only associate a request to an unambiguous exact location label.
    const pickups=detail&&unique(name)?plan.members.filter(m=>m.pickup===name):[];
    const drops=detail&&unique(name)?plan.members.filter(m=>m.destination===name):[];
    const last=i===points.length-1;
    return <Stack key={i} direction="row" alignItems="stretch" gap={.8}>
      <Box sx={{width:18,flexShrink:0,display:'flex',flexDirection:'column',alignItems:'center',pt:.45}}><Box sx={{width:detail?18:12,height:detail?18:12,borderRadius:'50%',border:'2px solid',borderColor:last?'success.main':'primary.main',bgcolor:detail||i===0||last?(last?'success.main':'primary.main'):'background.paper',color:'white',fontSize:10,fontWeight:700,textAlign:'center',lineHeight:'14px',flexShrink:0}}>{detail?i+1:''}</Box>{!last&&<Box sx={{width:2,flex:1,minHeight:12,bgcolor:'#C4D8E5'}}/>}</Box>
      <Box sx={{minWidth:0,flex:1,pb:last?0:detail?1.3:.65}}><Typography fontWeight={650} variant="body2" sx={{lineHeight:1.4,overflowWrap:'anywhere'}}>{name}</Typography>
        {detail&&<><Stack direction="row" gap={1.5} flexWrap="wrap" sx={{mt:.45}}>{arrival&&<Typography variant="caption"><Box component="span" sx={{color:'text.secondary'}}>{tr('Arrival','Giờ đến')}: </Box>{dateText(arrival)}</Typography>}{departure&&<Typography variant="caption"><Box component="span" sx={{color:'text.secondary'}}>{tr('Departure','Giờ đi')}: </Box>{dateText(departure)}</Typography>}{!arrival&&!departure&&<Typography variant="caption" color="text.secondary">{tr('Not recorded','Chưa có giờ dự kiến')}</Typography>}</Stack>
        {drops.map(m=><Stack key={'d'+m.id} direction="row" gap={.6} alignItems="center" sx={{mt:.5,bgcolor:'#FFF0F1',color:'#A72B39',p:.5,borderRadius:1}}><ArrowDownwardRounded sx={{fontSize:15}}/><Typography variant="caption">{tr('Drop-off request','Trả khách theo yêu cầu')}: {m.requester} ({m.passengers} {uiText('pax')})</Typography></Stack>)}
        {pickups.map(m=><Stack key={'p'+m.id} direction="row" gap={.6} alignItems="center" sx={{mt:.5,bgcolor:'#EAF8F2',color:'#0D805D',p:.5,borderRadius:1}}><ArrowUpwardRounded sx={{fontSize:15}}/><Typography variant="caption">{tr('Pickup request','Đón khách theo yêu cầu')}: {m.requester} ({m.passengers} {uiText('pax')})</Typography></Stack>)}</>}
      </Box>
    </Stack>;
  })}</Stack>;
}
function ScheduleSummary({plan}){
  const start=dateShort(plan.departureAt),end=dateShort(plan.arrivalAt);
  const same=start===end&&start!=='—';
  return <Stack direction="row" alignItems="center" gap={.75}><CalendarTodayOutlined sx={{fontSize:19,color:'primary.main',flexShrink:0}}/><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={650} sx={{whiteSpace:'nowrap'}}>{same||!plan.arrivalAt?start:dateText(plan.departureAt)}</Typography><Typography variant="caption" color="text.secondary" sx={{whiteSpace:'nowrap'}}>{!plan.arrivalAt?timeShort(plan.departureAt):same?`${timeShort(plan.departureAt)} – ${timeShort(plan.arrivalAt)}`:dateText(plan.arrivalAt)}</Typography></Box></Stack>;
}
function VehicleSummary({plan,booking}){
  const [plate,...parts]=String(plan.vehicle||'—').split(' / '),name=parts.join(' / ');
  const photoBooking=booking?.id&&booking?.vehicleId?booking:plan.anchorId?{id:plan.anchorId,vehicleId:plan.vehicleId||true,assignedVehicleName:name}:undefined;
  return <Stack direction="row" alignItems="center" gap={.9}><VehiclePhoto booking={photoBooking} vehicle={photoBooking?undefined:{name}} width={66} height={44}/><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={700} sx={{overflowWrap:'anywhere'}}>{plate}</Typography>{name&&<Typography variant="caption" display="block">{name}</Typography>}<Stack direction="row" alignItems="center" gap={.4}><PersonOutlineRounded sx={{fontSize:15,color:'text.secondary',flexShrink:0}}/><Typography variant="caption" color="text.secondary" sx={{overflowWrap:'anywhere'}}>{plan.driver||'—'}</Typography></Stack></Box></Stack>;
}
function Count({Icon,value}){return <Stack direction="row" alignItems="center" justifyContent="center" gap={.55}><Icon sx={{fontSize:17,color:'primary.main'}}/><Typography variant="body2" fontWeight={650}>{value}</Typography></Stack>;}
function PlanStatus({state}){
  const [Icon,fg,bg]=state==='APPROVED'?[CheckCircleOutlineRounded,'#0D805D','#EAF8F2']:state==='REJECTED'?[HighlightOffRounded,'#B42318','#FFF0F1']:[ScheduleRounded,'#9A5B08','#FFF7E7'];
  return <Chip size="small" icon={<Icon/>} label={stateLabel(state)} sx={{bgcolor:bg,color:fg,height:26,borderRadius:2,'& .MuiChip-icon':{color:'inherit',fontSize:16},'& .MuiChip-label':{px:.7}}}/>;
}
const stateLabel=s=>s==='PENDING'?tr('Pending','Chờ duyệt'):s==='APPROVED'?tr('Approved','Đã duyệt'):tr('Rejected','Từ chối');
export default function DispatchApprovals({demand=null}={}){
  useLanguage();
  const pending=useCarLoad('/car-bookings/dispatch-approvals'), history=useCarLoad('/car-bookings/dispatch-approval-history');
  const [localTab,setLocalTab]=useState(0),[selected,setSelected]=useState(null),[reject,setReject]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const tab=demand?demand.tab:localTab,setTab=demand?demand.setTab:setLocalTab;
  const [search,setSearch]=useState(''),[kind,setKind]=useState('ALL'),[outcome,setOutcome]=useState('ALL'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[page,setPage]=useState(0),[pageSize,setPageSize]=useState(10);
  const lock=useRef(false), completed=useRef(new Set());
  const [params,setParams]=useSearchParams();const linked=demand&&!isDispatchApprovalLink(params)?null:params.get('booking'),linkedSubmission=params.get('submission');
  const rows=tab===0?pending.rows:history.rows;
  const items=demand?filterApprovalQueue(approvalQueue(tab===0?demand.pending:demand.history,rows,tab===1),{search,kind,state:tab===1?outcome:'ALL',from:tab===1?from:'',to:tab===1?to:''}):rows.map(p=>({kind:'dispatch',data:p}));
  const visible=paginate(items,page,pageSize);
  const pendingCount=pending.rows.length+(demand?.pending.length||0),historyCount=history.rows.length+(demand?.history.length||0);
  const tableColumns=demand?[...columns.slice(0,5),['Approval type',null,128],...columns.slice(5)]:columns;
  const typeCell=kind=><Typography variant="caption" fontWeight={650} color={kind==='dispatch'?'primary.main':'warning.dark'}>{kind==='dispatch'?tr('Dispatch plan','Duyệt phương án'):tr('Request approval','Duyệt nhu cầu')}</Typography>;
  useEffect(()=>{if((!linked&&!linkedSubmission)||pending.loading||history.loading)return;
    const matches=p=>(!linked||p.members.some(m=>m.id===linked))&&(!linkedSubmission||p.submissionId===linkedSubmission);
    const p=pending.rows.find(matches)||history.rows.find(matches);
    if(p){setTab(p.state==='PENDING'?0:1);setSelected(p);}else setError(tr('This plan is no longer awaiting approval. It may have been recalled.','Phương án không còn chờ duyệt, có thể đã được thu hồi.'));
    setParams(previous=>{const next=new URLSearchParams(previous);next.delete('booking');next.delete('submission');if(demand)next.delete('view');return next;},{replace:true});
  },[linked,linkedSubmission,pending.loading,history.loading,pending.rows,history.rows,setParams]);
  // The same versioned snapshot and eligibility checks apply to row and popup actions.
  const currentPlan=plan=>pending.rows.find(p=>p.submissionId===plan.submissionId);
  const isStale=plan=>{
    if(plan?.state!=='PENDING')return false;
    const current=currentPlan(plan);
    return !current||Object.keys(current.versions).length!==Object.keys(plan.versions).length||Object.entries(plan.versions).some(([id,version])=>current.versions[id]!==version);
  };
  const stale=isStale(selected);
  const canDecide=plan=>Boolean(plan?.state==='PENDING'&&plan.canReview&&currentPlan(plan)?.canReview&&!isStale(plan)&&!completed.current.has(plan.submissionId));
  const refresh=()=>Promise.all([pending.refresh(),history.refresh(),...(demand?[demand.refresh()]:[])]);
  const close=()=>{if(!lock.current){setSelected(null);setReject(false);setReason('');setError('');}};
  const open=(p,rejecting=false)=>{if(lock.current)return;setSelected(p);setReject(rejecting);setReason('');setError('');};
  async function decide(approved,selected){
    if(lock.current||!canDecide(selected)||(!approved&&(!reason.trim()||reason.trim().length>500)))return;
    lock.current=true;setBusy(true);setError('');setSuccess('');
    try {
      await carApi.patch(decisionPath(selected),{approved,reason:approved?'':reason.trim(),versions:selected.versions});
      completed.current.add(selected.submissionId);
      setSelected(null);setReject(false);setReason('');setSuccess(isJoinPlan(selected)?(approved?tr('Merge approved.','Đã duyệt ghép chuyến.'):tr('Merge rejected. Original schedules retained.','Đã từ chối ghép. Giữ nguyên lịch cũ.')):approved?tr('Trip approved.','Đã duyệt chuyến.'):tr('Trip rejected.','Đã từ chối phương án.'));
    }catch(e){setError(e.message);}
    finally{try{await refresh();}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
  }
  const decisionButtons=(plan,inDialog=false)=><Stack direction="row" gap={.55} alignItems="center" justifyContent="flex-end">
    <Button size="small" variant="contained" color="success" sx={compactButton} disabled={busy||!canDecide(plan)} startIcon={<CheckCircleOutlineRounded fontSize="small"/>} onClick={()=>isJoinPlan(plan)&&!inDialog?open(plan):decide(true,plan)}>{uiText('Approve')}</Button>
    <Button size="small" variant="outlined" color="error" sx={compactButton} disabled={busy||!canDecide(plan)} startIcon={<HighlightOffRounded fontSize="small"/>} onClick={()=>open(plan,true)}>{uiText('Reject')}</Button>
  </Stack>;
  return <Box className="desktop-workspace"><CarTitle title={uiText('Manager Approvals')} subtitle={demand?tr('Review requests and dispatch plans in one place.','Duyệt nhu cầu và phương án trong cùng danh sách.'):tr('Review dispatch plans by trip, not by individual request.','Duyệt phương án theo chuyến xe, không duyệt từng yêu cầu.')} action={<ReloadButton loading={pending.refreshing||history.refreshing||demand?.refreshing} onClick={refresh}/>}/>
    <Message error={(selected?pending.error||history.error:error||pending.error||history.error)||demand?.error} success={success}/>
    <Tabs value={tab} onChange={(_,v)=>{setTab(v);setSelected(null);setPage(0);}}><Tab icon={<ScheduleRounded fontSize="small"/>} iconPosition="start" label={`${uiText('Pending')} (${pendingCount})`}/><Tab icon={<HistoryRounded fontSize="small"/>} iconPosition="start" label={`${uiText('Approval history')} (${historyCount})`}/></Tabs>
    {demand&&<Stack direction="row" gap={1} flexWrap="wrap" sx={{py:1,px:1}}>
      <TextField size="small" value={search} placeholder={tr('Search route, requester, vehicle…','Tìm hành trình, người đặt, xe…')} onChange={e=>{setSearch(e.target.value);setPage(0);}} sx={{minWidth:260}}/>
      <TextField select size="small" value={kind} onChange={e=>{setKind(e.target.value);setPage(0);}} sx={{minWidth:155}} label={tr('Approval type','Loại phê duyệt')}><MenuItem value="ALL">{tr('All types','Tất cả loại duyệt')}</MenuItem><MenuItem value="request">{tr('Request approval','Duyệt nhu cầu')}</MenuItem><MenuItem value="dispatch">{tr('Dispatch plan','Duyệt phương án')}</MenuItem></TextField>
      {tab===1&&<><TextField select size="small" label={uiText('Status')} value={outcome} onChange={e=>{setOutcome(e.target.value);setPage(0);}} sx={{minWidth:150}}><MenuItem value="ALL">{uiText('All statuses')}</MenuItem>{Object.entries(approvalHistoryLabels).map(([key,label])=><MenuItem key={key} value={key}>{uiText(label)}</MenuItem>)}</TextField><TextField type="date" size="small" label={tr('From','Từ ngày')} InputLabelProps={{shrink:true}} value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}}/><TextField type="date" size="small" label={tr('To','Đến ngày')} InputLabelProps={{shrink:true}} value={to} onChange={e=>{setTo(e.target.value);setPage(0);}}/></>}
    </Stack>}
    <CarPanel content={false} sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}><TableContainer className="desktop-data-body" sx={{overflowX:'auto'}}><Table stickyHeader size="small" sx={{minWidth:demand?(tab===0?1480:1280):tab===0?1260:1080,tableLayout:'fixed','& .MuiTableCell-root':{px:1,py:1,verticalAlign:'middle'}}}><TableHead><TableRow><TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>{tableColumns.map(([label,Icon,width])=><TableCell key={label} className={label==='Status'?"table-status-column":undefined} align={['Requests','Passengers','Status'].includes(label)?'center':'left'} sx={{width:label==='Actions'&&tab===1?(demand?150:80):label==='Actions'&&demand?305:width}}><Stack direction="row" alignItems="center" justifyContent={['Requests','Passengers','Status'].includes(label)?'center':'flex-start'} gap={.5}>{Icon&&<Icon sx={{fontSize:16,flexShrink:0,color:'primary.main'}}/>}{label==='Approval type'?tr('Approval type','Loại phê duyệt'):uiText(label)}</Stack></TableCell>)}</TableRow></TableHead><TableBody>
      {visible.rows.map((item,index)=>{
        if(item.kind==='request'){
          const b=item.data, route=[b.pickupLocation,...(b.waypoints||[]).map(s=>s.name),b.destination].filter(Boolean);
          const vehicle=b.assignedVehiclePlate?[b.assignedVehiclePlate,b.assignedVehicleName].filter(Boolean).join(' / '):null;
          return <TableRow key={item.key} hover><TableCell className="table-row-number" align="center">{visible.page*pageSize+index+1}</TableCell><TableCell onClick={()=>demand.view(b)} sx={{cursor:'pointer'}}><RouteTimeline plan={{route,members:[]}}/><Typography variant="caption" color="text.secondary" sx={{display:'block',mt:.4}}>{b.requesterName||b.requesterEmail||'—'} · {uiText(approvalTripType(b))}{b.purpose?` · ${b.purpose}`:''}</Typography></TableCell><TableCell><ScheduleSummary plan={{departureAt:showPickup(b),arrivalAt:showArrival(b)}}/></TableCell><TableCell>{vehicle?<VehicleSummary plan={{vehicle,driver:b.assignedDriverName}} booking={b}/>:<Typography variant="caption" color="text.secondary">{tr('Not assigned','Chưa phân xe')}</Typography>}</TableCell><TableCell><Count Icon={DescriptionOutlined} value={1}/></TableCell><TableCell><Count Icon={PeopleAltOutlined} value={b.passengers||0}/></TableCell><TableCell>{typeCell('request')}</TableCell><TableCell className="table-status-column" align="center">{['PENDING','APPROVED','REJECTED'].includes(item.state)?<PlanStatus state={item.state}/>:<Chip size="small" label={uiText(approvalHistoryLabels[item.state]||'No recorded approval')}/>}</TableCell><TableCell><Stack direction="row" gap={.6} alignItems="center" justifyContent="flex-end"><Tooltip title={tr('View details','Xem chi tiết')}><IconButton aria-label={tr('View details','Xem chi tiết')} size="small" color="primary" sx={{border:1,borderColor:'divider',borderRadius:1.5,width:34,height:32,flexShrink:0}} onClick={()=>demand.view(b)}><VisibilityOutlined fontSize="small"/></IconButton></Tooltip>{demand.actions(b)}</Stack></TableCell></TableRow>;
        }
        const p=item.data;return <TableRow key={p.submissionId} hover><TableCell className="table-row-number" align="center">{visible.page*pageSize+index+1}</TableCell><TableCell onClick={()=>open(p)} sx={{cursor:"pointer"}}><RouteTimeline plan={p}/></TableCell><TableCell><ScheduleSummary plan={p}/></TableCell><TableCell><VehicleSummary plan={p}/></TableCell><TableCell><Count Icon={DescriptionOutlined} value={p.members.length}/></TableCell><TableCell><Count Icon={PeopleAltOutlined} value={total(p)}/></TableCell>{demand&&<TableCell>{typeCell('dispatch')}</TableCell>}<TableCell className="table-status-column" align="center">{isJoinPlan(p)&&<Typography variant="caption" display="block">{tr('Merge','Ghép chuyến')}</Typography>}<PlanStatus state={p.state}/></TableCell><TableCell><Stack direction="row" gap={.6} alignItems="center" justifyContent="flex-end"><Tooltip title={tr('View details','Xem chi tiết')}><IconButton aria-label={tr('View details','Xem chi tiết')} size="small" color="primary" sx={{border:1,borderColor:'divider',borderRadius:1.5,width:34,height:32,flexShrink:0}} onClick={()=>open(p)}><VisibilityOutlined fontSize="small"/></IconButton></Tooltip>{p.state==='PENDING'&&p.canReview&&decisionButtons(p)}</Stack></TableCell></TableRow>;
      })}
      {!visible.rows.length&&<TableRow><TableCell colSpan={demand?9:8} align="center">{((tab===0?pending.loading:history.loading)||demand?.loading)?uiText('Loading...'):uiText(tab===0?'No approvals waiting':'No previous decisions')}</TableCell></TableRow>}
    </TableBody></Table></TableContainer><TablePagination component="div" count={visible.count} page={visible.page} rowsPerPage={pageSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setPage(v)} onRowsPerPageChange={e=>{setPageSize(Number(e.target.value));setPage(0);}} labelRowsPerPage={uiText('Rows per page')} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} showFirstButton showLastButton disabled={(tab===0?pending.loading:history.loading)||demand?.loading}/></CarPanel>
    <Dialog fullWidth maxWidth="lg" open={Boolean(selected)} onClose={close} PaperProps={{sx:{width:'94vw',maxHeight:'90vh',borderRadius:2}}}><DialogTitle sx={{display:'flex',alignItems:'center',gap:1}}><AltRouteOutlined color="primary"/><Box sx={{flex:1}}>{tr('Dispatch plan details','Chi tiết phương án điều xe')}</Box>{selected&&<PlanStatus state={selected.state}/>}<IconButton size="small" aria-label={tr('Close','Đóng')} disabled={busy} onClick={close}><CloseRounded/></IconButton></DialogTitle>{selected&&<DialogContent dividers><Stack spacing={1.5}>
      {isJoinPlan(selected)&&selected.state==='PENDING'&&<Alert severity="info">
        <Typography fontWeight={700}>{tr('Added requests','Yêu cầu ghép thêm')} · {selected.members.filter(m=>m.joining).map(m=>m.requester).join(', ')}</Typography>
        <b>{tr('Merge proposal','Đề xuất ghép chuyến')}</b> · {joinReasonText(selected.reason,tr)} {tr('Rejecting keeps all original schedules.','Từ chối sẽ giữ nguyên lịch cũ.')}
      </Alert>}
      {error&&<Alert severity="error">{error}</Alert>}{stale&&<Alert severity="warning">{tr('Plan changed. Close and reopen to review the latest version.','Phương án đã thay đổi. Đóng và mở lại để xem bản mới.')}</Alert>}
      <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',md:'minmax(0,1.35fr) minmax(0,1fr)'},gap:1.5}}><Box sx={{border:1,borderColor:'divider',borderRadius:1.5,p:1.5}}><Stack direction="row" alignItems="center" gap={.7} sx={{mb:1.5}}><AltRouteOutlined color="primary" fontSize="small"/><Typography variant="subtitle2" fontWeight={700}>{tr('Planned stop schedule','Lịch dự kiến từng điểm')} ({selected.route.length})</Typography></Stack><RouteTimeline plan={selected} detail/></Box>
      <Stack spacing={1.25}><Box sx={{border:1,borderColor:'divider',borderRadius:1.5,p:1.5}}><Typography variant="subtitle2" fontWeight={700} sx={{mb:1}}>{uiText('Car / Driver')}</Typography><VehicleSummary plan={selected}/><Box sx={{mt:1.25}}><ScheduleSummary plan={selected}/></Box><Stack direction="row" gap={2} sx={{mt:1.5}}><Stack direction="row" gap={.5} alignItems="center"><Count Icon={DescriptionOutlined} value={selected.members.length}/><Typography variant="caption">{uiText('Requests')}</Typography></Stack><Stack direction="row" gap={.5} alignItems="center"><Count Icon={PeopleAltOutlined} value={total(selected)}/><Typography variant="caption">{uiText('Passengers')}</Typography></Stack></Stack></Box>
      {selected.returnArrangements?.length>0&&<Box sx={{border:1,borderColor:'divider',borderRadius:1.5,p:1.5}}><Typography variant="subtitle2" fontWeight={700} sx={{mb:1}}>{tr('Return arrangements','Phương án chiều về')}</Typography>{selected.returnArrangements.map(r=><Box key={r.requestId} sx={{mb:.75}}><Typography variant="body2" fontWeight={650}>{r.requester} · {r.pickup} → {r.destination}</Typography><Typography variant="caption" display="block">{r.vehicle} · {r.driver}</Typography><Typography variant="caption" color="text.secondary">{r.pickupAt&&r.arrivalAt?`${dateText(r.pickupAt)} – ${dateText(r.arrivalAt)}`:tr('Preferred only — return time not confirmed','Phương tiện dự kiến — chưa xác nhận giờ về')}</Typography></Box>)}</Box>}<Box sx={{border:1,borderColor:'divider',borderRadius:1.5,p:1.5}}><Typography variant="subtitle2" fontWeight={700} sx={{mb:1}}>{tr('Selected requests','Các yêu cầu đã chọn')}</Typography>{selected.members.map((m,index)=><Box key={m.id} sx={{py:.85,borderBottom:index===selected.members.length-1?0:1,borderColor:'divider'}}><Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}><Typography variant="body2" fontWeight={700}>{m.requester}</Typography><Count Icon={PeopleAltOutlined} value={m.passengers}/></Stack><Typography variant="caption" display="block" sx={{mt:.3}}>{m.pickup} → {m.destination}</Typography><Typography variant="caption" color="text.secondary" display="block" sx={{mt:.3,overflowWrap:'anywhere'}}>{uiText('Purpose')}: {m.purpose||'—'}</Typography></Box>)}</Box></Stack></Box>
      {selected.state!=='PENDING'&&<Typography variant="body2">{stateLabel(selected.state)} · {selected.reviewer} · {dateText(selected.reviewedAt)}{selected.reason?` — ${selected.reason}`:''}</Typography>}
      {selected.state==='PENDING'&&!selected.canReview&&<Alert severity="info">{tr('Another eligible manager must review this trip.','Cần quản lý khác đủ quyền duyệt chuyến này.')}</Alert>}
      {reject&&<TextField autoFocus required multiline minRows={2} label={uiText('Rejection reason')} value={reason} onChange={e=>setReason(e.target.value)} inputProps={{maxLength:500}} disabled={busy}/>}
      </Stack></DialogContent>}<DialogActions><Button disabled={busy} onClick={close}>{uiText('Close')}</Button>{selected?.state==='PENDING'&&selected.canReview&&!stale&&(reject?<><Button disabled={busy} onClick={()=>{setReject(false);setReason('');}}>{uiText('Cancel')}</Button><Button variant="contained" color="error" disabled={busy||!canDecide(selected)||!reason.trim()||reason.trim().length>500} onClick={()=>decide(false,selected)}>{uiText('Reject')}</Button></>:decisionButtons(selected,true))}</DialogActions></Dialog>
  </Box>;
}
