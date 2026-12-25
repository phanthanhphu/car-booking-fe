import EmptyTable from "../components/EmptyTable";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import { canRemovePassenger } from "./passengerRemoval.js";
import { Box, IconButton, Tooltip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { tr, t as uiText, useLanguage } from '../i18n/language';
const display = value => typeof value==='string' && value.trim() ? value : '—';
export default function PassengerList({bookings,user,onRemove,disabled=false}) {
  useLanguage();
  const rows=bookings||[];
  if(!rows.length)return null;
  return <Box sx={{mt:1.5,pt:1,borderTop:'1px solid',borderColor:'divider'}}>
    <Typography variant="subtitle2" fontWeight={650} sx={{mb:.75}}>{uiText('Passenger list')}</Typography>
    <Stack spacing={1}>
      {rows.map((b,i)=>{const removable=Boolean(onRemove)&&canRemovePassenger(b,user);return <Box key={b.id||i}>
        {rows.length>1&&<Typography variant="caption" color="text.secondary" sx={{display:'block',mb:.5}}>{display(b.requesterName)}</Typography>}
        {Array.isArray(b.passengerDetails)&&b.passengerDetails.length>0?
          <TableContainer sx={{border:'1px solid',borderColor:'divider',borderRadius:'4px'}}>
            <Table size="small" aria-label={uiText('Passenger list')} sx={{tableLayout:'fixed',...(removable?{minWidth:490}:{}),'& .MuiTableCell-root':{px:1,py:.75,overflowWrap:'break-word',verticalAlign:'top'}}}>
              <TableHead><TableRow sx={{bgcolor:'action.hover'}}>
                <TableCell className="table-row-number" scope="col" align="center" sx={{fontWeight:650}}>{uiText('No.')}</TableCell>
                <TableCell scope="col" sx={{fontWeight:650}}>{uiText('Full name')}</TableCell>
                <TableCell scope="col" sx={{fontWeight:650}}>{uiText('Department')}</TableCell>
                <TableCell scope="col" sx={{fontWeight:650}}>{tr('Email','Email')}</TableCell>
                {removable&&<TableCell scope="col" align="center" sx={{width:60,fontWeight:650}}>{tr("Remove","Xóa")}</TableCell>}
              </TableRow></TableHead>
              <TableBody>{b.passengerDetails.map((p,j)=><TableRow key={j}>
                <TableCell className="table-row-number" align="center">{j+1}</TableCell><TableCell>{display(p?.fullName)}</TableCell><TableCell>{display(p?.department)}</TableCell><TableCell>{display(p?.email)}</TableCell>{removable&&<TableCell align="center"><Tooltip title={tr("Remove passenger","Xóa hành khách")}><span><IconButton size="small" color="error" disabled={disabled} aria-label={`${tr("Remove passenger","Xóa hành khách")} ${j+1}: ${p.fullName}`} onClick={()=>onRemove(b,j)}><DeleteOutline fontSize="small"/></IconButton></span></Tooltip></TableCell>}
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>:<EmptyTable headers={[uiText('No.'),uiText('Full name'),uiText('Department'),tr('Email','Email'),...(removable?[tr('Remove','Xóa')]:[])]} message={`${uiText('Passenger details not recorded')}${b.passengers!=null?` (${b.passengers})`:''}`}/>}
      </Box>;})}
    </Stack>
  </Box>;
}
