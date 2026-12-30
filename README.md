# Field & Ember (`mywildgame.com`) — Wild Game Recipe Platform

An ultra-responsive, zero-clutter, **Cook Mode first** wild game recipe platform engineered for open-flame camp cooking and modern kitchens.

## Architecture
- **Domain:** `https://mywildgame.com` (Media CDN: `https://media.mywildgame.com`)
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

## Production Build (Astro SSG + OG Cards + Pagefind Index)
```bash
npm run check
npm run build
npm run preview
```

## Automated Publishing & Deployment Setup

### 1. GitHub Repository Secrets
Add these secrets under **GitHub → Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` — Cloudflare API token with **Cloudflare Pages: Edit** and **Workers Scripts: Edit** permissions
- `CLOUDFLARE_ACCOUNT_ID` — Your Cloudflare Account ID
- `GEMINI_API_KEY` (or `AI_SERVICE_KEY`) — API key for weekly recipe generation in `scripts/generate-weekly-recipe.mjs`

### 2. Automated Deployment Workflows
- **`.github/workflows/deploy.yml`**: Runs `npm run check && npm run build` and deploys `dist/` to Cloudflare Pages (`wild-game-platform`) on every push to `main`.
- **`.github/workflows/weekly-recipe.yml`**: Triggered every Monday at `09:00 UTC` by the Cloudflare Cron Worker (or manually via **Actions → Generate and Publish Weekly Recipe → Run workflow**). Generates a Zod-validated `.mdx` recipe + sequential imagery prompts, verifies the build, commits to `main`, and automatically chains into `deploy.yml`.
- **`.github/workflows/deploy-cron-worker.yml`**: Deploys `workers/cron-dispatcher/` (`0 9 * * MON`) whenever changes land on `main`.

### 3. Cloudflare Custom Domain & Cron Secret
1. In **Cloudflare Pages → `wild-game-platform` → Custom domains**, attach `mywildgame.com` (and optionally `www.mywildgame.com`).
2. In **Cloudflare R2**, bind your recipe photography bucket to `media.mywildgame.com`.
3. Set the GitHub PAT (`actions:write`) on the Cron Worker:
   ```bash
   cd workers/cron-dispatcher
   npx wrangler secret put GITHUB_DISPATCH_TOKEN
   ```
