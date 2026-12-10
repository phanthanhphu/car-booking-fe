const clean = value => typeof value === 'string' ? value.trim() : '';
export function approvalRequester(booking, profile) {
  const matched = profile?.matched === true;
  return {
    matched,
    fullName: (matched && clean(profile.fullName)) || clean(booking.requesterName) || clean(booking.requesterEmail) || '—',
    department: (matched && clean(profile.department)) || clean(booking.department) || '—',
    designation: (matched && clean(profile.designation)) || '—',
    company: (matched && clean(profile.company)) || '—'
  };
}
// The server derives seat 1 from the requester at submission. Only update the
// display of that seat on a pending request; do not rewrite saved passenger data.
export function approvalPassengerBooking(booking, requester) {
  const rows = booking.passengerDetails;
  if (booking.status !== 'PENDING_APPROVAL' || !requester.matched || !Array.isArray(rows) || !rows.length || !rows[0]) return booking;
  const recordedName = clean(booking.requesterName) || clean(booking.requesterEmail);
  if (!recordedName || clean(rows[0].fullName).toLowerCase() !== recordedName.toLowerCase()) return booking;
  return {...booking, passengerDetails: rows.map((row,i)=>i===0?{...row,fullName:requester.fullName,department:requester.department==='—'?row.department:requester.department}:row)};
}
