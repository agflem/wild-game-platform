import { useEffect, useState } from 'preact/hooks';
import { getRecipeBox, toggleRecipeInBox } from '../lib/storage';
import { formatMinutes } from '../lib/taxonomy';
import type { RecipeSummary } from './FilterableRecipeGrid';

interface Props {
  allRecipes: RecipeSummary[];
}

export default function FieldRecipeBox({ allRecipes }: Props) {
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSavedSlugs(getRecipeBox());
    setLoaded(true);
    const sync = () => setSavedSlugs(getRecipeBox());
    window.addEventListener('fe:box-change', sync);
    return () => window.removeEventListener('fe:box-change', sync);
  }, []);

  const savedRecipes = allRecipes.filter((r) => savedSlugs.includes(r.slug));

  const handleRemove = (slug: string) => {
    toggleRecipeInBox(slug);
    setSavedSlugs(getRecipeBox());
  };

  if (!loaded) {
    return <p class="py-12 text-center text-sm text-ink-muted">Loading your offline Field Recipe Box…</p>;
  }

  if (savedRecipes.length === 0) {
    return (
      <div class="rounded-lg border border-stone-border bg-white p-10 text-center">
        <p class="font-editorial text-2xl font-semibold text-ink">Your Field Recipe Box is empty</p>
        <p class="mt-2 max-w-md mx-auto text-sm text-ink-muted">
          Bookmark any recipe to store it locally in your browser for quick reference at camp or the butcher block—no account required.
        </p>
        <a
          href="/"
          class="mt-5 inline-flex rounded-md bg-pine px-4 py-2 text-sm font-semibold text-canvas hover:bg-pine-dark transition-colors"
        >
          Browse 12 Starter Recipes
        </a>
      </div>
    );
  }

  return (
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {savedRecipes.map((r) => (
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
              Pull {r.targetTempF}°F · {formatMinutes(r.prepTime + r.cookTime)} · {r.environment}
            </p>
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
      ))}
    </div>
  );
}
