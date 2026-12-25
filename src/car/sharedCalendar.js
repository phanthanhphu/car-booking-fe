import { groupTrips } from './carTripUtils.js';
import { dateKey, formatTime, companyInstant } from '../utils/date.js';

// Every role uses the same grouping. Only the server-authorized names, purpose
// and photo booking references are present in the calendar DTO.
const groupedStatuses = new Set(['ASSIGNED','IN_PROGRESS','COMPLETED']);
export function calendarRows(rows) {
  const grouped=rows.filter(b=>b.tripId && groupedStatuses.has(b.status));
  const others=rows.filter(b=>!b.tripId || !groupedStatuses.has(b.status));
  return [...others,...groupTrips(grouped).map(t=>{
    const {members,anchor,window,total,key}=t;
    const statusAnchor=members.find(b=>b.status==='IN_PROGRESS') || members.find(b=>b.status==='ASSIGNED') || anchor;
    const join=(field,separator)=>[...new Set(members.map(b=>b[field]).filter(Boolean))].join(separator);
    return {...statusAnchor,...window,id:`trip:${key}`,memberIds:members.map(b=>b.id),selectionId:(members.find(b=>b.mine)||statusAnchor).id,mine:members.some(b=>b.mine),
      photoBookingId:members.find(b=>b.photoBookingId)?.photoBookingId||null,
      pickupLocation:join('pickupLocation',' / '),destination:join('destination',' / '),
      requesterName:join('requesterName',', '),purpose:join('purpose',' / '),passengers:total};
  })];
}

// Server LocalDateTime is the Vietnam wall clock, not the viewer's local timezone.
export const calendarDayKey = date => dateKey(date);
export const calendarInput = date => `${calendarDayKey(date)}T${formatTime(date)}`;
export const calendarSlotAt = (day,minutes) => new Date(+new Date(`${day}T00:00:00+07:00`)+minutes*60000);
// Evaluate at click time, so a slot that elapsed while the calendar was open is blocked.
export const calendarSlotIsPast = (slot, now = Date.now()) => +slot <= now;
export const calendarAddDays = (day,count) => {
  const date=new Date(`${day}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+count);return date.toISOString().slice(0,10);
};
export const calendarWeekStart = day => calendarAddDays(day,-((new Date(`${day}T00:00:00Z`).getUTCDay()+6)%7));
const instant = companyInstant;
// Clip each trip to the day, then pack intersecting intervals side by side.
export function dayEvents(rows,day,height=24*64){
  const from=+calendarSlotAt(day,0),to=+calendarSlotAt(calendarAddDays(day,1),0);
  const events=rows.map(booking=>({booking,start:Math.max(instant(booking.pickupAt),from),end:Math.min(instant(booking.returnAt),to)}))
    .filter(e=>e.end>e.start).sort((a,b)=>a.start-b.start || b.end-a.end);
  let group=[],ends=[],groupEnd=0;
  const finish=()=>{group.forEach(e=>{e.lanes=ends.length;});group=[];ends=[];};
  for(const e of events){
    if(group.length&&e.start>=groupEnd)finish();
    let lane=ends.findIndex(end=>end<=e.start);if(lane<0)lane=ends.length;
    ends[lane]=e.end;e.lane=lane;group.push(e);groupEnd=Math.max(...ends);
    e.top=(e.start-from)/(to-from)*height;e.height=(e.end-e.start)/(to-from)*height;
  }
  if(group.length)finish();return events;
}
