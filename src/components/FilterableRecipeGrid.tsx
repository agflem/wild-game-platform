import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  SPECIES_OPTIONS,
  CUT_CATEGORY_OPTIONS,
  ENVIRONMENT_OPTIONS,
  PRIMARY_HEAT_OPTIONS,
  FLAVOR_PROFILE_OPTIONS,
  formatMinutes,
} from '../lib/taxonomy';
import {
  getRecipeBox,
  toggleRecipeInBox,
  getStoredUnitSystem,
  setStoredUnitSystem,
} from '../lib/storage';
import { formatThermalSummary, localizeTemps, type UnitSystem } from '../lib/units';
import { resolveSafetyFlags, type SafetyFlag } from '../lib/safety';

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
  pullTempF: number;
  targetTempF: number;
  meatWeightLbs?: number;
  harvestSeason?: string;
  region?: string;
  yieldNote?: string;
  safetyFlags?: SafetyFlag[];
  heroImage: string;
  heroAlt: string;
}

type SortKey = 'newest' | 'fastest' | 'lowest-temp' | 'highest-temp';
const SEASON_OPTIONS = ['Spring', 'Summer', 'Autumn', 'Winter', 'Year-Round'] as const;

interface Props {
  recipes: RecipeSummary[];
}

export default function FilterableRecipeGrid({ recipes }: Props) {
  const [species, setSpecies] = useState('');
  const [season, setSeason] = useState('');
  const [cutCategory, setCutCategory] = useState('');
  const [environment, setEnvironment] = useState('');
  const [primaryHeat, setPrimaryHeat] = useState('');
  const [flavorProfile, setFlavorProfile] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');

  useEffect(() => {
    setSavedSlugs(getRecipeBox());
    setUnitSystem(getStoredUnitSystem());

    const params = new URLSearchParams(window.location.search);
    if (params.get('species')) setSpecies(params.get('species') || '');
    if (params.get('season')) setSeason(params.get('season') || '');
    if (params.get('cut')) setCutCategory(params.get('cut') || '');
    if (params.get('env')) setEnvironment(params.get('env') || '');
    if (params.get('heat')) setPrimaryHeat(params.get('heat') || '');
    if (params.get('flavor')) setFlavorProfile(params.get('flavor') || '');
    const s = params.get('sort') as SortKey | null;
    if (s && ['newest', 'fastest', 'lowest-temp', 'highest-temp'].includes(s)) {
      setSortBy(s);
    }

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
    if (season) params.set('season', season);
    if (cutCategory) params.set('cut', cutCategory);
    if (environment) params.set('env', environment);
    if (primaryHeat) params.set('heat', primaryHeat);
    if (flavorProfile) params.set('flavor', flavorProfile);
    if (sortBy !== 'newest') params.set('sort', sortBy);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, '', nextUrl);
  }, [species, season, cutCategory, environment, primaryHeat, flavorProfile, sortBy]);

  const filtered = useMemo(() => {
    const matches = recipes.filter((r) => {
      if (species && r.species !== species) return false;
      if (season && r.harvestSeason !== season) return false;
      if (cutCategory && r.cutCategory !== cutCategory) return false;
      if (environment && r.environment !== environment) return false;
      if (primaryHeat && r.primaryHeat !== primaryHeat) return false;
      if (flavorProfile && r.flavorProfile !== flavorProfile) return false;
      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'fastest') return a.prepTime + a.cookTime - (b.prepTime + b.cookTime);
      if (sortBy === 'lowest-temp') return a.targetTempF - b.targetTempF;
      if (sortBy === 'highest-temp') return b.targetTempF - a.targetTempF;
      return b.pubDate.localeCompare(a.pubDate);
    });
  }, [recipes, species, season, cutCategory, environment, primaryHeat, flavorProfile, sortBy]);

  const drawerFilterCount =
    [season, cutCategory, environment, primaryHeat, flavorProfile].filter(Boolean).length +
    (sortBy !== 'newest' ? 1 : 0);

  const activeChips: Array<{ label: string; onRemove: () => void }> = [];
  if (species) activeChips.push({ label: species, onRemove: () => setSpecies('') });
  if (season) activeChips.push({ label: `Season: ${season}`, onRemove: () => setSeason('') });
  if (cutCategory) activeChips.push({ label: cutCategory, onRemove: () => setCutCategory('') });
  if (environment) activeChips.push({ label: environment, onRemove: () => setEnvironment('') });
  if (primaryHeat) activeChips.push({ label: primaryHeat, onRemove: () => setPrimaryHeat('') });
  if (flavorProfile) activeChips.push({ label: flavorProfile, onRemove: () => setFlavorProfile('') });
  if (sortBy !== 'newest') {
    const sortLabels: Record<SortKey, string> = {
      newest: 'Newest',
      fastest: 'Fastest Cook',
      'lowest-temp': 'Lowest Target Temp',
      'highest-temp': 'Highest Target Temp',
    };
    activeChips.push({ label: `Sort: ${sortLabels[sortBy]}`, onRemove: () => setSortBy('newest') });
  }

  const resetFilters = () => {
    setSpecies('');
    setSeason('');
    setCutCategory('');
    setEnvironment('');
    setPrimaryHeat('');
    setFlavorProfile('');
    setSortBy('newest');
  };

  const handleToggleSave = (e: Event, slug: string) => {
    e.preventDefault();
    e.stopPropagation();
    toggleRecipeInBox(slug);
    setSavedSlugs(getRecipeBox());
  };

  const handleUnitToggle = (next: UnitSystem) => {
    setUnitSystem(next);
    setStoredUnitSystem(next);
  };

  return (
    <section aria-label="Filterable Recipe Index">
      {/* Streamlined Single-Row Top Discovery Bar */}
      <div class="rounded-lg border border-stone-border bg-white p-3.5 sm:p-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Horizontally Scrollable Species Strip on Mobile */}
          <div
            class="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap"
            role="group"
            aria-label="Filter by species"
          >
            <button
              type="button"
              onClick={() => setSpecies('')}
              class={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                species === ''
                  ? 'bg-pine text-canvas'
                  : 'border border-stone-border bg-canvas text-ink-muted hover:border-pine hover:text-ink'
              }`}
            >
              All ({recipes.length})
            </button>
            {SPECIES_OPTIONS.map((opt) => (
              <button
                type="button"
                key={opt}
                onClick={() => setSpecies(species === opt ? '' : opt)}
                class={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  species === opt
                    ? 'bg-pine text-canvas'
                    : 'border border-stone-border bg-canvas text-ink-muted hover:border-pine hover:text-ink'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-expanded={drawerOpen}
              class={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                drawerOpen || drawerFilterCount > 0
                  ? 'border-pine bg-pine-soft text-pine'
                  : 'border-stone-border bg-canvas text-ink hover:border-pine'
              }`}
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M3 6h18M7 12h10M10 18h4" />
              </svg>
              <span>Filters &amp; Sort</span>
              {drawerFilterCount > 0 && (
                <span class="rounded-full bg-pine px-1.5 py-0.2 text-[10px] text-canvas tabular-nums">
                  {drawerFilterCount}
                </span>
              )}
            </button>

            <div class="inline-flex rounded-md border border-stone-border bg-canvas p-0.5" role="group" aria-label="Temperature unit">
              <button
                type="button"
                onClick={() => handleUnitToggle('metric')}
                class={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                  unitSystem === 'metric' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
                }`}
              >
                °C
              </button>
              <button
                type="button"
                onClick={() => handleUnitToggle('imperial')}
                class={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                  unitSystem === 'imperial' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
                }`}
              >
                °F
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Secondary Facets, Season & Sort Drawer */}
        {drawerOpen && (
          <div class="mt-3.5 pt-3.5 border-t border-stone-border grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <label class="block">
              <span class="block text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                Harvest Season
              </span>
              <select
                value={season}
                onChange={(e) => setSeason((e.target as HTMLSelectElement).value)}
                class="w-full rounded-md border border-stone-border bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-pine focus:outline-none"
              >
                <option value="">Any Season</option>
                {SEASON_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </label>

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

            <label class="block">
              <span class="block text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                Sort Order
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy((e.target as HTMLSelectElement).value as SortKey)}
                class="w-full rounded-md border border-stone-border bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-pine focus:outline-none"
              >
                <option value="newest">Newest Seasonal Drop</option>
                <option value="fastest">Fastest Total Cook Time</option>
                <option value="lowest-temp">Lowest Target Temp</option>
                <option value="highest-temp">Highest Target Temp</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Persistent Results Counter & Sticky Active-Filter Chip Bar */}
      <div
        aria-live="polite"
        class={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3.5 py-2 text-xs ${
          activeChips.length > 0
            ? 'sticky top-[57px] z-20 border border-pine/25 bg-canvas/95 backdrop-blur-sm shadow-xs'
            : 'text-ink-muted'
        }`}
      >
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-semibold tabular-nums text-pine mr-1">
            Showing {filtered.length} of {recipes.length} recipes
          </span>
          {activeChips.map((chip) => (
            <button
              type="button"
              key={chip.label}
              onClick={chip.onRemove}
              class="inline-flex items-center gap-1 rounded-full bg-pine-soft px-2.5 py-0.5 text-xs font-medium text-pine hover:bg-pine hover:text-canvas transition-colors cursor-pointer"
            >
              <span>{chip.label}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>

        <div class="flex items-center gap-3">
          {savedSlugs.length > 0 && (
            <a href="/box" class="font-medium text-pine hover:underline tabular-nums">
              {savedSlugs.length} in Recipe Box →
            </a>
          )}
          {activeChips.length > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              class="font-semibold text-amber hover:underline cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Full-Width Responsive Recipe Grid */}
      {filtered.length === 0 ? (
        <div class="mt-8 rounded-lg border border-stone-border bg-white p-10 text-center">
          <p class="font-editorial text-xl font-semibold text-ink">No matching recipes</p>
          <p class="mt-1.5 text-sm text-ink-muted">
            Try clearing one of your harvest, season, or heat filters to broaden the index.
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
        <div class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {filtered.map((r, idx) => {
            const isSaved = savedSlugs.includes(r.slug);
            const isLcpCandidate = idx < 4;
            const guardrails = resolveSafetyFlags(r.species, r.cutCategory, r.safetyFlags);
            const criticalGuardrail = guardrails.find((g) => g.severity === 'critical');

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
                    class={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSaved
                        ? 'border-pine bg-pine text-canvas shadow-xs'
                        : 'border-white/40 bg-ink/60 text-canvas hover:bg-pine'
                    }`}
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                    </svg>
                    {isSaved && <span>Saved</span>}
                  </button>
                </a>

                <div class="flex flex-1 flex-col p-4">
                  <div class="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    <span class="truncate">{r.cut}</span>
                    <span class="shrink-0">{r.harvestSeason || r.primaryHeat}</span>
                  </div>

                  <h2 class="mt-1.5 font-editorial text-lg font-semibold leading-snug text-ink group-hover:text-pine transition-colors">
                    <a href={`/recipes/${r.slug}`}>{r.title}</a>
                  </h2>

                  <p class="mt-2 line-clamp-2 text-sm text-ink-muted leading-relaxed">
                    {localizeTemps(r.description, unitSystem)}
                  </p>

                  {criticalGuardrail && (
                    <p class="mt-2.5 inline-flex w-fit items-center gap-1 rounded bg-amber-soft px-2 py-0.5 text-[11px] font-semibold text-amber">
                      <span aria-hidden="true">▲</span>
                      {criticalGuardrail.badge}
                    </p>
                  )}

                  <div class="mt-auto pt-3.5 flex items-center justify-between gap-2 border-t border-stone-border/70 text-xs tabular-nums text-ink-muted">
                    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                      <span class="whitespace-nowrap" title="Pull temperature to final carryover target">
                        <strong class="font-semibold text-ink">Temp:</strong>{' '}
                        {formatThermalSummary(r.pullTempF, r.targetTempF, unitSystem)}
                      </span>
                      <span class="whitespace-nowrap">
                        <strong class="font-semibold text-ink">Time:</strong> {formatMinutes(r.prepTime + r.cookTime)}
                      </span>
                    </div>
                    <a href={`/recipes/${r.slug}`} class="shrink-0 whitespace-nowrap font-semibold text-pine hover:underline">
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
