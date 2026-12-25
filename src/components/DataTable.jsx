import { EmptyTableRow } from "./EmptyTable";
import { t as uiText, roleLabel, useLanguage, paginationText, paginationAria } from '../i18n/language';
import { useMemo, useState } from 'react';
import {
  Box,
  Skeleton,
  TableSortLabel,
  Button,
  FormControl,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FilterToolbar from './FilterToolbar';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';

const isStatusColumn = (column) => ["status", "displayStatus", "resourceStatus", "active"].includes(column.key);
const textValue = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true active enabled' : 'false disabled inactive';
  return String(value);
};

export default function DataTable({
  columns,
  rows,
  getKey = (row, index) => row.id || index,
  searchable = true,
  searchFields = [],
  filters = [],
  pageSizeOptions = [5, 10, 20, 50],
  initialPageSize = 10,
  toolbarRight,
  dense = true,
  loading = false,
  tableMinWidth,
  emptyMessage,
  fixedLayout = false
}) {
  useLanguage();

  const [draftSearchValues, setDraftSearchValues] = useState({});
  const [appliedSearchValues, setAppliedSearchValues] = useState({});
  const [draftFilterValues, setDraftFilterValues] = useState({});
  const [appliedFilterValues, setAppliedFilterValues] = useState({});
  const [sortKey, setSortKey] = useState('');
  const [sortDirection, setSortDirection] = useState('asc');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(initialPageSize);

  const effectiveSearchFields = useMemo(() => {
    if (!searchable) return [];
    if (searchFields.length) return searchFields;
    return columns
      .filter((column) => column.key !== 'actions' && !['status', 'active', 'role'].includes(column.key))
      .slice(0, 4)
      .map((column) => ({ key: column.key, label: column.label }));
  }, [columns, searchable, searchFields]);

  const effectiveFilters = useMemo(() => {
    if (filters.length) return filters;
    if (!searchable) return [];
    const statusColumn = columns.find((column) => ['status', 'role', 'department', 'active'].includes(column.key));
    if (!statusColumn) return [];
    const values = [...new Set(rows.map((row) => textValue(row[statusColumn.key])).filter(Boolean))];
    return values.length > 1 ? [{ key: statusColumn.key, label: statusColumn.label, options: values }] : [];
  }, [columns, filters, rows, searchable]);

  const filteredRows = useMemo(() => {
    let result = rows.filter((row) => {
      const matchesSearch = effectiveSearchFields.every((field) => {
        const query = textValue(appliedSearchValues[field.key]).trim().toLowerCase();
        return !query || textValue(row[field.key]).toLowerCase().includes(query);
      });
      const matchesFilters = effectiveFilters.every((filter) => {
        const selected = appliedFilterValues[filter.key];
        return !selected || textValue(row[filter.key]) === textValue(selected);
      });
      return matchesSearch && matchesFilters;
    });

    if (sortKey) {
      result = [...result].sort((a, b) => {
        const left = a[sortKey];
        const right = b[sortKey];
        const numericLeft = Number(left);
        const numericRight = Number(right);
        let comparison;
        if (left !== '' && right !== '' && !Number.isNaN(numericLeft) && !Number.isNaN(numericRight)) comparison = numericLeft - numericRight;
        else comparison = textValue(left).localeCompare(textValue(right), undefined, { numeric: true, sensitivity: 'base' });
        return sortDirection === 'asc' ? comparison : -comparison;
      });
    }
    return result;
  }, [rows, effectiveSearchFields, appliedSearchValues, effectiveFilters, appliedFilterValues, sortKey, sortDirection]);

  const effectivePage = Math.min(page, Math.max(0, Math.ceil(filteredRows.length / rowsPerPage) - 1));
  const visibleRows = useMemo(() => filteredRows.slice(effectivePage * rowsPerPage, effectivePage * rowsPerPage + rowsPerPage), [filteredRows, effectivePage, rowsPerPage]);

  const applySearch = () => {
    setAppliedSearchValues({ ...draftSearchValues });
    setAppliedFilterValues({ ...draftFilterValues });
    setPage(0);
  };

  const resetSearch = () => {
    setDraftSearchValues({});
    setAppliedSearchValues({});
    setDraftFilterValues({});
    setAppliedFilterValues({});
    setPage(0);
  };

  const requestSort = (column) => {
    if (column.sortable === false || column.key === 'actions') return;
    if (sortKey === column.key) setSortDirection((current) => current === 'asc' ? 'desc' : 'asc');
    else {
      setSortKey(column.key);
      setSortDirection('asc');
    }
    setPage(0);
  };

  const hasSearchToolbar = Boolean(effectiveSearchFields.length || effectiveFilters.length || toolbarRight);

  return (
    <Box className="desktop-data-table">
      {hasSearchToolbar && (
        <FilterToolbar sx={{ px: 1, py: .6, borderBottom: '1px solid #DFE7EF', bgcolor: '#FFFFFF' }}
          actions={<>
            {(effectiveSearchFields.length > 0 || effectiveFilters.length > 0) && <>
              <Button size="small" variant="contained" startIcon={<SearchOutlined />} onClick={applySearch}>{uiText("Search")}</Button>
              <Button size="small" variant="outlined" startIcon={<RestartAltOutlined />} onClick={resetSearch}>{uiText("Reset")}</Button>
            </>}
            {toolbarRight}
          </>}
          summary={<Typography sx={{ fontSize: '.7rem', color: '#5C6B7A' }}>{filteredRows.length}{" " + uiText("record")}{filteredRows.length === 1 || document.documentElement.lang === 'vi' ? '' : 's'}</Typography>}>
          {effectiveSearchFields.map((field) => (
            <TextField key={field.key} size="small" label={uiText(field.label)}
              value={draftSearchValues[field.key] || ''}
              onChange={(event) => setDraftSearchValues((current) => ({ ...current, [field.key]: event.target.value }))}
              onKeyDown={(event) => { if (event.key === 'Enter') applySearch(); }}
              sx={{ minWidth: { sm: field.width || 150 }, '& .MuiOutlinedInput-root': { height: 36 }, '& .MuiInputLabel-root': { fontSize: '.78rem' } }} />
          ))}
          {effectiveFilters.map((filter) => (
            <FormControl size="small" key={filter.key} sx={{ minWidth: filter.width || 145 }}>
              <Select displayEmpty value={draftFilterValues[filter.key] || ''}
                onChange={(event) => setDraftFilterValues((current) => ({ ...current, [filter.key]: event.target.value }))}
                sx={{ height: 36, bgcolor: '#FFF', fontSize: '.78rem' }}>
                <MenuItem value="">{"" + uiText("All") + " "}{uiText(filter.label)}</MenuItem>
                {(filter.options || []).map((option) => {
                  const value = typeof option === 'object' ? option.value : option;
                  const label = typeof option === 'object' ? option.label : option;
                  return <MenuItem value={value} key={value}>{filter.key === "role" ? roleLabel(value) : ["status","displayStatus","active","resourceStatus"].includes(filter.key) ? uiText(label) : (label === "Not assigned" ? uiText(label) : label)}</MenuItem>;
                })}
              </Select>
            </FormControl>
          ))}
        </FilterToolbar>
      )}

      <TableContainer className="desktop-data-body" sx={{ overflow: 'auto' }}>
        <Table className={fixedLayout ? "table-status-fixed" : undefined} stickyHeader size={dense ? 'small' : 'medium'} sx={{ minWidth: tableMinWidth || Math.max(560,columns.length*105), tableLayout: fixedLayout ? 'fixed' : 'auto', borderCollapse: 'separate', borderSpacing: 0 }}>
          <TableHead>
            <TableRow>
              <TableCell className="table-row-number" scope="col" align="center" sx={{ width: 44, whiteSpace: 'nowrap', borderBottom: '1px solid #D7E1EB !important', py: .6, fontWeight: 650 }}>{uiText("No.")}</TableCell>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  className={isStatusColumn(column) ? "table-status-column" : column.key === "actions" && !fixedLayout ? "table-action-column" : undefined}
                  align={column.align || 'left'}
                  sortDirection={sortKey===column.key?sortDirection:false}
                  sx={{
                    width: column.width ?? (isStatusColumn(column) ? (fixedLayout ? 112 : "1%") : !fixedLayout && column.key === 'actions' ? '1%' : undefined),
                    whiteSpace: 'nowrap',
                    cursor: column.sortable === false || column.key === 'actions' ? 'default' : 'pointer',
                    userSelect: 'none',
                    
                    borderBottom: '1px solid #D7E1EB !important',
                    py: .6
                  }}
                >
                  <Stack direction="row" spacing={0.25} alignItems="center" justifyContent={column.align === 'right' ? 'flex-end' : column.align === 'center' ? 'center' : 'flex-start'}>
                    {column.sortable===false||column.key==='actions'?<span>{uiText(column.label)}</span>:<TableSortLabel active={sortKey===column.key} direction={sortKey===column.key?sortDirection:'asc'} onClick={()=>requestSort(column)}>{uiText(column.label)}</TableSortLabel>}
                  </Stack>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading && visibleRows.map((row, index) => (
              <TableRow key={getKey(row, effectivePage * rowsPerPage + index)} hover>
                <TableCell className="table-row-number" align="center" sx={{ width: 44, borderBottom: '1px solid #E2E9F0 !important', py: .65, fontWeight: 500, color: '#5C6B7A' }}>{effectivePage * rowsPerPage + index + 1}</TableCell>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    className={isStatusColumn(column) ? "table-status-column" : column.key === "actions" && !fixedLayout ? "table-action-column" : undefined}
                    align={column.align || 'left'}
                    sx={{ borderBottom: '1px solid #E2E9F0 !important', py: .65, ...(!fixedLayout && column.key === 'actions' ? {whiteSpace:'nowrap'} : {}), ...column.cellSx }}
                  >
                    {column.render ? column.render(row) : row[column.key]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {loading && Array.from({length:Math.min(rowsPerPage,5)},(_,i)=><TableRow key={`loading-${i}`} aria-hidden="true">{Array.from({length:columns.length+1},(_,j)=><TableCell key={j} className={j===0?"table-row-number":undefined}><Skeleton variant="text" width={j===0?24:'75%'} animation="wave"/></TableCell>)}</TableRow>)}
            {loading && <TableRow><TableCell colSpan={columns.length+1}><Typography role="status" color="text.secondary" variant="body2">{uiText("Loading records…")}</Typography></TableCell></TableRow>}
            {!loading && !visibleRows.length && <EmptyTableRow colSpan={columns.length + 1} message={rows.length ? uiText("No matching records for the selected filters.") : emptyMessage || uiText("No records yet.")}/>}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria}
        component="div"
        count={filteredRows.length}
        page={effectivePage}
        onPageChange={(_, nextPage) => setPage(nextPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
        rowsPerPageOptions={pageSizeOptions}
        labelRowsPerPage={uiText("Rows per page")}
        showFirstButton
        showLastButton
        disabled={loading}
        sx={{ borderTop: '1px solid #E3EAF1', bgcolor: '#FBFCFE', '& .MuiTablePagination-toolbar': { minHeight: 40 }, '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { fontSize: '.7rem' } }}
      />
    </Box>
  );
}
