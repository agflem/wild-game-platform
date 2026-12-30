import { useEffect, useRef, useState } from 'preact/hooks';

interface PagefindResultItem {
  url: string;
  excerpt: string;
  meta: {
    title?: string;
    image?: string;
  };
}

export default function SearchModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PagefindResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const pagefindRef = useRef<any>(null);

  const openModal = () => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (!dlg.open) {
      dlg.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  };

  const closeModal = () => {
    dialogRef.current?.close();
  };

  // Global keyboard shortcut: Cmd+K / Ctrl+K or '/' when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openModal();
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        openModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Light-dismiss fallback for browsers without native dialog closedby="any"
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;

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
  }, []);

  const ensurePagefind = async () => {
    if (pagefindRef.current) return pagefindRef.current;
    try {
      const pfUrl = '/pagefind/pagefind.js';
      const mod = await import(/* @vite-ignore */ pfUrl);
      await mod.init();
      pagefindRef.current = mod;
      return mod;
    } catch {
      setUnavailable(true);
      return null;
    }
  };

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (!val.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const pf = await ensurePagefind();
    if (!pf) {
      setLoading(false);
      return;
    }
    const search = await pf.search(val);
    const top = await Promise.all(search.results.slice(0, 8).map((r: any) => r.data()));
    setResults(
      top.map((item: any) => ({
        url: item.url,
        excerpt: item.excerpt,
        meta: item.meta || {},
      }))
    );
    setLoading(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-label="Search recipes and guides"
        class="ml-1 inline-flex items-center gap-2 rounded-md border border-stone-border bg-white px-2.5 py-1.5 text-sm text-ink-muted hover:border-pine hover:text-ink transition-colors cursor-pointer"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span class="hidden md:inline">Search</span>
        <kbd class="hidden md:inline rounded border border-stone-border bg-canvas px-1.5 py-0.5 text-[11px] font-sans text-ink-muted">
          /
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="search-modal-title"
        {...({ closedby: 'any' } as any)}
        class="w-full"
      >
        <div class="p-4 sm:p-5">
          <div class="flex items-center justify-between gap-3 border-b border-stone-border pb-3">
            <h1 id="search-modal-title" class="font-editorial text-lg font-semibold text-ink">
              Search Field &amp; Ember
            </h1>
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close search"
              class="rounded-md px-2 py-1 text-sm text-ink-muted hover:bg-canvas-subtle hover:text-ink cursor-pointer"
            >
              Esc
            </button>
          </div>

          <div class="mt-3">
            <input
              ref={inputRef}
              type="search"
              value={query}
              onInput={(e) => handleSearch((e.target as HTMLInputElement).value)}
              placeholder="Search species, cuts, heat sources (e.g. backstrap, elk, smoker, brine)..."
              aria-label="Search recipes and field guides"
              class="w-full rounded-md border border-stone-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-pine focus:outline-none"
            />
          </div>

          <div class="mt-4 max-h-[55vh] overflow-y-auto">
            {unavailable && (
              <p class="rounded-md border border-stone-border bg-canvas-subtle p-3 text-xs text-ink-muted">
                Static Pagefind index is generated on production build (<code class="font-mono">npm run build</code>).
                Use the multi-dimensional filter bar on the Recipes page during local dev.
              </p>
            )}

            {loading && <p class="py-4 text-center text-sm text-ink-muted">Searching index…</p>}

            {!loading && query.trim() && !unavailable && results.length === 0 && (
              <p class="py-6 text-center text-sm text-ink-muted">
                No recipes or guides matched &ldquo;{query}&rdquo;.
              </p>
            )}

            {results.length > 0 && (
              <ul class="divide-y divide-stone-border">
                {results.map((item) => (
                  <li key={item.url}>
                    <a
                      href={item.url}
                      onClick={closeModal}
                      class="block py-3 px-2 rounded-md hover:bg-canvas-subtle transition-colors"
                    >
                      <p class="font-editorial font-semibold text-ink">
                        {item.meta.title || item.url}
                      </p>
                      <p
                        class="mt-1 text-xs text-ink-muted leading-relaxed [&_mark]:bg-amber-soft [&_mark]:text-ink [&_mark]:px-0.5"
                        dangerouslySetInnerHTML={{ __html: item.excerpt }}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {!query.trim() && (
              <div class="py-3 text-xs text-ink-muted">
                <p class="font-medium text-ink">Quick searches:</p>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  {['venison', 'elk shank', 'campfire', 'mallard', 'walleye', 'brine'].map((term) => (
                    <button
                      type="button"
                      key={term}
                      onClick={() => handleSearch(term)}
                      class="rounded-full border border-stone-border bg-white px-2.5 py-1 text-xs text-ink hover:border-pine hover:text-pine cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
