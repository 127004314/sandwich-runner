import {
  CustomerPersonalityId,
  INGREDIENT_CATALOG,
  IngredientType,
  MissionRequirement,
  SpecialEventInfo,
} from './types';

const SHORT_SINGULAR: Record<IngredientType, string> = {
  cheese: 'cheese',
  lettuce: 'lettuce',
  tomato: 'tomato',
  onion: 'onion',
  cucumber: 'cucumber',
  egg: 'egg',
  chicken: 'chicken',
  bacon: 'bacon',
  patty: 'burger',
  sausage: 'sausage',
  pickle: 'pickle',
  bread: 'bread',
  chilli: 'chilli',
  hotsauce: 'hot sauce',
  goldencheese: 'gold cheese',
  truffle: 'truffle',
  rotten_tomato: 'rotten tomato',
  spoiled_meat: 'spoiled meat',
  garbage: 'garbage',
  dirty_food: 'dirty food',
  boot: 'old boot',
};

const SHORT_PLURAL: Record<IngredientType, string> = {
  cheese: 'cheese',
  lettuce: 'lettuce',
  tomato: 'tomatoes',
  onion: 'onions',
  cucumber: 'cucumbers',
  egg: 'eggs',
  chicken: 'chicken',
  bacon: 'bacon',
  patty: 'burgers',
  sausage: 'sausages',
  pickle: 'pickles',
  bread: 'bread',
  chilli: 'chillies',
  hotsauce: 'hot sauce',
  goldencheese: 'gold cheese',
  truffle: 'truffles',
  rotten_tomato: 'rotten tomatoes',
  spoiled_meat: 'spoiled meat',
  garbage: 'garbage',
  dirty_food: 'dirty food',
  boot: 'old boots',
};

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function qtyWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

function itemLabel(req: MissionRequirement, includeQty: boolean, pluralizePair = false): string {
  if (includeQty) {
    const label = req.required === 1 ? SHORT_SINGULAR[req.type] : SHORT_PLURAL[req.type];
    return `${qtyWord(req.required)} ${label}`;
  }
  if (pluralizePair && req.required > 1) {
    return SHORT_PLURAL[req.type];
  }
  return req.required >= 2 ? SHORT_PLURAL[req.type] : SHORT_SINGULAR[req.type];
}

function formatAvoidWord(type: IngredientType): string {
  if (type === 'chilli') return 'chilli';
  if (type === 'onion') return 'onions';
  if (type === 'cheese') return 'cheese';
  if (type === 'hotsauce') return 'hot sauce';
  return SHORT_SINGULAR[type] ?? INGREDIENT_CATALOG[type].name.toLowerCase();
}

const DIRECT_FRAMES: ((items: string) => string)[] = [
  (items) => `I want ${items}!`,
  (items) => `Give me ${items}!`,
  (items) => `Bring me ${items}!`,
  (items) => `Stack ${items} now!`,
  (items) => `Make it ${items}!`,
  (items) => `Need ${items} fast!`,
  (items) => `Load up ${items}!`,
  (items) => `Grab ${items} quick!`,
  (items) => `I crave ${items}!`,
  (items) => `Serve ${items} fresh!`,
  (items) => `Pass the ${items}!`,
  (items) => `Pile on ${items}!`,
  (items) => `Gimme ${items} now!`,
  (items) => `Only ${items} today!`,
  (items) => `Top it with ${items}!`,
  (items) => `Send ${items} here!`,
  (items) => `Pack in ${items}!`,
  (items) => `Craving ${items} right now!`,
  (items) => `Bring ${items} please!`,
  (items) => `Stack me ${items}!`,
  (items) => `I need ${items}!`,
  (items) => `More ${items} please!`,
  (items) => `Extra ${items} today!`,
  (items) => `Quick, ${items}!`,
];

const AVOID_ONLY_LINES: Record<string, string[]> = {
  chilli: [
    'No chilli! Too spicy!',
    'Zero chilli! Too hot!',
    'Skip the chilli today!',
    'No chillies on mine!',
  ],
  onion: [
    'No onions! Keep them off!',
    'Zero onions on my bun!',
    'Skip the onions today!',
  ],
  cheese: [
    'No cheese! Keep it dairy-free!',
    'Zero cheese slices today!',
  ],
  hotsauce: [
    'No hot sauce! Too spicy!',
    'Skip that hot sauce!',
  ],
};

function buildItemPhraseVariants(reqs: MissionRequirement[]): string[] {
  if (reqs.length === 0) return ['a big sandwich'];

  const variants: string[] = [];
  const r0 = reqs[0];
  const r1 = reqs[1];
  const r2 = reqs[2];

  if (reqs.length === 1) {
    variants.push(itemLabel(r0, true));
    variants.push(`extra ${itemLabel(r0, false)}`);
    variants.push(`${itemLabel(r0, false)} only`);
    return variants;
  }

  // Natural 2-item short pairings (3-5 words total when framed!)
  variants.push(`${itemLabel(r0, false, true)} and ${itemLabel(r1, false, true)}`);
  variants.push(`${itemLabel(r1, false, true)} and ${itemLabel(r0, false, true)}`);
  variants.push(`${itemLabel(r0, true)} and ${itemLabel(r1, false, true)}`);
  variants.push(`${itemLabel(r0, false, true)} and ${itemLabel(r1, true)}`);
  variants.push(itemLabel(r0, true));
  variants.push(`extra ${itemLabel(r0, false)}`);
  variants.push(`extra ${itemLabel(r1, false)}`);

  if (r2) {
    variants.push(`${itemLabel(r0, false)}, ${itemLabel(r1, false)} and ${itemLabel(r2, false)}`);
    variants.push(`${itemLabel(r1, false)} and ${itemLabel(r2, false)}`);
    variants.push(`${itemLabel(r2, false)} and ${itemLabel(r0, false)}`);
    variants.push(itemLabel(r2, true));
  }

  return variants;
}

export function buildUniqueLevelDialogue(params: {
  level: number;
  personalityId: CustomerPersonalityId;
  requirements: MissionRequirement[];
  forbiddenIngredients: IngredientType[];
  specialEvent?: SpecialEventInfo;
  usedDialogues: Set<string>;
}): string {
  const { level, requirements, forbiddenIngredients, specialEvent, usedDialogues } = params;

  const itemVariants = buildItemPhraseVariants(requirements);
  const specificForbidden = forbiddenIngredients.find(
    (t) => t === 'chilli' || t === 'onion' || t === 'cheese' || t === 'hotsauce',
  );
  const primaryShort = requirements[0] ? itemLabel(requirements[0], false) : 'burgers';
  const secondaryShort = requirements[1] ? itemLabel(requirements[1], false) : primaryShort;

  const candidates: string[] = [];

  // Generate short 3-6 word direct food orders rotated deterministically by level
  const frameOffset = (level * 5 + requirements.length) % DIRECT_FRAMES.length;
  const itemOffset = (level * 3 + (requirements[0]?.required ?? 1)) % itemVariants.length;

  for (let i = 0; i < itemVariants.length; i++) {
    const items = itemVariants[(itemOffset + i) % itemVariants.length];
    for (let f = 0; f < DIRECT_FRAMES.length; f++) {
      const frame = DIRECT_FRAMES[(frameOffset + f) % DIRECT_FRAMES.length];
      if (items.startsWith('extra ') && (f + frameOffset) % DIRECT_FRAMES.length >= 21) {
        continue;
      }
      candidates.push(frame(items));
    }
  }

  // Sprinkle short avoid-first punchlines occasionally (every 4th level or explicit ban event)
  if (specificForbidden) {
    const avoidShort = formatAvoidWord(specificForbidden);
    const pureAvoid = AVOID_ONLY_LINES[specificForbidden] ?? [];
    const avoidOptions: string[] = [
      ...pureAvoid,
      `No ${avoidShort}! Give me ${primaryShort}!`,
      `No ${avoidShort}—stack ${primaryShort}!`,
      `Zero ${avoidShort}! I want ${primaryShort}!`,
      `Skip ${avoidShort}, bring ${secondaryShort}!`,
    ];
    if (level % 4 === 0) {
      candidates.unshift(avoidOptions[level % avoidOptions.length]);
    } else {
      candidates.push(...avoidOptions);
    }
  }

  if (specialEvent) {
    if (specialEvent.type === 'sky_tall') {
      candidates.unshift(`Build a skyscraper with ${primaryShort}!`);
      candidates.push(`Make it sky-high with ${secondaryShort}!`);
    } else if (specialEvent.type === 'green_only') {
      candidates.unshift(`Green veggies only: ${primaryShort}!`);
      candidates.push(`All green ${primaryShort} and ${secondaryShort}!`);
    } else if (specialEvent.type === 'meat_only') {
      candidates.unshift(`Meat lovers: ${primaryShort} and ${secondaryShort}!`);
      candidates.push(`All meat—stack ${primaryShort}!`);
    } else if (specialEvent.type === 'speed_rush') {
      candidates.unshift(`Hurry! Bring ${primaryShort} fast!`);
      candidates.push(`Speed run: ${primaryShort} and ${secondaryShort}!`);
    } else if (specialEvent.type === 'no_cheese') {
      candidates.unshift(`No cheese! Give me ${primaryShort}!`);
    } else if (specialEvent.type === 'no_chilli_rage') {
      candidates.unshift('No chilli! Too spicy!');
    }
  }

  for (const cand of candidates) {
    const clean = cand.trim();
    if (!usedDialogues.has(clean)) {
      usedDialogues.add(clean);
      return clean;
    }
  }

  // Guaranteed unique ultra-short fallback (<= 6 words)
  const fallback = `Order ${level}: ${itemVariants[0]}!`;
  usedDialogues.add(fallback);
  return fallback;
}
