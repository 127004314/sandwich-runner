import { buildCustomerProfile, getCustomerArchetypeForLevel } from './customers';
import { buildUniqueLevelDialogue } from './dialogue';
import {
  BadIngredientType,
  DifficultyTier,
  GoodIngredientType,
  INGREDIENT_CATALOG,
  IngredientType,
  LayoutPattern,
  LevelConfig,
  MissionRequirement,
  ObstacleType,
  SpecialEventInfo,
  SpecialEventType,
  SpecialIngredientType,
} from './types';

export const BASE_CAMPAIGN_COUNT = 100;

const ALL_GOOD: GoodIngredientType[] = [
  'cheese',
  'lettuce',
  'tomato',
  'onion',
  'cucumber',
  'egg',
  'chicken',
  'bacon',
  'patty',
  'sausage',
  'pickle',
  'bread',
];

const GREEN_GOOD: GoodIngredientType[] = ['lettuce', 'cucumber', 'pickle'];
const MEAT_GOOD: GoodIngredientType[] = ['patty', 'bacon', 'chicken', 'sausage'];

const ALL_SPECIAL: SpecialIngredientType[] = [
  'chilli',
  'hotsauce',
  'goldencheese',
  'truffle',
];

const ALL_BAD: BadIngredientType[] = [
  'rotten_tomato',
  'spoiled_meat',
  'garbage',
  'dirty_food',
  'boot',
];

const ALL_PATTERNS: LayoutPattern[] = [
  'classic_weave',
  'double_choice',
  'zigzag_combo',
  'gap_gauntlet',
  'blade_corridor',
  'gate_bonanza',
  'crusher_press',
  'chef_finale',
];

const RAIL_ACCENTS = [
  0xf97316,
  0xef4444,
  0x22c55e,
  0x38bdf8,
  0xfacc15,
  0xa855f7,
  0x14b8a6,
  0xec4899,
  0xf59e0b,
  0x6366f1,
];

const TITLE_ADJECTIVES = [
  'Sizzling',
  'Turbo',
  'Skyline',
  'Midnight',
  'Crispy',
  'Golden',
  'Pepper',
  'Royal',
  'Canyon',
  'Neon',
  'Bistro',
  'Grand',
  'Thunder',
  'Velvet',
  'Artisan',
  'Championship',
  'Sunset',
  'Boardwalk',
  'Fiery',
  'Supreme',
];

const TITLE_PLACES = [
  'Deli',
  'Boulevard',
  'Expressway',
  'Plaza',
  'Kitchen',
  'Arcade',
  'Overpass',
  'Alley',
  'Terrace',
  'Carnival',
  'Speedway',
  'Gala',
  'Pier',
  'Pavilion',
  'Summit',
  'Colosseum',
  'Bistro',
  'Arena',
];

export function getDifficultyForLevel(levelNum: number): DifficultyTier {
  if (levelNum <= 10) return 'Easy';
  if (levelNum <= 25) return 'Medium';
  if (levelNum <= 50) return 'Hard';
  if (levelNum <= 75) return 'Expert';
  return 'Master Chef';
}

function seededRand(seed: number): () => number {
  let s = (seed * 2654435761) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface CuratedSpec {
  title: string;
  subtitle: string;
  layoutPattern: LayoutPattern;
  length: number;
  speed: number;
  reqs: MissionRequirement[];
  forbidden: IngredientType[];
  obstaclePool: ObstacleType[];
  obstacleRate: number;
  badIngRate: number;
  gapCount: number;
  gateCount: number;
  hasGates: boolean;
  specialEvent?: SpecialEventInfo;
}

const CURATED_LEVELS: CuratedSpec[] = [
  // 1: Hungry Harry — Tomato + Lettuce
  {
    title: 'Sunny Pier Deli',
    subtitle: 'Fresh tomato & crisp lettuce stack',
    layoutPattern: 'classic_weave',
    length: 145,
    speed: 8.2,
    reqs: [
      { type: 'tomato', required: 2 },
      { type: 'lettuce', required: 2 },
    ],
    forbidden: ['chilli', 'rotten_tomato'],
    obstaclePool: ['rotten'],
    obstacleRate: 0.06,
    badIngRate: 0.11,
    gapCount: 0,
    gateCount: 2,
    hasGates: true,
  },
  // 2: Spicy Sam — Cheese + Burger Patty
  {
    title: 'Hot Grill Boulevard',
    subtitle: 'Melted cheese & juicy burger patties',
    layoutPattern: 'double_choice',
    length: 165,
    speed: 8.8,
    reqs: [
      { type: 'cheese', required: 3 },
      { type: 'patty', required: 2 },
    ],
    forbidden: ['rotten_tomato', 'dirty_food'],
    obstaclePool: ['rotten', 'spilled_sauce'],
    obstacleRate: 0.08,
    badIngRate: 0.12,
    gapCount: 0,
    gateCount: 2,
    hasGates: true,
  },
  // 3: Cheese King — Egg + Tomato + Cheese
  {
    title: 'Royal Cheddar Lane',
    subtitle: 'Fried eggs, tomato & cheese stack',
    layoutPattern: 'zigzag_combo',
    length: 175,
    speed: 9.2,
    reqs: [
      { type: 'egg', required: 2 },
      { type: 'tomato', required: 2 },
      { type: 'cheese', required: 2 },
    ],
    forbidden: ['chilli', 'onion'],
    obstaclePool: ['rotten', 'spilled_sauce', 'barrier'],
    obstacleRate: 0.09,
    badIngRate: 0.12,
    gapCount: 0,
    gateCount: 3,
    hasGates: true,
  },
  // 4: Butcher Pete — Bacon + Pickles + Lettuce
  {
    title: 'Butcher Block Dash',
    subtitle: 'Crispy bacon, pickles & fresh lettuce',
    layoutPattern: 'classic_weave',
    length: 190,
    speed: 9.6,
    reqs: [
      { type: 'bacon', required: 2 },
      { type: 'pickle', required: 2 },
      { type: 'lettuce', required: 2 },
    ],
    forbidden: ['chilli', 'spoiled_meat'],
    obstaclePool: ['rotten', 'spilled_sauce', 'barrier'],
    obstacleRate: 0.1,
    badIngRate: 0.13,
    gapCount: 0,
    gateCount: 3,
    hasGates: true,
  },
  // 5: Veggie Victor — Cheese + Tomato + Burger Patty + Egg
  {
    title: 'Deluxe Diner Pier',
    subtitle: 'Cheese, tomato, burger patty & fried egg',
    layoutPattern: 'double_choice',
    length: 200,
    speed: 10.0,
    reqs: [
      { type: 'cheese', required: 2 },
      { type: 'tomato', required: 2 },
      { type: 'patty', required: 2 },
      { type: 'egg', required: 1 },
    ],
    forbidden: ['chilli', 'rotten_tomato'],
    obstaclePool: ['rotten', 'spilled_sauce', 'barrier'],
    obstacleRate: 0.11,
    badIngRate: 0.13,
    gapCount: 1,
    gateCount: 3,
    hasGates: true,
  },
  // 6: Fitness Fred
  {
    title: 'Protein Sprint Track',
    subtitle: 'High-protein chicken, egg & greens',
    layoutPattern: 'gap_gauntlet',
    length: 210,
    speed: 10.4,
    reqs: [
      { type: 'chicken', required: 2 },
      { type: 'egg', required: 2 },
      { type: 'lettuce', required: 2 },
    ],
    forbidden: ['onion', 'chilli', 'dirty_food'],
    obstaclePool: ['rotten', 'spilled_sauce', 'barrier', 'blade'],
    obstacleRate: 0.11,
    badIngRate: 0.14,
    gapCount: 1,
    gateCount: 3,
    hasGates: true,
  },
  // 7: Crazy Chef
  {
    title: 'Mad Flavor Lab',
    subtitle: 'Wild sausage, pickle & golden cheese mix',
    layoutPattern: 'gate_bonanza',
    length: 220,
    speed: 10.7,
    reqs: [
      { type: 'sausage', required: 2 },
      { type: 'pickle', required: 3 },
      { type: 'goldencheese', required: 1 },
    ],
    forbidden: ['boot', 'garbage'],
    obstaclePool: ['rotten', 'spilled_sauce', 'blade', 'fire'],
    obstacleRate: 0.12,
    badIngRate: 0.14,
    gapCount: 1,
    gateCount: 4,
    hasGates: true,
  },
  // 8: Angry Tony
  {
    title: 'Grumpy Bistro Rush',
    subtitle: 'Crunchy bacon, lettuce & pickles—ZERO onions!',
    layoutPattern: 'blade_corridor',
    length: 235,
    speed: 11.1,
    reqs: [
      { type: 'bacon', required: 3 },
      { type: 'lettuce', required: 2 },
      { type: 'pickle', required: 2 },
    ],
    forbidden: ['onion', 'chilli'],
    obstaclePool: ['rotten', 'spilled_sauce', 'barrier', 'blade'],
    obstacleRate: 0.12,
    badIngRate: 0.15,
    gapCount: 1,
    gateCount: 3,
    hasGates: true,
    specialEvent: {
      type: 'no_chilli_rage',
      title: 'Zero Chilli Tolerance',
      description: 'Touch a chilli and Angry Tony blows steam!',
    },
  },
  // 9: Rich Richard
  {
    title: 'Penthouse Terrace',
    subtitle: 'Three patties, truffle & golden cheddar luxury',
    layoutPattern: 'crusher_press',
    length: 245,
    speed: 11.4,
    reqs: [
      { type: 'patty', required: 3 },
      { type: 'cheese', required: 3 },
      { type: 'truffle', required: 1 },
    ],
    forbidden: ['chilli', 'onion', 'boot'],
    obstaclePool: ['rotten', 'spilled_sauce', 'blade', 'crusher'],
    obstacleRate: 0.13,
    badIngRate: 0.15,
    gapCount: 1,
    gateCount: 4,
    hasGates: true,
  },
  // 10: Funny Mike
  {
    title: 'Comedy Club Finale',
    subtitle: 'Eggs, tomatoes, lettuce & crispy bacon feast',
    layoutPattern: 'chef_finale',
    length: 260,
    speed: 11.8,
    reqs: [
      { type: 'egg', required: 2 },
      { type: 'tomato', required: 2 },
      { type: 'lettuce', required: 2 },
      { type: 'bacon', required: 2 },
    ],
    forbidden: ['chilli', 'onion', 'rotten_tomato'],
    obstaclePool: ['rotten', 'spilled_sauce', 'blade', 'barrier', 'fire'],
    obstacleRate: 0.13,
    badIngRate: 0.16,
    gapCount: 1,
    gateCount: 4,
    hasGates: true,
  },
];

const SPECIAL_EVENT_CYCLE: SpecialEventType[] = [
  'sky_tall',
  'green_only',
  'no_cheese',
  'no_chilli_rage',
  'meat_only',
  'rainbow_stack',
  'speed_rush',
  'preference_twist',
];

function createSpecialEventInfo(type: SpecialEventType, length: number, speed: number): SpecialEventInfo {
  switch (type) {
    case 'preference_twist':
      return {
        type,
        title: 'Last-Second Twist',
        description: 'Customer swapped their craving right before the sprint!',
      };
    case 'sky_tall':
      return {
        type,
        title: 'Skyscraper Challenge',
        description: 'Build an extra-tall tower with 16+ layers!',
        minStack: 16,
      };
    case 'green_only':
      return {
        type,
        title: 'Green Ingredients Only',
        description: 'Only crisp green veggies allowed in this sandwich!',
      };
    case 'no_cheese':
      return {
        type,
        title: 'Dairy-Free Ban',
        description: 'Strictly NO cheese slices allowed on the bun!',
      };
    case 'no_chilli_rage':
      return {
        type,
        title: 'Chilli Steam Alert',
        description: 'Even one red chilli triggers explosive customer rage!',
      };
    case 'meat_only':
      return {
        type,
        title: 'Carnivore Rush',
        description: 'Hearty meats only—skip veggies and cheese!',
      };
    case 'rainbow_stack':
      return {
        type,
        title: 'Rainbow Sandwich',
        description: 'Collect red, yellow, green & purple layers!',
      };
    case 'speed_rush': {
      const baseTime = length / Math.max(8, speed);
      const timeLimitSec = Math.ceil(baseTime + 8.0);
      return {
        type,
        title: `Lunch Rush (${timeLimitSec}s)`,
        description: `Reach the finish line in ${timeLimitSec} seconds!`,
        timeLimitSec,
      };
    }
  }
}

function uniquePush<T extends string>(arr: T[], val: T): void {
  if (!arr.includes(val)) arr.push(val);
}

const usedDialogues = new Set<string>();
const usedOrderSignatures = new Set<string>();
const configCache = new Map<number, LevelConfig>();
let highestPrepared = 0;

function getOrderSignature(reqs: MissionRequirement[]): string {
  return [...reqs]
    .sort((a, b) => a.type.localeCompare(b.type))
    .map((r) => `${r.type}:${r.required}`)
    .join('|');
}

function buildSingleLevelConfig(levelNum: number): LevelConfig {
  const difficulty = getDifficultyForLevel(levelNum);
  const archetype = getCustomerArchetypeForLevel(levelNum);
  const rng = seededRand(levelNum * 7919 + 421);

  if (levelNum <= CURATED_LEVELS.length) {
    const spec = CURATED_LEVELS[levelNum - 1];
    const reqTypes = new Set(spec.reqs.map((r) => r.type));
    const goodPool: GoodIngredientType[] = [];
    const specialPool: SpecialIngredientType[] = [];

    for (const r of spec.reqs) {
      const cat = INGREDIENT_CATALOG[r.type].category;
      if (cat === 'good') uniquePush(goodPool, r.type as GoodIngredientType);
      else if (cat === 'special') uniquePush(specialPool, r.type as SpecialIngredientType);
    }
    for (const p of archetype.preferredGood) {
      if (goodPool.length < 6 && !spec.forbidden.includes(p)) uniquePush(goodPool, p);
    }
    for (const f of spec.forbidden) {
      const cat = INGREDIENT_CATALOG[f].category;
      if (cat === 'good' && !reqTypes.has(f)) uniquePush(goodPool, f as GoodIngredientType);
      if (cat === 'special' && !reqTypes.has(f)) uniquePush(specialPool, f as SpecialIngredientType);
    }
    while (goodPool.length < 5) {
      const cand = ALL_GOOD[Math.floor(rng() * ALL_GOOD.length)];
      if (!spec.forbidden.includes(cand)) uniquePush(goodPool, cand);
    }

    const badPool = ALL_BAD.slice(0, Math.min(ALL_BAD.length, 2 + Math.floor(levelNum / 2)));
    const cravingList = spec.reqs.slice(0, 2).map((r) => r.type);
    const primaryName = INGREDIENT_CATALOG[cravingList[0]].name;
    const spicyTolerant =
      archetype.spicyTolerant ||
      spec.reqs.some((r) => r.type === 'chilli' || r.type === 'hotsauce');

    const customer = buildCustomerProfile(
      archetype,
      cravingList,
      `${primaryName} Order`,
      spicyTolerant,
    );

    const dialogue = buildUniqueLevelDialogue({
      level: levelNum,
      personalityId: archetype.id,
      requirements: spec.reqs,
      forbiddenIngredients: spec.forbidden,
      specialEvent: spec.specialEvent,
      usedDialogues,
    });
    usedOrderSignatures.add(getOrderSignature(spec.reqs));

    return {
      level: levelNum,
      title: spec.title,
      subtitle: spec.subtitle,
      difficulty,
      layoutPattern: spec.layoutPattern,
      railAccent: RAIL_ACCENTS[levelNum % RAIL_ACCENTS.length],
      length: spec.length,
      speed: spec.speed,
      goodPool,
      specialPool,
      badPool,
      obstaclePool: spec.obstaclePool,
      obstacleRate: spec.obstacleRate,
      badIngRate: spec.badIngRate,
      gapCount: spec.gapCount,
      gateCount: spec.gateCount,
      hasGates: spec.hasGates,
      missionRequirements: spec.reqs,
      forbiddenIngredients: spec.forbidden,
      dialogue,
      specialEvent: spec.specialEvent,
      customer,
    };
  }

  // Procedural Level 11..100+ with progressive tiers and YouTube-friendly special events
  const tierFactor = Math.min(1, (levelNum - 10) / 90);
  const adj = TITLE_ADJECTIVES[(levelNum * 3 + Math.floor(rng() * 5)) % TITLE_ADJECTIVES.length];
  const place = TITLE_PLACES[(levelNum * 5 + Math.floor(rng() * 5)) % TITLE_PLACES.length];
  const title = levelNum > 100 ? `Endless ${adj} ${place}` : `${adj} ${place}`;

  const pattern = ALL_PATTERNS[(levelNum + Math.floor(rng() * 2)) % ALL_PATTERNS.length];
  const railAccent = RAIL_ACCENTS[levelNum % RAIL_ACCENTS.length];
  const length = Math.round(255 + tierFactor * 220 + (levelNum > 100 ? 20 : 0));
  const speed = Number((11.8 + tierFactor * 5.9).toFixed(1));

  // Trigger a special event roughly every 4 levels from Level 12 onward
  let specialEvent: SpecialEventInfo | undefined;
  if (levelNum >= 12 && (levelNum % 4 === 0 || levelNum % 15 === 11)) {
    const evType =
      SPECIAL_EVENT_CYCLE[Math.floor(levelNum / 4 + levelNum % 3) % SPECIAL_EVENT_CYCLE.length];
    specialEvent = createSpecialEventInfo(evType, length, speed);
  }

  const reqs: MissionRequirement[] = [];
  const usedReq = new Set<IngredientType>();
  const forbidden: IngredientType[] = [];

  const addReq = (type: IngredientType, required: number) => {
    if (usedReq.has(type)) return;
    usedReq.add(type);
    reqs.push({ type, required });
  };

  if (specialEvent?.type === 'green_only') {
    addReq('lettuce', 3 + (levelNum % 3));
    addReq('cucumber', 2 + (levelNum % 2));
    addReq('pickle', 2 + ((levelNum + 1) % 2));
    forbidden.push('cheese', 'tomato', 'chilli', 'rotten_tomato');
  } else if (specialEvent?.type === 'meat_only') {
    addReq('patty', 2 + (levelNum % 3));
    addReq('bacon', 2 + ((levelNum + 1) % 3));
    addReq('chicken', 2 + (levelNum % 2));
    if (levelNum >= 30) addReq('sausage', 2);
    forbidden.push('lettuce', 'cheese', 'onion', 'spoiled_meat');
  } else if (specialEvent?.type === 'rainbow_stack') {
    addReq('tomato', 2);
    addReq('cheese', 2);
    addReq('lettuce', 2);
    addReq('onion', 2);
    forbidden.push('chilli', 'rotten_tomato', 'garbage');
  } else {
    const targetCount = levelNum <= 25 ? 3 : levelNum <= 60 ? 3 + (levelNum % 2) : 4;
    const candidateGood = [
      ...archetype.preferredGood,
      ...ALL_GOOD.filter((g) => !archetype.preferredGood.includes(g)),
    ].filter((g) => !(specialEvent?.type === 'no_cheese' && g === 'cheese'));

    const pickCount = (idx: number): number => {
      if (specialEvent?.type === 'sky_tall') {
        return idx === 0 ? 5 : 4;
      }
      const scale = levelNum <= 25 ? 0 : levelNum <= 50 ? 1 : levelNum <= 75 ? 1 : 2;
      return Math.min(6, (idx === 0 ? 3 : 2) + scale + ((levelNum + idx) % 2));
    };

    // Spicy Sam or Crazy Chef may request spice unless it's a no_chilli_rage event
    const allowSpicyReq =
      archetype.spicyTolerant &&
      specialEvent?.type !== 'no_chilli_rage' &&
      levelNum % 2 === 0;

    for (let i = 0; i < targetCount; i++) {
      if (i === targetCount - 1) {
        if (allowSpicyReq) {
          const sp: SpecialIngredientType = levelNum % 4 === 0 ? 'hotsauce' : 'chilli';
          addReq(sp, levelNum >= 50 ? 3 : 2);
          continue;
        }
        if (levelNum >= 20 && rng() < 0.55) {
          const safeSp = archetype.preferredSpecial.find(
            (s) => !(specialEvent?.type === 'no_chilli_rage' && s === 'chilli'),
          );
          if (safeSp) {
            addReq(safeSp, levelNum >= 55 ? 2 : 1);
            continue;
          }
        }
      }
      const gPool = candidateGood.filter((g) => !usedReq.has(g));
      if (gPool.length > 0) {
        const gIdx = Math.floor(rng() * Math.min(gPool.length, i === 0 ? 4 : gPool.length));
        addReq(gPool[gIdx], pickCount(i));
      }
    }

    // Populate forbidden ingredients cleanly (never contradicting mission requirements)
    if (specialEvent?.type === 'no_cheese') {
      uniquePush(forbidden, 'cheese');
    }
    if (specialEvent?.type === 'no_chilli_rage') {
      uniquePush(forbidden, 'chilli');
    }
    for (const d of archetype.defaultDislikes) {
      if (!usedReq.has(d)) uniquePush(forbidden, d);
    }
    // Add 1 specific non-bad avoid ingredient on Medium+ levels for exciting live angry reactions
    const decoyCandidates: IngredientType[] = ['chilli', 'onion', 'cheese', 'hotsauce'];
    const extraDecoy = decoyCandidates[(levelNum + archetype.name.length) % decoyCandidates.length];
    if (!usedReq.has(extraDecoy) && forbidden.length < 3) {
      uniquePush(forbidden, extraDecoy);
    }
    const badDecoy = ALL_BAD[levelNum % ALL_BAD.length];
    uniquePush(forbidden, badDecoy);
  }

  // Guarantee unique food-request combination for every level
  let sig = getOrderSignature(reqs);
  let guard = 0;
  while (usedOrderSignatures.has(sig) && guard < 36) {
    guard++;
    const idx = guard % Math.max(1, reqs.length);
    if (guard % 2 === 1 && reqs[idx]) {
      reqs[idx].required = (reqs[idx].required % 5) + 1;
    } else {
      const replacementPool = ALL_GOOD.filter(
        (g) =>
          !usedReq.has(g) &&
          !forbidden.includes(g) &&
          !(specialEvent?.type === 'no_cheese' && g === 'cheese') &&
          !(specialEvent?.type === 'green_only' && !GREEN_GOOD.includes(g)) &&
          !(specialEvent?.type === 'meat_only' && !MEAT_GOOD.includes(g)),
      );
      if (replacementPool.length > 0 && reqs[idx]) {
        const nextType = replacementPool[(levelNum + guard) % replacementPool.length];
        usedReq.delete(reqs[idx].type);
        usedReq.add(nextType);
        reqs[idx].type = nextType;
      } else if (reqs[idx]) {
        reqs[idx].required = reqs[idx].required + 1;
      }
    }
    sig = getOrderSignature(reqs);
  }
  usedOrderSignatures.add(sig);

  // Construct ingredient pools strictly containing all mission requirements + forbidden decoys
  const goodPool: GoodIngredientType[] = [];
  const specialPool: SpecialIngredientType[] = [];

  for (const r of reqs) {
    const cat = INGREDIENT_CATALOG[r.type].category;
    if (cat === 'good') uniquePush(goodPool, r.type as GoodIngredientType);
    else if (cat === 'special') uniquePush(specialPool, r.type as SpecialIngredientType);
  }

  const extraGoodSource =
    specialEvent?.type === 'green_only'
      ? GREEN_GOOD
      : specialEvent?.type === 'meat_only'
        ? MEAT_GOOD
        : ALL_GOOD;

  for (const g of extraGoodSource) {
    if (goodPool.length >= (specialEvent?.type === 'green_only' || specialEvent?.type === 'meat_only' ? 4 : 8)) {
      break;
    }
    if (specialEvent?.type === 'no_cheese' && g === 'cheese') continue;
    uniquePush(goodPool, g);
  }

  for (const f of forbidden) {
    const cat = INGREDIENT_CATALOG[f].category;
    if (cat === 'good') uniquePush(goodPool, f as GoodIngredientType);
    else if (cat === 'special') uniquePush(specialPool, f as SpecialIngredientType);
  }

  for (const sp of ALL_SPECIAL) {
    if (specialPool.length < 3 && !forbidden.includes(sp)) {
      uniquePush(specialPool, sp);
    }
  }

  const badPool: BadIngredientType[] = [...ALL_BAD];
  const obstaclePool: ObstacleType[] =
    levelNum <= 25
      ? ['rotten', 'spilled_sauce', 'rotten', 'barrier', 'blade']
      : ['rotten', 'spilled_sauce', 'rotten', 'barrier', 'blade', 'fire', 'spinner'];

  // Reduced obstacles by >=50% (~80% food collection, ~20% meaningful hazards)
  const obstacleRate = Number((0.12 + tierFactor * 0.08).toFixed(2));
  const badIngRate = Number((0.14 + tierFactor * 0.07).toFixed(2));
  const gapCount = Math.min(3, 1 + Math.floor((levelNum - 10) / 30));
  const gateCount = Math.min(7, 3 + Math.floor((levelNum - 8) / 16));

  const cravingIngredients = reqs.slice(0, 2).map((m) => m.type);
  const spicyTolerant =
    (archetype.spicyTolerant && !forbidden.includes('chilli') && !forbidden.includes('hotsauce')) ||
    reqs.some((m) => m.type === 'chilli' || m.type === 'hotsauce');
  const primaryLabel = INGREDIENT_CATALOG[cravingIngredients[0]].name;

  const customer = buildCustomerProfile(
    archetype,
    cravingIngredients,
    `${primaryLabel} Order`,
    spicyTolerant,
  );

  const dialogue = buildUniqueLevelDialogue({
    level: levelNum,
    personalityId: archetype.id,
    requirements: reqs,
    forbiddenIngredients: forbidden,
    specialEvent,
    usedDialogues,
  });

  const subtitle = specialEvent
    ? `${specialEvent.title} · ${difficulty}`
    : `${reqs.length}-goal order · ${difficulty}`;

  return {
    level: levelNum,
    title,
    subtitle,
    difficulty,
    layoutPattern: pattern,
    railAccent,
    length,
    speed,
    goodPool,
    specialPool,
    badPool,
    obstaclePool,
    obstacleRate,
    badIngRate,
    gapCount,
    gateCount,
    hasGates: true,
    missionRequirements: reqs,
    forbiddenIngredients: forbidden,
    dialogue,
    specialEvent,
    customer,
  };
}

function ensureGeneratedUpTo(targetLevel: number): void {
  for (let i = highestPrepared + 1; i <= targetLevel; i++) {
    const cfg = buildSingleLevelConfig(i);
    configCache.set(i, cfg);
    highestPrepared = i;
  }
}

export function getLevelConfig(levelNum: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(levelNum));
  ensureGeneratedUpTo(safeLevel);
  return configCache.get(safeLevel)!;
}

export function getLevelList(maxLevel: number): LevelConfig[] {
  const count = Math.max(BASE_CAMPAIGN_COUNT, maxLevel);
  ensureGeneratedUpTo(count);
  const list: LevelConfig[] = [];
  for (let i = 1; i <= count; i++) {
    list.push(configCache.get(i)!);
  }
  return list;
}

export function validateCampaignLevels(count = 100): {
  valid: boolean;
  duplicateCount: number;
  errors: string[];
} {
  ensureGeneratedUpTo(count);
  const seen = new Set<string>();
  const errors: string[] = [];
  let duplicateCount = 0;

  for (let i = 1; i <= count; i++) {
    const cfg = getLevelConfig(i);
    const d = (cfg.dialogue ?? '').trim();
    if (!d) {
      errors.push(`Level ${i}: missing dialogue`);
    } else if (seen.has(d)) {
      duplicateCount++;
      errors.push(`Level ${i}: duplicate dialogue`);
    } else {
      seen.add(d);
    }

    const reqSet = new Set((cfg.missionRequirements ?? []).map((r) => r.type));
    const forbidSet = new Set(cfg.forbiddenIngredients ?? []);
    for (const r of reqSet) {
      if (forbidSet.has(r)) {
        errors.push(`Level ${i}: ${r} is both required and forbidden`);
      }
      if (
        !cfg.goodPool.includes(r as GoodIngredientType) &&
        !cfg.specialPool.includes(r as SpecialIngredientType)
      ) {
        errors.push(`Level ${i}: required ${r} missing from spawn pools`);
      }
    }
  }

  return {
    valid: duplicateCount === 0 && errors.length === 0,
    duplicateCount,
    errors,
  };
}
