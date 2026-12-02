// Model names take precedence over generic vehicle types. Never infer capacity from a photo.
export function defaultVehicleImageKey(name = '', type = '', seats) {
  const model = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const category = String(type || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/\binnova\b/.test(model)) return 'innova';
  if (/\bvios\b/.test(model)) return 'vios';
  if (/\bfortuner\b/.test(model)) return 'fortuner';
  if (/\btransit\b/.test(model)) return 'transit';
  if (/\bsolati\b/.test(model)) return 'solati';
  if (/\b(?:carnival|sedona)\b/.test(model)) return 'carnival';
  if (/\bxpander\b/.test(model)) return 'xpander';
  if (/\bsprinter\b/.test(model)) return 'sprinter';
  if (/\byaris\b/.test(model) && !/\bcross\b/.test(model)) return 'yaris';
  if (/van|bus|shuttle|solati|sprinter|hiace|minibus|\bxe khach\b/.test(`${model} ${category}`) || Number(seats)>8) return 'van';
  if (/suv|crossover|everest|santa fe|tucson|sorento|cr-v|cx-5/.test(`${model} ${category}`)) return 'suv';
  if (/mpv|carnival|xpander|ertiga|avanza|veloz|stargazer/.test(`${model} ${category}`)) return 'mpv';
  if (/sedan|hatchback|accent|camry|city|cerato|k3|mazda\s*3|altis/.test(`${model} ${category}`)) return 'sedan';
  return null; // Do not mislabel unidentified vehicles.
}
