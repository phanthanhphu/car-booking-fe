import { Box, Stack, Typography } from '@mui/material';
import { MyLocationOutlined, LocationOnOutlined, ArrowDownward, ArrowForwardOutlined } from '@mui/icons-material';
import { splitLocation } from './locationDisplay.js';
export function LocationDisplay({value,compact=false}) {
  const {name,address}=splitLocation(value);
  return <Box component="span" sx={{display:'block',minWidth:0,overflowWrap:'break-word',textAlign:'left'}}>
    <Typography component="span" sx={{display:'block',fontSize:compact?'.78rem':'.875rem',fontWeight:650,lineHeight:1.3}}>{name}</Typography>
    {address&&<Typography component="span" sx={{display:'block',fontSize:compact?'.69rem':'.75rem',fontWeight:400,lineHeight:1.35,color:'text.secondary',mt:.15}}>{address}</Typography>}
  </Box>;
}
// Dense table cells: separate names and addresses without stacking two full locations.
// Keep the complete address available via the native title and the details dialog.
export function TableRoute({pickup,destination}) {
  const point=(value,Icon,color)=>{
    const {name,address}=splitLocation(value);
    return <Box component="span" sx={{display:'grid',gridTemplateColumns:'14px minmax(0,1fr)',columnGap:.55,alignItems:'start',minWidth:0}}>
      <Icon sx={{fontSize:14,color,mt:.18}}/>
      <Box component="span" sx={{display:'block',minWidth:0}} title={address?`${name} — ${address}`:name}>
        <Typography component="span" sx={{display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:2,overflow:'hidden',overflowWrap:'break-word',fontWeight:650,fontSize:'.8125rem',lineHeight:1.3,color:'text.primary'}}>{name}</Typography>
        {address&&<Typography component="span" sx={{display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:2,overflow:'hidden',overflowWrap:'break-word',fontWeight:400,fontSize:'.72rem',lineHeight:1.35,color:'text.secondary',mt:.15}}>{address}</Typography>}
      </Box>
    </Box>;
  };
  return <Box component="span" sx={{display:'grid',gridTemplateColumns:'minmax(0,1fr) 16px minmax(0,1fr)',gap:.5,alignItems:'start',width:'100%',minWidth:0,textAlign:'left'}}>
    {point(pickup,MyLocationOutlined,'primary.main')}
    <ArrowForwardOutlined sx={{fontSize:15,color:'text.secondary',mt:.1,justifySelf:'center'}}/>
    {point(destination,LocationOnOutlined,'success.main')}
  </Box>;
}
export function RouteStops({stops, label}) {
  if (!stops?.length) return null;
  return <Box sx={{display:'flex',alignItems:'baseline',gap:.6,mt:.45,mb:.35,minWidth:0}}>
    <Typography component="span" sx={{fontSize:'.75rem',color:'text.secondary',flexShrink:0}}>{label}:</Typography>
    <Box component="ol" sx={{display:'flex',flexWrap:'wrap',gap:.5,listStyle:'none',p:0,m:0,minWidth:0}}>
      {stops.map((stop,i)=>{
        const {name,address}=splitLocation(stop);
        const full=address?name+' — '+address:name;
        return <Box component="li" key={i} title={full} aria-label={full}
          sx={{display:'flex',alignItems:'baseline',gap:.5,maxWidth:'100%',px:.65,py:.15,
            bgcolor:'action.hover',borderRadius:'4px',fontSize:'.75rem',lineHeight:1.45}}>
          <Box component="span" sx={{color:'primary.main',fontWeight:700}}>{i+1}.</Box>
          <Box component="span" sx={{minWidth:0,overflowWrap:'anywhere'}}>{name}</Box>
        </Box>;
      })}
    </Box>
  </Box>;
}
export function TableRouteMeta({leg,purpose}) {
  const value=[leg,purpose].filter(Boolean).join(' · ');
  return value?<Typography component="div" title={value} sx={{fontSize:'.72rem',fontWeight:400,color:'text.secondary',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',mt:.35,lineHeight:1.3}}>{value}</Typography>:null;
}
export default function RouteDisplay({pickup,destination,compact=false,horizontal=false}) {
  const icon={fontSize:16,flexShrink:0,mt:.2};
  return <Stack component="span" direction={horizontal?{xs:'column',sm:'row'}:'column'} gap={.4} sx={{minWidth:0,textAlign:'left',width:'100%'}}>
    <Stack component="span" direction="row" alignItems="flex-start" gap={.65} sx={{flex:1,minWidth:0}}><MyLocationOutlined sx={{...icon,color:'primary.main'}}/><LocationDisplay value={pickup} compact={compact}/></Stack>
    {horizontal?<><ArrowForwardOutlined sx={{fontSize:16,color:'text.secondary',display:{xs:'none',sm:'block'},alignSelf:'center',flexShrink:0}}/><ArrowDownward sx={{fontSize:14,color:'text.secondary',display:{xs:'block',sm:'none'},ml:.15}}/></>:<ArrowDownward sx={{fontSize:14,color:'text.secondary',ml:.15,my:-.25}}/>}
    <Stack component="span" direction="row" alignItems="flex-start" gap={.65} sx={{flex:1,minWidth:0}}><LocationOnOutlined sx={{...icon,color:'success.main'}}/><LocationDisplay value={destination} compact={compact}/></Stack>
  </Stack>;
}
