export type GameStatus = 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';

export type IngredientCategory = 'good' | 'special' | 'bad';

export type GoodIngredientType =
  | 'cheese'
  | 'lettuce'
  | 'tomato'
  | 'onion'
  | 'cucumber'
  | 'egg'
  | 'chicken'
  | 'bacon'
  | 'patty'
  | 'sausage'
  | 'pickle';

export type SpecialIngredientType =
  | 'chilli'
  | 'hotsauce'
  | 'goldencheese'
  | 'truffle';

export type BadIngredientType =
  | 'rotten_tomato'
  | 'spoiled_meat'
  | 'garbage'
  | 'dirty_food'
  | 'boot';

export type IngredientType =
  | GoodIngredientType
  | SpecialIngredientType
  | BadIngredientType;

export type ObstacleType =
  | 'blade'
  | 'knife'
  | 'barrier'
  | 'gap'
  | 'rotten'
  | 'spinner'
  | 'wall'
  | 'crusher'
  | 'fire';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type LayoutPattern =
  | 'classic_weave'
  | 'double_choice'
  | 'zigzag_combo'
  | 'gap_gauntlet'
  | 'blade_corridor'
  | 'gate_bonanza'
  | 'crusher_press'
  | 'chef_finale';

export type GateKind =
  | 'multiply_ingredient'
  | 'add_ingredient'
  | 'add_combo'
  | 'multiply_stack';

export interface GateOption {
  label: string;
  subLabel: string;
  kind: GateKind;
  ingredient?: IngredientType;
  comboIngredients?: IngredientType[];
  value: number;
  accentColor: string;
  positive: boolean;
}

export interface IngredientMeta {
  type: IngredientType;
  name: string;
  category: IngredientCategory;
  points: number;
  qualityDelta: number;
  thickness: number;
  color: string;
  spicy?: boolean;
}

export const INGREDIENT_CATALOG: Record<IngredientType, IngredientMeta> = {
  // GOOD INGREDIENTS
  cheese: { type: 'cheese', name: 'Cheese Slice', category: 'good', points: 20, qualityDelta: 4, thickness: 0.09, color: '#fbbf24' },
  lettuce: { type: 'lettuce', name: 'Crisp Lettuce', category: 'good', points: 18, qualityDelta: 4, thickness: 0.11, color: '#22c55e' },
  tomato: { type: 'tomato', name: 'Tomato Slice', category: 'good', points: 18, qualityDelta: 4, thickness: 0.12, color: '#ef4444' },
  onion: { type: 'onion', name: 'Onion Rings', category: 'good', points: 22, qualityDelta: 4, thickness: 0.1, color: '#c084fc' },
  cucumber: { type: 'cucumber', name: 'Cucumber', category: 'good', points: 18, qualityDelta: 4, thickness: 0.1, color: '#4ade80' },
  egg: { type: 'egg', name: 'Fried Egg', category: 'good', points: 28, qualityDelta: 5, thickness: 0.13, color: '#facc15' },
  chicken: { type: 'chicken', name: 'Grilled Chicken', category: 'good', points: 34, qualityDelta: 6, thickness: 0.18, color: '#d97706' },
  bacon: { type: 'bacon', name: 'Crispy Bacon', category: 'good', points: 30, qualityDelta: 5, thickness: 0.1, color: '#b91c1c' },
  patty: { type: 'patty', name: 'Burger Patty', category: 'good', points: 36, qualityDelta: 6, thickness: 0.2, color: '#78350f' },
  sausage: { type: 'sausage', name: 'Sausage', category: 'good', points: 32, qualityDelta: 5, thickness: 0.14, color: '#9a3412' },
  pickle: { type: 'pickle', name: 'Pickles', category: 'good', points: 18, qualityDelta: 4, thickness: 0.08, color: '#15803d' },

  // SPECIAL INGREDIENTS
  chilli: { type: 'chilli', name: 'Red Chilli', category: 'special', points: 55, qualityDelta: 8, thickness: 0.12, color: '#dc2626', spicy: true },
  hotsauce: { type: 'hotsauce', name: 'Hot Sauce', category: 'special', points: 60, qualityDelta: 8, thickness: 0.09, color: '#ea580c', spicy: true },
  goldencheese: { type: 'goldencheese', name: 'Golden Cheese', category: 'special', points: 85, qualityDelta: 14, thickness: 0.1, color: '#fde047' },
  truffle: { type: 'truffle', name: 'Rare Truffle', category: 'special', points: 100, qualityDelta: 16, thickness: 0.14, color: '#a855f7' },

  // BAD INGREDIENTS
  rotten_tomato: { type: 'rotten_tomato', name: 'Rotten Tomato', category: 'bad', points: -25, qualityDelta: -18, thickness: 0.11, color: '#65a30d' },
  spoiled_meat: { type: 'spoiled_meat', name: 'Spoiled Meat', category: 'bad', points: -35, qualityDelta: -22, thickness: 0.17, color: '#4d7c0f' },
  garbage: { type: 'garbage', name: 'Garbage', category: 'bad', points: -40, qualityDelta: -25, thickness: 0.15, color: '#64748b' },
  dirty_food: { type: 'dirty_food', name: 'Dirty Crust', category: 'bad', points: -30, qualityDelta: -20, thickness: 0.14, color: '#57534e' },
  boot: { type: 'boot', name: 'Old Boot', category: 'bad', points: -50, qualityDelta: -28, thickness: 0.2, color: '#44403c' },
};

export type CustomerReactionType = 'perfect' | 'spicy' | 'rotten' | 'small' | 'huge' | 'craving';

export interface CustomerProfile {
  name: string;
  cravingLabel: string;
  cravingIngredients: IngredientType[];
  shirtColor: number;
  capColor: number;
  skinColor: number;
  spicyTolerant?: boolean;
  cravingTitle: string;
  cravingQuote: string;
  perfectQuote: string;
  smallQuote: string;
  rottenQuote: string;
  spicyQuote: string;
  hugeQuote: string;
}

export type GameMode = 'auto' | 'manual';

export interface MissionRequirement {
  type: IngredientType;
  required: number;
}

export interface MissionTargetStatus {
  type: IngredientType;
  name: string;
  color: string;
  required: number;
  collected: number;
  remaining: number;
  completed: boolean;
}

export interface MissionSnapshot {
  targets: MissionTargetStatus[];
  avoidRotten: boolean;
  rottenCollected: number;
  reachFinishSafely: boolean;
  allIngredientsCollected: boolean;
  missionComplete: boolean;
}

export interface MissionHistoryEntry {
  level: number;
  levelTitle: string;
  mode: GameMode;
  missionComplete: boolean;
  score: number;
  qualityPercent: number;
  stars: number;
  coinsRewarded: number;
  completionTimeSec: number;
  timestamp: number;
}

export interface LevelCompletionSummary {
  score: number;
  goodCount: number;
  specialCount: number;
  badCount: number;
  obstaclesHit: number;
  obstaclesAvoided: number;
  totalObstacles: number;
  totalIngredients: number;
  sandwichHeight: number;
  qualityPercent: number;
  completionTimeSec: number;
  stars: 1 | 2 | 3;
  coinsRewarded: number;
  mode: GameMode;
  mission: MissionSnapshot;
  customerName: string;
  reactionType: CustomerReactionType;
  reactionTitle: string;
  reactionQuote: string;
}

export interface SaveData {
  unlockedLevel: number;
  highestScore: number;
  totalCoins: number;
  soundEnabled: boolean;
  preferredMode: GameMode;
  graphicsQuality: GraphicsQuality;
  completedLevels: Record<
    number,
    { stars: number; bestScore: number; bestTimeSec?: number; missionCompleted?: boolean }
  >;
  missionHistory: MissionHistoryEntry[];
}

export interface HudSnapshot {
  status: GameStatus;
  mode: GameMode;
  graphicsQuality: GraphicsQuality;
  level: number;
  levelTitle: string;
  customerName: string;
  customerCraving: string;
  score: number;
  distance: number;
  totalDistance: number;
  stackCount: number;
  goodCount: number;
  badCount: number;
  specialCount: number;
  obstaclesAvoided: number;
  qualityPercent: number;
  elapsedRunSec: number;
  missionIntroRemaining: number;
  aiActionLabel: string | null;
  mission: MissionSnapshot;
  coins: number;
  highScore: number;
  eventBanner: string | null;
  eventTone: 'good' | 'bad' | 'gate' | 'special';
  failReason: string | null;
  completion: LevelCompletionSummary | null;
}

export interface LevelConfig {
  level: number;
  title: string;
  subtitle: string;
  layoutPattern: LayoutPattern;
  railAccent: number;
  length: number;
  speed: number;
  goodPool: GoodIngredientType[];
  specialPool: SpecialIngredientType[];
  badPool: BadIngredientType[];
  obstaclePool: ObstacleType[];
  obstacleRate: number;
  badIngRate: number;
  gapCount: number;
  gateCount: number;
  hasGates: boolean;
  missionRequirements?: MissionRequirement[];
  customer: CustomerProfile;
}

export const LEVELS: LevelConfig[] = [
  {
    level: 1,
    title: 'Sunny Deli',
    subtitle: 'Cheese, tomato & lettuce weave',
    layoutPattern: 'classic_weave',
    railAccent: 0xf97316,
    length: 160,
    speed: 12.6,
    goodPool: ['cheese', 'tomato', 'lettuce'],
    specialPool: [],
    badPool: [],
    obstaclePool: ['barrier'],
    obstacleRate: 0.14,
    badIngRate: 0,
    gapCount: 0,
    gateCount: 0,
    hasGates: false,
    customer: {
      name: 'Sam',
      cravingLabel: 'Melted Cheese',
      cravingIngredients: ['cheese'],
      shirtColor: 0x0ea5e9,
      capColor: 0xef4444,
      skinColor: 0xfdba74,
      cravingTitle: 'CHEESY HEAVEN!',
      cravingQuote: '"Ooh, extra cheddar! You nailed my favorite!"',
      perfectQuote: '"Fresh, crisp, and delicious! Great start!"',
      smallQuote: '"Tasty bite, though I could eat a bigger stack!"',
      rottenQuote: '"Wait... how did something gross sneak in here?!"',
      spicyQuote: '"Whoa, surprise spice kick!"',
      hugeQuote: '"Whoa! A giant classic deli tower!"',
    },
  },
  {
    level: 2,
    title: 'Burger Boulevard',
    subtitle: 'Double meat lanes & first gap',
    layoutPattern: 'double_choice',
    railAccent: 0xef4444,
    length: 180,
    speed: 13.4,
    goodPool: ['cheese', 'tomato', 'lettuce', 'patty', 'cucumber'],
    specialPool: [],
    badPool: [],
    obstaclePool: ['barrier', 'rotten'],
    obstacleRate: 0.2,
    badIngRate: 0,
    gapCount: 1,
    gateCount: 0,
    hasGates: false,
    customer: {
      name: 'Burger Bob',
      cravingLabel: 'Juicy Patties',
      cravingIngredients: ['patty'],
      shirtColor: 0xdc2626,
      capColor: 0xfacc15,
      skinColor: 0xf6b98e,
      cravingTitle: 'BEEFY PERFECTION!',
      cravingQuote: '"Triple-patty greatness! Pure burger bliss!"',
      perfectQuote: '"Now that is a proper boulevard burger!"',
      smallQuote: '"Needs more beef, buddy!"',
      rottenQuote: '"Blegh! Did this patty fall on the street?!"',
      spicyQuote: '"Hot! Did someone slip peppers on my burger?!"',
      hugeQuote: '"HOLY COW! A skyscraper burger!"',
    },
  },
  {
    level: 3,
    title: 'Choice Street',
    subtitle: 'Multiplier gates & rotten decoys',
    layoutPattern: 'gate_bonanza',
    railAccent: 0x10b981,
    length: 195,
    speed: 14.2,
    goodPool: ['cheese', 'tomato', 'lettuce', 'cucumber', 'bacon', 'patty'],
    specialPool: ['goldencheese'],
    badPool: ['rotten_tomato', 'spoiled_meat'],
    obstaclePool: ['barrier', 'rotten'],
    obstacleRate: 0.22,
    badIngRate: 0.14,
    gapCount: 1,
    gateCount: 3,
    hasGates: true,
    customer: {
      name: 'Chef Mia',
      cravingLabel: 'Golden Cheese',
      cravingIngredients: ['goldencheese', 'cheese'],
      shirtColor: 0x10b981,
      capColor: 0xffffff,
      skinColor: 0xe0ac69,
      cravingTitle: 'GOURMET GOLD!',
      cravingQuote: '"Golden cheese?! Five-star deli mastery!"',
      perfectQuote: '"Brilliant gate choices—balanced and tasty!"',
      smallQuote: '"Next time, hit those multiplier gates!"',
      rottenQuote: '"Ew! Rotten tomato?! Check your lane!"',
      spicyQuote: '"A bit fiery for my palate!"',
      hugeQuote: '"Magnifique! What a monumental sandwich!"',
    },
  },
  {
    level: 4,
    title: 'Bacon Zigzag',
    subtitle: 'Diagonal bacon & egg combos',
    layoutPattern: 'zigzag_combo',
    railAccent: 0xf59e0b,
    length: 210,
    speed: 14.8,
    goodPool: ['bacon', 'egg', 'cheese', 'tomato', 'lettuce', 'onion'],
    specialPool: ['goldencheese'],
    badPool: ['rotten_tomato', 'dirty_food'],
    obstaclePool: ['barrier', 'wall', 'rotten'],
    obstacleRate: 0.24,
    badIngRate: 0.14,
    gapCount: 2,
    gateCount: 2,
    hasGates: true,
    customer: {
      name: 'Sunny Lou',
      cravingLabel: 'Bacon & Eggs',
      cravingIngredients: ['bacon', 'egg'],
      shirtColor: 0xf59e0b,
      capColor: 0x0284c7,
      skinColor: 0xf1c27d,
      cravingTitle: 'BREAKFAST KING!',
      cravingQuote: '"Crispy bacon AND sunny eggs! Morning perfection!"',
      perfectQuote: '"What a hearty brunch stack!"',
      smallQuote: '"Just a snack? I woke up starving!"',
      rottenQuote: '"Ugh, moldy brunch?! No thanks!"',
      spicyQuote: '"Spicy breakfast wake-up call!"',
      hugeQuote: '"WHOA! Enough bacon to feed the whole block!"',
    },
  },
  {
    level: 5,
    title: 'Pier Jumpers',
    subtitle: 'Boost pads into coastal track gaps',
    layoutPattern: 'gap_gauntlet',
    railAccent: 0x0ea5e9,
    length: 225,
    speed: 15.5,
    goodPool: ['chicken', 'cucumber', 'pickle', 'lettuce', 'cheese', 'tomato'],
    specialPool: ['goldencheese', 'chilli'],
    badPool: ['rotten_tomato', 'spoiled_meat'],
    obstaclePool: ['barrier', 'rotten'],
    obstacleRate: 0.22,
    badIngRate: 0.13,
    gapCount: 4,
    gateCount: 2,
    hasGates: true,
    customer: {
      name: 'Surfer Kai',
      cravingLabel: 'Crispy Chicken',
      cravingIngredients: ['chicken', 'cucumber'],
      shirtColor: 0x06b6d4,
      capColor: 0xf97316,
      skinColor: 0xc68642,
      cravingTitle: 'TOTALLY GNARLY!',
      cravingQuote: '"Grilled chicken crunch! Best pier sub ever, dude!"',
      perfectQuote: '"Sweet jumps and an awesome sandwich!"',
      smallQuote: '"Tiny sandwich, bro—catch more layers!"',
      rottenQuote: '"Whoa, tastes like sea kelp and garbage!"',
      spicyQuote: '"YOWZA! That chilli wiped me out!"',
      hugeQuote: '"TIDAL WAVE OF FLAVOR!!"',
    },
  },
  {
    level: 6,
    title: 'Blade Kitchen',
    subtitle: 'Swinging cleavers & spinning saws',
    layoutPattern: 'blade_corridor',
    railAccent: 0xe11d48,
    length: 240,
    speed: 16.2,
    goodPool: ['patty', 'bacon', 'cheese', 'onion', 'tomato', 'pickle'],
    specialPool: ['goldencheese', 'chilli'],
    badPool: ['spoiled_meat', 'garbage'],
    obstaclePool: ['blade', 'knife', 'barrier'],
    obstacleRate: 0.28,
    badIngRate: 0.15,
    gapCount: 2,
    gateCount: 3,
    hasGates: true,
    customer: {
      name: 'Butcher Pete',
      cravingLabel: 'Steakhouse Stack',
      cravingIngredients: ['patty', 'bacon', 'onion'],
      shirtColor: 0xbe123c,
      capColor: 0x1e293b,
      skinColor: 0xfdba74,
      cravingTitle: 'RAZOR SHARP!',
      cravingQuote: '"Dodged every blade AND loaded the meat! Genius!"',
      perfectQuote: '"Clean slicing and prime flavor!"',
      smallQuote: '"Did the knives chop off half my sandwich?!"',
      rottenQuote: '"Ugh! Spoiled meat in my kitchen?!"',
      spicyQuote: '"WHOA! Too hot for the butcher!"',
      hugeQuote: '"MEAT MOUNTAIN!! Incredible!"',
    },
  },
  {
    level: 7,
    title: 'Sausage Sprint',
    subtitle: 'Fast weave through brick walls',
    layoutPattern: 'zigzag_combo',
    railAccent: 0xd97706,
    length: 255,
    speed: 16.8,
    goodPool: ['sausage', 'onion', 'cheese', 'pickle', 'egg', 'bacon'],
    specialPool: ['hotsauce', 'goldencheese'],
    badPool: ['garbage', 'dirty_food', 'spoiled_meat'],
    obstaclePool: ['wall', 'blade', 'barrier'],
    obstacleRate: 0.29,
    badIngRate: 0.16,
    gapCount: 2,
    gateCount: 3,
    hasGates: true,
    customer: {
      name: 'Otto',
      cravingLabel: 'Sausage & Pickles',
      cravingIngredients: ['sausage', 'pickle'],
      shirtColor: 0xb45309,
      capColor: 0x15803d,
      skinColor: 0xf5c8a4,
      cravingTitle: 'WUNDERBAR!',
      cravingQuote: '"Seared bratwurst and tangy pickles! Perfection!"',
      perfectQuote: '"Ja! A wonderfully hearty sandwich!"',
      smallQuote: '"Only a bite? My appetite is huge!"',
      rottenQuote: '"Ach! Garbage on my plate?!"',
      spicyQuote: '"HOT! My tongue is tingling!"',
      hugeQuote: '"GIGANTISCH!! What a feast!"',
    },
  },
  {
    level: 8,
    title: 'Spicy Fiesta',
    subtitle: 'Chilli & hot sauce speedway',
    layoutPattern: 'double_choice',
    railAccent: 0xdc2626,
    length: 265,
    speed: 17.5,
    goodPool: ['chicken', 'tomato', 'onion', 'cheese', 'bacon', 'lettuce'],
    specialPool: ['chilli', 'hotsauce', 'goldencheese'],
    badPool: ['rotten_tomato', 'garbage', 'boot'],
    obstaclePool: ['fire', 'spinner', 'knife', 'rotten'],
    obstacleRate: 0.3,
    badIngRate: 0.16,
    gapCount: 3,
    gateCount: 3,
    hasGates: true,
    customer: {
      name: 'Spice King Leo',
      cravingLabel: 'Chilli & Hot Sauce',
      cravingIngredients: ['chilli', 'hotsauce'],
      shirtColor: 0xdc2626,
      capColor: 0xfbbf24,
      skinColor: 0xa66a3c,
      spicyTolerant: true,
      cravingTitle: 'FIRE MASTER!!',
      cravingQuote: '"YESSS! Pure volcanic spice—I LOVE IT!!"',
      perfectQuote: '"Awesome stack! Needs even more chillies next time!"',
      smallQuote: '"Too mild and too tiny!"',
      rottenQuote: '"Hey! I asked for fire, not trash!"',
      spicyQuote: '"WHOA—BLAZING PERFECTION!!"',
      hugeQuote: '"SUPER SPICY SKYSCRAPER!!"',
    },
  },
  {
    level: 9,
    title: 'Spinner Plaza',
    subtitle: 'Rotating cross hazards & gates',
    layoutPattern: 'gate_bonanza',
    railAccent: 0x9333ea,
    length: 280,
    speed: 18.0,
    goodPool: ['cheese', 'lettuce', 'tomato', 'egg', 'chicken', 'patty'],
    specialPool: ['goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'dirty_food', 'boot'],
    obstaclePool: ['spinner', 'barrier', 'blade'],
    obstacleRate: 0.31,
    badIngRate: 0.17,
    gapCount: 2,
    gateCount: 4,
    hasGates: true,
    customer: {
      name: 'DJ Penny',
      cravingLabel: 'Rare Truffles',
      cravingIngredients: ['truffle', 'goldencheese'],
      shirtColor: 0x9333ea,
      capColor: 0xec4899,
      skinColor: 0x8d5524,
      cravingTitle: 'PLATINUM TRACK!',
      cravingQuote: '"Truffles AND gold cheese?! Dropping beats and eats!"',
      perfectQuote: '"Smooth remix of fresh deli flavors!"',
      smallQuote: '"Short track—give me an extended mix!"',
      rottenQuote: '"Scratch that! This tastes like old boots!"',
      spicyQuote: '"Whoa, spicy drop burned my speakers!"',
      hugeQuote: '"MEGA TOWER ANTHEM!!"',
    },
  },
  {
    level: 10,
    title: 'Crusher Alley',
    subtitle: 'Heavy presses & tight safe lanes',
    layoutPattern: 'crusher_press',
    railAccent: 0x475569,
    length: 295,
    speed: 18.6,
    goodPool: ['patty', 'sausage', 'bacon', 'cheese', 'pickle', 'onion'],
    specialPool: ['goldencheese', 'truffle'],
    badPool: ['spoiled_meat', 'garbage', 'boot'],
    obstaclePool: ['crusher', 'wall', 'blade'],
    obstacleRate: 0.33,
    badIngRate: 0.18,
    gapCount: 3,
    gateCount: 3,
    hasGates: true,
    customer: {
      name: 'Foreman Hank',
      cravingLabel: 'Double Sausage & Patty',
      cravingIngredients: ['patty', 'sausage'],
      shirtColor: 0xea580c,
      capColor: 0xfacc15,
      skinColor: 0xf1c27d,
      cravingTitle: 'HEAVY DUTY!',
      cravingQuote: '"Survived the crushers with double meat! Built tough!"',
      perfectQuote: '"Solid construction—not a crumb out of place!"',
      smallQuote: '"Did the crusher flatten my lunch?!"',
      rottenQuote: '"Ugh, industrial waste in my sandwich!"',
      spicyQuote: '"Hotter than a welding torch!"',
      hugeQuote: '"A SKYSCRAPER OF STEEL & BEEF!!"',
    },
  },
  {
    level: 11,
    title: 'Salad Canyon',
    subtitle: 'Triple-lane veggie gaps & boosts',
    layoutPattern: 'gap_gauntlet',
    railAccent: 0x16a34a,
    length: 305,
    speed: 19.2,
    goodPool: ['lettuce', 'tomato', 'cucumber', 'pickle', 'onion', 'egg'],
    specialPool: ['goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'dirty_food', 'garbage'],
    obstaclePool: ['knife', 'rotten', 'wall'],
    obstacleRate: 0.32,
    badIngRate: 0.18,
    gapCount: 5,
    gateCount: 3,
    hasGates: true,
    customer: {
      name: 'Coach Zoe',
      cravingLabel: 'Garden Crunch',
      cravingIngredients: ['lettuce', 'cucumber', 'tomato'],
      shirtColor: 0x16a34a,
      capColor: 0x38bdf8,
      skinColor: 0xc68642,
      cravingTitle: 'FRESH POWER!',
      cravingQuote: '"Crisp greens and juicy tomatoes! Peak nutrition!"',
      perfectQuote: '"Clean fuel for champions!"',
      smallQuote: '"We need more greens to hit our macros!"',
      rottenQuote: '"Gross! Rotten veggies ruin the workout!"',
      spicyQuote: '"Whew! Burning extra calories with that spice!"',
      hugeQuote: '"SUPERFOOD MONUMENT!!"',
    },
  },
  {
    level: 12,
    title: 'Cleaver Chaos',
    subtitle: 'Alternating blade & knife traps',
    layoutPattern: 'blade_corridor',
    railAccent: 0xf43f5e,
    length: 315,
    speed: 19.8,
    goodPool: ['chicken', 'bacon', 'cheese', 'tomato', 'egg', 'patty'],
    specialPool: ['chilli', 'hotsauce', 'truffle'],
    badPool: ['spoiled_meat', 'garbage', 'boot'],
    obstaclePool: ['knife', 'blade', 'spinner', 'crusher'],
    obstacleRate: 0.35,
    badIngRate: 0.19,
    gapCount: 3,
    gateCount: 4,
    hasGates: true,
    customer: {
      name: 'Ninja Ken',
      cravingLabel: 'Chicken & Bacon',
      cravingIngredients: ['chicken', 'bacon'],
      shirtColor: 0x1e293b,
      capColor: 0xef4444,
      skinColor: 0xf6d5b0,
      cravingTitle: 'MASTER SLICE!',
      cravingQuote: '"Swift as the wind! Chicken & bacon untouched!"',
      perfectQuote: '"Dishonor? None—this sandwich is flawless!"',
      smallQuote: '"Too thin! A true master stacks higher!"',
      rottenQuote: '"Foul poison! You stepped into a trap!"',
      spicyQuote: '"Fiery dragon breath!!"',
      hugeQuote: '"LEGENDARY DOJO FEAST!!"',
    },
  },
  {
    level: 13,
    title: 'Picnic Rush',
    subtitle: 'Rapid weave with tricky rotten pairs',
    layoutPattern: 'classic_weave',
    railAccent: 0x22c55e,
    length: 325,
    speed: 20.2,
    goodPool: ['egg', 'cucumber', 'tomato', 'lettuce', 'cheese', 'chicken', 'pickle'],
    specialPool: ['goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'dirty_food', 'boot', 'garbage'],
    obstaclePool: ['spinner', 'barrier', 'wall', 'rotten'],
    obstacleRate: 0.35,
    badIngRate: 0.2,
    gapCount: 4,
    gateCount: 4,
    hasGates: true,
    customer: {
      name: 'Grandma Bea',
      cravingLabel: 'Egg & Pickle Deli',
      cravingIngredients: ['egg', 'pickle'],
      shirtColor: 0xec4899,
      capColor: 0xfef08a,
      skinColor: 0xfdba74,
      cravingTitle: 'JUST LIKE HOME!',
      cravingQuote: '"Egg salad vibes and crunchy pickles! Oh, sweetie!"',
      perfectQuote: '"Bless your heart, what a lovely lunch!"',
      smallQuote: '"Oh dear, you hardly ate anything—stack more!"',
      rottenQuote: '"Mercy me! Is that an old boot?!"',
      spicyQuote: '"Oh my stars! Call the fire department!"',
      hugeQuote: '"GOODNESS GRACIOUS!! Enough for the whole family!"',
    },
  },
  {
    level: 14,
    title: 'Double Trouble',
    subtitle: 'Risky dual-lane special baits',
    layoutPattern: 'double_choice',
    railAccent: 0x8b5cf6,
    length: 335,
    speed: 20.8,
    goodPool: ['patty', 'bacon', 'sausage', 'cheese', 'onion', 'egg'],
    specialPool: ['chilli', 'hotsauce', 'goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'spoiled_meat', 'garbage', 'boot'],
    obstaclePool: ['crusher', 'blade', 'knife', 'wall'],
    obstacleRate: 0.36,
    badIngRate: 0.2,
    gapCount: 4,
    gateCount: 4,
    hasGates: true,
    customer: {
      name: 'Twin Rico',
      cravingLabel: 'Double Onion & Patty',
      cravingIngredients: ['patty', 'onion', 'cheese'],
      shirtColor: 0x6366f1,
      capColor: 0x22d3ee,
      skinColor: 0xd99b66,
      cravingTitle: 'DOUBLE VISION!',
      cravingQuote: '"Patty, cheese, AND onion rings?! Double awesome!"',
      perfectQuote: '"Picked the winning lane every single time!"',
      smallQuote: '"Wait—did you skip half the lanes?"',
      rottenQuote: '"Wrong choice!! That lane was cursed!"',
      spicyQuote: '"DOUBLE FIRE!! My ears are steaming!"',
      hugeQuote: '"TWICE AS TALL!! Unreal stack!"',
    },
  },
  {
    level: 15,
    title: 'Turbo Zigzag',
    subtitle: 'High-speed slalom & multiplier gates',
    layoutPattern: 'zigzag_combo',
    railAccent: 0x06b6d4,
    length: 345,
    speed: 21.4,
    goodPool: ['cheese', 'lettuce', 'tomato', 'onion', 'cucumber', 'egg', 'chicken', 'bacon', 'patty', 'sausage', 'pickle'],
    specialPool: ['chilli', 'hotsauce', 'goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'spoiled_meat', 'garbage', 'dirty_food', 'boot'],
    obstaclePool: ['blade', 'knife', 'spinner', 'wall', 'crusher'],
    obstacleRate: 0.38,
    badIngRate: 0.2,
    gapCount: 4,
    gateCount: 5,
    hasGates: true,
    customer: {
      name: 'Racer Blitz',
      cravingLabel: 'Speedy Bacon Stack',
      cravingIngredients: ['bacon', 'goldencheese'],
      shirtColor: 0x0284c7,
      capColor: 0xef4444,
      skinColor: 0xf1c27d,
      cravingTitle: 'TURBO PODIUM!',
      cravingQuote: '"Golden bacon at 200 MPH! P1 finish!!"',
      perfectQuote: '"Record lap time and world-class flavor!"',
      smallQuote: '"Too fast—you zoomed right past the toppings!"',
      rottenQuote: '"Spinout!! Garbage ruined the victory lap!"',
      spicyQuote: '"NITRO EXHAUST IN MY MOUTH!!"',
      hugeQuote: '"CHAMPIONSHIP SKYSCRAPER!!"',
    },
  },
  {
    level: 16,
    title: 'Sky Bridge',
    subtitle: 'Five coastal gaps & boosted leaps',
    layoutPattern: 'gap_gauntlet',
    railAccent: 0x14b8a6,
    length: 355,
    speed: 21.8,
    goodPool: ['chicken', 'cheese', 'tomato', 'lettuce', 'bacon', 'egg', 'pickle'],
    specialPool: ['goldencheese', 'truffle', 'hotsauce'],
    badPool: ['rotten_tomato', 'dirty_food', 'boot', 'garbage'],
    obstaclePool: ['barrier', 'blade', 'spinner', 'rotten'],
    obstacleRate: 0.36,
    badIngRate: 0.19,
    gapCount: 6,
    gateCount: 4,
    hasGates: true,
    customer: {
      name: 'Pilot Sky',
      cravingLabel: 'Mile-High Truffle',
      cravingIngredients: ['truffle', 'chicken'],
      shirtColor: 0x0f766e,
      capColor: 0xfde047,
      skinColor: 0xe0ac69,
      cravingTitle: 'FIRST CLASS!',
      cravingQuote: '"Chicken and rare truffle? Smooth landing, captain!"',
      perfectQuote: '"Cleared for takeoff—delightful flavors!"',
      smallQuote: '"Snack-size rations? We need cargo-size!"',
      rottenQuote: '"Turbulence! Who packed rotten food onboard?!"',
      spicyQuote: '"MAYDAY! Engine overheating from hot sauce!"',
      hugeQuote: '"TOWERING ABOVE THE CLOUDS!!"',
    },
  },
  {
    level: 17,
    title: 'Volcano Grill',
    subtitle: 'Inferno chillies & heavy crushers',
    layoutPattern: 'crusher_press',
    railAccent: 0xea580c,
    length: 365,
    speed: 22.3,
    goodPool: ['patty', 'sausage', 'bacon', 'cheese', 'onion', 'chicken'],
    specialPool: ['chilli', 'hotsauce', 'goldencheese'],
    badPool: ['spoiled_meat', 'garbage', 'dirty_food', 'boot'],
    obstaclePool: ['fire', 'crusher', 'wall', 'blade', 'knife', 'spinner'],
    obstacleRate: 0.4,
    badIngRate: 0.21,
    gapCount: 4,
    gateCount: 5,
    hasGates: true,
    customer: {
      name: 'Salsa Rosa',
      cravingLabel: 'Inferno Special',
      cravingIngredients: ['chilli', 'hotsauce'],
      shirtColor: 0xea580c,
      capColor: 0xef4444,
      skinColor: 0xc68642,
      spicyTolerant: true,
      cravingTitle: 'MUY CALIENTE!!',
      cravingQuote: '"Ooh, fiery chilli & hot sauce! Dancing with flavor!!"',
      perfectQuote: '"Muy bien! Smoky, meaty, and awesome!"',
      smallQuote: '"Only a nibble?! Bring on the fiesta!"',
      rottenQuote: '"Ay caramba! Trash belongs in the bin!"',
      spicyQuote: '"FIESTA FIREWORKS!! I adore the heat!"',
      hugeQuote: '"EL GIGANTE SANDWICH!!"',
    },
  },
  {
    level: 18,
    title: 'Gate Mania',
    subtitle: 'Six multiplier gates & hyper stacks',
    layoutPattern: 'gate_bonanza',
    railAccent: 0xa855f7,
    length: 380,
    speed: 22.8,
    goodPool: ['cheese', 'lettuce', 'tomato', 'onion', 'cucumber', 'egg', 'chicken', 'bacon', 'patty', 'sausage', 'pickle'],
    specialPool: ['goldencheese', 'truffle', 'chilli', 'hotsauce'],
    badPool: ['rotten_tomato', 'spoiled_meat', 'garbage', 'dirty_food', 'boot'],
    obstaclePool: ['blade', 'knife', 'spinner', 'wall', 'crusher'],
    obstacleRate: 0.39,
    badIngRate: 0.21,
    gapCount: 5,
    gateCount: 6,
    hasGates: true,
    customer: {
      name: 'Baron Gold',
      cravingLabel: 'All-Gold Deluxe',
      cravingIngredients: ['goldencheese', 'truffle'],
      shirtColor: 0x7e22ce,
      capColor: 0xfde047,
      skinColor: 0xfdba74,
      cravingTitle: 'PURE LUXURY!',
      cravingQuote: '"Truffles and 24k cheddar! Worth every coin!"',
      perfectQuote: '"Exquisite gate strategy—truly refined!"',
      smallQuote: '"Barely an hors d\'oeuvre! Stack higher!"',
      rottenQuote: '"Peasant garbage on my gilded platter?!"',
      spicyQuote: '"Good heavens! That spice scalded my monocle!"',
      hugeQuote: '"A PALACE OF FLAVOR!!"',
    },
  },
  {
    level: 19,
    title: 'Chef Madness',
    subtitle: 'Blistering speed through blade alleys',
    layoutPattern: 'blade_corridor',
    railAccent: 0xec4899,
    length: 395,
    speed: 23.4,
    goodPool: ['cheese', 'lettuce', 'tomato', 'onion', 'cucumber', 'egg', 'chicken', 'bacon', 'patty', 'sausage', 'pickle'],
    specialPool: ['chilli', 'hotsauce', 'goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'spoiled_meat', 'garbage', 'dirty_food', 'boot'],
    obstaclePool: ['blade', 'knife', 'crusher', 'wall', 'spinner', 'barrier'],
    obstacleRate: 0.42,
    badIngRate: 0.22,
    gapCount: 5,
    gateCount: 5,
    hasGates: true,
    customer: {
      name: 'Critic Pierre',
      cravingLabel: 'Everything Deluxe',
      cravingIngredients: ['truffle', 'patty', 'bacon'],
      shirtColor: 0xbe185d,
      capColor: 0x0f172a,
      skinColor: 0xf5c8a4,
      cravingTitle: 'MICHELIN 3-STAR!',
      cravingQuote: '"Patty, bacon, and black truffle! An artistic triumph!"',
      perfectQuote: '"Impeccable balance—10 out of 10!"',
      smallQuote: '"Minimalism? I expected a grander entree!"',
      rottenQuote: '"ZERO STARS! Utter culinary disaster!"',
      spicyQuote: '"MON DIEU! My palate is on fire!"',
      hugeQuote: '"AVANT-GARDE MONUMENT!!"',
    },
  },
  {
    level: 20,
    title: 'Royal Feast Finale',
    subtitle: 'Ultimate multi-stage grand championship',
    layoutPattern: 'chef_finale',
    railAccent: 0xfacc15,
    length: 415,
    speed: 24.0,
    goodPool: ['cheese', 'lettuce', 'tomato', 'onion', 'cucumber', 'egg', 'chicken', 'bacon', 'patty', 'sausage', 'pickle'],
    specialPool: ['chilli', 'hotsauce', 'goldencheese', 'truffle'],
    badPool: ['rotten_tomato', 'spoiled_meat', 'garbage', 'dirty_food', 'boot'],
    obstaclePool: ['blade', 'knife', 'crusher', 'wall', 'spinner', 'barrier', 'rotten', 'fire'],
    obstacleRate: 0.44,
    badIngRate: 0.22,
    gapCount: 6,
    gateCount: 6,
    hasGates: true,
    customer: {
      name: 'King Cheddar',
      cravingLabel: 'Royal Golden Feast',
      cravingIngredients: ['goldencheese', 'truffle', 'patty'],
      shirtColor: 0x4f46e5,
      capColor: 0xfacc15,
      skinColor: 0xfdba74,
      cravingTitle: 'CROWN JEWEL FEAST!!',
      cravingQuote: '"Bow to the Grand Sandwich Champion! A royal masterpiece!!"',
      perfectQuote: '"By royal decree, this sandwich is magnificent!"',
      smallQuote: '"A royal snack? We command a taller tower!"',
      rottenQuote: '"TO THE DUNGEON! Who serves garbage to the King?!"',
      spicyQuote: '"ROYAL FIRE ALARM!! Fetch the royal milk!"',
      hugeQuote: '"HALL OF FAME SKYSCRAPER!! LONG LIVE THE CHEF!!"',
    },
  },
];

export function createEmptyIngredientCounts(): Record<IngredientType, number> {
  return {
    cheese: 0,
    lettuce: 0,
    tomato: 0,
    onion: 0,
    cucumber: 0,
    egg: 0,
    chicken: 0,
    bacon: 0,
    patty: 0,
    sausage: 0,
    pickle: 0,
    chilli: 0,
    hotsauce: 0,
    goldencheese: 0,
    truffle: 0,
    rotten_tomato: 0,
    spoiled_meat: 0,
    garbage: 0,
    dirty_food: 0,
    boot: 0,
  };
}
