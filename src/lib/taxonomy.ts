export const SPECIES_OPTIONS = [
  'Venison',
  'Moose',
  'Elk',
  'Waterfowl',
  'Upland Birds',
  'Small Game',
  'Freshwater Fish',
  'Big Game / Omnivore',
  'Foraged & Wild Edibles',
] as const;

export const CUT_CATEGORY_OPTIONS = [
  'Prime / Tender',
  'Tough / Collagen-Rich',
  'Trim & Ground',
  'Whole Carcass / Bird',
  'Fillets',
  'Foraged / Fungi & Greens',
] as const;

export const ENVIRONMENT_OPTIONS = [
  'Dual-Mode',
  'Open Flame / Wild',
  'Modern Kitchen',
] as const;

export const PRIMARY_HEAT_OPTIONS = [
  'Heavy Cast Iron',
  'Dutch Oven / Slow Braise',
  'Smoker / Pellet Grill',
  'Open Campfire / Live Coals',
  'Immersion Circulator (Sous Vide)',
] as const;

export const FLAVOR_PROFILE_OPTIONS = [
  'Traditional Iron & Herb',
  'Mild / Family-Forward',
  'Bold / Smoke & Spice',
  'Acidic / Vinegar & Glaze',
] as const;

export function formatMinutes(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function toIsoDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h > 0 && m > 0) return `PT${h}H${m}M`;
  if (h > 0) return `PT${h}H`;
  return `PT${m}M`;
}
