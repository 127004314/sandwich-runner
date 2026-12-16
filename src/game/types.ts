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
  | 'pickle'
  | 'bread';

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
  | 'spilled_sauce'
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
  cheese: { type: 'cheese', name: 'Cheese Slice', category: 'good', points: 20, qualityDelta: 4, thickness: 0.1, color: '#fbbf24' },
  lettuce: { type: 'lettuce', name: 'Crisp Lettuce', category: 'good', points: 18, qualityDelta: 4, thickness: 0.13, color: '#22c55e' },
  tomato: { type: 'tomato', name: 'Tomato Slice', category: 'good', points: 18, qualityDelta: 4, thickness: 0.135, color: '#ef4444' },
  onion: { type: 'onion', name: 'Onion Rings', category: 'good', points: 22, qualityDelta: 4, thickness: 0.11, color: '#c084fc' },
  cucumber: { type: 'cucumber', name: 'Cucumber', category: 'good', points: 18, qualityDelta: 4, thickness: 0.11, color: '#4ade80' },
  egg: { type: 'egg', name: 'Fried Egg', category: 'good', points: 28, qualityDelta: 5, thickness: 0.14, color: '#facc15' },
  chicken: { type: 'chicken', name: 'Grilled Chicken', category: 'good', points: 34, qualityDelta: 6, thickness: 0.2, color: '#d97706' },
  bacon: { type: 'bacon', name: 'Crispy Bacon', category: 'good', points: 30, qualityDelta: 5, thickness: 0.12, color: '#b91c1c' },
  patty: { type: 'patty', name: 'Burger Patty', category: 'good', points: 36, qualityDelta: 6, thickness: 0.22, color: '#78350f' },
  sausage: { type: 'sausage', name: 'Sausage', category: 'good', points: 32, qualityDelta: 5, thickness: 0.16, color: '#9a3412' },
  pickle: { type: 'pickle', name: 'Pickles', category: 'good', points: 18, qualityDelta: 4, thickness: 0.095, color: '#15803d' },
  bread: { type: 'bread', name: 'Bread Slice', category: 'good', points: 22, qualityDelta: 5, thickness: 0.16, color: '#f59e0b' },

  // SPECIAL INGREDIENTS
  chilli: { type: 'chilli', name: 'Red Chilli', category: 'special', points: 55, qualityDelta: 8, thickness: 0.13, color: '#dc2626', spicy: true },
  hotsauce: { type: 'hotsauce', name: 'Hot Sauce', category: 'special', points: 60, qualityDelta: 8, thickness: 0.1, color: '#ea580c', spicy: true },
  goldencheese: { type: 'goldencheese', name: 'Golden Cheese', category: 'special', points: 85, qualityDelta: 14, thickness: 0.11, color: '#fde047' },
  truffle: { type: 'truffle', name: 'Rare Truffle', category: 'special', points: 100, qualityDelta: 16, thickness: 0.15, color: '#a855f7' },

  // BAD INGREDIENTS
  rotten_tomato: { type: 'rotten_tomato', name: 'Rotten Tomato', category: 'bad', points: -25, qualityDelta: -18, thickness: 0.12, color: '#65a30d' },
  spoiled_meat: { type: 'spoiled_meat', name: 'Spoiled Meat', category: 'bad', points: -35, qualityDelta: -22, thickness: 0.18, color: '#4d7c0f' },
  garbage: { type: 'garbage', name: 'Garbage', category: 'bad', points: -40, qualityDelta: -25, thickness: 0.16, color: '#64748b' },
  dirty_food: { type: 'dirty_food', name: 'Dirty Crust', category: 'bad', points: -30, qualityDelta: -20, thickness: 0.15, color: '#57534e' },
  boot: { type: 'boot', name: 'Old Boot', category: 'bad', points: -50, qualityDelta: -28, thickness: 0.21, color: '#44403c' },
};

export type CustomerReactionType = 'perfect' | 'spicy' | 'rotten' | 'small' | 'huge' | 'craving';

export type CustomerPersonalityId =
  | 'harry'
  | 'sam'
  | 'cheese_king'
  | 'pete'
  | 'victor'
  | 'fred'
  | 'crazy_chef'
  | 'tony'
  | 'richard'
  | 'mike';

export type CustomerAccessory =
  | 'none'
  | 'cap'
  | 'headband'
  | 'crown'
  | 'mustache'
  | 'glasses'
  | 'chef_hat'
  | 'goatee'
  | 'monocle';

export type DifficultyTier = 'Easy' | 'Medium' | 'Hard' | 'Expert' | 'Master Chef';

export type SpecialEventType =
  | 'preference_twist'
  | 'sky_tall'
  | 'green_only'
  | 'no_cheese'
  | 'no_chilli_rage'
  | 'meat_only'
  | 'rainbow_stack'
  | 'speed_rush';

export interface SpecialEventInfo {
  type: SpecialEventType;
  title: string;
  description: string;
  minStack?: number;
  timeLimitSec?: number;
}

export interface VoiceProfile {
  pitch: number;
  rate: number;
  preferredKeywords: string[];
}

export type LiveCustomerMood =
  | 'idle'
  | 'talking'
  | 'happy'
  | 'surprised'
  | 'angry_spicy'
  | 'angry_onion'
  | 'angry_rotten'
  | 'angry_wrong';

export type HappinessRating = 'Extremely Happy' | 'Happy' | 'Disappointed' | 'Angry';

export interface CustomerProfile {
  id: CustomerPersonalityId;
  name: string;
  personalityTag: string;
  cravingLabel: string;
  cravingIngredients: IngredientType[];
  shirtColor: number;
  capColor: number;
  skinColor: number;
  hairColor: number;
  accessory: CustomerAccessory;
  voice: VoiceProfile;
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
  wrongCollected: number;
  forbiddenIngredients: IngredientType[];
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
  happiness?: number;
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
  wrongCount: number;
  obstaclesHit: number;
  obstaclesAvoided: number;
  totalObstacles: number;
  totalIngredients: number;
  sandwichHeight: number;
  qualityPercent: number;
  happiness: number;
  happinessRating: HappinessRating;
  completionTimeSec: number;
  stars: 1 | 2 | 3;
  coinsRewarded: number;
  mode: GameMode;
  mission: MissionSnapshot;
  customerName: string;
  personalityTag: string;
  reactionType: CustomerReactionType;
  reactionTitle: string;
  reactionQuote: string;
}

export interface SaveData {
  unlockedLevel: number;
  highestScore: number;
  totalCoins: number;
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  masterVolume: number;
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
  musicEnabled: boolean;
  sfxEnabled: boolean;
  masterVolume: number;
  graphicsQuality: GraphicsQuality;
  level: number;
  levelTitle: string;
  difficulty: DifficultyTier;
  customerName: string;
  personalityTag: string;
  customerCraving: string;
  dialogue: string;
  introActive: boolean;
  spokenWordIndex: number;
  speechBubbleText: string | null;
  speechBubbleKey: number;
  mouthScreenPos: { xPct: number; yPct: number } | null;
  thoughtScreenPos: { xPct: number; yPct: number } | null;
  activeRequestType: IngredientType | null;
  activeRequestKey: number;
  liveReactionText: string | null;
  liveReactionMood: LiveCustomerMood;
  specialEvent: SpecialEventInfo | null;
  timeLimitRemaining: number | null;
  score: number;
  distance: number;
  totalDistance: number;
  stackCount: number;
  goodCount: number;
  badCount: number;
  specialCount: number;
  obstaclesAvoided: number;
  qualityPercent: number;
  happiness: number;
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
  difficulty: DifficultyTier;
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
  forbiddenIngredients?: IngredientType[];
  dialogue?: string;
  specialEvent?: SpecialEventInfo;
  customer: CustomerProfile;
}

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
    bread: 0,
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
