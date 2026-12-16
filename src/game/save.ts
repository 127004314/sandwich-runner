import { GraphicsQuality, SaveData } from './types';

const SAVE_KEY = 'sandwich_dash_3d_save_v1';

const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  highestScore: 0,
  totalCoins: 0,
  soundEnabled: true,
  preferredMode: 'auto',
  graphicsQuality: 'high',
  completedLevels: {},
  missionHistory: [],
};

function parseQuality(val: unknown): GraphicsQuality {
  if (val === 'low' || val === 'medium' || val === 'high') return val;
  return 'high';
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        completedLevels: {},
        missionHistory: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedLevel: Math.max(1, Math.floor(Number(parsed.unlockedLevel) || 1)),
      highestScore: Math.max(0, Number(parsed.highestScore) || 0),
      totalCoins: Math.max(0, Number(parsed.totalCoins) || 0),
      soundEnabled: parsed.soundEnabled !== false,
      preferredMode: parsed.preferredMode === 'manual' ? 'manual' : 'auto',
      graphicsQuality: parseQuality(parsed.graphicsQuality),
      completedLevels:
        parsed.completedLevels && typeof parsed.completedLevels === 'object'
          ? parsed.completedLevels
          : {},
      missionHistory: Array.isArray(parsed.missionHistory)
        ? parsed.missionHistory.slice(0, 60)
        : [],
    };
  } catch {
    return {
      ...DEFAULT_SAVE,
      completedLevels: {},
      missionHistory: [],
    };
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}
