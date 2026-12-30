export type SafetyFlag =
  | 'trichinella'
  | 'lead-shot'
  | 'nitrite-cure'
  | 'parasite-fish'
  | 'carryover-lean';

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
    badge: '165°F+ Trichinella',
    title: 'Mandatory Trichinella Thermal Kill (165°F / 74°C+)',
    detail:
      'Wild omnivores (black bear, feral hog / wild boar) can carry freeze-resistant Trichinella larvae. Freezing does NOT reliably kill wild strains—verify every thick section reaches at least 165°F (74°C) on a calibrated instant-read probe.',
  },
  'nitrite-cure': {
    id: 'nitrite-cure',
    severity: 'critical',
    badge: 'Nitrite Cure Precision',
    title: 'Curing Salt & Cold-Smoke Safety (Prague Powder #1)',
    detail:
      'Weigh Prague Powder #1 (6.25% sodium nitrite) strictly at 0.25% of meat weight (~1 level tsp per 5 lbs) to prevent botulism during low-temperature smoking. Maintain refrigerator cure temperatures between 34°F and 38°F (1–3°C).',
  },
  'parasite-fish': {
    id: 'parasite-fish',
    severity: 'caution',
    badge: 'Freshwater Parasite Safe',
    title: 'Freshwater Fish Parasite Protocol (145°F / 63°C)',
    detail:
      'Wild northern pike, walleye, bass, and trout can host freshwater parasites (such as Diphyllobothrium). Cook fillets until opaque and 145°F (63°C) throughout, or freeze at −4°F (−20°C) for 7 days prior to raw/cold preparations.',
  },
  'lead-shot': {
    id: 'lead-shot',
    severity: 'caution',
    badge: 'Shot & Fragment Check',
    title: 'Lead / Shot & Bullet Fragmentation Awareness',
    detail:
      'Inspect wound channels closely and trim at least 2 inches around rifle bloodshot when lead-core ammunition is used; feel shotgun-harvested birds and small game thoroughly for stray pellets and pushed-in feathers before cooking.',
  },
  'carryover-lean': {
    id: 'carryover-lean',
    severity: 'caution',
    badge: 'Lean Carryover Window',
    title: 'Ultra-Lean Carryover & Probe Placement',
    detail:
      'Wild game loins and waterfowl breasts contain <2% intramuscular fat. Insert probe horizontally into the thickest center (away from bone/pan floor), pull 3–5°F early, and rest 5–8 minutes on a warm board to avoid livery dryness.',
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
  if (species === 'Big Game / Omnivore') {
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
