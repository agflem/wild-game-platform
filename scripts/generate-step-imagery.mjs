#!/usr/bin/env node
/**
 * High-Resolution Step-by-Step Culinary Photography Generator
 *
 * Scans src/content/recipes/*.mdx, finds every missing `miseImage` and `step.image`,
 * generates bespoke 4:3 Modern Field Journal editorial photographs via Gemini 3 Pro Image
 * (with automatic fallback to Gemini 3.1 Flash Image / 2.5 Flash Image), optimizes to
 * crisp 4:3 1280x960 WebP, and writes paths + alt-text cleanly back into each MDX file.
 *
 * Usage:
 *   node scripts/generate-step-imagery.mjs --dry-run
 *   GEMINI_API_KEY=... node scripts/generate-step-imagery.mjs --recipe=braised-elk-shanks
 *   GEMINI_API_KEY=... node scripts/generate-step-imagery.mjs --concurrency=3
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RECIPES_DIR = resolve(process.cwd(), 'src/content/recipes');
const IMG_DIR = resolve(process.cwd(), 'public/images/recipes');
const DRY_RUN = process.argv.includes('--dry-run');

const recipeArg = process.argv.find((a) => a.startsWith('--recipe='))?.split('=')[1] || '';
const limitArg = Number(process.argv.find((a) => a.startsWith('--limit='))?.split('=')[1] || 0);
const concurrencyArg = Math.max(
  1,
  Math.min(6, Number(process.argv.find((a) => a.startsWith('--concurrency='))?.split('=')[1] || 3))
);
const modelArg = process.argv.find((a) => a.startsWith('--model='))?.split('=')[1] || '';

const MODEL_CHAIN = modelArg
  ? [modelArg, 'gemini-3.1-flash-image', 'gemini-2.5-flash-image']
  : ['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-2.5-flash-image'];

const STYLE_DIRECTION =
  'Modern Field Journal editorial culinary photography, crisp natural north-window daylight or authentic outdoor camp light, weathered pale oak butcher block and seasoned matte black cast iron, Kinfolk editorial aesthetic, shallow depth of field, ultra-sharp focus on food textures, zero text, zero labels, zero watermark';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseFrontmatterSummary(raw) {
  const get = (key) => {
    const m = raw.match(new RegExp(`^${key}:\\s*"([^"]*)"`, 'm'));
    return m ? m[1] : '';
  };
  const title = get('title');
  const species = get('species');
  const subspecies = get('subspecies');
  const cut = get('cut');
  const environment = get('environment');
  const primaryHeat = get('primaryHeat');
  const hasMise = /^miseImage:/m.test(raw);

  const stepsMatch = raw.match(/^steps:\n([\s\S]*?)(?=^\w+:)/m);
  const steps = [];
  if (stepsMatch) {
    const blocks = stepsMatch[1].split(/(?=^\s{2}- step:)/m).filter((b) => b.trim());
    for (const block of blocks) {
      const num = Number((block.match(/step:\s*(\d+)/) || [])[1]);
      const stepTitle = (block.match(/title:\s*"([^"]*)"/) || [])[1] || '';
      const modern = (block.match(/modern:\s*"([^"]*)"/) || [])[1] || '';
      const visualCue = (block.match(/visualCue:\s*"([^"]*)"/) || [])[1] || '';
      const hasImage = /^\s+image:/m.test(block);
      if (num) {
        steps.push({ num, title: stepTitle, modern, visualCue, hasImage });
      }
    }
  }
  return { title, species, subspecies, cut, environment, primaryHeat, hasMise, steps };
}

async function generateImageBytes(apiKey, prompt) {
  let lastError = null;

  for (const model of MODEL_CHAIN) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    for (let attempt = 1; attempt <= 3; attempt++) {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio: '4:3' },
        },
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
        if (part) {
          return { bytes: Buffer.from(part.inlineData.data, 'base64'), model };
        }
        lastError = new Error(`Model ${model} returned no inline image data`);
        break;
      }

      const errText = await res.text();
      lastError = new Error(`${model} HTTP ${res.status}: ${errText.slice(0, 240)}`);

      // If aspectRatio config is unsupported on a model, retry once without imageConfig
      if (res.status === 400 && /imageConfig|aspectRatio/i.test(errText)) {
        const resPlain = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseModalities: ['IMAGE'] },
          }),
        });
        if (resPlain.ok) {
          const data = await resPlain.json();
          const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          if (part) return { bytes: Buffer.from(part.inlineData.data, 'base64'), model };
        }
        break;
      }

      if (res.status === 429 || res.status === 503 || res.status === 500) {
        const backoff = attempt * 3500 + Math.floor(Math.random() * 1000);
        console.warn(`  [${model}] HTTP ${res.status} (attempt ${attempt}/3); retrying in ${backoff}ms...`);
        await sleep(backoff);
        continue;
      }

      // Non-retryable error on this model -> try next model in chain
      break;
    }
  }

  throw lastError || new Error('All image models failed');
}

function saveAsOptimizedWebp(rawBytes, outWebpPath) {
  mkdirSync(IMG_DIR, { recursive: true });
  const tmpPath = `${outWebpPath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, rawBytes);
  try {
    execFileSync('python3', [
      '-c',
      `from PIL import Image, ImageOps
img = Image.open("${tmpPath}").convert("RGB")
img = ImageOps.fit(img, (1280, 960), method=Image.Resampling.LANCZOS)
img.save("${outWebpPath}", "WEBP", quality=84, method=6)`,
    ]);
  } finally {
    if (existsSync(tmpPath)) unlinkSync(tmpPath);
  }
}

// Per-file mutex so concurrent image workers update MDX safely
const fileLocks = new Map();
async function updateMdxSafe(fullPath, mutator) {
  const prev = fileLocks.get(fullPath) || Promise.resolve();
  const next = prev.then(() => {
    const mdx = readFileSync(fullPath, 'utf8');
    const updated = mutator(mdx);
    writeFileSync(fullPath, updated, 'utf8');
  });
  fileLocks.set(fullPath, next.catch(() => {}));
  await next;
}

async function main() {
  const files = readdirSync(RECIPES_DIR)
    .filter((f) => f.endsWith('.mdx'))
    .sort()
    .filter((f) => !recipeArg || f.replace(/\.mdx$/, '') === recipeArg);

  const jobs = [];
  for (const file of files) {
    const slug = file.replace(/\.mdx$/, '');
    const fullPath = resolve(RECIPES_DIR, file);
    const raw = readFileSync(fullPath, 'utf8');
    const meta = parseFrontmatterSummary(raw);

    if (!meta.hasMise) {
      jobs.push({
        slug,
        fullPath,
        kind: 'mise',
        outRel: `/images/recipes/${slug}-mise.webp`,
        outAbs: resolve(IMG_DIR, `${slug}-mise.webp`),
        alt: `Mise en place for ${meta.title}: raw trimmed ${meta.subspecies || meta.species} ${meta.cut.toLowerCase()} beside measured seasonings and aromatics on pale oak butcher block`,
        prompt: `Overhead 4:3 editorial culinary photography of mise en place for ${meta.title}: raw trimmed ${meta.subspecies || meta.species} ${meta.cut}, measured coarse kosher salt, fresh herbs, and aromatics arranged neatly in small handmade stoneware pinch bowls on a pale oak butcher block. ${STYLE_DIRECTION}.`,
      });
    }

    for (const s of meta.steps) {
      if (!s.hasImage) {
        jobs.push({
          slug,
          fullPath,
          kind: 'step',
          stepNum: s.num,
          stepTitle: s.title,
          outRel: `/images/recipes/${slug}-step-${s.num}.webp`,
          outAbs: resolve(IMG_DIR, `${slug}-step-${s.num}.webp`),
          alt: `${meta.title} — ${s.title}: ${s.visualCue}`,
          prompt: `Close-up 4:3 editorial action food photography illustrating step "${s.title}" of ${meta.title} (${meta.species} ${meta.cut}, ${meta.primaryHeat}, ${meta.environment}). Action: ${s.modern} Key visual doneness cue: ${s.visualCue}. ${STYLE_DIRECTION}.`,
        });
      }
    }
  }

  const planned = limitArg > 0 ? jobs.slice(0, limitArg) : jobs;
  console.log(
    `Found ${jobs.length} missing Mise en Place & Step photographs across ${files.length} recipe(s).` +
      (limitArg > 0 ? ` Processing first ${planned.length} (--limit=${limitArg}).` : '')
  );

  if (DRY_RUN) {
    for (const j of planned.slice(0, 12)) {
      console.log(`  [dry-run] ${j.slug} (${j.kind}${j.stepNum ? ` ${j.stepNum}` : ''}) -> ${j.outRel}`);
    }
    if (planned.length > 12) console.log(`  ... and ${planned.length - 12} more shots.`);
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.AI_SERVICE_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY (or AI_SERVICE_KEY).');
  }

  let cursor = 0;
  let completed = 0;
  let failed = 0;

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= planned.length) return;
      const job = planned[idx];
      try {
        // Reuse existing generated file on disk if a previous run was interrupted before MDX write
        let usedModel = 'cached';
        if (!existsSync(job.outAbs)) {
          const res = await generateImageBytes(apiKey, job.prompt);
          saveAsOptimizedWebp(res.bytes, job.outAbs);
          usedModel = res.model;
        }

        await updateMdxSafe(job.fullPath, (mdx) => {
          if (job.kind === 'mise') {
            if (/^miseImage:/m.test(mdx)) return mdx;
            return mdx.replace(
              /^(heroAlt:\s*"[^"]*"\n)/m,
              `$1miseImage: ${JSON.stringify(job.outRel)}\nmiseAlt: ${JSON.stringify(job.alt)}\n`
            );
          } else {
            const stepRe = new RegExp(
              `(  - step: ${job.stepNum}\\n[\\s\\S]*?    visualCue: "[^"]*"\\n)`
            );
            const match = mdx.match(stepRe);
            if (!match) throw new Error(`Could not locate step ${job.stepNum} in ${job.slug}`);
            if (/^\s+image:/m.test(match[0])) return mdx;
            return mdx.replace(
              stepRe,
              `$1    image: ${JSON.stringify(job.outRel)}\n    imageAlt: ${JSON.stringify(job.alt)}\n`
            );
          }
        });

        completed++;
        console.log(`[${completed}/${planned.length}] ✓ ${job.outRel} (${usedModel})`);
      } catch (err) {
        failed++;
        console.error(`[FAIL] ${job.outRel}: ${err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrencyArg }, () => worker()));
  console.log(`Finished batch: ${completed} succeeded, ${failed} failed out of ${planned.length}.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
