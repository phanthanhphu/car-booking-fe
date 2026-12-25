export const OTHER_LOCATION = '__location_not_found__';
export const NOTE_PREFIX = 'Unverified location: ';
export const MAX_LOCATION_NOTE = 450;
export const isOtherLocation = id => typeof id === 'string' && /^__other__:(pickup|[0-9]{1,12})$/.test(id);
export const hasUnverifiedLocations = b => Boolean(b && [b.pickupLocationId,b.destinationId,...(b.waypoints||[]).map(x=>x.id)].some(isOtherLocation));
export function initialRouteNotes(b) {
  if(!b)return {};
  return Object.fromEntries([{id:b.pickupLocationId,name:b.pickupLocation},...(b.waypoints||[]),{id:b.destinationId,name:b.destination}].filter(x=>isOtherLocation(x.id)).map(x=>[x.id,String(x.name||'').replace(/^Unverified location: /,'')]));
}
export function removeRouteNote(notes,id) { const next={...notes};delete next[id];return next; }
export function validRouteNote(note) { return typeof note==='string'&&note.trim().length>0&&note.trim().length<=MAX_LOCATION_NOTE; }
export function notesForRoute(ids,notes) {return Object.fromEntries(ids.filter(isOtherLocation).map(id=>[id,String(notes[id]||'').trim()]));}
export function pendingLocation(id,note) {return isOtherLocation(id)&&validRouteNote(note)?{id,name:NOTE_PREFIX+note.trim(),active:true,pickupAllowed:true,destinationAllowed:true}:null;}
