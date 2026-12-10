import { useState } from 'react';
import { Box, Button, IconButton, InputAdornment, Popover, Stack, TextField, Typography } from '@mui/material';
import { CalendarTodayOutlined, AccessTime, ChevronLeft, ChevronRight } from '@mui/icons-material';
import { t as uiText, tr, useLanguage } from '../i18n/language';
import { dateKey, formatDate, formatTime, toLocalInput } from '../utils/date.js';
import { fieldDisplay, fieldInBounds, parseDateField } from '../utils/dateField.js';

const pad = n => String(n).padStart(2, '0');
const isoDay = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;
const monthOf = date => date.slice(0, 7);

// Read-only fixed-format field opens an editable calendar/time popover. Values sent
// to the parent remain ISO, exactly like the native controls this replaces.
export default function CompanyDateField({ type = 'date', value = '', onChange, inputProps = {}, InputProps = {}, InputLabelProps, required, disabled, error, helperText, label, ...props }) {
  useLanguage();
  const [anchor, setAnchor] = useState(null);
  const [draftDate, setDraftDate] = useState('');
  const [draftTime, setDraftTime] = useState('');
  const [month, setMonth] = useState('');
  const seconds = inputProps.step === 1 && type === 'datetime-local';
  const showDate = type !== 'time', showTime = type !== 'date';
  const placeholder = type === 'date' ? 'DD/MM/YYYY' : type === 'time' ? 'HH:mm' : `DD/MM/YYYY HH:mm${seconds ? ':ss' : ''}`;
  const selected = parseDateField(draftDate, draftTime, type, seconds);
  const valid = fieldInBounds(selected, type, inputProps.min, inputProps.max);
  const [year, mon] = month.split('-').map(Number);
  const first = month ? (new Date(Date.UTC(year, mon - 1, 1)).getUTCDay() + 6) % 7 : 0;
  const count = month ? new Date(Date.UTC(year, mon, 0)).getUTCDate() : 0;
  function open(event) {
    if (disabled) return;
    const now = toLocalInput(Date.now(), seconds);
    const base = type === 'time' ? now : (value || inputProps.min || inputProps.max || now);
    const day = dateKey(base) || dateKey(now);
    const local = type === 'datetime-local' ? toLocalInput(value || base, seconds) || now : now;
    setDraftDate(formatDate(day));
    setDraftTime(type === 'time' ? (value ? formatTime(value) : formatTime(now)) : local.slice(11));
    setMonth(monthOf(day));
    setAnchor(event.currentTarget);
  }
  function shiftMonth(delta) {
    const d = new Date(Date.UTC(year, mon - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  }
  function commit(next) {
    onChange?.({ target: { value: next, name: props.name } });
    setAnchor(null);
  }
  const outside = Boolean(value && !fieldInBounds(value, type, inputProps.min, inputProps.max));
  return <>
    <TextField {...props} label={label} required={required} disabled={disabled} error={Boolean(error || outside)} helperText={helperText}
      type="text" value={fieldDisplay(value, type, seconds)} placeholder={placeholder}
      InputLabelProps={{...InputLabelProps, shrink:true}}
      inputProps={{'aria-haspopup':'dialog','aria-expanded':Boolean(anchor), readOnly:true, style:{cursor:disabled?'default':'pointer'}}}
      InputProps={{...InputProps, readOnly:true, endAdornment:<InputAdornment position="end"><IconButton size="small" disabled={disabled} aria-label={label} onClick={open}>{showDate?<CalendarTodayOutlined fontSize="small"/>:<AccessTime fontSize="small"/>}</IconButton></InputAdornment>}}
      onClick={e=>{if (!anchor && !disabled && !e.target.closest('button')) open(e);}}
      onKeyDown={e=>{if ((e.key==='Enter'||e.key===' ') && !disabled && !anchor) {e.preventDefault();open(e);}}}/>
    <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={()=>setAnchor(null)} anchorOrigin={{vertical:'bottom',horizontal:'left'}} transformOrigin={{vertical:'top',horizontal:'left'}}>
      <Stack spacing={1.25} sx={{p:1.5,width:300,maxWidth:'calc(100vw - 32px)'}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(valid)commit(selected);}}}>
        {showDate&&<>
          <TextField size="small" autoFocus label="DD/MM/YYYY" value={draftDate} onChange={e=>{setDraftDate(e.target.value);const d=parseDateField(e.target.value,'','date');if(d)setMonth(monthOf(d));}} inputProps={{maxLength:10}} error={Boolean(draftDate&&!parseDateField(draftDate,'','date'))}/>
          <Stack direction="row" alignItems="center" justifyContent="space-between"><IconButton size="small" aria-label={tr("Previous month","Tháng trước")} onClick={()=>shiftMonth(-1)}><ChevronLeft/></IconButton><Typography fontWeight={600}>{pad(mon)}/{year}</Typography><IconButton size="small" aria-label={tr("Next month","Tháng sau")} onClick={()=>shiftMonth(1)}><ChevronRight/></IconButton></Stack>
          <Box sx={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:.25,textAlign:'center'}}>
            {[tr('Mo','T2'),tr('Tu','T3'),tr('We','T4'),tr('Th','T5'),tr('Fr','T6'),tr('Sa','T7'),tr('Su','CN')].map(d=><Typography key={d} variant="caption" color="text.secondary">{d}</Typography>)}
            {Array.from({length:first},(_,i)=><Box key={`blank-${i}`}/>)}
            {Array.from({length:count},(_,i)=>{const day=isoDay(year,mon,i+1), text=formatDate(day);return <Button key={day} size="small" aria-label={text} variant={text===draftDate?'contained':'text'} sx={{minWidth:0,p:.5}} onClick={()=>setDraftDate(text)}>{i+1}</Button>;})}
          </Box>
        </>}
        {showTime&&<TextField size="small" autoFocus={!showDate} label={seconds?'HH:mm:ss':'HH:mm'} value={draftTime} onChange={e=>setDraftTime(e.target.value)} inputProps={{maxLength:seconds?8:5}} error={Boolean(draftTime&&!parseDateField('',draftTime,'time',seconds))}/>}
        {selected&&!valid&&<Typography variant="caption" color="error">{inputProps.min?`${fieldDisplay(inputProps.min,type,seconds)} ≤ `:''}{fieldDisplay(selected,type,seconds)}{inputProps.max?` ≤ ${fieldDisplay(inputProps.max,type,seconds)}`:''}</Typography>}
        <Stack direction="row" spacing={.5} justifyContent="flex-end">
          {!required&&<Button size="small" onClick={()=>commit('')}>{tr('Clear','Xóa')}</Button>}
          <Button size="small" onClick={()=>setAnchor(null)}>{uiText('Cancel')}</Button>
          <Button size="small" variant="contained" disabled={!valid} onClick={()=>commit(selected)}>{tr('Apply','Áp dụng')}</Button>
        </Stack>
      </Stack>
    </Popover>
  </>;
}
