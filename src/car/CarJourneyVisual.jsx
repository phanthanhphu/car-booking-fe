import { t as uiText, useLanguage } from '../i18n/language';
import { Box, Stack, Typography } from '@mui/material';
import { MyLocationOutlined, LocationOnOutlined, DirectionsCarOutlined } from '@mui/icons-material';
// Local vector illustration: no external image requests, no map/geocoding claims.
export function JourneyIllustration(){
  useLanguage();
return <Box component="svg" viewBox="0 0 320 150" aria-hidden="true" sx={{width:'100%',maxWidth:260,height:'auto',flexShrink:0}}>
  <rect x="12" y="12" width="296" height="126" rx="8" fill="#e0edfa"/>
  <circle cx="249" cy="40" r="23" fill="#c7dff6"/><path d="M13 111 Q65 65 105 94 T185 81 T308 98 V138 H13Z" fill="#c7e5df"/>
  <path d="M30 118 C105 118 95 62 154 62 S220 105 286 65" stroke="#fff" strokeWidth="23" fill="none" strokeLinecap="round"/><path d="M30 118 C105 118 95 62 154 62 S220 105 286 65" stroke="#a3b8d2" strokeWidth="2" strokeDasharray="7 6" fill="none"/>
  <g transform="translate(47 55)"><path d="M0 0a12 12 0 1 1 24 0c0 8-12 22-12 22S0 8 0 0" fill="#2875c9"/><circle cx="12" r="4.5" fill="white"/></g>
  <g transform="translate(255 15)"><path d="M0 0a12 12 0 1 1 24 0c0 8-12 22-12 22S0 8 0 0" fill="#0f9875"/><circle cx="12" r="4.5" fill="white"/></g>
  <g transform="translate(113 55)"><ellipse cx="47" cy="56" rx="49" ry="6" fill="#a3b8d2" opacity=".55"/><path d="M5 26 16 7Q18 3 24 3H65Q71 3 75 9L85 26 94 30V46Q94 50 88 50H5Q0 50 0 45V33Q0 28 5 26Z" fill="#286bb6"/><path d="M22 9H39V25H13ZM45 9H64Q68 9 71 15L77 25H45Z" fill="#d7efff"/><rect x="5" y="33" width="9" height="6" rx="2" fill="#fbe2a1"/><rect x="82" y="33" width="9" height="6" rx="2" fill="#fbe2a1"/><circle cx="20" cy="49" r="10" fill="#233d57"/><circle cx="74" cy="49" r="10" fill="#233d57"/><circle cx="20" cy="49" r="4" fill="#d2e4f5"/><circle cx="74" cy="49" r="4" fill="#d2e4f5"/></g>
</Box>}
export function JourneyBanner({title,description,action}){
  useLanguage();
return <Stack direction={{xs:'column',sm:'row'}} alignItems="center" justifyContent="space-between" gap={2} sx={{p:{xs:2,sm:2.5},borderRadius:'4px',bgcolor:'#edf5fd',color:'#1E3A52',border:'1px solid #dce9f7',mb:2}}><Box sx={{flex:1}}><Stack direction="row" spacing={1} alignItems="center"><DirectionsCarOutlined/><Typography variant="h6" fontWeight={650}>{uiText(title)}</Typography></Stack><Typography variant="body2" sx={{mt:.7,color:'#466584'}}>{uiText(description)}</Typography>{action&&<Box sx={{mt:1.5}}>{action}</Box>}</Box><JourneyIllustration/></Stack>}
export function JourneyRoute({pickup,destination}){
  useLanguage();
return <Stack spacing={.6} sx={{p:1.5,borderRadius:'4px',bgcolor:'action.hover',border:'1px solid',borderColor:'divider'}}><Stack direction="row" alignItems="center" gap={1.2}><MyLocationOutlined color="primary"/><Box sx={{minWidth:0}}><Typography variant="caption" color="text.secondary">{uiText("PICKUP")}</Typography><Typography variant="body2" fontWeight={700} sx={{overflowWrap:'anywhere'}}>{pickup||'Choose a pickup location'}</Typography></Box></Stack><Box sx={{height:18,borderLeft:'2px dashed',borderColor:'primary.main',ml:1.4}}/><Stack direction="row" alignItems="center" gap={1.2}><LocationOnOutlined color="success"/><Box sx={{minWidth:0}}><Typography variant="caption" color="text.secondary">{uiText("DESTINATION")}</Typography><Typography variant="body2" fontWeight={700} sx={{overflowWrap:'anywhere'}}>{destination||'Choose a destination'}</Typography></Box></Stack></Stack>}
