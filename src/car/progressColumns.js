import { validOrder } from "./locationOrder.js";
import { companyInstant } from "../utils/date.js";

// Legacy name-only stops may use a directory entry only when the match is unique.
export function progressColumns(locations, trips) {
  const normalize = (v) =>
    String(v || "")
      .trim()
      .toLowerCase();
  const byName = new Map(),
    columns = new Map(),
    aliases = new Map();
  for (const l of locations) {
    const name = normalize(l.name);
    byName.set(name, byName.has(name) ? null : l);
    if (l.active !== false) columns.set("id:" + l.id, l);
  }
  const byId = new Map(locations.map((l) => ["id:" + l.id, l]));
  for (const t of trips)
    for (const s of t.stops) {
      const item =
        byId.get(s.key) ||
        (s.key.startsWith("name:") && byName.get(normalize(s.name)));
      const key = item ? "id:" + item.id : s.key;
      aliases.set(s.key, key);
      if (!columns.has(key)) columns.set(key, item || { name: s.name });
    }
  const rank = (l) => (validOrder(l.sortOrder) ? l.sortOrder : Infinity);
  const list = Array.from(columns, ([key, l]) => ({
    key,
    name: l.name,
    rank: rank(l),
    address: l.address,
  })).sort(
    (a, b) =>
      a.rank - b.rank ||
      a.name.localeCompare(b.name, "vi") ||
      a.key.localeCompare(b.key),
  );
  const index = new Map(list.map((l, i) => [l.key, i]));
  const keyOf = (s) => aliases.get(s.key) || s.key;
  return { list, keyOf, column: (s) => index.get(keyOf(s)) };
}

// Interpolate between scheduled stops, not between the outermost directory columns.
export function routeGeometry(trip, column, now) {
  const xs = trip.stops.map(column);
  const direction = xs.every((x, i) => !i || x > xs[i - 1])
    ? 1
    : xs.every((x, i) => !i || x < xs[i - 1])
      ? -1
      : 0;
  let car = null,
    previous = -Infinity,
    valid = true;
  const schedule = trip.stops.map((s, i) => {
    const arrive = companyInstant(
      i === 0 ? trip.start : (s.arrivalAt ?? s.departureAt),
    );
    const depart = companyInstant(
      i === xs.length - 1 ? trip.end : (s.departureAt ?? s.arrivalAt),
    );
    if (!(arrive > previous && depart >= arrive)) valid = false;
    previous = depart;
    return { arrive, depart };
  });
  if (trip.status === "COMPLETED" && xs.length) {
    car = xs[xs.length - 1];
  } else if (trip.status === "IN_PROGRESS" && xs.length) {
    car = xs[0];
    if (valid && Number.isFinite(now)) {
      for (let i = 1; i < xs.length; i++) {
        const start = schedule[i - 1].depart,
          end = schedule[i].arrive;
        if (now <= start) break;
        const ratio = end > start ? Math.min(1, (now - start) / (end - start)) : 1;
        car = xs[i - 1] + (xs[i] - xs[i - 1]) * ratio;
      }
    }
  }
  return { xs, car, direction, valid };
}

// Each vehicle occupies at most one position on the board:
// prefer an active IN_PROGRESS trip; otherwise the latest COMPLETED trip.
export function activeVehicleTripIds(trips) {
  const byVehicle = new Map();
  for (const t of trips || []) {
    if (t.status !== "IN_PROGRESS" && t.status !== "COMPLETED") continue;
    const vKey = t.vehicleId
      ? "id:" + t.vehicleId
      : t.plate
        ? "plate:" + String(t.plate).trim().toLowerCase()
        : null;
    if (!vKey) continue;
    const priority = t.status === "IN_PROGRESS" ? 2 : 1;
    const stamp = companyInstant(
      t.status === "COMPLETED" ? t.end || t.start : t.start || t.end,
    );
    const time = Number.isFinite(stamp) ? stamp : -Infinity;
    const prev = byVehicle.get(vKey);
    if (
      !prev ||
      priority > prev.priority ||
      (priority === prev.priority && time >= prev.time)
    ) {
      byVehicle.set(vKey, { id: t.id, priority, time });
    }
  }
  return new Set(Array.from(byVehicle.values(), (v) => v.id));
}
