# Field & Ember — Wild Game Recipe Platform

An ultra-responsive, zero-clutter, **Cook Mode first** wild game recipe platform engineered for open-flame camp cooking and modern kitchens.

## Architecture
- **Framework:** Astro 5.x (Static Site Generation + selective Preact Islands)
- **Styling:** Tailwind CSS v4 ("Modern Field Journal" palette: `#FAF9F6` Canvas, `#1C1917` Ink, `#2D4F38` Forest Canopy Pine, `#B45309` Burnished Amber)
- **Content Pipeline:** MDX Content Collections (`src/content.config.ts`) validated by Zod
- **Search:** Pagefind static client-side search index generated post-build (`dist/pagefind/`)
- **SEO & Syndication:** Schema.org `Recipe` + `HowToStep` JSON-LD, `@astrojs/sitemap`, and build-time static OG PNG cards (`src/pages/og/[slug].png.ts`)
- **Edge & Headers:** Cloudflare Pages with `public/_headers` (`Permissions-Policy: screen-wake-lock=(self)` and immutable/SWR caching)

## Local Development
```bash
npm install
npm run dev
```

## Production Build (Astro SSG + Pagefind Index)
```bash
npm run build
npm run preview
```

## Cloudflare Pages Deployment Checklist
- **Framework Preset:** Astro
- **Build Command:** `npm run build`
- **Build Output Directory:** `dist`
- **Node Version:** `20` or `22`
