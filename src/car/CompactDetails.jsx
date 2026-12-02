import { t as uiText, useLanguage } from '../i18n/language';
import { Avatar, Box, Chip, Stack, Typography } from '@mui/material';
import { MyLocationOutlined, LocationOnOutlined, ArrowForwardOutlined, PeopleAltOutlined } from '@mui/icons-material';
export function CompactRoute({pickup,destination,status}) {
  useLanguage();

 return <Stack direction="row" alignItems="center" gap={1} sx={{minWidth:0,py:1,mb:1,borderBottom:'1px solid',borderColor:'divider'}}><MyLocationOutlined color="primary" fontSize="small"/><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'anywhere',minWidth:0}}>{pickup||'—'}</Typography><ArrowForwardOutlined fontSize="small" color="action"/><LocationOnOutlined color="success" fontSize="small"/><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'anywhere',minWidth:0}}>{destination||'—'}</Typography><Box sx={{flex:1}}/>{status}</Stack>;
}
export function RequestSummary({booking,children}) {
  useLanguage();
  const name=booking.requesterName||'—';
  const initials=String(name).trim().split(/\s+/).filter(Boolean).slice(-2).map(x=>x[0].toUpperCase()).join('');
  return <Box sx={{bgcolor:'#F5F8FA',border:'1px solid',borderColor:'divider',borderRadius:'4px',p:1,minWidth:0}}><CompactRoute pickup={booking.pickupLocation} destination={booking.destination}/><Stack direction="row" alignItems="center" gap={1}><Avatar sx={{width:32,height:32,bgcolor:'#E0EAF2',color:'#2E5B7A',fontSize:12}}>{initials}</Avatar><Box sx={{flex:1,minWidth:0}}><Typography variant="body2" fontWeight={650} sx={{overflowWrap:'anywhere'}}>{name}</Typography>{children}</Box>{booking.passengers!=null&&<Chip size="small" icon={<PeopleAltOutlined/>} label={`${booking.passengers} ${uiText('pax')}`}/>}</Stack></Box>;
}
export function DetailGrid({fields,columns=2}) {
  useLanguage();

 const visible=fields.filter(([,v])=>v!==null&&v!==undefined&&v!==''&&v!=='—'&&v!=='-');
 return <Box className="compact-detail-grid" style={{gridTemplateColumns:`repeat(${columns}, minmax(0,1fr))`}}>{visible.map(([label,value,wide])=><Box key={label} sx={{minWidth:0,gridColumn:wide?'1 / -1':undefined}}><Typography component="div" variant="caption" color="text.secondary">{uiText(label)}</Typography><Typography component="div" variant="body2" fontWeight={500} sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{value}</Typography></Box>)}</Box>;
}
