import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  SPECIES_OPTIONS,
  CUT_CATEGORY_OPTIONS,
  ENVIRONMENT_OPTIONS,
  PRIMARY_HEAT_OPTIONS,
  FLAVOR_PROFILE_OPTIONS,
  formatMinutes,
} from '../lib/taxonomy';
import { getRecipeBox, toggleRecipeInBox, getStoredUnitSystem } from '../lib/storage';
import { formatTemp, type UnitSystem } from '../lib/units';

export interface RecipeSummary {
  slug: string;
  title: string;
  description: string;
  pubDate: string;
  species: string;
  cut: string;
  cutCategory: string;
  environment: string;
  primaryHeat: string;
  flavorProfile: string;
  prepTime: number;
  cookTime: number;
  cureNote?: string;
  targetTempF: number;
  heroImage: string;
  heroAlt: string;
}

interface Props {
  recipes: RecipeSummary[];
}

export default function FilterableRecipeGrid({ recipes }: Props) {
  const [species, setSpecies] = useState('');
  const [cutCategory, setCutCategory] = useState('');
  const [environment, setEnvironment] = useState('');
  const [primaryHeat, setPrimaryHeat] = useState('');
  const [flavorProfile, setFlavorProfile] = useState('');
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('imperial');

  useEffect(() => {
    setSavedSlugs(getRecipeBox());
    setUnitSystem(getStoredUnitSystem());

    const params = new URLSearchParams(window.location.search);
    if (params.get('species')) setSpecies(params.get('species') || '');
    if (params.get('cut')) setCutCategory(params.get('cut') || '');
    if (params.get('env')) setEnvironment(params.get('env') || '');
    if (params.get('heat')) setPrimaryHeat(params.get('heat') || '');
    if (params.get('flavor')) setFlavorProfile(params.get('flavor') || '');

    const onBox = () => setSavedSlugs(getRecipeBox());
    const onUnit = () => setUnitSystem(getStoredUnitSystem());
    window.addEventListener('fe:box-change', onBox);
    window.addEventListener('fe:unit-change', onUnit);
    return () => {
      window.removeEventListener('fe:box-change', onBox);
      window.removeEventListener('fe:unit-change', onUnit);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (species) params.set('species', species);
    if (cutCategory) params.set('cut', cutCategory);
    if (environment) params.set('env', environment);
    if (primaryHeat) params.set('heat', primaryHeat);
    if (flavorProfile) params.set('flavor', flavorProfile);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, '', nextUrl);
  }, [species, cutCategory, environment, primaryHeat, flavorProfile]);

  const filtered = useMemo(() => {
    return recipes.filter((r) => {
      if (species && r.species !== species) return false;
      if (cutCategory && r.cutCategory !== cutCategory) return false;
      if (environment && r.environment !== environment) return false;
      if (primaryHeat && r.primaryHeat !== primaryHeat) return false;
      if (flavorProfile && r.flavorProfile !== flavorProfile) return false;
      return true;
    });
  }, [recipes, species, cutCategory, environment, primaryHeat, flavorProfile]);

  const hasFilters = Boolean(species || cutCategory || environment || primaryHeat || flavorProfile);

  const resetFilters = () => {
    setSpecies('');
    setCutCategory('');
    setEnvironment('');
    setPrimaryHeat('');
    setFlavorProfile('');
  };

  const handleToggleSave = (e: Event, slug: string) => {
    e.preventDefault();
    e.stopPropagation();
    toggleRecipeInBox(slug);
    setSavedSlugs(getRecipeBox());
  };

  return (
    <section aria-label="Filterable Recipe Index">
      {/* Multi-Dimensional Filter Panel */}
      <div class="rounded-lg border border-stone-border bg-white p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-border">
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold uppercase tracking-[0.14em] text-pine">
              Filter by Harvest &amp; Heat
            </span>
            <span class="tabular-nums rounded-full bg-canvas-subtle px-2 py-0.5 text-xs font-medium text-ink-muted">
              {filtered.length} of {recipes.length}
            </span>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              class="text-xs font-medium text-amber hover:underline cursor-pointer"
            >
              Clear all filters
            </button>
          )}
        </div>

        {/* Quick Species Pills */}
        <div class="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by species">
          <button
            type="button"
            onClick={() => setSpecies('')}
            class={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              species === ''
                ? 'bg-pine text-canvas'
                : 'border border-stone-border bg-canvas text-ink-muted hover:border-pine hover:text-ink'
            }`}
          >
            All Species
          </button>
          {SPECIES_OPTIONS.map((opt) => (
            <button
              type="button"
              key={opt}
              onClick={() => setSpecies(species === opt ? '' : opt)}
              class={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                species === opt
                  ? 'bg-pine text-canvas'
                  : 'border border-stone-border bg-canvas text-ink-muted hover:border-pine hover:text-ink'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        {/* Secondary Taxonomy Selectors */}
        <div class="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <label class="block">
            <span class="block text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
              Cut &amp; Mechanical State
            </span>
            <select
              value={cutCategory}
              onChange={(e) => setCutCategory((e.target as HTMLSelectElement).value)}
              class="w-full rounded-md border border-stone-border bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-pine focus:outline-none"
            >
              <option value="">Any Cut</option>
              {CUT_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>

          <label class="block">
            <span class="block text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
              Cook Environment
            </span>
            <select
              value={environment}
              onChange={(e) => setEnvironment((e.target as HTMLSelectElement).value)}
              class="w-full rounded-md border border-stone-border bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-pine focus:outline-none"
            >
              <option value="">Any Environment</option>
              {ENVIRONMENT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>

          <label class="block">
            <span class="block text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
              Primary Heat Source
            </span>
            <select
              value={primaryHeat}
              onChange={(e) => setPrimaryHeat((e.target as HTMLSelectElement).value)}
              class="w-full rounded-md border border-stone-border bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-pine focus:outline-none"
            >
              <option value="">Any Heat Source</option>
              {PRIMARY_HEAT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>

          <label class="block">
            <span class="block text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
              Flavor Profile
            </span>
            <select
              value={flavorProfile}
              onChange={(e) => setFlavorProfile((e.target as HTMLSelectElement).value)}
              class="w-full rounded-md border border-stone-border bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-pine focus:outline-none"
            >
              <option value="">Any Flavor Profile</option>
              {FLAVOR_PROFILE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Recipe Grid */}
      {filtered.length === 0 ? (
        <div class="mt-10 rounded-lg border border-stone-border bg-white p-10 text-center">
          <p class="font-editorial text-xl font-semibold text-ink">No matching recipes</p>
          <p class="mt-1.5 text-sm text-ink-muted">
            Try clearing one of your harvest or heat filters to broaden the index.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            class="mt-4 rounded-md bg-pine px-4 py-2 text-sm font-medium text-canvas hover:bg-pine-dark cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div class="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r, idx) => {
            const isSaved = savedSlugs.includes(r.slug);
            const isLcpCandidate = idx < 2;
            return (
              <article
                key={r.slug}
                class="group flex flex-col overflow-hidden rounded-lg border border-stone-border bg-white transition-shadow hover:shadow-md"
              >
                <a href={`/recipes/${r.slug}`} class="relative block aspect-[16/10] overflow-hidden bg-canvas-subtle">
                  <img
                    src={r.heroImage}
                    alt={r.heroAlt}
                    width={640}
                    height={400}
                    loading={isLcpCandidate ? 'eager' : 'lazy'}
                    decoding={isLcpCandidate ? 'sync' : 'async'}
                    {...(isLcpCandidate ? ({ fetchpriority: 'high' } as any) : {})}
                    class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div class="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    <span class="rounded bg-ink/80 px-2 py-0.5 text-[11px] font-medium tracking-wide text-canvas backdrop-blur-xs">
                      {r.species}
                    </span>
                    <span
                      class={`rounded px-2 py-0.5 text-[11px] font-medium backdrop-blur-xs ${
                        r.environment === 'Open Flame / Wild'
                          ? 'bg-amber/90 text-white'
                          : r.environment === 'Dual-Mode'
                          ? 'bg-pine/90 text-white'
                          : 'bg-white/90 text-ink'
                      }`}
                    >
                      {r.environment}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleToggleSave(e, r.slug)}
                    aria-label={isSaved ? `Remove ${r.title} from Recipe Box` : `Save ${r.title} to Recipe Box`}
                    aria-pressed={isSaved}
                    class={`absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                      isSaved
                        ? 'border-pine bg-pine text-canvas'
                        : 'border-white/40 bg-ink/60 text-canvas hover:bg-pine'
                    }`}
                  >
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                    </svg>
                  </button>
                </a>

                <div class="flex flex-1 flex-col p-4 sm:p-5">
                  <div class="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    <span>{r.cut}</span>
                    <span>{r.primaryHeat}</span>
                  </div>

                  <h2 class="mt-1.5 font-editorial text-lg font-semibold leading-snug text-ink group-hover:text-pine transition-colors">
                    <a href={`/recipes/${r.slug}`}>{r.title}</a>
                  </h2>

                  <p class="mt-2 line-clamp-2 text-sm text-ink-muted leading-relaxed">
                    {r.description}
                  </p>

                  <div class="mt-auto pt-4 flex items-center justify-between border-t border-stone-border/70 text-xs tabular-nums text-ink-muted">
                    <div class="flex items-center gap-3">
                      <span>
                        <strong class="font-semibold text-ink">Pull:</strong> {formatTemp(r.targetTempF, unitSystem)}
                      </span>
                      <span>
                        <strong class="font-semibold text-ink">Time:</strong> {formatMinutes(r.prepTime + r.cookTime)}
                        {r.cureNote ? ` (${r.cureNote})` : ''}
                      </span>
                    </div>
                    <a href={`/recipes/${r.slug}`} class="font-medium text-pine hover:underline">
                      Cook →
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
