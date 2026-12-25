import { orderDestinations } from './locationOrder.js';

export const MAX_DESTINATIONS = 11;

export function initialDestinationIds(form) {
  const ids = [...(form.waypointIds || []), ...(form.destinationId ? [form.destinationId] : [])];
  return ids.length ? ids : [''];
}

// Blank rows are intentional: never silently submit a partially filled route.
export function resolveDestinationRows(ids, locations, pickup, automatic) {
  const stops = ids.map(id => locations.find(x => x.id === id));
  const valid = ids.length > 0 && ids.length <= MAX_DESTINATIONS &&
    ids.every(Boolean) && new Set(ids).size === ids.length &&
    stops.every(x => x?.active && x.destinationAllowed) &&
    !ids.includes(pickup?.id);
  if (!valid || !pickup || !automatic) return { ids, stops, valid };
  const ordered = orderDestinations(pickup, stops).stops;
  return { ids: ordered.map(x => x.id), stops: ordered, valid };
}

export function destinationOptionsForRow(options, ids, index, pickupId) {
  return options.filter(x => x.id === ids[index] ||
    (x.id !== pickupId && !ids.some((id, i) => i !== index && id === x.id)));
}
