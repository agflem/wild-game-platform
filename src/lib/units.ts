export type UnitSystem = 'metric' | 'imperial';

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

export function fToC(tempF: number): number {
  return Math.round(((tempF - 32) * 5) / 9);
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

  // Canadian Metric conversions (g, kg, ml, L, cm)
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
    const ml = Math.round((scaled * 250) / 5) * 5; // Canadian metric cup = 250 ml
    if (ml >= 1000) {
      return { displayQty: (ml / 1000).toFixed(2).replace(/\.?0+$/, ''), displayUnit: 'L' };
    }
    return { displayQty: String(ml), displayUnit: 'ml' };
  }

  if (u === 'tbsp') {
    const ml = Math.round(scaled * 15);
    return { displayQty: String(ml), displayUnit: 'ml' };
  }

  if (u === 'tsp') {
    const ml = Number((scaled * 5).toFixed(1).replace(/\.0$/, ''));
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

export function formatTemp(tempF: number, system: UnitSystem = 'metric'): string {
  if (system === 'imperial') return `${tempF}°F`;
  return `${fToC(tempF)}°C`;
}

export function formatThermalSummary(
  pullTempF: number,
  targetTempF: number,
  system: UnitSystem = 'metric'
): string {
  if (pullTempF === targetTempF) {
    return formatTemp(targetTempF, system);
  }
  return `${formatTemp(pullTempF, system)} → ${formatTemp(targetTempF, system)}`;
}

export function formatWeightDisplay(weightLbs: number, system: UnitSystem = 'metric'): string {
  if (system === 'imperial') {
    return `${weightLbs.toFixed(1).replace(/\.0$/, '')} lb`;
  }
  const grams = Math.round(weightLbs * 453.592);
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`;
  }
  return `${Math.round(grams / 5) * 5} g`;
}

/**
 * Converts inline Fahrenheit values and ranges in recipe prose (e.g. "125–128°F",
 * "130°F–132°F", "300°F", "165°F+") into Celsius when viewing in metric mode.
 */
export function localizeTemps(text: string, system: UnitSystem = 'metric'): string {
  if (!text || system === 'imperial') return text;

  // Strip redundant parenthetical Celsius like "129°F (54°C)" first so we don't produce "54°C (54°C)"
  let out = text.replace(/(\d+)°F\s*\(\d+°C\)/g, '$1°F');

  // Ranges with °F on both sides: "130°F–132°F" or "185°F-200°F"
  out = out.replace(/(\d+)°F\s*([–-])\s*(\d+)°F(\+?)/g, (_m, a, dash, b, plus) => {
    return `${fToC(Number(a))}${dash}${fToC(Number(b))}°C${plus}`;
  });

  // Ranges with °F at end: "125–128°F" or "34-38°F"
  out = out.replace(/(\d+)\s*([–-])\s*(\d+)°F(\+?)/g, (_m, a, dash, b, plus) => {
    return `${fToC(Number(a))}${dash}${fToC(Number(b))}°C${plus}`;
  });

  // Single temperatures: "300°F", "165°F+", "<85°F"
  out = out.replace(/(\d+)°F(\+?)/g, (_m, a, plus) => {
    return `${fToC(Number(a))}°C${plus}`;
  });

  return out;
}

export function formatIngredientLine(
  ing: IngredientItem,
  scale = 1,
  system: UnitSystem = 'metric'
): string {
  const { displayQty, displayUnit } = convertMeasurement(ing.qty, ing.unit, scale, system);
  const parts = [displayQty, displayUnit, ing.item].filter(Boolean);
  const base = parts.join(' ');
  return ing.note ? `${base}, ${ing.note}` : base;
}
