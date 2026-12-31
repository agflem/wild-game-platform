export type SafetyFlag =
  | 'trichinella'
  | 'lead-shot'
  | 'nitrite-cure'
  | 'parasite-fish'
  | 'carryover-lean'
  | 'foraging-id'
  | 'fiddlehead-boil';

export interface SafetyGuardrail {
  id: SafetyFlag;
  severity: 'critical' | 'caution';
  badge: string;
  title: string;
  detail: string;
}

export const SAFETY_GUARDRAILS: Record<SafetyFlag, SafetyGuardrail> = {
  trichinella: {
    id: 'trichinella',
    severity: 'critical',
    badge: '74°C+ Trichinella',
    title: 'Mandatory Trichinella Thermal Kill (74°C / 165°F+)',
    detail:
      'Wild omnivores (black bear, wild boar) in Canada can carry freeze-resistant Arctic Trichinella nativa. Home freezing does NOT reliably kill wild strains—per Health Canada, verify every thick section reaches at least 74°C (165°F) on a calibrated instant-read probe.',
  },
  'nitrite-cure': {
    id: 'nitrite-cure',
    severity: 'critical',
    badge: 'Nitrite Cure Precision',
    title: 'Curing Salt & Low-Temp Smoke Safety (Prague Powder #1)',
    detail:
      'Weigh Prague Powder #1 (6.25% sodium nitrite) strictly at 0.25% of meat weight (2.5 g per kg) to prevent botulism during low-temperature smoking. Maintain refrigerator cure temperatures between 1°C and 3°C (34–38°F).',
  },
  'fiddlehead-boil': {
    id: 'fiddlehead-boil',
    severity: 'critical',
    badge: 'Boil 15m (Health Canada)',
    title: 'Mandatory Fiddlehead Boil Before Sautéing (Health Canada)',
    detail:
      'Never eat raw or undercooked ostrich fern fiddleheads (Matteuccia struthiopteris). Per Health Canada, wash thoroughly in several changes of cold water and boil for 15 minutes (or steam 10–12 minutes), discarding the cooking water before sautéing.',
  },
  'foraging-id': {
    id: 'foraging-id',
    severity: 'caution',
    badge: '100% Positive Wild ID',
    title: 'Wild Mushroom & Plant Identification + Sustainable Harvest',
    detail:
      'Never consume any wild mushroom (especially true morels vs. toxic false morels) unless positively identified by an experienced forager. Always cook wild fungi thoroughly, and harvest wild leeks (ramps) sustainably—take only a single leaf per bulb in protected provinces like Quebec.',
  },
  'parasite-fish': {
    id: 'parasite-fish',
    severity: 'caution',
    badge: '63°C Freshwater Safe',
    title: 'Freshwater Fish Parasite Protocol (63°C / 145°F)',
    detail:
      'Wild Canadian Shield pike, walleye (pickerel), bass, and brook trout can host freshwater parasites (such as Diphyllobothrium). Cook fillets until opaque and 63°C (145°F) throughout, or freeze at −20°C (−4°F) for 7 days prior to raw/cold preparations.',
  },
  'lead-shot': {
    id: 'lead-shot',
    severity: 'caution',
    badge: 'Shot & Fragment Check',
    title: 'Lead / Shot & Bullet Fragmentation Awareness',
    detail:
      'Inspect wound channels closely and trim at least 5 cm (2 in) around rifle bloodshot when lead-core ammunition is used; check shotgun-harvested birds and small game thoroughly for non-toxic steel/bismuth pellets and pushed-in feathers before cooking.',
  },
  'carryover-lean': {
    id: 'carryover-lean',
    severity: 'caution',
    badge: 'Lean Carryover Window',
    title: 'Ultra-Lean Carryover & Probe Placement',
    detail:
      'Wild cervid loins and waterfowl breasts contain <2% intramuscular fat. Insert probe horizontally into the thickest centre (away from bone/pan floor), pull 2–3°C early, and rest 5–8 minutes on a warm board to prevent livery dryness.',
  },
};

export function resolveSafetyFlags(
  species: string,
  cutCategory: string,
  explicit?: SafetyFlag[]
): SafetyGuardrail[] {
  if (explicit && explicit.length > 0) {
    return explicit.map((id) => SAFETY_GUARDRAILS[id]).filter(Boolean);
  }
  const inferred: SafetyFlag[] = [];
  if (species === 'Foraged & Wild Edibles') {
    inferred.push('foraging-id');
  } else if (species === 'Big Game / Omnivore') {
    inferred.push('trichinella', 'lead-shot');
  } else if (species === 'Freshwater Fish') {
    inferred.push('parasite-fish');
  } else if (species === 'Waterfowl' || species === 'Upland Birds' || species === 'Small Game') {
    inferred.push('lead-shot');
    if (cutCategory === 'Prime / Tender') inferred.push('carryover-lean');
  } else {
    inferred.push('lead-shot');
    if (cutCategory === 'Prime / Tender') inferred.push('carryover-lean');
  }
  return inferred.map((id) => SAFETY_GUARDRAILS[id]);
}
