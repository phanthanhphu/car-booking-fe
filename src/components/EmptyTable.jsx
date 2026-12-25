import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, Skeleton } from '@mui/material';
import { t as uiText, useLanguage } from '../i18n/language';

// Always render the empty/loading state inside a real table body.
export function EmptyTableRow({ colSpan, message, loading = false }) {
  useLanguage();
  return <TableRow><TableCell colSpan={colSpan} align="center" sx={{ py: 2.5, bgcolor: 'background.paper' }}>
    {loading && <Skeleton variant="text" width={120} sx={{ mx: 'auto' }}/>}<Typography role="status" variant="body2" color="text.secondary" sx={{ fontSize: '.78rem' }}>{loading ? uiText('Loading records…') : message || uiText('No records yet.')}</Typography>
  </TableCell></TableRow>;
}

// Used by list/card workspaces that have no populated rows to display.
export default function EmptyTable({ headers, message, loading = false }) {
  useLanguage();
  const labels = [uiText("No."), ...headers.filter(label => !["No.", "STT", uiText("No.")].includes(label))];
  return <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '4px', bgcolor: 'background.paper', overflowX: 'auto' }}>
    <Table size="small" sx={{ minWidth: Math.max(280, labels.length * 92), '& th': { whiteSpace: 'nowrap' } }}>
      <TableHead><TableRow>{labels.map((label, i) => <TableCell key={i} className={i===0?"table-row-number":undefined} align={i===0?"center":undefined} scope="col">{label}</TableCell>)}</TableRow></TableHead>
      <TableBody><EmptyTableRow colSpan={labels.length} message={message} loading={loading}/></TableBody>
    </Table>
  </TableContainer>;
}
