import { useEffect, useState } from 'preact/hooks';
import { getStoredUnitSystem, setStoredUnitSystem } from '../lib/storage';
import type { UnitSystem } from '../lib/units';

type BrineMode = 'wet-salt' | 'buttermilk' | 'acid-marinade';

interface Preset {
  id: BrineMode;
  label: string;
  useCase: string;
  duration: string;
  mechanism: string;
}

const PRESETS: Preset[] = [
  {
    id: 'wet-salt',
    label: 'Equilibrium Salt Brine (5%)',
    useCase: 'Ruffed grouse, pheasant, wild turkey, brook trout & smoked fish',
    duration: '4–12 hours (fish: 45–90 mins)',
    mechanism: 'Osmotic salinity relaxes lean muscle fibres and retains internal moisture during dry heat.',
  },
  {
    id: 'buttermilk',
    label: 'Enzymatic Buttermilk Soak',
    useCase: 'Diver/sea ducks, mature rutting bucks, wild turkey nuggets',
    duration: '4–12 hours chilled (1–3°C)',
    mechanism: 'Lactic acid gently denatures surface proteins and neutralizes volatile iron/marsh aromatics.',
  },
  {
    id: 'acid-marinade',
    label: 'Balanced Acid & Oil Marinade',
    useCase: 'Mature moose/elk/venison steaks, wild boar shoulder, tough cuts',
    duration: '2–6 hours (never exceed 12h)',
    mechanism: 'Controlled 1:3 acid-to-oil ratio tenderizes exterior without chemically "cooking" the surface.',
  },
];

export default function BrineCalculator() {
  const [mode, setMode] = useState<BrineMode>('wet-salt');
  const [weightKg, setWeightKg] = useState<number>(1.0);
  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [contextBanner, setContextBanner] = useState<{ recipe: string; species: string } | null>(null);

  useEffect(() => {
    setUnit(getStoredUnitSystem());

    const params = new URLSearchParams(window.location.search);
    const paramKg = parseFloat(params.get('weightKg') || '');
    const paramLb = parseFloat(params.get('weight') || '');
    if (!Number.isNaN(paramKg) && paramKg >= 0.25 && paramKg <= 5.5) {
      setWeightKg(Math.round(paramKg * 4) / 4);
    } else if (!Number.isNaN(paramLb) && paramLb >= 0.5 && paramLb <= 12) {
      const converted = Math.min(5.5, Math.max(0.25, Math.round(paramLb * 0.453592 * 4) / 4));
      setWeightKg(converted);
    }

    const paramMode = params.get('mode') as BrineMode | null;
    if (paramMode && ['wet-salt', 'buttermilk', 'acid-marinade'].includes(paramMode)) {
      setMode(paramMode);
    }
    const paramRecipe = params.get('recipe');
    const paramSpecies = params.get('species');
    if (paramRecipe || paramSpecies) {
      setContextBanner({
        recipe: paramRecipe || '',
        species: paramSpecies || '',
      });
    }
  }, []);

  const handleUnitChange = (next: UnitSystem) => {
    setUnit(next);
    setStoredUnitSystem(next);
  };

  const weightGrams = weightKg * 1000;
  const weightLbs = weightKg * 2.20462;
  const activePreset = PRESETS.find((p) => p.id === mode) || PRESETS[0];

  const waterMl = Math.round(weightGrams * 1.0);
  const saltGrams = Math.round(waterMl * 0.05);
  const sugarGrams = Math.round(waterMl * 0.025);

  const buttermilkMl = Math.round(weightGrams * 0.55);
  const buttermilkSaltGrams = Math.round(weightGrams * 0.012);

  const oilMl = Math.round(weightGrams * 0.12);
  const acidMl = Math.round(oilMl / 3);
  const marinadeSaltGrams = Math.round(weightGrams * 0.015);

  const fmtVol = (ml: number) => {
    if (unit === 'metric') {
      return ml >= 1000 ? `${(ml / 1000).toFixed(2).replace(/\.?0+$/, '')} L (${ml} ml)` : `${ml} ml`;
    }
    return `${(ml / 250).toFixed(2).replace(/\.?0+$/, '')} cups`;
  };

  const fmtMass = (g: number, label = 'tbsp kosher') =>
    unit === 'metric'
      ? `${g} g`
      : `${(g / 15).toFixed(1).replace(/\.0$/, '')} ${label} (${g} g)`;

  return (
    <div class="rounded-lg border border-stone-border bg-white p-5 sm:p-6">
      {contextBanner && (
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-pine/30 bg-pine-soft/70 px-3.5 py-2.5 text-xs text-pine">
          <span>
            <strong>Pre-loaded from Recipe:</strong>{' '}
            {contextBanner.recipe || contextBanner.species}
            {contextBanner.recipe && contextBanner.species ? ` (${contextBanner.species})` : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setContextBanner(null);
              window.history.replaceState({}, '', '/guides#brining');
            }}
            class="font-semibold underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      <div class="flex flex-wrap items-start justify-between gap-4 border-b border-stone-border pb-4">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-pine">
            Interactive Canadian Metric Calculator
          </p>
          <h3 class="mt-1 font-editorial text-2xl font-semibold text-ink">
            Osmotic &amp; Enzymatic Brine Ratios
          </h3>
        </div>

        <div class="inline-flex rounded-md border border-stone-border bg-canvas p-0.5" role="group" aria-label="Calculator units">
          <button
            type="button"
            onClick={() => handleUnitChange('metric')}
            class={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              unit === 'metric' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
            }`}
          >
            kg / g / ml
          </button>
          <button
            type="button"
            onClick={() => handleUnitChange('imperial')}
            class={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              unit === 'imperial' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
            }`}
          >
            lb / cups
          </button>
        </div>
      </div>

      {/* Mode Selector */}
      <div class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PRESETS.map((p) => (
          <button
            type="button"
            key={p.id}
            onClick={() => setMode(p.id)}
            aria-pressed={mode === p.id}
            class={`rounded-md border p-3 text-left transition-colors cursor-pointer ${
              mode === p.id
                ? 'border-pine bg-pine-soft/70 text-ink'
                : 'border-stone-border bg-canvas text-ink-muted hover:border-pine/50'
            }`}
          >
            <p class="text-sm font-semibold text-ink">{p.label}</p>
            <p class="mt-1 text-xs text-ink-muted">{p.useCase}</p>
          </button>
        ))}
      </div>

      {/* Weight Input (Metric kg native slider) */}
      <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-md bg-canvas p-4">
        <label for="meat-weight-range" class="text-sm font-medium text-ink">
          Trimmed Meat Weight:{' '}
          <strong class="font-semibold tabular-nums text-pine">
            {unit === 'metric'
              ? weightKg < 1
                ? `${Math.round(weightGrams)} g`
                : `${weightKg.toFixed(2).replace(/\.?0+$/, '')} kg (${Math.round(weightGrams)} g)`
              : `${weightLbs.toFixed(1).replace(/\.0$/, '')} lb`}
          </strong>
        </label>
        <input
          id="meat-weight-range"
          type="range"
          min="0.25"
          max="5.5"
          step="0.25"
          value={weightKg}
          onInput={(e) => setWeightKg(parseFloat((e.target as HTMLInputElement).value))}
          class="w-full sm:w-64 accent-pine"
        />
      </div>

      {/* Calculated Output */}
      <div class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {mode === 'wet-salt' && (
          <>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Cold Water</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-ink">{fmtVol(waterMl)}</p>
            </div>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Coarse Kosher Salt (5%)</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-pine">{fmtMass(saltGrams)}</p>
            </div>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Brown Sugar / Maple (Optional)</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-ink">{fmtMass(sugarGrams, 'tbsp')}</p>
            </div>
          </>
        )}

        {mode === 'buttermilk' && (
          <>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Cultured Buttermilk</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-ink">{fmtVol(buttermilkMl)}</p>
            </div>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Kosher Salt (1.2%)</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-pine">{fmtMass(buttermilkSaltGrams)}</p>
            </div>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Soak Window</p>
              <p class="mt-1 text-base font-semibold text-amber">{activePreset.duration}</p>
            </div>
          </>
        )}

        {mode === 'acid-marinade' && (
          <>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Neutral / Canola Oil (3 parts)</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-ink">{fmtVol(oilMl)}</p>
            </div>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Vinegar / Citrus (1 part)</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-amber">{fmtVol(acidMl)}</p>
            </div>
            <div class="rounded-md border border-stone-border bg-canvas p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Kosher Salt (1.5%)</p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-pine">{fmtMass(marinadeSaltGrams)}</p>
            </div>
          </>
        )}
      </div>

      <p class="mt-4 text-xs leading-relaxed text-ink-muted">
        <strong class="font-semibold text-ink">How it works:</strong> {activePreset.mechanism}{' '}
        <span class="text-pine font-medium">Recommended window: {activePreset.duration}.</span>
      </p>
    </div>
  );
}
