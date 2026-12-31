import { useEffect, useState } from 'preact/hooks';
import {
  buildBrineUrl,
  buildThermalUrl,
  getRecipeBox,
  getRecipeScales,
  getStoredUnitSystem,
  setRecipeScale,
  setStoredUnitSystem,
  toggleRecipeInBox,
} from '../lib/storage';
import { formatMinutes } from '../lib/taxonomy';
import { formatThermalSummary, formatWeightDisplay, type UnitSystem } from '../lib/units';
import type { RecipeSummary } from './FilterableRecipeGrid';

interface Props {
  allRecipes: RecipeSummary[];
}

const SCALES = [0.5, 1, 2, 4] as const;

export default function FieldRecipeBox({ allRecipes }: Props) {
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);
  const [scales, setScales] = useState<Record<string, number>>({});
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSavedSlugs(getRecipeBox());
    setScales(getRecipeScales());
    setUnitSystem(getStoredUnitSystem());
    setLoaded(true);

    const syncBox = () => setSavedSlugs(getRecipeBox());
    const syncScales = () => setScales(getRecipeScales());
    const syncUnit = () => setUnitSystem(getStoredUnitSystem());

    window.addEventListener('fe:box-change', syncBox);
    window.addEventListener('fe:scale-change', syncScales);
    window.addEventListener('fe:unit-change', syncUnit);
    return () => {
      window.removeEventListener('fe:box-change', syncBox);
      window.removeEventListener('fe:scale-change', syncScales);
      window.removeEventListener('fe:unit-change', syncUnit);
    };
  }, []);

  const savedRecipes = allRecipes.filter((r) => savedSlugs.includes(r.slug));

  const handleRemove = (slug: string) => {
    toggleRecipeInBox(slug);
    setSavedSlugs(getRecipeBox());
  };

  const handleScale = (slug: string, scale: number) => {
    setRecipeScale(slug, scale);
    setScales(getRecipeScales());
  };

  const handleUnit = (next: UnitSystem) => {
    setUnitSystem(next);
    setStoredUnitSystem(next);
  };

  if (!loaded) {
    return <p class="py-12 text-center text-sm text-ink-muted">Loading your offline Field Recipe Box…</p>;
  }

  if (savedRecipes.length === 0) {
    return (
      <div class="rounded-lg border border-stone-border bg-white p-10 text-center">
        <p class="font-editorial text-2xl font-semibold text-ink">Your Field Recipe Box is empty</p>
        <p class="mt-2 max-w-md mx-auto text-sm text-ink-muted">
          Bookmark any recipe to save custom batch scaling and pass species &amp; metric meat weight directly into the Brine Calculator and Thermal Safety Matrix—stored offline in your browser.
        </p>
        <a
          href="/"
          class="mt-5 inline-flex rounded-md bg-pine px-4 py-2 text-sm font-semibold text-canvas hover:bg-pine-dark transition-colors"
        >
          Browse {allRecipes.length} Wild Game Recipes
        </a>
      </div>
    );
  }

  return (
    <div>
      {/* Box Toolbar */}
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-border bg-white px-4 py-3">
        <p class="text-sm text-ink-muted">
          <strong class="font-semibold tabular-nums text-ink">{savedRecipes.length}</strong> saved{' '}
          {savedRecipes.length === 1 ? 'recipe' : 'recipes'} · Batch scales sync with Cook Mode &amp; Brine Calculator
        </p>
        <div class="inline-flex rounded-md border border-stone-border bg-canvas p-0.5" role="group" aria-label="Unit system">
          <button
            type="button"
            onClick={() => handleUnit('metric')}
            class={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              unitSystem === 'metric' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
            }`}
          >
            g / °C
          </button>
          <button
            type="button"
            onClick={() => handleUnit('imperial')}
            class={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              unitSystem === 'imperial' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
            }`}
          >
            oz / °F
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {savedRecipes.map((r) => {
          const scale = scales[r.slug] || 1;
          const baseWeight = r.meatWeightLbs || 1.5;
          const scaledWeight = baseWeight * scale;
          const brineHref = buildBrineUrl({
            species: r.species,
            weightLbs: scaledWeight,
            recipeTitle: r.title,
          });
          const thermalHref = buildThermalUrl(r.species, r.title);

          return (
            <article
              key={r.slug}
              class="flex flex-col overflow-hidden rounded-lg border border-stone-border bg-white"
            >
              <a href={`/recipes/${r.slug}`} class="block aspect-[16/10] overflow-hidden bg-canvas-subtle">
                <img
                  src={r.heroImage}
                  alt={r.heroAlt}
                  width={640}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  class="h-full w-full object-cover"
                />
              </a>
              <div class="flex flex-1 flex-col p-4">
                <p class="text-[11px] font-semibold uppercase tracking-wider text-pine">
                  {r.species} · {r.cut}
                </p>
                <h2 class="mt-1 font-editorial text-lg font-semibold text-ink">
                  <a href={`/recipes/${r.slug}`} class="hover:text-pine transition-colors">
                    {r.title}
                  </a>
                </h2>
                <p class="mt-1.5 text-xs tabular-nums text-ink-muted">
                  Temp {formatThermalSummary(r.pullTempF, r.targetTempF, unitSystem)} · {formatMinutes(r.prepTime + r.cookTime)} · {r.environment}
                </p>

                {/* Persistent Batch Scaler */}
                <div class="mt-3 flex items-center justify-between gap-2 rounded-md bg-canvas px-2.5 py-2">
                  <span class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Batch Scale
                  </span>
                  <div class="inline-flex rounded border border-stone-border bg-white p-0.5">
                    {SCALES.map((s) => (
                      <button
                        type="button"
                        key={s}
                        onClick={() => handleScale(r.slug, s)}
                        aria-pressed={scale === s}
                        class={`rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer ${
                          scale === s ? 'bg-pine text-canvas' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stateful Utility Tool Deep Links */}
                <div class="mt-3 flex flex-wrap gap-1.5">
                  {r.species === 'Foraged & Wild Edibles' ? (
                    <a
                      href="/guides#foraging"
                      class="rounded border border-stone-border bg-canvas px-2 py-1 text-[11px] font-medium text-ink hover:border-pine hover:text-pine transition-colors"
                    >
                      Foraging Safety Guide →
                    </a>
                  ) : (
                    <a
                      href={brineHref}
                      class="rounded border border-stone-border bg-canvas px-2 py-1 text-[11px] font-medium text-ink hover:border-pine hover:text-pine transition-colors"
                    >
                      Brine Calc ({formatWeightDisplay(scaledWeight, unitSystem)}) →
                    </a>
                  )}
                  <a
                    href={thermalHref}
                    class="rounded border border-stone-border bg-canvas px-2 py-1 text-[11px] font-medium text-ink hover:border-amber hover:text-amber transition-colors"
                  >
                    Thermal Matrix →
                  </a>
                </div>

                <div class="mt-auto pt-4 flex items-center justify-between border-t border-stone-border/70">
                  <a
                    href={`/recipes/${r.slug}`}
                    class="text-xs font-semibold text-pine hover:underline"
                  >
                    Open Recipe →
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRemove(r.slug)}
                    class="text-xs text-ink-muted hover:text-amber cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
