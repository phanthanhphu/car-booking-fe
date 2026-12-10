import { Box, Stack, Typography } from '@mui/material';
import { MyLocationOutlined, LocationOnOutlined, ArrowDownward, ArrowForwardOutlined } from '@mui/icons-material';
import { splitLocation } from './locationDisplay.js';
export function LocationDisplay({value,compact=false}) {
  const {name,address}=splitLocation(value);
  return <Box component="span" sx={{display:'block',minWidth:0,overflowWrap:'anywhere',textAlign:'left'}}>
    <Typography component="span" sx={{display:'block',fontSize:compact?'.78rem':'.875rem',fontWeight:650,lineHeight:1.3}}>{name}</Typography>
    {address&&<Typography component="span" sx={{display:'block',fontSize:compact?'.69rem':'.75rem',fontWeight:400,lineHeight:1.35,color:'text.secondary',mt:.15}}>{address}</Typography>}
  </Box>;
}
export default function RouteDisplay({pickup,destination,compact=false,horizontal=false}) {
  const icon={fontSize:16,flexShrink:0,mt:.2};
  return <Stack component="span" direction={horizontal?{xs:'column',sm:'row'}:'column'} gap={.4} sx={{minWidth:0,textAlign:'left',width:'100%'}}>
    <Stack component="span" direction="row" alignItems="flex-start" gap={.65} sx={{flex:1,minWidth:0}}><MyLocationOutlined sx={{...icon,color:'primary.main'}}/><LocationDisplay value={pickup} compact={compact}/></Stack>
    {horizontal?<><ArrowForwardOutlined sx={{fontSize:16,color:'text.secondary',display:{xs:'none',sm:'block'},alignSelf:'center',flexShrink:0}}/><ArrowDownward sx={{fontSize:14,color:'text.secondary',display:{xs:'block',sm:'none'},ml:.15}}/></>:<ArrowDownward sx={{fontSize:14,color:'text.secondary',ml:.15,my:-.25}}/>}
    <Stack component="span" direction="row" alignItems="flex-start" gap={.65} sx={{flex:1,minWidth:0}}><LocationOnOutlined sx={{...icon,color:'success.main'}}/><LocationDisplay value={destination} compact={compact}/></Stack>
  </Stack>;
}
