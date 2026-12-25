import RouteDisplay from './RouteDisplay';
import { locationName } from './locationDisplay.js';
import { t as uiText, useLanguage } from '../i18n/language';
import { Box, Tooltip } from '@mui/material';
import { dateText, statusLabels, timeShort } from './CarShared';
import './CalendarEvent.css';

export const calendarEventDensity = (height) => height >= 62 ? 'full' : height >= 44 ? 'medium' : height >= 30 ? 'compact' : height >= 15 ? 'single' : 'marker';

export default function CalendarEvent({ event, color, onOpen }) {
  useLanguage();

  const { booking: b, height, top, lane, lanes } = event;
  const density = calendarEventDensity(height);
  const time = `${timeShort(b.pickupAt)} – ${timeShort(b.returnAt)}`;
  const status = uiText(statusLabels[b.displayStatus||b.status] || b.displayStatus || b.status || '—');
  const vehicle = [b.assignedVehiclePlate, b.assignedVehicleName].filter(Boolean).join(' · ');
  const detail = [b.mine?uiText("Your trip"):null,status, `${b.pickupLocation || '—'} → ${b.destination || '—'}`, `${dateText(b.pickupAt)} – ${dateText(b.returnAt)}`, vehicle, b.assignedDriverName, b.requesterName].filter(Boolean);
  const tooltip = <Box sx={{ display:'grid', gap:.3, overflowWrap:'anywhere' }}>{detail.map((line,i)=>line===`${b.pickupLocation || '—'} → ${b.destination || '—'}`?<Box key={i} sx={{bgcolor:"background.paper",color:"text.primary",p:.6,borderRadius:1}}><RouteDisplay pickup={b.pickupLocation} destination={b.destination} compact/></Box>:<div key={i}>{line}</div>)}</Box>;
  return <Tooltip title={tooltip} placement="top" arrow enterDelay={250}>
    <button type="button" className="calendar-event" data-density={density} data-mine={b.mine?"true":undefined}
      style={{ top, height: Math.max(2,height), left:`calc(${lane*100/lanes}% + 2px)`, width:`calc(${100/lanes}% - 4px)`, '--event-color':color }}
      aria-label={`${uiText("View trip")}: ${detail.join("; ")}`} onClick={()=>onOpen(b)}>
      {density !== 'marker' && <>
        <span className="calendar-event-time">{time}{density === 'single' ? ` · ${locationName(b.destination)}` : ''}</span>
        {density !== 'single' && <span className="calendar-event-destination">{locationName(b.destination)}</span>}
        {density === 'full' && <span className="calendar-event-meta">{b.assignedVehiclePlate || b.requesterName || '—'}</span>}
        {(density === 'full' || density === 'medium') && <span className="calendar-event-status">{status}</span>}
      </>}
    </button>
  </Tooltip>;
}
