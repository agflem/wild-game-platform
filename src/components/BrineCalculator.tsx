import { useState } from 'preact/hooks';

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
    useCase: 'Upland birds, wild turkey, trout & smoked fish',
    duration: '4–12 hours (fish: 45–90 mins)',
    mechanism: 'Osmotic salinity relaxes lean muscle fibers and retains internal moisture during dry heat.',
  },
  {
    id: 'buttermilk',
    label: 'Enzymatic Buttermilk Soak',
    useCase: 'Diver/sea ducks, mature rutting bucks, wild turkey nuggets',
    duration: '4–12 hours chilled (34–38°F)',
    mechanism: 'Lactic acid gently denatures surface proteins and neutralizes volatile iron/marsh aromatics.',
  },
  {
    id: 'acid-marinade',
    label: 'Balanced Acid & Oil Marinade',
    useCase: 'Mature elk/venison steaks, wild boar shoulder, tough cuts',
    duration: '2–6 hours (never exceed 12h)',
    mechanism: 'Controlled 1:3 acid-to-oil ratio tenderizes exterior without chemically "cooking" the surface.',
  },
];

export default function BrineCalculator() {
  const [mode, setMode] = useState<BrineMode>('wet-salt');
  const [weightLbs, setWeightLbs] = useState<number>(2);
  const [unit, setUnit] = useState<'imperial' | 'metric'>('imperial');

  const weightGrams = weightLbs * 453.592;
  const activePreset = PRESETS.find((p) => p.id === mode) || PRESETS[0];

  // Calculations
  const waterMl = Math.round(weightGrams * 1.0); // 1:1 water to meat weight for full submersion
  const saltGrams = Math.round(waterMl * 0.05); // 5% brine
  const sugarGrams = Math.round(waterMl * 0.025); // 2.5% brown sugar

  const buttermilkMl = Math.round(weightGrams * 0.55);
  const buttermilkSaltGrams = Math.round(weightGrams * 0.012);

  const oilMl = Math.round(weightGrams * 0.12);
  const acidMl = Math.round(oilMl / 3);
  const marinadeSaltGrams = Math.round(weightGrams * 0.015);

  const fmtVol = (ml: number) =>
    unit === 'metric' ? `${ml} ml` : `${(ml / 236.588).toFixed(2).replace(/\.?0+$/, '')} cups`;

  const fmtMass = (g: number, label = 'tbsp kosher') =>
    unit === 'metric'
      ? `${g} g`
      : `${(g / 15).toFixed(1).replace(/\.0$/, '')} ${label} (${g}g)`;

  return (
    <div class="rounded-lg border border-stone-border bg-white p-5 sm:p-6">
      <div class="flex flex-wrap items-start justify-between gap-4 border-b border-stone-border pb-4">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-pine">
            Interactive Field Calculator
          </p>
          <h3 class="mt-1 font-editorial text-2xl font-semibold text-ink">
            Osmotic &amp; Enzymatic Brine Ratios
          </h3>
        </div>

        <div class="inline-flex rounded-md border border-stone-border bg-canvas p-0.5" role="group" aria-label="Calculator units">
          <button
            type="button"
            onClick={() => setUnit('imperial')}
            class={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              unit === 'imperial' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
            }`}
          >
            lbs / cups
          </button>
          <button
            type="button"
            onClick={() => setUnit('metric')}
            class={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              unit === 'metric' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
            }`}
          >
            g / ml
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

      {/* Weight Input */}
      <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-md bg-canvas p-4">
        <label for="meat-weight-range" class="text-sm font-medium text-ink">
          Trimmed Meat Weight:{' '}
          <strong class="font-semibold tabular-nums text-pine">
            {unit === 'imperial'
              ? `${weightLbs} lbs`
              : `${(weightGrams / 1000).toFixed(2)} kg (${Math.round(weightGrams)} g)`}
          </strong>
        </label>
        <input
          id="meat-weight-range"
          type="range"
          min="0.5"
          max="12"
          step="0.5"
          value={weightLbs}
          onInput={(e) => setWeightLbs(parseFloat((e.target as HTMLInputElement).value))}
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
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Brown Sugar (Optional)</p>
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
              <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Neutral / Olive Oil (3 parts)</p>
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
