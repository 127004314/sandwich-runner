import { GraphicsQuality, SaveData } from './types';

const SAVE_KEY = 'sandwich_dash_3d_save_v1';

const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  highestScore: 0,
  totalCoins: 0,
  soundEnabled: true,
  musicEnabled: true,
  sfxEnabled: true,
  masterVolume: 0.85,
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
    const legacySound = parsed.soundEnabled !== false;
    const musicEnabled =
      typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : legacySound;
    const sfxEnabled =
      typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : legacySound;
    const rawVol = typeof parsed.masterVolume === 'number' && !Number.isNaN(parsed.masterVolume)
      ? parsed.masterVolume
      : DEFAULT_SAVE.masterVolume;
    const masterVolume = Math.max(0, Math.min(1, rawVol));
    return {
      unlockedLevel: Math.max(1, Math.floor(Number(parsed.unlockedLevel) || 1)),
      highestScore: Math.max(0, Number(parsed.highestScore) || 0),
      totalCoins: Math.max(0, Number(parsed.totalCoins) || 0),
      soundEnabled: musicEnabled || sfxEnabled,
      musicEnabled,
      sfxEnabled,
      masterVolume,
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
