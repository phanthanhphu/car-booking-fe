import { Box, Stack, Typography } from '@mui/material';
import { t as uiText, useLanguage } from '../i18n/language';
export default function PassengerList({bookings}) {
  useLanguage();
  const rows=bookings||[];
  if(!rows.length)return null;
  return <Box sx={{mt:1.5,pt:1,borderTop:'1px solid',borderColor:'divider'}}><Typography variant="subtitle2" fontWeight={650}>{uiText('Passenger list')}</Typography><Stack spacing={.5}>{rows.map((b,i)=><Box key={b.id||i}>{rows.length>1&&<Typography variant="caption" color="text.secondary">{b.requesterName}</Typography>}{Array.isArray(b.passengerDetails)&&b.passengerDetails.length>0?b.passengerDetails.map((p,j)=><Stack key={j} direction="row" gap={1} sx={{overflowWrap:'anywhere'}}><Typography variant="body2" sx={{flex:1}}>{j+1}. {p.fullName}</Typography><Typography variant="body2" color="text.secondary" sx={{flex:1}}>{p.department}</Typography></Stack>):<Typography variant="caption" color="text.secondary">{uiText('Passenger details not recorded')} ({b.passengers})</Typography>}</Box>)}</Stack></Box>;
}
