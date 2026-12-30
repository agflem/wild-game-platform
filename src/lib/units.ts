export type UnitSystem = 'imperial' | 'metric';

export interface IngredientItem {
  qty: number | null;
  unit: string;
  item: string;
  note?: string;
  group?: string;
}

const FRACTIONS: Array<[number, string]> = [
  [0.125, '⅛'],
  [0.25, '¼'],
  [0.333, '⅓'],
  [0.5, '½'],
  [0.667, '⅔'],
  [0.75, '¾'],
];

export function formatQuantity(val: number): string {
  if (val <= 0) return '';
  const whole = Math.floor(val);
  const rem = val - whole;

  if (rem < 0.06) return whole === 0 ? '' : String(whole);
  if (rem > 0.94) return String(whole + 1);

  for (const [dec, glyph] of FRACTIONS) {
    if (Math.abs(rem - dec) < 0.05) {
      return whole > 0 ? `${whole} ${glyph}` : glyph;
    }
  }
  return Number(val.toFixed(1)).toString();
}

export function convertMeasurement(
  qty: number | null,
  unit: string,
  scale: number,
  system: UnitSystem
): { displayQty: string; displayUnit: string } {
  if (qty === null) {
    return { displayQty: '', displayUnit: unit };
  }

  const scaled = qty * scale;
  const u = unit.trim().toLowerCase();

  if (system === 'imperial') {
    return { displayQty: formatQuantity(scaled), displayUnit: unit };
  }

  // Metric conversions
  if (u === 'lb' || u === 'lbs') {
    const grams = Math.round(scaled * 453.592);
    if (grams >= 1000) {
      return { displayQty: (grams / 1000).toFixed(2).replace(/\.?0+$/, ''), displayUnit: 'kg' };
    }
    return { displayQty: String(Math.round(grams / 5) * 5), displayUnit: 'g' };
  }

  if (u === 'oz') {
    const grams = Math.round(scaled * 28.3495);
    return { displayQty: String(grams), displayUnit: 'g' };
  }

  if (u === 'cup' || u === 'cups') {
    const ml = Math.round((scaled * 236.588) / 5) * 5;
    return { displayQty: String(ml), displayUnit: 'ml' };
  }

  if (u === 'tbsp') {
    const ml = Math.round(scaled * 14.787);
    return { displayQty: String(ml), displayUnit: 'ml' };
  }

  if (u === 'tsp') {
    const ml = Number((scaled * 4.929).toFixed(1));
    return { displayQty: String(ml), displayUnit: 'ml' };
  }

  if (u === 'qt' || u === 'quart' || u === 'quarts') {
    const liters = Number((scaled * 0.946).toFixed(2));
    return { displayQty: String(liters), displayUnit: 'L' };
  }

  if (u === 'inch' || u === 'inches') {
    const cm = Number((scaled * 2.54).toFixed(1));
    return { displayQty: String(cm), displayUnit: 'cm' };
  }

  return { displayQty: formatQuantity(scaled), displayUnit: unit };
}

export function formatTemp(tempF: number, system: UnitSystem): string {
  if (system === 'imperial') return `${tempF}°F`;
  const tempC = Math.round(((tempF - 32) * 5) / 9);
  return `${tempC}°C`;
}

export function formatThermalSummary(
  pullTempF: number,
  targetTempF: number,
  system: UnitSystem
): string {
  if (pullTempF === targetTempF) {
    return formatTemp(targetTempF, system);
  }
  return `${formatTemp(pullTempF, system)} → ${formatTemp(targetTempF, system)}`;
}

export function formatIngredientLine(ing: IngredientItem, scale = 1, system: UnitSystem = 'imperial'): string {
  const { displayQty, displayUnit } = convertMeasurement(ing.qty, ing.unit, scale, system);
  const parts = [displayQty, displayUnit, ing.item].filter(Boolean);
  const base = parts.join(' ');
  return ing.note ? `${base}, ${ing.note}` : base;
}
