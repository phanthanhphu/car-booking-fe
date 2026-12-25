import {dispatchDisplayStatus} from "./carTripUtils.js";
// Shared local search/status semantics for the booking table and report export.
export function filterCarBookingRows(rows, { search = '', status = 'ALL' } = {}) {
  const query = search.trim().toLowerCase();
  return rows.filter((r) => {
    const effectiveStatus=dispatchDisplayStatus(r,true);
    if (status !== 'ALL' && effectiveStatus !== status) return false;
    if (!query) return true;
    const text = [r.pickupLocation, r.destination, r.purpose, r.requesterName,
      r.requesterEmail, r.managerEmail, r.assignedVehiclePlate]
      .filter(Boolean).join(' ').toLowerCase();
    return text.includes(query);
  });
}
