#!/usr/bin/env node
/**
 * Weekly Wild Game Recipe Generation Engine
 *
 * Generates a Zod-compliant Astro MDX recipe (with dual-mode Modern Kitchen &
 * Campfire / Open Flame instructions) plus sequential step photography prompts.
 *
 * Usage:
 *   GEMINI_API_KEY=... node scripts/generate-weekly-recipe.mjs
 *   node scripts/generate-weekly-recipe.mjs --dry-run
 */

import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RECIPES_DIR = resolve(process.cwd(), 'src/content/recipes');
const PROMPTS_DIR = resolve(process.cwd(), 'prompts');
const DRY_RUN = process.argv.includes('--dry-run');

const SPECIES_FALLBACK_HERO = {
  Venison: '/images/recipes/venison-backstrap-hero.webp',
  Elk: '/images/recipes/elk-shanks-hero.webp',
  Waterfowl: '/images/recipes/mallard-breast-hero.webp',
  'Upland Birds': '/images/recipes/pheasant-skewers-hero.webp',
  'Small Game': '/images/recipes/squirrel-stew-hero.webp',
  'Freshwater Fish': '/images/recipes/walleye-hero.webp',
  'Big Game / Omnivore': '/images/recipes/wild-boar-burnt-ends-hero.webp',
};

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function yamlStr(val) {
  return JSON.stringify(String(val ?? ''));
}

function buildMdx(recipe, pubDate) {
  const heroImage =
    recipe.heroImage ||
    SPECIES_FALLBACK_HERO[recipe.species] ||
    '/images/recipes/venison-backstrap-hero.webp';

  const ingredientsYaml = recipe.ingredients
    .map((ing) => {
      const qty = ing.qty === null || ing.qty === undefined ? 'null' : Number(ing.qty);
      const parts = [
        `qty: ${qty}`,
        `unit: ${yamlStr(ing.unit || '')}`,
        `item: ${yamlStr(ing.item)}`,
      ];
      if (ing.note) parts.push(`note: ${yamlStr(ing.note)}`);
      return `  - { ${parts.join(', ')} }`;
    })
    .join('\n');

  const stepsYaml = recipe.steps
    .map((s, idx) => {
      const lines = [
        `  - step: ${idx + 1}`,
        `    title: ${yamlStr(s.title)}`,
        `    modern: ${yamlStr(s.modern)}`,
      ];
      if (s.campfire) lines.push(`    campfire: ${yamlStr(s.campfire)}`);
      if (s.durationMinutes) lines.push(`    durationMinutes: ${Number(s.durationMinutes)}`);
      if (s.timerLabel) lines.push(`    timerLabel: ${yamlStr(s.timerLabel)}`);
      lines.push(`    visualCue: ${yamlStr(s.visualCue)}`);
      return lines.join('\n');
    })
    .join('\n');

  const subsYaml = recipe.substitutions
    .map(
      (sub) =>
        `  - { original: ${yamlStr(sub.original)}, substitute: ${yamlStr(
          sub.substitute
        )}, ratio: ${yamlStr(sub.ratio)}, notes: ${yamlStr(sub.notes)} }`
    )
    .join('\n');

  return `---
title: ${yamlStr(recipe.title)}
description: ${yamlStr(recipe.description)}
pubDate: ${pubDate}
species: ${yamlStr(recipe.species)}
subspecies: ${yamlStr(recipe.subspecies)}
cut: ${yamlStr(recipe.cut)}
cutCategory: ${yamlStr(recipe.cutCategory)}
environment: ${yamlStr(recipe.environment)}
primaryHeat: ${yamlStr(recipe.primaryHeat)}
flavorProfile: ${yamlStr(recipe.flavorProfile)}
skillLevel: ${yamlStr(recipe.skillLevel)}
prepTime: ${Number(recipe.prepTime)}
cookTime: ${Number(recipe.cookTime)}
pullTempF: ${Number(recipe.pullTempF)}
targetTempF: ${Number(recipe.targetTempF)}
servings: ${Number(recipe.servings)}
heroImage: ${yamlStr(heroImage)}
heroAlt: ${yamlStr(recipe.heroAlt)}
cookingModes:
  modernKitchen:
    vessel: ${yamlStr(recipe.cookingModes.modernKitchen.vessel)}
    heatLevel: ${yamlStr(recipe.cookingModes.modernKitchen.heatLevel)}
    secondaryHeat: ${yamlStr(recipe.cookingModes.modernKitchen.secondaryHeat)}
    timingNote: ${yamlStr(recipe.cookingModes.modernKitchen.timingNote)}
  openFlame:
    vessel: ${yamlStr(recipe.cookingModes.openFlame.vessel)}
    heatLevel: ${yamlStr(recipe.cookingModes.openFlame.heatLevel)}
    secondaryHeat: ${yamlStr(recipe.cookingModes.openFlame.secondaryHeat)}
    timingNote: ${yamlStr(recipe.cookingModes.openFlame.timingNote)}
ingredients:
${ingredientsYaml}
steps:
${stepsYaml}
substitutions:
${subsYaml}
fieldNote: ${yamlStr(recipe.fieldNote)}
---

${recipe.editorialIntro.trim()}
`;
}

async function generateWithGemini(apiKey, existingSlugs, topicHint) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const systemPrompt = `You are the senior culinary editor for Field & Ember Canada (mywildgame.com), a Canadian Modern Field Journal wild game recipe platform.
Return ONLY valid JSON matching the exact schema below. Zero autobiographical fluff. Butchery-informed, thermally accurate per Health Canada guidelines, with dual-mode Modern Kitchen and Campfire / Open Flame instructions for Canadian hunters, anglers, and home cooks.

Avoid duplicating any of these existing recipe slugs: ${existingSlugs.join(', ')}.
${topicHint ? `Editorial focus requested: ${topicHint}` : 'Choose a distinct seasonal wild game species and cut not yet represented.'}

Allowed enum values:
- species: "Venison" | "Elk" | "Waterfowl" | "Upland Birds" | "Small Game" | "Freshwater Fish" | "Big Game / Omnivore"
- cutCategory: "Prime / Tender" | "Tough / Collagen-Rich" | "Trim & Ground" | "Whole Carcass / Bird" | "Fillets"
- environment: "Open Flame / Wild" | "Modern Kitchen" | "Dual-Mode"
- primaryHeat: "Heavy Cast Iron" | "Smoker / Pellet Grill" | "Open Campfire / Live Coals" | "Immersion Circulator (Sous Vide)" | "Dutch Oven / Slow Braise"
- flavorProfile: "Traditional Iron & Herb" | "Mild / Family-Forward" | "Bold / Smoke & Spice" | "Acidic / Vinegar & Glaze"
- skillLevel: "Field Basic" | "Intermediate" | "Precision"

JSON shape:
{
  "title": "string",
  "description": "1-2 sentence technical summary",
  "species": "enum",
  "subspecies": "string",
  "cut": "string",
  "cutCategory": "enum",
  "environment": "enum",
  "primaryHeat": "enum",
  "flavorProfile": "enum",
  "skillLevel": "enum",
  "prepTime": 20,
  "cookTime": 25,
  "pullTempF": 130,
  "targetTempF": 135,
  "servings": 4,
  "heroAlt": "Descriptive alt text for 16:9 plated hero shot",
  "cookingModes": {
    "modernKitchen": { "vessel": "", "heatLevel": "", "secondaryHeat": "", "timingNote": "" },
    "openFlame": { "vessel": "", "heatLevel": "", "secondaryHeat": "", "timingNote": "" }
  },
  "ingredients": [{ "qty": 1.5, "unit": "lbs", "item": "string", "note": "optional" }],
  "steps": [{ "title": "", "modern": "", "campfire": "", "durationMinutes": 5, "timerLabel": "", "visualCue": "" }],
  "substitutions": [{ "original": "", "substitute": "", "ratio": "", "notes": "" }],
  "fieldNote": "Concise butchery/thermal safety note",
  "editorialIntro": "1 crisp paragraph (2-3 sentences) on cut mechanics and flavor balance",
  "imagePrompts": {
    "hero16x9": "Editorial photography prompt",
    "mise4x3": "Mise en place prompt",
    "steps": ["Step 1 photo prompt", "Step 2 photo prompt", "Step 3 photo prompt", "Step 4 photo prompt"]
  }
}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API error ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini API');
  return JSON.parse(text);
}

async function main() {
  const existingSlugs = readdirSync(RECIPES_DIR)
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx$/, ''));

  const today = new Date().toISOString().split('T')[0];

  if (DRY_RUN) {
    console.log(
      `[dry-run] Found ${existingSlugs.length} existing recipes. Ready to generate weekly recipe for ${today}.`
    );
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.AI_SERVICE_KEY;
  if (!apiKey) {
    throw new Error(
      'Missing GEMINI_API_KEY or AI_SERVICE_KEY environment variable. Set it in GitHub repository secrets.'
    );
  }

  const topicHint = process.env.TOPIC_HINT || '';
  console.log(`Generating weekly recipe (existing: ${existingSlugs.length}, trigger: ${process.env.TRIGGER_SOURCE || 'local'})...`);

  const recipe = await generateWithGemini(apiKey, existingSlugs, topicHint);
  const slug = slugify(recipe.title);

  if (existingSlugs.includes(slug)) {
    throw new Error(`Generated duplicate slug "${slug}". Re-run with a topic_hint.`);
  }

  const mdxContent = buildMdx(recipe, today);
  const mdxPath = resolve(RECIPES_DIR, `${slug}.mdx`);
  writeFileSync(mdxPath, mdxContent, 'utf8');
  console.log(`Wrote recipe MDX: ${mdxPath}`);

  if (recipe.imagePrompts) {
    mkdirSync(PROMPTS_DIR, { recursive: true });
    const promptPath = resolve(PROMPTS_DIR, `${slug}-imagery.json`);
    writeFileSync(
      promptPath,
      JSON.stringify(
        {
          slug,
          title: recipe.title,
          r2TargetPrefix: `https://media.mywildgame.com/recipes/${slug}/`,
          ...recipe.imagePrompts,
        },
        null,
        2
      ),
      'utf8'
    );
    console.log(`Wrote sequential imagery prompts: ${promptPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
