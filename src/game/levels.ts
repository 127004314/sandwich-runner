import {
  BadIngredientType,
  CustomerProfile,
  GoodIngredientType,
  INGREDIENT_CATALOG,
  IngredientType,
  LEVELS,
  LayoutPattern,
  LevelConfig,
  MissionRequirement,
  ObstacleType,
  SpecialIngredientType,
} from './types';

export const BASE_CAMPAIGN_COUNT = 50;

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
];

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
  'Boardwalk',
  'Pavilion',
  'Summit',
  'Colosseum',
];

const CUSTOMER_ROSTER: Array<{
  name: string;
  shirtColor: number;
  capColor: number;
  skinColor: number;
}> = [
  { name: 'Chef Marco', shirtColor: 0x0ea5e9, capColor: 0xef4444, skinColor: 0xfdba74 },
  { name: 'Tessa', shirtColor: 0x16a34a, capColor: 0xfacc15, skinColor: 0xe09f7d },
  { name: 'Captain Crunch', shirtColor: 0x2563eb, capColor: 0xf97316, skinColor: 0xf5c8a4 },
  { name: 'Maya', shirtColor: 0xd946ef, capColor: 0x22d3ee, skinColor: 0xc68652 },
  { name: 'Sarge Grill', shirtColor: 0x475569, capColor: 0xef4444, skinColor: 0xfdba74 },
  { name: 'Duchess Brie', shirtColor: 0x7e22ce, capColor: 0xfde047, skinColor: 0xf5c8a4 },
  { name: 'DJ Toast', shirtColor: 0x0d9488, capColor: 0xf43f5e, skinColor: 0x8d5524 },
  { name: 'Ace Dash', shirtColor: 0xea580c, capColor: 0x0f172a, skinColor: 0xfdba74 },
  { name: 'Lady Truffle', shirtColor: 0x9333ea, capColor: 0xfacc15, skinColor: 0xe09f7d },
  { name: 'King Dagwood', shirtColor: 0x4f46e5, capColor: 0xfbbf24, skinColor: 0xfdba74 },
];

function seededRand(seed: number): () => number {
  let s = (seed * 2654435761) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildMissionForHandcrafted(cfg: LevelConfig, rng: () => number): MissionRequirement[] {
  const level = cfg.level;
  const targets: MissionRequirement[] = [];
  const used = new Set<IngredientType>();

  const addTarget = (type: IngredientType, required: number) => {
    if (used.has(type)) return;
    used.add(type);
    targets.push({ type, required });
  };

  // Anchor 1st target to customer craving when appropriate
  const primaryPool = cfg.customer.cravingIngredients.filter(
    (t) => cfg.goodPool.includes(t as GoodIngredientType) || cfg.specialPool.includes(t as SpecialIngredientType),
  );
  const firstType = primaryPool[0] ?? cfg.goodPool[0];
  const baseCount = level <= 5 ? 3 + (level % 3) : level <= 10 ? 4 + (level % 3) : 5 + (level % 3);
  addTarget(firstType, baseCount);

  if (level >= 3) {
    const secondPool = cfg.goodPool.filter((t) => !used.has(t));
    if (secondPool.length > 0) {
      const secondType = secondPool[Math.floor(rng() * secondPool.length)];
      const secondCount = level <= 5 ? 2 : level <= 10 ? 3 + (level % 2) : 4;
      addTarget(secondType, secondCount);
    }
  }

  if (level >= 7) {
    const thirdPool = cfg.goodPool.filter((t) => !used.has(t));
    if (thirdPool.length > 0) {
      const thirdType = thirdPool[Math.floor(rng() * thirdPool.length)];
      const thirdCount = level <= 12 ? 2 : 3;
      addTarget(thirdType, thirdCount);
    }
  }

  if (level >= 15 && cfg.specialPool.length > 0) {
    const spPool = cfg.specialPool.filter((t) => !used.has(t));
    if (spPool.length > 0) {
      const spType = spPool[Math.floor(rng() * spPool.length)];
      addTarget(spType, 2);
    }
  }

  return targets;
}

function generateLevelConfig(levelNum: number): LevelConfig {
  const rng = seededRand(levelNum * 7919 + 421);
  const isBand21to30 = levelNum >= 21 && levelNum <= 30;
  const isBand31to50 = levelNum >= 31 && levelNum <= 50;

  const adj = TITLE_ADJECTIVES[(levelNum * 3 + Math.floor(rng() * 3)) % TITLE_ADJECTIVES.length];
  const place = TITLE_PLACES[(levelNum * 5 + Math.floor(rng() * 4)) % TITLE_PLACES.length];
  const title = levelNum > 50 ? `Endless ${adj} ${place}` : `${adj} ${place}`;

  const pattern = ALL_PATTERNS[(levelNum + Math.floor(rng() * 2)) % ALL_PATTERNS.length];
  const railAccent = RAIL_ACCENTS[levelNum % RAIL_ACCENTS.length];

  // Smooth, bounded difficulty progression from level 21 through 50+
  const length = Math.min(540, Math.round(370 + Math.min(levelNum - 20, 40) * 4.2));
  const speed = Number(Math.min(28.5, 22.8 + Math.min(levelNum - 20, 45) * 0.13).toFixed(1));

  // Rich ingredient pools
  const goodCountInPool = isBand21to30 ? 7 : 9;
  const shuffledGood = [...ALL_GOOD].sort(() => rng() - 0.5);
  const goodPool = shuffledGood.slice(0, goodCountInPool);

  const specialPool: SpecialIngredientType[] = isBand21to30
    ? (['goldencheese', 'truffle', 'chilli', 'hotsauce'].slice(
        0,
        2 + (levelNum % 3),
      ) as SpecialIngredientType[])
    : [...ALL_SPECIAL];

  const badPool: BadIngredientType[] = [...ALL_BAD];

  const obstaclePool: ObstacleType[] = isBand21to30
    ? ['barrier', 'blade', 'knife', 'spinner', 'rotten', 'wall', 'fire']
    : ['blade', 'knife', 'crusher', 'wall', 'spinner', 'barrier', 'rotten', 'fire'];

  const obstacleRate = Number(
    Math.min(0.48, 0.34 + Math.min(levelNum - 20, 40) * 0.0035).toFixed(2),
  );
  const badIngRate = Number(
    Math.min(0.25, 0.17 + Math.min(levelNum - 20, 35) * 0.002).toFixed(2),
  );
  const gapCount = Math.min(8, 4 + Math.floor((levelNum - 18) / 8));
  const gateCount = Math.min(7, 4 + Math.floor((levelNum - 18) / 10));

  // Build progressive mission requirements (3 to 4 targets, with special items!)
  const missionRequirements: MissionRequirement[] = [];
  const used = new Set<IngredientType>();
  const targetCount = isBand21to30 ? 3 : isBand31to50 ? 4 : levelNum % 2 === 0 ? 4 : 3;

  for (let i = 0; i < targetCount; i++) {
    const pickSpecial =
      (i === targetCount - 1 && specialPool.length > 0) ||
      (levelNum >= 35 && i === 0 && rng() < 0.45 && specialPool.length > 0);
    if (pickSpecial) {
      const spAvail = specialPool.filter((t) => !used.has(t));
      if (spAvail.length > 0) {
        const sp = spAvail[Math.floor(rng() * spAvail.length)];
        used.add(sp);
        missionRequirements.push({
          type: sp,
          required: levelNum >= 40 ? 3 : 2,
        });
        continue;
      }
    }
    const gAvail = goodPool.filter((t) => !used.has(t));
    if (gAvail.length > 0) {
      const g = gAvail[Math.floor(rng() * gAvail.length)];
      used.add(g);
      const qty =
        i === 0
          ? Math.min(8, 4 + Math.floor((levelNum - 20) / 10))
          : Math.min(6, 3 + Math.floor((levelNum - 20) / 14));
      missionRequirements.push({ type: g, required: qty });
    }
  }

  const roster = CUSTOMER_ROSTER[levelNum % CUSTOMER_ROSTER.length];
  const cravingIngredients = missionRequirements.slice(0, 2).map((m) => m.type);
  const spicyTolerant =
    cravingIngredients.includes('chilli') ||
    cravingIngredients.includes('hotsauce') ||
    missionRequirements.some((m) => m.type === 'chilli' || m.type === 'hotsauce');

  const primaryLabel = INGREDIENT_CATALOG[cravingIngredients[0]].name;
  const customer: CustomerProfile = {
    name: roster.name,
    cravingLabel: `${primaryLabel} Special`,
    cravingIngredients,
    shirtColor: roster.shirtColor,
    capColor: roster.capColor,
    skinColor: roster.skinColor,
    spicyTolerant,
    cravingTitle: 'MISSION MASTERPIECE!!',
    cravingQuote: `"Unbelievable ${primaryLabel.toLowerCase()} stack! Worth every mile!"`,
    perfectQuote: `"Crisp, balanced, and delivered right on time!"`,
    smallQuote: `"Tasty bite, though I know you can stack even taller!"`,
    rottenQuote: `"Whoa! Keep that rotten food off my plate!"`,
    spicyQuote: `"YOWZA! Too much heat for my taste buds!"`,
    hugeQuote: `"WHAT A TOWER!! ${roster.name} approves 100%!"`,
  };

  return {
    level: levelNum,
    title,
    subtitle: `${missionRequirements.length}-part mission · ${pattern.replace('_', ' ')}`,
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
    missionRequirements,
    customer,
  };
}

const configCache = new Map<number, LevelConfig>();

export function getLevelConfig(levelNum: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(levelNum));
  const cached = configCache.get(safeLevel);
  if (cached) return cached;

  let result: LevelConfig;
  if (safeLevel <= LEVELS.length) {
    const base = LEVELS[safeLevel - 1];
    const rng = seededRand(safeLevel * 4999 + 113);
    const missionRequirements = base.missionRequirements ?? buildMissionForHandcrafted(base, rng);
    const needsSpicy = missionRequirements.some(
      (m) => m.type === 'chilli' || m.type === 'hotsauce',
    );
    result = {
      ...base,
      missionRequirements,
      customer: needsSpicy ? { ...base.customer, spicyTolerant: true } : base.customer,
    };
  } else {
    result = generateLevelConfig(safeLevel);
  }

  configCache.set(safeLevel, result);
  return result;
}

export function getLevelList(maxLevel: number): LevelConfig[] {
  const count = Math.max(BASE_CAMPAIGN_COUNT, maxLevel);
  const list: LevelConfig[] = [];
  for (let i = 1; i <= count; i++) {
    list.push(getLevelConfig(i));
  }
  return list;
}
