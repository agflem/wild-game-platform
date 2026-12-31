import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const ingredientSchema = z.object({
  qty: z.number().nullable(),
  unit: z.string().default(''),
  item: z.string(),
  note: z.string().optional(),
  group: z.string().optional(),
});

const cookingModeSpecSchema = z.object({
  vessel: z.string(),
  heatLevel: z.string(),
  secondaryHeat: z.string(),
  timingNote: z.string(),
});

const stepSchema = z.object({
  step: z.number().int().positive(),
  title: z.string(),
  modern: z.string(),
  campfire: z.string().optional(),
  durationMinutes: z.number().optional(),
  timerLabel: z.string().optional(),
  visualCue: z.string(),
  image: z.string().optional(),
  imageAlt: z.string().optional(),
});

const substitutionSchema = z.object({
  original: z.string(),
  substitute: z.string(),
  ratio: z.string(),
  notes: z.string(),
});

const recipes = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/recipes' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    species: z.enum([
      'Venison',
      'Moose',
      'Elk',
      'Waterfowl',
      'Upland Birds',
      'Small Game',
      'Freshwater Fish',
      'Big Game / Omnivore',
      'Foraged & Wild Edibles',
    ]),
    subspecies: z.string(),
    cut: z.string(),
    cutCategory: z.enum([
      'Prime / Tender',
      'Tough / Collagen-Rich',
      'Trim & Ground',
      'Whole Carcass / Bird',
      'Fillets',
      'Foraged / Fungi & Greens',
    ]),
    environment: z.enum(['Open Flame / Wild', 'Modern Kitchen', 'Dual-Mode']),
    primaryHeat: z.enum([
      'Heavy Cast Iron',
      'Smoker / Pellet Grill',
      'Open Campfire / Live Coals',
      'Immersion Circulator (Sous Vide)',
      'Dutch Oven / Slow Braise',
    ]),
    flavorProfile: z.enum([
      'Traditional Iron & Herb',
      'Mild / Family-Forward',
      'Bold / Smoke & Spice',
      'Acidic / Vinegar & Glaze',
    ]),
    skillLevel: z.enum(['Field Basic', 'Intermediate', 'Precision']),
    prepTime: z.number().int().positive(),
    cookTime: z.number().int().positive(),
    cureNote: z.string().optional(),
    pullTempF: z.number().int(),
    targetTempF: z.number().int(),
    servings: z.number().int().positive(),
    fatBlendRatio: z.string().optional(),
    heroImage: z.string(),
    heroAlt: z.string(),
    miseImage: z.string().optional(),
    miseAlt: z.string().optional(),
    cookingModes: z.object({
      modernKitchen: cookingModeSpecSchema,
      openFlame: cookingModeSpecSchema,
    }),
    ingredients: z.array(ingredientSchema).min(3),
    steps: z.array(stepSchema).min(4),
    substitutions: z.array(substitutionSchema).min(2),
    fieldNote: z.string(),
    meatWeightLbs: z.number().positive().optional(),
    harvestSeason: z
      .enum(['Spring', 'Summer', 'Autumn', 'Winter', 'Year-Round'])
      .optional(),
    region: z.string().optional(),
    yieldNote: z.string().optional(),
    safetyFlags: z
      .array(
        z.enum([
          'trichinella',
          'lead-shot',
          'nitrite-cure',
          'parasite-fish',
          'carryover-lean',
          'foraging-id',
          'fiddlehead-boil',
        ])
      )
      .optional(),
  }),
});

export const collections = { recipes };
