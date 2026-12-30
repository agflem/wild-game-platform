#!/usr/bin/env node
/**
 * High-Resolution Step-by-Step Culinary Photography Generator
 *
 * Scans src/content/recipes/*.mdx, finds every missing `miseImage` and `step.image`,
 * generates bespoke 4:3 Modern Field Journal editorial photographs via Google Imagen 3
 * (with Gemini image fallback), optimizes to 1280px WebP, and writes paths + alt-text
 * cleanly back into each MDX file.
 *
 * Usage:
 *   node scripts/generate-step-imagery.mjs --dry-run
 *   GEMINI_API_KEY=... node scripts/generate-step-imagery.mjs --recipe=braised-elk-shanks
 *   GEMINI_API_KEY=... node scripts/generate-step-imagery.mjs --limit=20
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RECIPES_DIR = resolve(process.cwd(), 'src/content/recipes');
const IMG_DIR = resolve(process.cwd(), 'public/images/recipes');
const DRY_RUN = process.argv.includes('--dry-run');

const recipeArg = process.argv.find((a) => a.startsWith('--recipe='))?.split('=')[1] || '';
const limitArg = Number(process.argv.find((a) => a.startsWith('--limit='))?.split('=')[1] || 0);

const STYLE_DIRECTION =
  'Modern Field Journal editorial culinary photography, crisp natural north-window daylight or authentic outdoor camp light, weathered pale oak butcher block and matte cast iron, Kinfolk editorial aesthetic, shallow depth of field, ultra-sharp, zero text, zero watermark';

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

  // Extract steps block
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
        steps.push({ num, title: stepTitle, modern, visualCue, hasImage, rawBlock: block });
      }
    }
  }
  return { title, species, subspecies, cut, environment, primaryHeat, hasMise, steps };
}

async function generateImageBytes(apiKey, prompt) {
  // Prefer Imagen 3 for photorealistic editorial photography
  const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(imagenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instances: [{ prompt }],
      parameters: {
        sampleCount: 1,
        aspectRatio: '4:3',
        personGeneration: 'allow_adult',
      },
    }),
  });

  if (res.ok) {
    const data = await res.json();
    const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
    if (b64) return Buffer.from(b64, 'base64');
  }

  // Fallback to Gemini native image generation model
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const res2 = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
  });

  if (!res2.ok) {
    throw new Error(`Image generation failed (${res.status} / ${res2.status}): ${await res2.text()}`);
  }
  const data2 = await res2.json();
  const part = data2?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error('No image bytes returned from Gemini image model');
  return Buffer.from(part.inlineData.data, 'base64');
}

function saveAsOptimizedWebp(rawBytes, outWebpPath) {
  mkdirSync(IMG_DIR, { recursive: true });
  const tmpPath = `${outWebpPath}.tmp.png`;
  writeFileSync(tmpPath, rawBytes);
  try {
    execFileSync('python3', [
      '-c',
      `from PIL import Image; img=Image.open("${tmpPath}"); img.thumbnail((1280,1280), Image.Resampling.LANCZOS); img.save("${outWebpPath}", "WEBP", quality=84, method=6)`,
    ]);
  } finally {
    if (existsSync(tmpPath)) unlinkSync(tmpPath);
  }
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
        prompt: `Overhead editorial culinary photography of mise en place for ${meta.title}: raw trimmed ${meta.subspecies || meta.species} ${meta.cut}, measured coarse kosher salt, fresh herbs, and aromatics arranged neatly in small stoneware pinch bowls on a pale oak butcher block. ${STYLE_DIRECTION}.`,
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
          prompt: `Close-up editorial action food photography illustrating step "${s.title}" of ${meta.title} (${meta.species} ${meta.cut}, ${meta.primaryHeat}, ${meta.environment}). Action: ${s.modern} Key visual doneness cue: ${s.visualCue}. ${STYLE_DIRECTION}.`,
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
    throw new Error('Missing GEMINI_API_KEY (or AI_SERVICE_KEY). Export it or pass via GitHub Secrets.');
  }

  let completed = 0;
  for (const job of planned) {
    console.log(`[${completed + 1}/${planned.length}] Generating ${job.outRel}...`);
    const bytes = await generateImageBytes(apiKey, job.prompt);
    saveAsOptimizedWebp(bytes, job.outAbs);

    let mdx = readFileSync(job.fullPath, 'utf8');
    if (job.kind === 'mise') {
      mdx = mdx.replace(
        /^(heroAlt:\s*"[^"]*"\n)/m,
        `$1miseImage: ${JSON.stringify(job.outRel)}\nmiseAlt: ${JSON.stringify(job.alt)}\n`
      );
    } else {
      const stepRe = new RegExp(
        `(  - step: ${job.stepNum}\\n[\\s\\S]*?    visualCue: "[^"]*"\\n)`
      );
      mdx = mdx.replace(
        stepRe,
        `$1    image: ${JSON.stringify(job.outRel)}\n    imageAlt: ${JSON.stringify(job.alt)}\n`
      );
    }
    writeFileSync(job.fullPath, mdx, 'utf8');
    completed += 1;
  }

  console.log(`Done! Generated and wired ${completed} high-resolution WebP photographs.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
