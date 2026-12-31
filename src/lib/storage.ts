import type { UnitSystem } from './units';

const KEYS = {
  UNIT_SYSTEM: 'fe_unit_system',
  COOK_ENV: 'fe_cook_env',
  RECIPE_BOX: 'fe_recipe_box',
  RECIPE_SCALES: 'fe_recipe_scales',
} as const;

export type CookEnv = 'modern' | 'campfire';

export function getStoredUnitSystem(): UnitSystem {
  if (typeof window === 'undefined') return 'metric';
  try {
    const v = localStorage.getItem(KEYS.UNIT_SYSTEM);
    return v === 'imperial' ? 'imperial' : 'metric';
  } catch {
    return 'metric';
  }
}

export function setStoredUnitSystem(system: UnitSystem): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KEYS.UNIT_SYSTEM, system);
    window.dispatchEvent(new CustomEvent('fe:unit-change', { detail: system }));
  } catch {
    // Ignore private mode storage errors
  }
}

export function getStoredCookEnv(): CookEnv {
  if (typeof window === 'undefined') return 'modern';
  try {
    const v = localStorage.getItem(KEYS.COOK_ENV);
    return v === 'campfire' ? 'campfire' : 'modern';
  } catch {
    return 'modern';
  }
}

export function setStoredCookEnv(env: CookEnv): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KEYS.COOK_ENV, env);
    window.dispatchEvent(new CustomEvent('fe:env-change', { detail: env }));
  } catch {
    // Ignore
  }
}

export function getRecipeBox(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEYS.RECIPE_BOX);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleRecipeInBox(slug: string): boolean {
  if (typeof window === 'undefined') return false;
  const current = new Set(getRecipeBox());
  let saved = false;
  if (current.has(slug)) {
    current.delete(slug);
    saved = false;
  } else {
    current.add(slug);
    saved = true;
  }
  const next = Array.from(current);
  try {
    localStorage.setItem(KEYS.RECIPE_BOX, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('fe:box-change', { detail: next }));
  } catch {
    // Ignore
  }
  return saved;
}

export function getRecipeScales(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(KEYS.RECIPE_SCALES);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getRecipeScale(slug: string): number {
  const scales = getRecipeScales();
  const val = scales[slug];
  return typeof val === 'number' && [0.5, 1, 2, 4].includes(val) ? val : 1;
}

export function setRecipeScale(slug: string, scale: number): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getRecipeScales();
    current[slug] = scale;
    localStorage.setItem(KEYS.RECIPE_SCALES, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent('fe:scale-change', { detail: { slug, scale } }));
  } catch {
    // Ignore
  }
}

export function suggestBrineMode(species: string): 'wet-salt' | 'buttermilk' | 'acid-marinade' {
  if (species === 'Waterfowl') return 'buttermilk';
  if (species === 'Upland Birds' || species === 'Freshwater Fish') return 'wet-salt';
  return 'acid-marinade';
}

export function buildBrineUrl(opts: {
  species: string;
  weightLbs: number;
  recipeTitle: string;
}): string {
  const weightKg = Math.min(5.5, Math.max(0.25, Math.round(opts.weightLbs * 0.453592 * 4) / 4));
  const params = new URLSearchParams({
    species: opts.species,
    weightKg: String(weightKg),
    mode: suggestBrineMode(opts.species),
    recipe: opts.recipeTitle,
  });
  return `/guides?${params.toString()}#brining`;
}

export function buildThermalUrl(species: string, recipeTitle?: string): string {
  const params = new URLSearchParams({ species });
  if (recipeTitle) params.set('recipe', recipeTitle);
  return `/guides?${params.toString()}#thermal`;
}
