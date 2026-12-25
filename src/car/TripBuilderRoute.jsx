import {Box,Button,Checkbox,Chip,FormControlLabel,IconButton,Stack,Tooltip,Typography} from '@mui/material';
import {AltRouteOutlined,ArrowDownward,ArrowUpward,FlagOutlined,LocationOnOutlined,PeopleAltOutlined,ScheduleRounded,SortOutlined,InfoOutlined} from '@mui/icons-material';
import {tr,useLanguage} from '../i18n/language';
import {routePassengerPreview} from './carTripUtils';
import CompanyDateField from '../components/CompanyDateField.jsx';
import {LocationDisplay} from './RouteDisplay';

// Planning preview only: counts reflect the proposed order, not confirmed actual travel.
export default function TripBuilderRoute({members,plan,routeKeys,editable,busy,suggestedRoute,onSort,onMove,reviewed,onReview,departureAt,arrivalAt,plannedStops=[],stopErrors={},onEditTime,lockEndpoints=false}){
  useLanguage();
  const preview=routePassengerPreview(members,routeKeys);
  const stops=preview?.stops||routeKeys.map(key=>plan.find(s=>s.key===key)||{key,name:key});
  const pax=tr('pax','khách');
  const movement=(party,dropoff)=> <Stack key={`${dropoff?'out':'in'}-${party.id}`} direction="row" alignItems="flex-start" gap={.65} sx={{px:.75,py:.45,borderRadius:1,bgcolor:dropoff?'#FDEFF0':'#EAF7F0',color:dropoff?'#A72B39':'#176C4C',minWidth:0}}>
    {dropoff?<ArrowDownward sx={{fontSize:16,flexShrink:0,mt:.1}}/>:<ArrowUpward sx={{fontSize:16,flexShrink:0,mt:.1}}/>}
    <Typography variant="caption" sx={{fontWeight:600,overflowWrap:'anywhere',lineHeight:1.5}}>{dropoff?tr('Drop off','Trả'):tr('Pickup','Đón')}: {party.names.length?party.names.join(', '):`${tr('Request','Yêu cầu')} ${party.requester}`} ({party.count} {pax})</Typography>
  </Stack>;
  return <Box sx={{border:'1px solid',borderColor:'divider',borderRadius:2,overflow:'hidden',minWidth:0}}>
    <Stack direction="row" gap={.75} alignItems="center" flexWrap="wrap" sx={{px:1.25,py:1,bgcolor:'#EAF3F9'}}>
      <AltRouteOutlined color="primary" fontSize="small"/><Typography variant="subtitle2" fontWeight={750} sx={{flex:1}}>{tr('Proposed itinerary','Lộ trình dự kiến')} ({stops.length} {tr('stops','điểm dừng')})</Typography>
      {editable&&suggestedRoute&&<Button size="small" startIcon={<SortOutlined/>} disabled={busy} onClick={onSort}>{tr('Sort by location order','Sắp xếp địa điểm')}</Button>}<Tooltip title={tr('Times are suggested from requests, not travel estimates. Adjust each stop; reordering resets stop edits.','Giờ gợi ý từ yêu cầu, không phải thời gian tính theo quãng đường. Điều chỉnh từng điểm; đổi thứ tự sẽ đặt lại giờ đã sửa.')} enterTouchDelay={0}><IconButton size="small" aria-label={tr('Schedule information','Thông tin lịch trình')} sx={{p:.35}}><InfoOutlined fontSize="small"/></IconButton></Tooltip>
    </Stack>
    <Stack spacing={0} sx={{p:1}}>
      {stops.map((s,i)=>{const first=i===0,last=i===stops.length-1;const moment=plannedStops.find(m=>m.key===s.key);const tone=last?'#19734E':'#2E5B7A';return <Stack key={s.key} direction="row" alignItems="stretch" gap={.85}>
        <Stack alignItems="center" sx={{width:26,flexShrink:0,pt:.75}}><Box sx={{width:26,height:26,borderRadius:'50%',bgcolor:tone,color:'white',fontWeight:700,fontSize:12,display:'grid',placeItems:'center'}}>{i+1}</Box>{!last&&<Box sx={{flex:1,width:2,minHeight:12,bgcolor:'#C9DCE8',my:.35}}/>}</Stack>
        <Box sx={{flex:1,minWidth:0,borderBottom:last?0:1,borderColor:'divider',pb:1,pt:.65}}>
          <Stack direction="row" alignItems="flex-start" gap={.6}>
            {last?<FlagOutlined sx={{fontSize:17,color:tone,mt:.15}}/>:<LocationOnOutlined sx={{fontSize:17,color:tone,mt:.15}}/>}
            <Box sx={{flex:1,minWidth:0}}><LocationDisplay value={s.name} compact/><Typography variant="caption" color="text.secondary">{first?tr('Starting point','Điểm xuất phát'):last?tr('Final stop','Điểm đến cuối'):tr('Intermediate stop','Điểm trung gian')}</Typography></Box>
            {editable&&<Stack direction="row" gap={0}><Tooltip title={tr('Move up','Di chuyển lên')}><span><IconButton size="small" aria-label={tr('Move up','Di chuyển lên')} disabled={busy||first} onClick={()=>onMove(i,-1)}><ArrowUpward sx={{fontSize:16}}/></IconButton></span></Tooltip><Tooltip title={tr('Move down','Di chuyển xuống')}><span><IconButton size="small" aria-label={tr('Move down','Di chuyển xuống')} disabled={busy||last} onClick={()=>onMove(i,1)}><ArrowDownward sx={{fontSize:16}}/></IconButton></span></Tooltip></Stack>}
          </Stack>
          <Stack direction={{xs:'column',sm:'row'}} gap={1} sx={{mt:1}}>
            {[["arrivalAt",!first,tr('Arrival','Giờ đến')],["departureAt",!last,tr('Departure','Giờ đi')]].filter(([,show])=>show).map(([field,,label])=>{const err=stopErrors[s.key+':'+field];return <CompanyDateField key={field} type="datetime-local" size="small" fullWidth required label={label} value={moment?.[field]||''} inputProps={{step:1}} disabled={busy||lockEndpoints&&(first||last)} error={Boolean(err)} helperText={err==='required'?tr('Enter date and time','Nhập ngày giờ'):err==='order'?tr('Check stop time order','Kiểm tra thứ tự thời gian'):undefined} onChange={e=>onEditTime?.(s.key,field,e.target.value)} InputLabelProps={{shrink:true}}/>;})}
          </Stack>
          {preview&&<Stack direction={{xs:'column',sm:'row'}} alignItems={{xs:'flex-start',sm:'center'}} gap={.75} sx={{mt:.6}}><Stack spacing={.4} sx={{flex:1,minWidth:0,width:'100%'}}>{s.dropoffs.map(p=>movement(p,true))}{s.pickups.map(p=>movement(p,false))}{!s.pickups.length&&!s.dropoffs.length&&<Typography variant="caption" color="text.secondary">{tr('Waypoint · no passenger change','Điểm qua · không thay đổi số khách')}</Typography>}</Stack><Chip size="small" variant="outlined" icon={<PeopleAltOutlined/>} label={`${s.onboard} ${pax} ${tr('on board','trên xe')}`} sx={{flexShrink:0,fontSize:11,alignSelf:'center'}}/></Stack>}
        </Box>
      </Stack>})}
    </Stack>
    {preview&&<Stack direction="row" gap={1} flexWrap="wrap" sx={{mx:1,mb:1,p:.8,bgcolor:'#F3F7FA',borderRadius:1}}><Typography variant="caption" fontWeight={650}>{tr('Total passengers','Tổng khách')}: {preview.total}</Typography><Typography variant="caption" color="text.secondary">{tr('Peak on board (preview)','Tối đa trên xe (dự kiến)')}: {preview.peak}</Typography></Stack>}
    {editable&&<Box sx={{borderTop:1,borderColor:'divider',px:1,py:.25}}><FormControlLabel control={<Checkbox checked={reviewed} disabled={busy} onChange={e=>onReview(e.target.checked)}/>} label={tr('Confirm trip schedule','Xác nhận thời gian chuyến đi')}/></Box>}
  </Box>;
}
