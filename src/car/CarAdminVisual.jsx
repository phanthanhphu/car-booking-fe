import { t as uiText, useLanguage } from '../i18n/language';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { ArrowForwardRounded, DirectionsCarOutlined, PeopleAltOutlined, LocationOnOutlined } from '@mui/icons-material';

// Decorative, local artwork; does not represent a real vehicle or location.
export function FleetArt({ variant = 'fleet' }) {
  useLanguage();

  return <Box component="svg" viewBox="0 0 340 164" aria-hidden="true" sx={{ width:{xs:180,sm:250,md:300},maxWidth:'100%',height:'auto',flexShrink:0 }}>
    <rect x="7" y="8" width="326" height="148" rx="8" fill="#E5EEF3"/>
    <circle cx="274" cy="44" r="29" fill="#DCE8F1"/>
    <path d="M8 122 Q67 70 127 103 T236 96 T332 103 V155 H8Z" fill="#CFE8E3"/>
    <path d="M18 136 C109 136 108 68 180 68 S263 125 322 74" fill="none" stroke="#fff" strokeWidth="21" strokeLinecap="round"/>
    <path d="M18 136 C109 136 108 68 180 68 S263 125 322 74" fill="none" stroke="#A0B7C4" strokeWidth="2" strokeDasharray="6 7"/>
    <g fill="#B5CAD7"><rect x="22" y="35" width="35" height="64" rx="3"/><rect x="63" y="20" width="30" height="66" rx="3"/>{[31,43,72,82].map(x=><path key={x} d={`M${x} 44v6m0 8v6m0 8v6`} stroke="#F7FAFF" strokeWidth="4"/>)}</g>
    <g transform="translate(270 15)"><path d="M0 13a13 13 0 1 1 26 0c0 10-13 25-13 25S0 23 0 13" fill="#13886E"/><circle cx="13" cy="13" r="5" fill="#fff"/></g>
    {variant==='locations'?<g transform="translate(125 34)"><rect x="0" y="6" width="94" height="85" rx="10" fill="#fff" stroke="#9EB8C9"/><path d="M12 72 36 35 62 70 82 22" stroke="#7296AD" strokeWidth="4" fill="none" strokeDasharray="5 4"/><path d="M32 25a15 15 0 1 1 30 0c0 12-15 29-15 29S32 37 32 25" fill="#2E5B7A"/><circle cx="47" cy="25" r="5" fill="#fff"/></g>:variant==='drivers'?<g transform="translate(121 27)"><rect x="0" y="5" width="103" height="100" rx="13" fill="#fff" stroke="#9EB8C9"/><circle cx="51" cy="39" r="17" fill="#8DAFC3"/><path d="M19 85c0-30 64-30 64 0" fill="#426E8A"/><path d="m75 32 7 7 13-15" stroke="#13886E" strokeWidth="4" fill="none" strokeLinecap="round"/></g>:variant==='reports'?<g transform="translate(118 27)"><rect width="114" height="108" rx="13" fill="#fff" stroke="#9EB8C9"/><path d="M16 84h81M16 22v62" stroke="#BACCE2" fill="none"/><rect x="28" y="52" width="15" height="31" rx="3" fill="#A3BFCE"/><rect x="49" y="39" width="15" height="44" rx="3" fill="#7096AD"/><rect x="70" y="23" width="15" height="60" rx="3" fill="#168F76"/></g>:<g transform="translate(105 63)"><ellipse cx="67" cy="67" rx="73" ry="8" fill="#9CB4CE" opacity=".6"/><path d="M4 31 21 7Q24 2 31 2H92Q100 2 105 10L120 31 133 36V56Q133 62 125 62H5Q0 62 0 56V39Q0 34 4 31Z" fill="#2E5B7A"/><path d="M29 9H59V31H15ZM67 9H91Q96 9 100 15L110 31H67Z" fill="#DCE8F1"/><path d="M61 35V56" stroke="#1E3A52" strokeWidth="2"/><rect x="5" y="39" width="12" height="7" rx="2" fill="#F9DFA2"/><rect x="116" y="39" width="12" height="7" rx="2" fill="#F9DFA2"/>{[27,105].map(x=><g key={x}><circle cx={x} cy="61" r="12" fill="#20344B"/><circle cx={x} cy="61" r="5" fill="#DCE8F1"/></g>)}</g>}
  </Box>;
}
export function AdminBanner({ eyebrow='FLEET OPERATIONS', title, description, variant, action }) {
  useLanguage();

  return <Paper elevation={0} sx={{mb:2,p:{xs:2,md:3},border:'1px solid #D9E1E8',borderRadius:'6px',background:'linear-gradient(112deg,#F5F8FA 0%,#E5EEF3 100%)',color:'#1E3A52'}}>
    <Stack direction={{xs:'column',sm:'row'}} alignItems={{xs:'flex-start',sm:'center'}} justifyContent="space-between" gap={2}>
      <Box sx={{flex:1,minWidth:0}}><Typography sx={{fontSize:11,letterSpacing:1.5,fontWeight:650,color:'#2E5B7A',mb:.75}}>{uiText(eyebrow)}</Typography><Typography component="h2" sx={{fontWeight:650,fontSize:{xs:22,md:27},lineHeight:1.2,letterSpacing:-.5}}>{uiText(title)}</Typography><Typography sx={{fontSize:13.5,color:'#526B7C',mt:.8,maxWidth:560,lineHeight:1.6}}>{uiText(description)}</Typography>{action&&<Box sx={{mt:2}}>{action}</Box>}</Box><FleetArt variant={variant}/>
    </Stack>
  </Paper>;
}
export function AdminMetrics({ items }) {
  useLanguage();

  return <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))',lg:`repeat(${Math.min(items.length,4)},minmax(0,1fr))`},gap:1,mb:.75}}>{items.map(({label,value,helper,icon:Icon,tone='#2E5B7A'})=><Paper key={label} elevation={0} sx={{p:.75,border:'1px solid #E1E9F2',borderRadius:'4px',boxShadow:'none',minWidth:0}}><Stack direction="row" alignItems="center" gap={.8}><Box sx={{width:30,height:30,borderRadius:'4px',display:'grid',placeItems:'center',color:tone,bgcolor:`${tone}13`,flexShrink:0}}><Icon fontSize="medium"/></Box><Box sx={{minWidth:0}}><Typography color="text.secondary" sx={{fontSize:12,fontWeight:600}}>{uiText(label)}</Typography><Typography sx={{fontSize:19,fontWeight:650,lineHeight:1.2,color:'#1E3A52'}}>{value}</Typography></Box></Stack>{helper&&<Typography sx={{fontSize:12,color:'text.secondary',mt:.3}}>{helper}</Typography>}</Paper>)}</Box>;
}
export function AdminQuickLinks({ items }) {
  useLanguage();
return <Box sx={{mb:2,display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))',lg:'repeat(4,minmax(0,1fr))'},gap:1.25}}>{items.map(({label,description,icon:Icon,onClick,tone='#2E5B7A'})=><Button key={label} onClick={onClick} variant="outlined" sx={{justifyContent:'flex-start',textAlign:'left',p:1.5,gap:1.2,borderColor:'#DCE6F2',borderRadius:'6px',bgcolor:'background.paper',textTransform:'none',minWidth:0}}><Box sx={{color:tone,bgcolor:`${tone}13`,p:1,borderRadius:'4px',display:'flex'}}><Icon/></Box><Box sx={{flex:1,minWidth:0}}><Typography fontWeight={650} color="text.primary" sx={{fontSize:13}}>{uiText(label)}</Typography><Typography color="text.secondary" sx={{fontSize:11.5}}>{uiText(description)}</Typography></Box><ArrowForwardRounded fontSize="small"/></Button>)}</Box>}
export function ResourceIcon({kind='vehicles',large=false,compact=false}) {
  useLanguage();
const Icon=kind==='vehicles'?DirectionsCarOutlined:kind==='drivers'?PeopleAltOutlined:LocationOnOutlined;return <Box sx={{width:compact?30:large?44:32,height:compact?30:large?44:32,borderRadius:'4px',display:'grid',placeItems:'center',color:kind==='drivers'?'#2E5B7A':kind==='locations'?'#13886E':'#2E5B7A',bgcolor:kind==='drivers'?'#E7EFF4':kind==='locations'?'#E5F5EF':'#E5EEF3',flexShrink:0}}><Icon fontSize={large?'medium':'small'}/></Box>}
