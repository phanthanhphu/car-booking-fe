// Configured corridor order; not GPS or distance optimization.
export const validOrder = n => Number.isInteger(n) && n >= 1 && n <= 999999;
export function orderDestinations(pickup, destinations) {
  const original = [...destinations];
  if (original.length < 2) return { stops: original, automatic: false, reason: 'single' };
  const ranks = [pickup?.sortOrder, ...original.map(x => x.sortOrder)];
  if (!ranks.every(validOrder) || new Set(ranks).size !== ranks.length)
    return { stops: original, automatic: false, reason: 'unconfigured' };
  const forward = original.every(x => x.sortOrder > pickup.sortOrder);
  const backward = original.every(x => x.sortOrder < pickup.sortOrder);
  if (!forward && !backward) return { stops: original, automatic: false, reason: 'mixed' };
  return { stops: original.sort((a,b) => (forward ? 1 : -1)*(a.sortOrder-b.sortOrder)), automatic: true, reason: null };
}
// Try both directions; only return a suggestion that preserves every request's stop order.
export function suggestSharedRoute(plan, locations, valid) {
  if (!plan || plan.length < 2) return null;
  const ranks = new Map(locations.filter(x=>x.active).map(x=>[x.id,x.sortOrder]));
  const values = plan.map(s=>ranks.get(s.id));
  if (!values.every(validOrder) || new Set(values).size !== values.length) return null;
  const ascending = [...plan].sort((a,b)=>ranks.get(a.id)-ranks.get(b.id)).map(s=>s.key);
  if (valid(ascending)) return ascending;
  const descending = [...ascending].reverse();
  return valid(descending) ? descending : null;
}
