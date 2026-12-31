import { useEffect, useRef, useState } from 'preact/hooks';
import {
  convertMeasurement,
  formatTemp,
  formatWeightDisplay,
  localizeTemps,
  type IngredientItem,
  type UnitSystem,
} from '../lib/units';
import { formatMinutes } from '../lib/taxonomy';
import {
  buildBrineUrl,
  buildThermalUrl,
  getRecipeBox,
  getRecipeScale,
  getStoredCookEnv,
  getStoredUnitSystem,
  setRecipeScale,
  setStoredCookEnv,
  setStoredUnitSystem,
  toggleRecipeInBox,
  type CookEnv,
} from '../lib/storage';
import { resolveSafetyFlags, type SafetyFlag } from '../lib/safety';

interface CookingModeSpec {
  vessel: string;
  heatLevel: string;
  secondaryHeat: string;
  timingNote: string;
}

interface StepItem {
  step: number;
  title: string;
  modern: string;
  campfire?: string;
  durationMinutes?: number;
  timerLabel?: string;
  visualCue: string;
  image?: string;
  imageAlt?: string;
}

interface SubstitutionItem {
  original: string;
  substitute: string;
  ratio: string;
  notes: string;
}

export interface RecipeWorkspaceProps {
  slug: string;
  title: string;
  species: string;
  subspecies: string;
  cut: string;
  cutCategory: string;
  environment: string;
  primaryHeat: string;
  flavorProfile: string;
  skillLevel: string;
  prepTime: number;
  cookTime: number;
  cureNote?: string;
  pullTempF: number;
  targetTempF: number;
  servings: number;
  fatBlendRatio?: string;
  meatWeightLbs?: number;
  safetyFlags?: SafetyFlag[];
  heroImage: string;
  heroAlt: string;
  miseImage?: string;
  miseAlt?: string;
  cookingModes: {
    modernKitchen: CookingModeSpec;
    openFlame: CookingModeSpec;
  };
  ingredients: IngredientItem[];
  steps: StepItem[];
  substitutions: SubstitutionItem[];
  fieldNote: string;
}

interface ActiveTimer {
  label: string;
  remainingSec: number;
  totalSec: number;
  running: boolean;
  done: boolean;
}

const SCALES = [0.5, 1, 2, 4] as const;

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Audio optional
  }
}

export default function RecipeInteractiveWorkspace(props: RecipeWorkspaceProps) {
  const [scale, setScale] = useState<number>(1);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [cookEnv, setCookEnv] = useState<CookEnv>(
    props.environment === 'Open Flame / Wild' ? 'campfire' : 'modern'
  );
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [isSaved, setIsSaved] = useState(false);
  const [timer, setTimer] = useState<ActiveTimer | null>(null);
  const [cookStepIdx, setCookStepIdx] = useState(0);
  const [wakeLockStatus, setWakeLockStatus] = useState<'idle' | 'active' | 'unsupported'>('idle');
  const [cookModeOpen, setCookModeOpen] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number>(0);

  const cookDialogRef = useRef<HTMLDialogElement>(null);
  const subDialogRef = useRef<HTMLDialogElement>(null);
  const lightboxDialogRef = useRef<HTMLDialogElement>(null);
  const wakeLockRef = useRef<any>(null);

  // Build deduplicated sequential gallery (Hero + Mise en Place + Step action photos)
  const galleryPhotos: Array<{
    url: string;
    alt: string;
    label: string;
    cue?: string;
  }> = [];
  const seenUrls = new Set<string>();
  const pushPhoto = (url: string | undefined, alt: string, label: string, cue?: string) => {
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    galleryPhotos.push({ url, alt, label, cue });
  };
  pushPhoto(props.heroImage, props.heroAlt, 'Final Plated');
  if (props.miseImage) {
    pushPhoto(
      props.miseImage,
      props.miseAlt || `${props.title} mise en place`,
      'Mise en Place'
    );
  }
  for (const s of props.steps) {
    if (s.image) {
      pushPhoto(
        s.image,
        s.imageAlt || s.title,
        `Step ${s.step}: ${s.title}`,
        localizeTemps(s.visualCue, unitSystem)
      );
    }
  }

  const openLightboxByUrl = (url: string) => {
    const idx = galleryPhotos.findIndex((p) => p.url === url);
    setLightboxIdx(idx >= 0 ? idx : 0);
    const dlg = lightboxDialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  };

  // Hydrate persisted preferences
  useEffect(() => {
    setUnitSystem(getStoredUnitSystem());
    setScale(getRecipeScale(props.slug));
    if (props.environment === 'Dual-Mode') {
      setCookEnv(getStoredCookEnv());
    }
    setIsSaved(getRecipeBox().includes(props.slug));
  }, [props.slug, props.environment]);

  // Countdown tick
  useEffect(() => {
    if (!timer || !timer.running || timer.done) return;
    const id = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev || !prev.running) return prev;
        if (prev.remainingSec <= 1) {
          playChime();
          return { ...prev, remainingSec: 0, running: false, done: true };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer?.running, timer?.done]);

  // Light-dismiss fallback for modals without native closedby="any"
  useEffect(() => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const dialogs = [subDialogRef.current, lightboxDialogRef.current].filter(
      (d): d is HTMLDialogElement => Boolean(d)
    );
    const cleanups = dialogs.map((dlg) => {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) dlg.close();
      };
      dlg.addEventListener('pointerdown', onDown);
      dlg.addEventListener('pointerup', onUp);
      return () => {
        dlg.removeEventListener('pointerdown', onDown);
        dlg.removeEventListener('pointerup', onUp);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, []);

  // Screen Wake Lock management while Cook Mode is open
  const acquireWakeLock = async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      setWakeLockStatus('unsupported');
      return;
    }
    try {
      wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      setWakeLockStatus('active');
      wakeLockRef.current.addEventListener('release', () => {
        setWakeLockStatus('idle');
      });
    } catch {
      setWakeLockStatus('unsupported');
    }
  };

  const releaseWakeLock = async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      // ignore
    }
    setWakeLockStatus('idle');
  };

  useEffect(() => {
    if (!cookModeOpen) return;
    acquireWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && cookModeOpen) {
        acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      releaseWakeLock();
    };
  }, [cookModeOpen]);

  const openCookMode = () => {
    const dlg = cookDialogRef.current;
    if (!dlg) return;
    setCookModeOpen(true);
    if (!dlg.open) dlg.showModal();
  };

  const closeCookMode = () => {
    cookDialogRef.current?.close();
    setCookModeOpen(false);
  };

  const openSubstitutions = () => {
    const dlg = subDialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  };

  const handleUnitChange = (next: UnitSystem) => {
    setUnitSystem(next);
    setStoredUnitSystem(next);
  };

  const handleEnvChange = (next: CookEnv) => {
    setCookEnv(next);
    setStoredCookEnv(next);
  };

  const handleSave = () => {
    const next = toggleRecipeInBox(props.slug);
    setIsSaved(next);
  };

  const startTimer = (minutes: number, label: string) => {
    const totalSec = Math.round(minutes * 60);
    setTimer({
      label,
      remainingSec: totalSec,
      totalSec,
      running: true,
      done: false,
    });
  };

  const handlePrint = (format: 'letter' | 'index-card') => {
    document.body.dataset.printFormat = format;
    window.print();
  };

  const activeModeSpec =
    cookEnv === 'campfire' ? props.cookingModes.openFlame : props.cookingModes.modernKitchen;

  const activeCookStep = props.steps[cookStepIdx] || props.steps[0];
  const activeLightboxPhoto = galleryPhotos[lightboxIdx] || galleryPhotos[0];

  return (
    <div class="mt-6">
      {/* Visual Process Filmstrip (Hero + Mise en Place + Step Photos) */}
      {galleryPhotos.length > 1 && (
        <section
          aria-label="Visual Step-by-Step Gallery"
          class="mb-6 rounded-lg border border-stone-border bg-white p-3.5 sm:p-4 no-print"
        >
          <div class="flex items-center justify-between gap-2 mb-2.5">
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-pine">
              Visual Process Gallery · {galleryPhotos.length} Photos
            </p>
            <button
              type="button"
              onClick={() => openLightboxByUrl(galleryPhotos[0].url)}
              class="text-xs font-medium text-ink-muted hover:text-pine transition-colors cursor-pointer"
            >
              Inspect full-res →
            </button>
          </div>
          <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
            {galleryPhotos.map((photo, idx) => (
              <button
                type="button"
                key={photo.url}
                onClick={() => {
                  setLightboxIdx(idx);
                  lightboxDialogRef.current?.showModal();
                }}
                class="group relative overflow-hidden rounded-md border border-stone-border bg-canvas text-left focus:outline-none focus:ring-2 focus:ring-pine cursor-pointer"
              >
                <img
                  src={photo.url}
                  alt={photo.alt}
                  width={320}
                  height={240}
                  loading="lazy"
                  decoding="async"
                  class="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span class="block truncate px-2 py-1.5 text-[11px] font-medium text-ink bg-white border-t border-stone-border/70">
                  {photo.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* No-Scroll Telemetry Jump Bar */}
      <section
        aria-label="Recipe Telemetry & Quick Controls"
        class="rounded-lg border border-stone-border bg-white p-4 sm:p-5 print-telemetry"
      >
        <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Prep / Active Cook</p>
            <p class="mt-1 text-base font-semibold tabular-nums text-ink">
              {formatMinutes(props.prepTime)} / {formatMinutes(props.cookTime)}
              {props.cureNote && <span class="ml-1 text-xs font-normal text-amber">({props.cureNote})</span>}
            </p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Pull → Target Temp</p>
            <p class="mt-1 text-base font-semibold tabular-nums text-pine">
              {formatTemp(props.pullTempF, unitSystem)} → {formatTemp(props.targetTempF, unitSystem)}
            </p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Skill Level</p>
            <p class="mt-1 text-base font-semibold text-ink">{props.skillLevel}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Yield</p>
            <p class="mt-1 text-base font-semibold tabular-nums text-ink">
              {Number((props.servings * scale).toFixed(1))} servings
            </p>
          </div>
          <div class="col-span-2 sm:col-span-1">
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              {props.fatBlendRatio ? 'Fat Blend Ratio' : 'Primary Heat'}
            </p>
            <p class="mt-1 text-sm font-semibold text-ink">
              {props.fatBlendRatio || props.primaryHeat}
            </p>
          </div>
        </div>

        {/* Action Strip */}
        <div class="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-stone-border pt-4 no-print">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCookMode}
              class="inline-flex items-center gap-2 rounded-md bg-pine px-4 py-2 text-sm font-semibold text-canvas hover:bg-pine-dark transition-colors cursor-pointer"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" />
              </svg>
              Launch Cook Mode
            </button>

            <a
              href="#ingredients"
              class="rounded-md border border-stone-border bg-canvas px-3 py-2 text-sm font-medium text-ink hover:border-pine transition-colors"
            >
              Ingredients
            </a>
            <a
              href="#method"
              class="rounded-md border border-stone-border bg-canvas px-3 py-2 text-sm font-medium text-ink hover:border-pine transition-colors"
            >
              Method
            </a>
            <button
              type="button"
              onClick={openSubstitutions}
              class="rounded-md border border-stone-border bg-canvas px-3 py-2 text-sm font-medium text-ink hover:border-amber hover:text-amber transition-colors cursor-pointer"
            >
              Substitutions ({props.substitutions.length})
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              aria-pressed={isSaved}
              class={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                isSaved
                  ? 'border-pine bg-pine-soft text-pine'
                  : 'border-stone-border bg-white text-ink-muted hover:border-pine hover:text-ink'
              }`}
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              {isSaved ? 'Saved in Box' : 'Save Offline'}
            </button>

            <button
              type="button"
              onClick={() => handlePrint('letter')}
              class="rounded-md border border-stone-border bg-white px-2.5 py-2 text-xs font-medium text-ink-muted hover:border-ink hover:text-ink cursor-pointer"
            >
              Print Letter
            </button>
            <button
              type="button"
              onClick={() => handlePrint('index-card')}
              class="rounded-md border border-stone-border bg-white px-2.5 py-2 text-xs font-medium text-ink-muted hover:border-ink hover:text-ink cursor-pointer"
            >
              4×6 Card
            </button>
          </div>
        </div>
      </section>

      {/* Dual-Mode Environment Switcher */}
      <section aria-label="Cooking Environment Mode" class="mt-6 rounded-lg border border-stone-border bg-white p-4 sm:p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Dual-Mode Heat &amp; Vessel Telemetry
            </p>
            <h2 class="mt-0.5 font-editorial text-lg font-semibold text-ink">
              {cookEnv === 'campfire' ? 'Campfire / Open Flame Execution' : 'Modern Kitchen Execution'}
            </h2>
          </div>

          <div
            role="group"
            aria-label="Select cooking environment"
            class="inline-flex rounded-md border border-stone-border bg-canvas p-1 no-print"
          >
            <button
              type="button"
              onClick={() => handleEnvChange('modern')}
              aria-pressed={cookEnv === 'modern'}
              class={`rounded px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                cookEnv === 'modern'
                  ? 'bg-pine text-canvas shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Modern Kitchen
            </button>
            <button
              type="button"
              onClick={() => handleEnvChange('campfire')}
              aria-pressed={cookEnv === 'campfire'}
              class={`rounded px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                cookEnv === 'campfire'
                  ? 'bg-amber text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Campfire / Open Flame
            </button>
          </div>
        </div>

        <dl class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-stone-border pt-4 text-sm">
          <div class="rounded-md bg-canvas p-3">
            <dt class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Required Vessel</dt>
            <dd class="mt-1 font-medium text-ink">{localizeTemps(activeModeSpec.vessel, unitSystem)}</dd>
          </div>
          <div class="rounded-md bg-canvas p-3">
            <dt class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Primary Heat Cue</dt>
            <dd class="mt-1 font-medium text-ink">{localizeTemps(activeModeSpec.heatLevel, unitSystem)}</dd>
          </div>
          <div class="rounded-md bg-canvas p-3">
            <dt class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Secondary / Finish Heat</dt>
            <dd class="mt-1 font-medium text-ink">{localizeTemps(activeModeSpec.secondaryHeat, unitSystem)}</dd>
          </div>
          <div class="rounded-md bg-canvas p-3">
            <dt class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Field Adjustment</dt>
            <dd class="mt-1 text-ink-muted">{localizeTemps(activeModeSpec.timingNote, unitSystem)}</dd>
          </div>
        </dl>
      </section>

      {/* Wild Game Food Safety & Handling Guardrails */}
      {(() => {
        const guardrails = resolveSafetyFlags(props.species, props.cutCategory, props.safetyFlags);
        if (guardrails.length === 0) return null;
        return (
          <section
            aria-label="Wild Game Food Safety Guardrails"
            class="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {guardrails.map((g) => (
              <div
                key={g.id}
                class={`rounded-lg border p-4 ${
                  g.severity === 'critical'
                    ? 'border-amber/50 bg-amber-soft/70'
                    : 'border-stone-border bg-white'
                }`}
              >
                <p
                  class={`text-[11px] font-semibold uppercase tracking-[0.12em] ${
                    g.severity === 'critical' ? 'text-amber' : 'text-pine'
                  }`}
                >
                  {g.severity === 'critical' ? '▲ Critical Safety Guardrail' : 'Field Handling Guardrail'}
                </p>
                <h3 class="mt-1 font-editorial text-sm font-semibold text-ink">{g.title}</h3>
                <p class="mt-1 text-xs leading-relaxed text-ink-muted">{g.detail}</p>
              </div>
            ))}
          </section>
        );
      })()}

      {/* Main Two-Column Recipe Body (Ingredients + Method) */}
      <div class="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 print-columns">
        {/* Ingredients Column */}
        <aside id="ingredients" class="lg:col-span-4 scroll-mt-24">
          <div class="lg:sticky lg:top-24 rounded-lg border border-stone-border bg-white p-5">
            <div class="flex items-center justify-between gap-2 pb-3 border-b border-stone-border">
              <h2 class="font-editorial text-xl font-semibold text-ink">Ingredients</h2>
              <span class="tabular-nums text-xs text-ink-muted">
                {Number((props.servings * scale).toFixed(1))} servings
              </span>
            </div>

            {/* Dynamic Scaler & Unit Toggle */}
            <div class="mt-3.5 flex flex-wrap items-center justify-between gap-2 no-print">
              <div class="inline-flex rounded-md border border-stone-border bg-canvas p-0.5" role="group" aria-label="Scale recipe">
                {SCALES.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => {
                      setScale(s);
                      setRecipeScale(props.slug, s);
                    }}
                    aria-pressed={scale === s}
                    class={`rounded px-2 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      scale === s ? 'bg-pine text-canvas' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <div class="inline-flex rounded-md border border-stone-border bg-canvas p-0.5" role="group" aria-label="Measurement units">
                <button
                  type="button"
                  onClick={() => handleUnitChange('metric')}
                  aria-pressed={unitSystem === 'metric'}
                  class={`rounded px-2 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    unitSystem === 'metric' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  g / °C
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitChange('imperial')}
                  aria-pressed={unitSystem === 'imperial'}
                  class={`rounded px-2 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    unitSystem === 'imperial' ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  oz / °F
                </button>
              </div>
            </div>

            {/* Checklist */}
            <ul class="mt-4 divide-y divide-stone-border/70">
              {props.ingredients.map((ing, idx) => {
                const { displayQty, displayUnit } = convertMeasurement(
                  ing.qty,
                  ing.unit,
                  scale,
                  unitSystem
                );
                const checked = Boolean(checkedIngredients[idx]);
                return (
                  <li key={idx} class="py-2.5">
                    <label class="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        class="mt-1 h-4 w-4 rounded border-stone-border accent-pine no-print"
                      />
                      <span class={`text-sm leading-snug ${checked ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {(displayQty || displayUnit) && (
                          <strong class="font-semibold tabular-nums text-ink">
                            {displayQty} {displayUnit}{' '}
                          </strong>
                        )}
                        <span>{ing.item}</span>
                        {ing.note && (
                          <span class="text-ink-muted">, {localizeTemps(ing.note, unitSystem)}</span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>

            {/* Field Note Box */}
            <div class="mt-5 rounded-md border-l-3 border-pine bg-pine-soft/70 p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-pine">
                Butchery &amp; Thermal Note
              </p>
              <p class="mt-1 text-xs leading-relaxed text-ink">
                {localizeTemps(props.fieldNote, unitSystem)}
              </p>
            </div>

            {/* Stateful Field Tool Deep Links */}
            <div class="mt-4 grid grid-cols-1 gap-2 no-print">
              {props.species === 'Foraged & Wild Edibles' ? (
                <a
                  href="/guides#foraging"
                  class="flex items-center justify-between rounded-md border border-stone-border bg-canvas px-3 py-2 text-xs font-semibold text-ink hover:border-pine hover:text-pine transition-colors"
                >
                  <span>Canadian Foraging Safety Guide</span>
                  <span aria-hidden="true">→</span>
                </a>
              ) : (
                <a
                  href={buildBrineUrl({
                    species: props.species,
                    weightLbs: (props.meatWeightLbs || 1.5) * scale,
                    recipeTitle: props.title,
                  })}
                  class="flex items-center justify-between rounded-md border border-stone-border bg-canvas px-3 py-2 text-xs font-semibold text-ink hover:border-pine hover:text-pine transition-colors"
                >
                  <span>
                    Open in Brine Calculator ({formatWeightDisplay((props.meatWeightLbs || 1.5) * scale, unitSystem)})
                  </span>
                  <span aria-hidden="true">→</span>
                </a>
              )}
              <a
                href={buildThermalUrl(props.species, props.title)}
                class="flex items-center justify-between rounded-md border border-stone-border bg-canvas px-3 py-2 text-xs font-semibold text-ink hover:border-amber hover:text-amber transition-colors"
              >
                <span>Check {props.species} Thermal Safety</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </aside>

        {/* Preparation & Step-by-Step Column */}
        <div id="method" class="lg:col-span-8 scroll-mt-24">
          {props.miseImage && (
            <figure class="mb-8 overflow-hidden rounded-lg border border-stone-border bg-white no-print">
              <button
                type="button"
                onClick={() => openLightboxByUrl(props.miseImage!)}
                aria-label="Inspect Mise en Place photograph full size"
                class="group relative block w-full cursor-zoom-in focus:outline-none"
              >
                <img
                  src={props.miseImage}
                  alt={props.miseAlt || `${props.title} mise en place`}
                  width={960}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  class="w-full aspect-[4/3] object-cover transition-transform duration-500 group-hover:scale-[1.015]"
                />
                <span class="absolute bottom-2.5 right-2.5 rounded bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-canvas backdrop-blur-xs">
                  Zoom ⤢
                </span>
              </button>
              <figcaption class="px-4 py-2.5 text-xs text-ink-muted border-t border-stone-border">
                <strong class="font-semibold text-ink">Mise en Place:</strong>{' '}
                {props.miseAlt || 'Raw trimmed cuts and measured seasoning elements prior to heat.'}
              </figcaption>
            </figure>
          )}

          <div class="flex items-center justify-between border-b border-stone-border pb-3">
            <h2 class="font-editorial text-2xl font-semibold text-ink">
              Preparation &amp; Execution
            </h2>
            <span class="text-xs font-medium uppercase tracking-wider text-ink-muted">
              {cookEnv === 'campfire' ? 'Campfire Instructions' : 'Kitchen Instructions'}
            </span>
          </div>

          <ol class="mt-6 space-y-8">
            {props.steps.map((s) => {
              const done = Boolean(completedSteps[s.step]);
              const instructionText =
                cookEnv === 'campfire' && s.campfire ? s.campfire : s.modern;

              return (
                <li
                  key={s.step}
                  class={`rounded-lg border p-5 transition-colors ${
                    done
                      ? 'border-pine/30 bg-pine-soft/30'
                      : 'border-stone-border bg-white'
                  }`}
                >
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div class="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setCompletedSteps((prev) => ({ ...prev, [s.step]: !prev[s.step] }))
                        }
                        aria-label={`Mark step ${s.step} complete`}
                        aria-pressed={done}
                        class={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors cursor-pointer no-print ${
                          done
                            ? 'border-pine bg-pine text-canvas'
                            : 'border-stone-border bg-canvas text-ink hover:border-pine'
                        }`}
                      >
                        {done ? '✓' : s.step}
                      </button>
                      <h3 class={`font-editorial text-lg font-semibold ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {localizeTemps(s.title, unitSystem)}
                      </h3>
                    </div>

                    {s.durationMinutes && (
                      <button
                        type="button"
                        onClick={() =>
                          startTimer(s.durationMinutes!, s.timerLabel || s.title)
                        }
                        class="inline-flex items-center gap-1.5 rounded-full border border-amber/40 bg-amber-soft px-3 py-1 text-xs font-semibold tabular-nums text-amber hover:bg-amber hover:text-white transition-colors cursor-pointer no-print"
                      >
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                          <circle cx="12" cy="13" r="8" />
                          <path d="M12 9v4l2 2M10 2h4" />
                        </svg>
                        Start {formatMinutes(s.durationMinutes)} timer
                      </button>
                    )}
                  </div>

                  <p class="mt-3 text-base leading-relaxed text-ink">
                    {localizeTemps(instructionText, unitSystem)}
                  </p>

                  <p class="mt-3 rounded bg-canvas px-3 py-2 text-xs text-ink-muted">
                    <strong class="font-semibold text-pine">Visual Doneness Cue:</strong>{' '}
                    {localizeTemps(s.visualCue, unitSystem)}
                  </p>

                  {s.image && (
                    <figure class="mt-4 overflow-hidden rounded-md border border-stone-border no-print">
                      <button
                        type="button"
                        onClick={() => openLightboxByUrl(s.image!)}
                        aria-label={`Inspect Step ${s.step} photograph full size`}
                        class="group relative block w-full cursor-zoom-in focus:outline-none"
                      >
                        <img
                          src={s.image}
                          alt={s.imageAlt || s.title}
                          width={800}
                          height={600}
                          loading="lazy"
                          decoding="async"
                          class="w-full aspect-[4/3] object-cover transition-transform duration-500 group-hover:scale-[1.015]"
                        />
                        <span class="absolute bottom-2.5 right-2.5 rounded bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-canvas backdrop-blur-xs">
                          Zoom ⤢
                        </span>
                      </button>
                      {s.imageAlt && (
                        <figcaption class="bg-canvas px-3 py-2 text-xs text-ink-muted">
                          Step {s.step}: {s.imageAlt}
                        </figcaption>
                      )}
                    </figure>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Floating Active Timer Bar */}
      {timer && (
        <div
          role="status"
          aria-live="polite"
          class="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-88 z-40 rounded-lg border border-stone-border bg-ink px-4 py-3 text-canvas shadow-xl no-print"
        >
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-[11px] uppercase tracking-wider text-canvas/70">{timer.label}</p>
              <p class="font-mono text-2xl font-semibold tabular-nums">
                {timer.done ? 'DONE!' : formatTimer(timer.remainingSec)}
              </p>
            </div>
            <div class="flex items-center gap-1.5">
              {!timer.done && (
                <button
                  type="button"
                  onClick={() => setTimer((prev) => (prev ? { ...prev, running: !prev.running } : null))}
                  class="rounded bg-pine px-2.5 py-1.5 text-xs font-semibold text-canvas hover:bg-pine-dark cursor-pointer"
                >
                  {timer.running ? 'Pause' : 'Resume'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setTimer((prev) =>
                    prev ? { ...prev, remainingSec: prev.totalSec, running: true, done: false } : null
                  )
                }
                class="rounded bg-white/15 px-2.5 py-1.5 text-xs font-medium text-canvas hover:bg-white/25 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setTimer(null)}
                aria-label="Dismiss timer"
                class="rounded px-2 py-1.5 text-xs text-canvas/70 hover:text-canvas cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Substitution Matrix Modal (<dialog> per Modern Web Guidance) */}
      <dialog
        ref={subDialogRef}
        aria-labelledby="sub-matrix-title"
        {...({ closedby: 'any' } as any)}
        class="w-full"
      >
        <div class="p-5 sm:p-6">
          <div class="flex items-center justify-between border-b border-stone-border pb-3">
            <div>
              <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber">
                Species, Cut &amp; Fat Alternates
              </p>
              <h1 id="sub-matrix-title" class="font-editorial text-xl font-semibold text-ink">
                Substitution Matrix
              </h1>
            </div>
            <button
              type="button"
              onClick={() => subDialogRef.current?.close()}
              aria-label="Close substitution matrix"
              class="rounded-md px-2.5 py-1 text-sm text-ink-muted hover:bg-canvas-subtle hover:text-ink cursor-pointer"
            >
              Close
            </button>
          </div>

          <div class="mt-4 space-y-3">
            {props.substitutions.map((sub, i) => (
              <div key={i} class="rounded-md border border-stone-border bg-white p-3.5">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <p class="text-sm font-semibold text-ink">
                    {sub.original} <span class="text-amber mx-1">→</span> {sub.substitute}
                  </p>
                  <span class="rounded bg-canvas-subtle px-2 py-0.5 text-xs font-medium tabular-nums text-ink-muted">
                    {sub.ratio}
                  </span>
                </div>
                <p class="mt-1.5 text-xs leading-relaxed text-ink-muted">{sub.notes}</p>
              </div>
            ))}
          </div>
        </div>
      </dialog>

      {/* Full-Screen Cook Mode Modal (<dialog> with Screen Wake Lock API) */}
      <dialog
        ref={cookDialogRef}
        aria-labelledby="cook-mode-title"
        onClose={() => setCookModeOpen(false)}
        class="cook-mode-dialog"
      >
        <div class="flex h-full flex-col bg-canvas text-ink">
          {/* Top Bar */}
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-stone-border bg-white px-4 py-3 sm:px-6">
            <div class="flex items-center gap-3">
              <span class="rounded bg-pine px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-canvas">
                Cook Mode
              </span>
              <h1 id="cook-mode-title" class="font-editorial text-base sm:text-lg font-semibold text-ink truncate max-w-[45vw]">
                {props.title}
              </h1>
            </div>

            <div class="flex items-center gap-2 sm:gap-3">
              <span
                class={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  wakeLockStatus === 'active'
                    ? 'bg-pine-soft text-pine'
                    : 'bg-canvas-subtle text-ink-muted'
                }`}
              >
                <span class={`h-2 w-2 rounded-full ${wakeLockStatus === 'active' ? 'bg-pine' : 'bg-ink-muted/50'}`} />
                {wakeLockStatus === 'active' ? 'Screen Awake' : 'Wake Lock Standby'}
              </span>

              <button
                type="button"
                onClick={() => handleEnvChange(cookEnv === 'modern' ? 'campfire' : 'modern')}
                class="rounded-md border border-stone-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink cursor-pointer"
              >
                {cookEnv === 'campfire' ? 'Campfire Mode' : 'Kitchen Mode'}
              </button>

              <button
                type="button"
                onClick={closeCookMode}
                autofocus
                class="rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-pine cursor-pointer"
              >
                Exit Cook Mode
              </button>
            </div>
          </div>

          {/* Cook Mode Split Body */}
          <div class="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
            {/* Compact Ingredients Sidebar */}
            <aside class="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-stone-border bg-white p-5">
              <div class="flex items-center justify-between pb-2 border-b border-stone-border">
                <h2 class="font-editorial text-base font-semibold">
                  Ingredients ({scale}x · {unitSystem === 'imperial' ? 'oz/°F' : 'g/°C'})
                </h2>
                <span class="tabular-nums text-xs font-semibold text-pine">
                  Pull {formatTemp(props.pullTempF, unitSystem)}
                </span>
              </div>
              <ul class="mt-3 space-y-2">
                {props.ingredients.map((ing, idx) => {
                  const { displayQty, displayUnit } = convertMeasurement(
                    ing.qty,
                    ing.unit,
                    scale,
                    unitSystem
                  );
                  const checked = Boolean(checkedIngredients[idx]);
                  return (
                    <li key={idx}>
                      <label class="flex items-start gap-2.5 cursor-pointer text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          class="mt-1 h-4 w-4 accent-pine"
                        />
                        <span class={checked ? 'line-through text-ink-muted' : 'text-ink'}>
                          <strong class="tabular-nums">
                            {displayQty} {displayUnit}{' '}
                          </strong>
                          {ing.item}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Enlarged Active Step Stage */}
            <div class="lg:col-span-8 flex flex-col justify-between p-6 sm:p-10">
              <div>
                <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  <span>
                    Step {activeCookStep.step} of {props.steps.length}
                  </span>
                  <span>
                    {cookEnv === 'campfire' ? 'Campfire / Open Flame' : 'Modern Kitchen'}
                  </span>
                </div>

                {/* Progress Bar */}
                <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-border">
                  <div
                    class="h-full bg-pine transition-all duration-300"
                    style={{ width: `${((cookStepIdx + 1) / props.steps.length) * 100}%` }}
                  />
                </div>

                <h2 class="mt-6 font-editorial text-2xl sm:text-4xl font-semibold text-ink">
                  {localizeTemps(activeCookStep.title, unitSystem)}
                </h2>

                <p class="mt-5 text-lg sm:text-2xl leading-relaxed text-ink">
                  {localizeTemps(
                    cookEnv === 'campfire' && activeCookStep.campfire
                      ? activeCookStep.campfire
                      : activeCookStep.modern,
                    unitSystem
                  )}
                </p>

                <div class="mt-6 rounded-lg border-l-4 border-pine bg-pine-soft/70 p-4">
                  <p class="text-xs font-semibold uppercase tracking-wider text-pine">
                    Visual Doneness Cue
                  </p>
                  <p class="mt-1 text-base text-ink">
                    {localizeTemps(activeCookStep.visualCue, unitSystem)}
                  </p>
                </div>

                {activeCookStep.image && (
                  <figure class="mt-6 overflow-hidden rounded-lg border border-stone-border bg-white max-w-2xl">
                    <img
                      src={activeCookStep.image}
                      alt={activeCookStep.imageAlt || activeCookStep.title}
                      width={800}
                      height={600}
                      loading="lazy"
                      decoding="async"
                      class="w-full aspect-[4/3] object-cover"
                    />
                  </figure>
                )}

                {activeCookStep.durationMinutes && (
                  <div class="mt-6">
                    <button
                      type="button"
                      onClick={() =>
                        startTimer(
                          activeCookStep.durationMinutes!,
                          activeCookStep.timerLabel || activeCookStep.title
                        )
                      }
                      class="inline-flex items-center gap-2 rounded-lg bg-amber px-5 py-3 text-base font-semibold tabular-nums text-white hover:opacity-95 cursor-pointer"
                    >
                      Start {formatMinutes(activeCookStep.durationMinutes)} Timer
                    </button>
                  </div>
                )}
              </div>

              {/* Step Navigation */}
              <div class="mt-10 flex items-center justify-between gap-4 border-t border-stone-border pt-5">
                <button
                  type="button"
                  disabled={cookStepIdx === 0}
                  onClick={() => setCookStepIdx((i) => Math.max(0, i - 1))}
                  class="rounded-md border border-stone-border bg-white px-5 py-3 text-sm font-semibold text-ink disabled:opacity-40 cursor-pointer"
                >
                  ← Previous Step
                </button>
                <button
                  type="button"
                  disabled={cookStepIdx === props.steps.length - 1}
                  onClick={() =>
                    setCookStepIdx((i) => Math.min(props.steps.length - 1, i + 1))
                  }
                  class="rounded-md bg-pine px-6 py-3 text-sm font-semibold text-canvas hover:bg-pine-dark disabled:opacity-40 cursor-pointer"
                >
                  Next Step →
                </button>
              </div>
            </div>
          </div>
        </div>
      </dialog>

      {/* Full-Resolution Photo Lightbox (<dialog closedby="any">) */}
      <dialog
        ref={lightboxDialogRef}
        aria-labelledby="lightbox-title"
        {...({ closedby: 'any' } as any)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' && galleryPhotos.length > 1) {
            setLightboxIdx((i) => (i + 1) % galleryPhotos.length);
          } else if (e.key === 'ArrowLeft' && galleryPhotos.length > 1) {
            setLightboxIdx((i) => (i - 1 + galleryPhotos.length) % galleryPhotos.length);
          }
        }}
        class="lightbox-dialog"
      >
        {activeLightboxPhoto && (
          <div class="flex flex-col">
            <div class="flex items-center justify-between gap-3 border-b border-white/15 px-4 py-3 sm:px-5">
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-soft tabular-nums">
                  Photo {lightboxIdx + 1} of {galleryPhotos.length}
                </p>
                <h1 id="lightbox-title" class="font-editorial text-base sm:text-lg font-semibold text-canvas">
                  {activeLightboxPhoto.label}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => lightboxDialogRef.current?.close()}
                aria-label="Close photo lightbox"
                autofocus
                class="rounded-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-white/10 cursor-pointer"
              >
                Close (Esc)
              </button>
            </div>

            <div class="relative bg-black/50 flex items-center justify-center p-2 sm:p-4">
              <img
                src={activeLightboxPhoto.url}
                alt={activeLightboxPhoto.alt}
                class="max-h-[65dvh] w-auto max-w-full rounded object-contain"
              />
            </div>

            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-white/15 px-4 py-3.5 sm:px-5">
              <div class="text-xs leading-relaxed text-canvas/85 max-w-2xl">
                <p>{activeLightboxPhoto.alt}</p>
                {activeLightboxPhoto.cue && (
                  <p class="mt-1 text-amber-soft">
                    <strong>Visual Doneness Cue:</strong> {activeLightboxPhoto.cue}
                  </p>
                )}
              </div>

              {galleryPhotos.length > 1 && (
                <div class="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((i) => (i - 1 + galleryPhotos.length) % galleryPhotos.length)
                    }
                    class="rounded border border-white/25 px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-white/10 cursor-pointer"
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((i) => (i + 1) % galleryPhotos.length)}
                    class="rounded bg-pine px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-pine-dark cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
