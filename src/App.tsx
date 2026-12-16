import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  CheckCircle2,
  Clock,
  Coins,
  Gamepad2,
  Heart,
  History,
  Home,
  Layers,
  Lock,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Skull,
  SlidersHorizontal,
  Square,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { IngredientPicture } from './components/IngredientPicture';
import { SandwichEngine } from './game/SandwichEngine';
import { AdPlacement, adService } from './game/ads';
import { BASE_CAMPAIGN_COUNT, getLevelConfig, getLevelList } from './game/levels';
import { loadSaveData } from './game/save';
import {
  DifficultyTier,
  GameMode,
  GraphicsQuality,
  HudSnapshot,
  INGREDIENT_CATALOG,
  IngredientType,
  MissionSnapshot,
  MissionTargetStatus,
  SaveData,
} from './game/types';

const SHORT_INGREDIENT_NAMES: Partial<Record<IngredientType, string>> = {
  cheese: 'Cheese',
  lettuce: 'Lettuce',
  tomato: 'Tomato',
  onion: 'Onion',
  cucumber: 'Cucumber',
  egg: 'Egg',
  chicken: 'Chicken',
  bacon: 'Bacon',
  patty: 'Meat',
  sausage: 'Sausage',
  pickle: 'Pickle',
  bread: 'Bread',
  chilli: 'Chilli',
  hotsauce: 'Hot Sauce',
  goldencheese: 'Gold Cheese',
  truffle: 'Truffle',
};

function shortIngredientName(type: IngredientType): string {
  return SHORT_INGREDIENT_NAMES[type] ?? INGREDIENT_CATALOG[type].name;
}

function createInitialMission(levelNum: number): MissionSnapshot {
  const cfg = getLevelConfig(levelNum);
  const targets = (cfg.missionRequirements ?? []).map((req) => {
    const meta = INGREDIENT_CATALOG[req.type];
    return {
      type: req.type,
      name: meta.name,
      color: meta.color,
      required: req.required,
      collected: 0,
      remaining: req.required,
      completed: false,
    };
  });
  return {
    targets,
    avoidRotten: true,
    rottenCollected: 0,
    wrongCollected: 0,
    forbiddenIngredients: cfg.forbiddenIngredients ?? [],
    reachFinishSafely: false,
    allIngredientsCollected: false,
    missionComplete: false,
  };
}

const INITIAL_CFG = getLevelConfig(1);

const INITIAL_HUD: HudSnapshot = {
  status: 'menu',
  mode: 'auto',
  musicEnabled: true,
  sfxEnabled: true,
  masterVolume: 0.85,
  graphicsQuality: 'high',
  level: 1,
  levelTitle: INITIAL_CFG.title,
  difficulty: INITIAL_CFG.difficulty,
  customerName: INITIAL_CFG.customer.name,
  personalityTag: INITIAL_CFG.customer.personalityTag,
  customerCraving: INITIAL_CFG.customer.cravingLabel,
  dialogue: INITIAL_CFG.dialogue ?? '',
  introActive: false,
  spokenWordIndex: 0,
  speechBubbleText: null,
  speechBubbleKey: 0,
  mouthScreenPos: null,
  thoughtScreenPos: null,
  activeRequestType: null,
  activeRequestKey: 0,
  liveReactionText: null,
  liveReactionMood: 'idle',
  specialEvent: INITIAL_CFG.specialEvent ?? null,
  timeLimitRemaining: null,
  score: 0,
  distance: 0,
  totalDistance: INITIAL_CFG.length,
  stackCount: 0,
  goodCount: 0,
  badCount: 0,
  specialCount: 0,
  obstaclesAvoided: 0,
  qualityPercent: 82,
  happiness: 65,
  elapsedRunSec: 0,
  missionIntroRemaining: 0,
  aiActionLabel: null,
  mission: createInitialMission(1),
  coins: 0,
  highScore: 0,
  eventBanner: null,
  eventTone: 'good',
  failReason: null,
  completion: null,
};

function AdBannerSlot({ placement }: { placement: AdPlacement }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const status = adService.getStatus();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    adService.mountBanner(el, placement);
    return () => {
      adService.unmountBanner(el);
    };
  }, [placement]);

  if (!status.sdkConnected) {
    return (
      <div
        ref={containerRef}
        data-ad-placement={placement}
        className="pointer-events-none hidden"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      data-ad-placement={placement}
      className="pointer-events-auto mx-auto flex min-h-[50px] w-full max-w-md items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow"
    />
  );
}

function CustomerThoughtCloud({
  targets,
  thoughtScreenPos,
}: {
  targets: MissionTargetStatus[];
  thoughtScreenPos: { xPct: number; yPct: number } | null;
}) {
  const rawX = thoughtScreenPos?.xPct ?? 50;
  const rawY = thoughtScreenPos?.yPct ?? 20;

  return (
    <div
      className="pointer-events-none absolute z-20 -translate-x-1/2 transition-[left,top] duration-100 ease-linear"
      style={{
        left: `clamp(132px, ${rawX}%, calc(100vw - 132px))`,
        top: `clamp(96px, calc(${rawY}% - 56px), 25vh)`,
      }}
    >
      <div className="animate-cloud-float relative flex flex-col items-center">
        {/* Small white cartoon thought cloud bubbles showing ALL requested 3D ingredients for 2s pre-level */}
        <div className="animate-thought-pop flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {targets.map((target, idx) => (
            <React.Fragment key={target.type}>
              {idx > 0 && (
                <span className="font-display text-sm font-extrabold text-white drop-shadow-[0_2px_2px_rgba(15,23,42,0.5)] sm:text-base">
                  +
                </span>
              )}
              <div
                className="relative flex h-12 min-w-[54px] items-center justify-center rounded-[24px] border-2 border-slate-900/12 bg-white px-2.5 py-1 shadow-[0_8px_20px_rgba(15,23,42,0.2)] sm:h-14 sm:min-w-[62px] sm:px-3"
                style={{
                  transform:
                    targets.length >= 3 && idx === 1
                      ? 'translateY(-6px)'
                      : targets.length >= 4 && idx === 2
                        ? 'translateY(-6px)'
                        : undefined,
                }}
              >
                <span
                  aria-hidden="true"
                  className="absolute -top-2 left-2.5 h-4 w-4 rounded-full border-t-2 border-l-2 border-slate-900/10 bg-white"
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-2.5 left-1/2 h-4 w-6 -translate-x-1/2 rounded-full border-t-2 border-slate-900/10 bg-white"
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-2 right-2.5 h-4 w-4 rounded-full border-t-2 border-r-2 border-slate-900/10 bg-white"
                />
                <IngredientPicture
                  type={target.type}
                  className="relative z-10 h-9 w-9 sm:h-10 sm:w-10"
                />
                {target.required > 1 && (
                  <span className="font-mono-num absolute -right-1.5 -bottom-1.5 z-20 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-white bg-orange-500 px-1 text-[10px] font-extrabold text-white shadow">
                    {target.required}
                  </span>
                )}
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* Trailing cartoon thought dots pointing toward the bald man's head */}
        <span
          aria-hidden="true"
          className="mt-1.5 h-2.5 w-2.5 rounded-full border border-slate-900/12 bg-white shadow-sm"
        />
        <span
          aria-hidden="true"
          className="mt-0.5 h-1.5 w-1.5 rounded-full border border-slate-900/12 bg-white shadow-sm"
        />
      </div>
    </div>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SandwichEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [selectedLevel, setSelectedLevel] = useState<number>(() => loadSaveData().unlockedLevel);
  const [gameMode, setGameMode] = useState<GameMode>(
    () => (loadSaveData().preferredMode === 'manual' ? 'manual' : 'auto'),
  );
  const [musicEnabled, setMusicEnabled] = useState<boolean>(
    () => loadSaveData().musicEnabled ?? loadSaveData().soundEnabled ?? true,
  );
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(
    () => loadSaveData().sfxEnabled ?? loadSaveData().soundEnabled ?? true,
  );
  const [masterVolume, setMasterVolume] = useState<number>(
    () => loadSaveData().masterVolume ?? 0.85,
  );
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(
    () => loadSaveData().graphicsQuality ?? 'high',
  );
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initialSave = loadSaveData();
    return {
      ...INITIAL_HUD,
      mode: initialSave.preferredMode === 'manual' ? 'manual' : 'auto',
      musicEnabled: initialSave.musicEnabled ?? initialSave.soundEnabled ?? true,
      sfxEnabled: initialSave.sfxEnabled ?? initialSave.soundEnabled ?? true,
      masterVolume: initialSave.masterVolume ?? 0.85,
      graphicsQuality: initialSave.graphicsQuality ?? 'high',
    };
  });
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [modalTab, setModalTab] = useState<'levels' | 'history'>('levels');
  const [tierFilter, setTierFilter] = useState<'All' | DifficultyTier>('All');
  const [rewardedClaimed, setRewardedClaimed] = useState(false);
  const [rewardedNotice, setRewardedNotice] = useState<string | null>(null);
  const [advancingInterstitial, setAdvancingInterstitial] = useState(false);
  const [autoNextSec, setAutoNextSec] = useState<number | null>(null);
  const [autoNextPaused, setAutoNextPaused] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new SandwichEngine(el, (nextHud) => {
      setHud(nextHud);
      setGameMode(nextHud.mode);
      setMusicEnabled(nextHud.musicEnabled);
      setSfxEnabled(nextHud.sfxEnabled);
      setMasterVolume(nextHud.masterVolume);
      setGraphicsQuality(nextHud.graphicsQuality);
      if (
        nextHud.status === 'victory' ||
        nextHud.status === 'gameover' ||
        nextHud.status === 'menu'
      ) {
        const latest = loadSaveData();
        setSaveData(latest);
      }
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    engineRef.current?.setMusicEnabled(next);
    engineRef.current?.playClickSound();
  };

  const toggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    engineRef.current?.setSfxEnabled(next);
    if (next) engineRef.current?.playClickSound();
  };

  const handleMasterVolumeChange = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setMasterVolume(clamped);
    engineRef.current?.setMasterVolume(clamped);
  };

  const handleSetMode = (nextMode: GameMode) => {
    setGameMode(nextMode);
    engineRef.current?.playClickSound();
    engineRef.current?.setMode(nextMode);
  };

  const handleSetGraphicsQuality = (nextQuality: GraphicsQuality) => {
    setGraphicsQuality(nextQuality);
    engineRef.current?.playClickSound();
    engineRef.current?.setGraphicsQuality(nextQuality);
  };

  const handlePlayLevel = (lvl: number, modeOverride?: GameMode) => {
    const targetMode = modeOverride ?? gameMode;
    setGameMode(targetMode);
    setShowLevelSelect(false);
    setRewardedClaimed(false);
    setRewardedNotice(null);
    setAutoNextSec(null);
    setAutoNextPaused(false);
    setSelectedLevel(lvl);
    engineRef.current?.startLevel(lvl, targetMode);
  };

  const handleNextLevel = async (nextLvl: number) => {
    if (advancingInterstitial) return;
    setAdvancingInterstitial(true);
    setAutoNextSec(null);
    try {
      await adService.maybeShowInterstitial(nextLvl);
      setRewardedClaimed(false);
      setRewardedNotice(null);
      setAutoNextPaused(false);
      setSelectedLevel(nextLvl);
      engineRef.current?.nextLevel();
    } finally {
      setAdvancingInterstitial(false);
    }
  };

  // Automatic next-level transition timer on Victory (Automatic Mode only)
  useEffect(() => {
    if (hud.status !== 'victory' || hud.mode !== 'auto') {
      setAutoNextSec(null);
      setAutoNextPaused(false);
      return;
    }
    if (autoNextPaused || advancingInterstitial) return;

    setAutoNextSec(3);
    const interval = window.setInterval(() => {
      setAutoNextSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [hud.status, hud.mode, hud.level, autoNextPaused, advancingInterstitial]);

  useEffect(() => {
    if (
      hud.status === 'victory' &&
      hud.mode === 'auto' &&
      autoNextSec === 0 &&
      !autoNextPaused &&
      !advancingInterstitial
    ) {
      void handleNextLevel(hud.level + 1);
    }
  }, [autoNextSec, hud.status, hud.mode, hud.level, autoNextPaused, advancingInterstitial]);

  const handleDoubleCoinsReward = async () => {
    if (rewardedClaimed) return;
    const status = adService.getStatus();
    if (!status.sdkConnected) {
      setRewardedNotice('Ad SDK slot ready (connect AdMob/Web SDK to enable rewarded bonus)');
      return;
    }
    const granted = await adService.requestRewardedDoubleCoins();
    if (granted) {
      engineRef.current?.grantRewardedDoubleCoins();
      setRewardedClaimed(true);
      setRewardedNotice('Coins doubled!');
      setSaveData(loadSaveData());
    }
  };

  const progressPct =
    hud.totalDistance > 0
      ? Math.min(100, Math.round((hud.distance / hud.totalDistance) * 100))
      : 0;

  const totalStars = useMemo(
    () =>
      Object.values(saveData.completedLevels).reduce(
        (sum, rec) => sum + (rec?.stars ?? 0),
        0,
      ),
    [saveData.completedLevels],
  );

  const visibleLevels = useMemo(
    () => getLevelList(Math.max(BASE_CAMPAIGN_COUNT, saveData.unlockedLevel + 5)),
    [saveData.unlockedLevel],
  );

  const filteredLevels = useMemo(
    () =>
      tierFilter === 'All'
        ? visibleLevels
        : visibleLevels.filter((lvl) => lvl.difficulty === tierFilter),
    [visibleLevels, tierFilter],
  );

  const selectedLevelCfg = useMemo(
    () => getLevelConfig(selectedLevel),
    [selectedLevel],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-sky-300 text-slate-900">
      {/* 3D WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* MAIN MENU OVERLAY */}
      {hud.status === 'menu' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Stats & Controls Bar */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-4xl items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-amber-300 bg-white px-3 py-1.5 shadow-md">
                <Trophy className="h-4 w-4 text-amber-500" />
                <span className="font-mono-num text-sm font-extrabold text-slate-800">
                  {saveData.highestScore.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-yellow-300 bg-white px-3 py-1.5 shadow-md">
                <Coins className="h-4 w-4 text-yellow-500" />
                <span className="font-mono-num text-sm font-extrabold text-slate-800">
                  {saveData.totalCoins.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-0.5 rounded-xl border-2 border-slate-200 bg-white p-0.5 shadow-md"
                role="group"
                aria-label="Graphics quality"
              >
                <SlidersHorizontal className="mx-1.5 h-3.5 w-3.5 text-slate-500" />
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSetGraphicsQuality(q)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-extrabold uppercase transition ${
                      graphicsQuality === q
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {q === 'medium' ? 'Med' : q}
                  </button>
                ))}
              </div>

              <button
                onClick={toggleMusic}
                aria-label={musicEnabled ? 'Mute music' : 'Unmute music'}
                className="flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-md transition hover:bg-slate-50 active:scale-95 sm:text-sm"
              >
                <Music className={`h-4 w-4 ${musicEnabled ? 'text-emerald-600' : 'text-rose-500'}`} />
                <span className="hidden sm:inline">{musicEnabled ? 'Music On' : 'Music Off'}</span>
              </button>

              <button
                onClick={toggleSfx}
                aria-label={sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
                className="flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-md transition hover:bg-slate-50 active:scale-95 sm:text-sm"
              >
                {sfxEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4 text-emerald-600" />
                    <span className="hidden sm:inline">SFX On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-rose-500" />
                    <span className="hidden sm:inline">SFX Off</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Center Title framing the live 3D rotating sandwich */}
          {!showLevelSelect ? (
            <>
              <div className="mx-auto mt-1 text-center">
                <div className="inline-block rounded-lg border border-orange-300 bg-orange-500 px-3 py-0.5 text-xs font-extrabold tracking-wide text-white shadow">
                  100+ Unique Customer Levels · Manual & Auto Play
                </div>
                <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_0_rgba(194,65,12,0.95)] sm:text-6xl">
                  SANDWICH DASH 3D
                </h1>
                <p className="mt-1 text-sm font-bold text-slate-800 drop-shadow-[0_1px_0_rgba(255,255,255,0.85)] sm:text-base">
                  Check his 2-second thought cloud, stack his order & watch his reactions!
                </p>
              </div>

              {/* Bottom Controls Panel */}
              <div className="pointer-events-auto mx-auto mb-1 flex w-full max-w-md flex-col items-center gap-2.5 rounded-2xl border-2 border-white bg-white/95 p-4 shadow-xl">
                {/* Play Mode Selector: Manual Play vs Automatic Play */}
                <div
                  className="grid w-full grid-cols-2 gap-2"
                  role="group"
                  aria-label="Play mode selection"
                >
                  <button
                    type="button"
                    onClick={() => handleSetMode('manual')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition active:scale-95 ${
                      gameMode === 'manual'
                        ? 'border-orange-500 bg-orange-50 text-orange-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Gamepad2
                      className={`h-4 w-4 ${gameMode === 'manual' ? 'text-orange-600' : 'text-slate-400'}`}
                    />
                    <span>MANUAL PLAY</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMode('auto')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition active:scale-95 ${
                      gameMode === 'auto'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Bot
                      className={`h-4 w-4 ${gameMode === 'auto' ? 'text-emerald-600' : 'text-slate-400'}`}
                    />
                    <span>AUTOMATIC PLAY</span>
                  </button>
                </div>

                {/* Selected Level Mission Preview */}
                <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-left">
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-amber-950">
                    <span className="truncate">
                      Lvl {selectedLevel}: {selectedLevelCfg.title} · {selectedLevelCfg.difficulty}
                    </span>
                    <span className="shrink-0 text-orange-700">{selectedLevelCfg.customer.name}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-slate-700">
                    {(selectedLevelCfg.missionRequirements ?? []).map((req) => (
                      <span key={req.type} className="inline-flex items-center gap-1">
                        <span
                          className="inline-block h-2 w-2 rounded-sm"
                          style={{ backgroundColor: INGREDIENT_CATALOG[req.type].color }}
                        />
                        {req.required} {shortIngredientName(req.type)}
                      </span>
                    ))}
                    {(selectedLevelCfg.forbiddenIngredients?.length ?? 0) > 0 && (
                      <span className="text-rose-600">
                        · Avoid{' '}
                        {selectedLevelCfg.forbiddenIngredients!
                          .slice(0, 2)
                          .map((t) => shortIngredientName(t))
                          .join(', ')}
                      </span>
                    )}
                  </div>
                  {selectedLevelCfg.specialEvent && (
                    <div className="mt-1 text-[11px] font-extrabold text-purple-700">
                      Special: {selectedLevelCfg.specialEvent.title}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => handlePlayLevel(selectedLevel, gameMode)}
                  className={`font-display flex w-full items-center justify-center gap-2 rounded-xl border-b-4 py-3 text-xl font-extrabold text-white shadow-lg transition active:translate-y-0.5 sm:text-2xl ${
                    gameMode === 'manual'
                      ? 'border-orange-700 bg-orange-500 hover:bg-orange-400'
                      : 'border-emerald-700 bg-emerald-500 hover:bg-emerald-400'
                  }`}
                >
                  <Play className="h-6 w-6 fill-current" />
                  <span>PLAY LEVEL {selectedLevel}</span>
                  <span className="rounded-lg bg-black/20 px-2 py-0.5 text-xs uppercase tracking-wide">
                    {gameMode === 'manual' ? 'Manual' : 'Auto'}
                  </span>
                </button>

                {/* Master Volume Slider */}
                <div className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <Volume2 className="h-4 w-4 shrink-0 text-slate-600" />
                  <span className="text-[11px] font-extrabold text-slate-700">Volume</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(masterVolume * 100)}
                    onChange={(e) => handleMasterVolumeChange(Number(e.target.value) / 100)}
                    aria-label="Master volume"
                    className="h-1.5 flex-1 cursor-pointer accent-orange-500"
                  />
                  <span className="font-mono-num w-9 text-right text-[11px] font-extrabold text-slate-700">
                    {Math.round(masterVolume * 100)}%
                  </span>
                </div>

                <div className="flex w-full items-center gap-2">
                  <button
                    onClick={() => {
                      engineRef.current?.playClickSound();
                      setModalTab('levels');
                      setShowLevelSelect(true);
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 py-2 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 active:scale-95"
                  >
                    <Layers className="h-4 w-4 text-amber-600" />
                    LEVELS (1–{visibleLevels.length}+)
                  </button>
                  <button
                    onClick={() => {
                      engineRef.current?.playClickSound();
                      setModalTab('history');
                      setShowLevelSelect(true);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100 active:scale-95"
                  >
                    <History className="h-4 w-4 text-slate-500" />
                    HISTORY ({saveData.missionHistory.length})
                  </button>
                </div>

                <p className="text-center text-[11px] font-semibold text-slate-500">
                  {gameMode === 'manual'
                    ? 'Desktop: A/D or Arrows + Space Jump · Mobile: Swipe or Touch Buttons'
                    : 'Customer shows order for 2s, then AI stacks & delivers automatically'}
                </p>

                <AdBannerSlot placement="menu_bottom" />
              </div>
            </>
          ) : (
            /* LEVEL SELECTION & MISSION HISTORY MODAL */
            <div className="pointer-events-auto mx-auto my-auto flex w-full max-w-4xl flex-col rounded-2xl border-2 border-white bg-white p-5 shadow-2xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                    <button
                      onClick={() => setModalTab('levels')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                        modalTab === 'levels'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Levels ({visibleLevels.length}+)
                    </button>
                    <button
                      onClick={() => setModalTab('history')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                        modalTab === 'history'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Mission History ({saveData.missionHistory.length})
                    </button>
                  </div>
                  <div className="text-xs font-semibold text-slate-500">
                    Unlocked: Level {saveData.unlockedLevel} ·{' '}
                    <span className="font-extrabold text-amber-600">{totalStars} Stars</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    engineRef.current?.playClickSound();
                    setShowLevelSelect(false);
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
                >
                  BACK
                </button>
              </div>

              {modalTab === 'levels' ? (
                <>
                  <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                    {(['All', 'Easy', 'Medium', 'Hard', 'Expert', 'Master Chef'] as const).map(
                      (tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setTierFilter(tier)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                            tierFilter === tier
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {tier}
                        </button>
                      ),
                    )}
                  </div>
                  <div className="grid max-h-[55vh] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
                    {filteredLevels.map((lvl) => {
                      const unlocked = lvl.level <= saveData.unlockedLevel;
                      const record = saveData.completedLevels[lvl.level];
                      const stars = record?.stars ?? 0;

                      return (
                        <button
                          key={lvl.level}
                          disabled={!unlocked}
                          onClick={() => handlePlayLevel(lvl.level)}
                          className={`flex flex-col items-center justify-between rounded-xl border-2 p-2.5 text-center transition ${
                            unlocked
                              ? lvl.level === selectedLevel
                                ? 'border-orange-500 bg-orange-50 shadow-sm hover:bg-orange-100 active:scale-95'
                                : 'border-amber-300 bg-amber-50 hover:border-orange-400 hover:bg-orange-50 active:scale-95'
                              : 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-65'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="font-display text-lg font-extrabold text-slate-900">
                              {unlocked ? lvl.level : <Lock className="h-4 w-4 text-slate-400" />}
                            </span>
                            {record?.missionCompleted ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <span className="text-[9px] font-extrabold uppercase text-slate-400">
                                {lvl.difficulty}
                              </span>
                            )}
                          </div>
                          <span className="mt-0.5 line-clamp-1 text-[11px] font-extrabold text-slate-800">
                            {lvl.title}
                          </span>
                          <span className="line-clamp-1 text-[10px] font-semibold text-orange-700">
                            {lvl.customer.name}
                          </span>
                          {lvl.specialEvent && (
                            <span className="line-clamp-1 text-[9px] font-extrabold text-purple-700">
                              {lvl.specialEvent.title}
                            </span>
                          )}
                          <div className="mt-1.5 flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= stars
                                    ? 'fill-amber-400 text-amber-500'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
                  {saveData.missionHistory.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm font-semibold text-slate-500">
                      Complete a level to record your mission history!
                    </div>
                  ) : (
                    saveData.missionHistory.map((entry, idx) => (
                      <div
                        key={`${entry.level}-${entry.timestamp}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-slate-900">
                            Level {entry.level}: {entry.levelTitle}
                          </div>
                          <div className="text-slate-500">
                            {entry.mode === 'auto' ? 'Auto AI' : 'Manual'} · {entry.completionTimeSec}s · Quality {entry.qualityPercent}%
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`font-extrabold ${
                              entry.missionComplete ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {entry.missionComplete ? 'Mission Passed' : 'Finished'}
                          </span>
                          <span className="font-mono-num font-extrabold text-slate-900">
                            {entry.score.toLocaleString()} pts
                          </span>
                          <span className="font-mono-num font-extrabold text-amber-600">
                            +{entry.coinsRewarded}c
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="mt-3">
                <AdBannerSlot placement="level_select_footer" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRE-LEVEL 2-SECOND CARTOON THOUGHT CLOUDS (ALL REQUESTED INGREDIENTS SHOWN ONLY BEFORE RUN STARTS) */}
      {hud.status === 'playing' &&
        hud.missionIntroRemaining > 0 &&
        hud.mission.targets.length > 0 && (
          <CustomerThoughtCloud
            targets={hud.mission.targets}
            thoughtScreenPos={hud.thoughtScreenPos}
          />
        )}

      {/* GAMEPLAY HUD - COMPACT TOP BAR ONLY, CLEAR CENTER VIEW & RUNWAY */}
      {hud.status === 'playing' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between px-2.5 pt-2.5 pb-3 sm:px-4 sm:pt-3">
          <div className="relative mx-auto w-full max-w-4xl">
            <div className="rounded-xl border border-white/15 bg-slate-950/75 px-2.5 py-1.5 text-white shadow-lg sm:px-3.5 sm:py-2">
              {/* Row 1: Level, Score, Happiness, Timer, Distance Progress & Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <span className="font-display text-xs font-extrabold text-amber-400 sm:text-sm">
                      LVL {hud.level}
                    </span>
                    <span className="hidden truncate text-xs font-semibold text-slate-200 md:inline">
                      {hud.customerName} · {hud.difficulty}
                    </span>
                  </div>

                  <span className="h-3 w-px bg-white/20" aria-hidden="true" />

                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span className="text-[10px] font-bold uppercase text-slate-300">Score</span>
                    <span className="font-mono-num text-xs font-extrabold text-white sm:text-sm">
                      {hud.score.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 whitespace-nowrap">
                    <span className="mr-0.5 h-3 w-px bg-white/20" aria-hidden="true" />
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        hud.happiness >= 70
                          ? 'fill-emerald-400 text-emerald-400'
                          : hud.happiness >= 40
                            ? 'fill-amber-300 text-amber-300'
                            : 'fill-rose-500 text-rose-500'
                      }`}
                    />
                    <span
                      className={`font-mono-num text-xs font-extrabold ${
                        hud.happiness >= 70
                          ? 'text-emerald-400'
                          : hud.happiness >= 40
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {hud.happiness}%
                    </span>
                    <span className="hidden font-mono-num text-xs font-bold text-slate-300 sm:inline">
                      · {hud.stackCount} pcs
                    </span>
                  </div>

                  {hud.timeLimitRemaining !== null && (
                    <div className="flex items-center gap-1 whitespace-nowrap text-xs font-extrabold text-amber-300">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="font-mono-num">{hud.timeLimitRemaining.toFixed(1)}s</span>
                    </div>
                  )}
                </div>

                {/* Inline Progress Bar on Desktop */}
                <div className="hidden max-w-[165px] flex-1 items-center gap-1.5 lg:flex">
                  <span className="font-mono-num text-[10px] font-bold text-slate-300">
                    {hud.distance}m
                  </span>
                  <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-amber-300">
                    {hud.totalDistance}m
                  </span>
                </div>

                {/* Compact Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSetMode(hud.mode === 'auto' ? 'manual' : 'auto')}
                    title="Switch Play Mode"
                    className={`pointer-events-auto hidden items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold text-white transition active:scale-95 sm:flex ${
                      hud.mode === 'auto'
                        ? 'bg-emerald-600/90 hover:bg-emerald-500'
                        : 'bg-orange-600/90 hover:bg-orange-500'
                    }`}
                  >
                    {hud.mode === 'auto' ? (
                      <>
                        <Bot className="h-3.5 w-3.5" />
                        AUTO
                      </>
                    ) : (
                      <>
                        <Gamepad2 className="h-3.5 w-3.5" />
                        MANUAL
                      </>
                    )}
                  </button>

                  <button
                    onClick={toggleMusic}
                    aria-label={musicEnabled ? 'Mute music' : 'Unmute music'}
                    title={musicEnabled ? 'Music On' : 'Music Off'}
                    className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
                  >
                    <Music
                      className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                        musicEnabled ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    />
                  </button>

                  <button
                    onClick={toggleSfx}
                    aria-label={sfxEnabled ? 'Mute SFX' : 'Unmute SFX'}
                    title={sfxEnabled ? 'SFX On' : 'SFX Off'}
                    className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
                  >
                    {sfxEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-400 sm:h-4 sm:w-4" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-rose-400 sm:h-4 sm:w-4" />
                    )}
                  </button>

                  <button
                    onClick={() => engineRef.current?.pauseGame()}
                    aria-label="Pause game"
                    title="Pause"
                    className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
                  >
                    <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>

                  <button
                    onClick={() => engineRef.current?.stopGame()}
                    aria-label="Stop game"
                    title="Stop Run"
                    className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/80 text-white transition hover:bg-rose-500 active:scale-95"
                  >
                    <Square className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5" />
                  </button>
                </div>
              </div>

              {/* Compact Progress Bar on Mobile / Tablet */}
              <div className="mt-1 flex items-center gap-1.5 lg:hidden">
                <span className="font-mono-num text-[10px] font-bold text-slate-300">
                  {hud.distance}m
                </span>
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-100"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] font-bold text-amber-300">
                  {hud.totalDistance}m
                </span>
              </div>

              {/* Row 2: Compact Horizontal Ingredient Mission Tracker + Forbidden Avoid List */}
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/15 pt-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 sm:gap-x-3.5">
                  <Target className="h-3 w-3 shrink-0 text-amber-400 sm:h-3.5 sm:w-3.5" />
                  {hud.mission.targets.map((t) => (
                    <div
                      key={t.type}
                      className={`flex items-center gap-1 text-[11px] font-bold sm:text-xs ${
                        t.completed ? 'text-emerald-300' : 'text-white'
                      }`}
                    >
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-sm ring-1 ring-white/40 sm:h-2.5 sm:w-2.5"
                        style={{ backgroundColor: t.color }}
                      />
                      <span>{shortIngredientName(t.type)}:</span>
                      <span className="font-mono-num font-extrabold">
                        {t.collected}/{t.required}
                      </span>
                      {t.completed && (
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                      )}
                    </div>
                  ))}
                  {hud.specialEvent && (
                    <span className="text-[11px] font-extrabold text-purple-300">
                      · {hud.specialEvent.title}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[10px] font-bold sm:text-[11px]">
                  {hud.mission.forbiddenIngredients.length > 0 && (
                    <span className="text-rose-300">
                      Avoid:{' '}
                      {hud.mission.forbiddenIngredients
                        .slice(0, 2)
                        .map((t) => shortIngredientName(t))
                        .join(', ')}
                    </span>
                  )}
                  <span
                    className={
                      hud.mission.wrongCollected === 0 ? 'text-emerald-300' : 'text-rose-400'
                    }
                  >
                    · {hud.mission.wrongCollected === 0 ? 'Clean' : `${hud.mission.wrongCollected} Wrong`}
                  </span>
                  {hud.mode === 'auto' && hud.aiActionLabel ? (
                    <span className="hidden text-slate-300 md:inline">
                      · {hud.aiActionLabel}
                    </span>
                  ) : hud.mode === 'manual' ? (
                    <span className="hidden text-amber-200 md:inline">
                      · A/D or Arrows · Space Jump
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Subtle top-left ingredient pickup toast (clear of Giant Man & speech bubble) */}
            {hud.eventBanner && (
              <div className="pointer-events-none absolute top-full left-0 mt-1.5">
                <div
                  key={`${hud.eventBanner}-${hud.stackCount}-${hud.score}`}
                  className={`animate-hud-toast inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold shadow-md sm:text-xs ${
                    hud.eventTone === 'bad'
                      ? 'border-rose-400/60 bg-slate-950/80 text-rose-300'
                      : hud.eventTone === 'special'
                        ? 'border-amber-300/60 bg-slate-950/80 text-amber-300'
                        : hud.eventTone === 'gate'
                          ? 'border-sky-400/60 bg-slate-950/80 text-sky-300'
                          : 'border-emerald-400/60 bg-slate-950/80 text-emerald-300'
                  }`}
                >
                  {hud.eventBanner}
                </div>
              </div>
            )}
          </div>

          {/* Corner Touch / Manual Action Buttons (keep lower-middle sandwich 100% clear) */}
          {hud.mode === 'manual' && hud.missionIntroRemaining <= 0 && (
            <div className="pointer-events-none flex items-end justify-between pb-2 lg:hidden">
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Move left"
                  onPointerDown={() => engineRef.current?.setManualMoveInput(-1)}
                  onPointerUp={() => engineRef.current?.setManualMoveInput(0)}
                  onPointerLeave={() => engineRef.current?.setManualMoveInput(0)}
                  onPointerCancel={() => engineRef.current?.setManualMoveInput(0)}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/25 bg-slate-950/55 text-white shadow-lg active:scale-95 active:bg-slate-900/80"
                >
                  <ArrowLeft className="h-7 w-7" />
                </button>
                <button
                  type="button"
                  aria-label="Move right"
                  onPointerDown={() => engineRef.current?.setManualMoveInput(1)}
                  onPointerUp={() => engineRef.current?.setManualMoveInput(0)}
                  onPointerLeave={() => engineRef.current?.setManualMoveInput(0)}
                  onPointerCancel={() => engineRef.current?.setManualMoveInput(0)}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/25 bg-slate-950/55 text-white shadow-lg active:scale-95 active:bg-slate-900/80"
                >
                  <ArrowRight className="h-7 w-7" />
                </button>
              </div>
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={() => engineRef.current?.tryJump()}
                className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/40 bg-orange-500/85 text-white shadow-lg active:scale-95 active:bg-orange-400"
              >
                <ArrowUp className="h-7 w-7" />
              </button>
            </div>
          )}
          {(hud.mode === 'auto' || hud.missionIntroRemaining > 0) && <div className="pb-1" />}
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.status === 'paused' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-white bg-white p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold text-slate-900">PAUSED</h2>
            <p className="mt-1 text-sm font-semibold text-slate-500">
              Level {hud.level}: {hud.levelTitle}
            </p>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 py-3 text-lg font-extrabold text-white hover:bg-emerald-400"
              >
                <Play className="h-5 w-5 fill-current" />
                RESUME
              </button>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSetMode('manual')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-extrabold transition ${
                    hud.mode === 'manual'
                      ? 'border-orange-500 bg-orange-50 text-orange-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Gamepad2 className="h-4 w-4" />
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => handleSetMode('auto')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-extrabold transition ${
                    hud.mode === 'auto'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Bot className="h-4 w-4" />
                  Automatic
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={toggleMusic}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-slate-50 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
                >
                  <Music className={`h-4 w-4 ${musicEnabled ? 'text-emerald-600' : 'text-rose-500'}`} />
                  {musicEnabled ? 'Music On' : 'Music Off'}
                </button>
                <button
                  onClick={toggleSfx}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-slate-50 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
                >
                  {sfxEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-rose-500" />
                  )}
                  {sfxEnabled ? 'SFX On' : 'SFX Off'}
                </button>
              </div>

              {/* Master Volume Slider */}
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <Volume2 className="h-4 w-4 shrink-0 text-slate-600" />
                <span className="text-xs font-extrabold text-slate-700">Master</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(masterVolume * 100)}
                  onChange={(e) => handleMasterVolumeChange(Number(e.target.value) / 100)}
                  aria-label="Master volume"
                  className="h-1.5 flex-1 cursor-pointer accent-orange-500"
                />
                <span className="font-mono-num w-9 text-right text-xs font-extrabold text-slate-700">
                  {Math.round(masterVolume * 100)}%
                </span>
              </div>

              <button
                onClick={() => engineRef.current?.restartLevel()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-b-4 border-amber-600 bg-amber-400 py-2.5 text-base font-extrabold text-slate-950 hover:bg-amber-300"
              >
                <RotateCcw className="h-4 w-4" />
                RESTART LEVEL
              </button>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                  Graphics
                </span>
                <div className="flex items-center gap-1">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSetGraphicsQuality(q)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold uppercase transition ${
                        graphicsQuality === q
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {q === 'medium' ? 'Med' : q}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => engineRef.current?.stopGame()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-2 border-rose-200 bg-rose-50 py-2.5 text-base font-extrabold text-rose-700 hover:bg-rose-100"
              >
                <Square className="h-4 w-4 fill-current" />
                STOP RUN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEVEL COMPLETION SCREEN (Docked below Giant Hungry Man so his face & speech bubble stay clear above!) */}
      {hud.status === 'victory' && hud.completion && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent p-3 sm:p-5">
          {/* Bottom Summary & Action Card */}
          <div className="pointer-events-auto max-h-[54vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-white bg-white/95 p-4 text-center shadow-2xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-left">
                <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  LEVEL {hud.level} COMPLETE!
                </h2>
                <div className="flex items-center gap-1 text-xs font-bold text-slate-500">
                  <span>{hud.completion.personalityTag}</span>
                  <span>·</span>
                  <span>{hud.completion.mode === 'auto' ? 'Auto AI' : 'Manual'}</span>
                  <span>·</span>
                  <Clock className="h-3 w-3 text-slate-400" />
                  <span>{hud.completion.completionTimeSec}s</span>
                </div>
              </div>

              {/* Animated 3-Star Evaluation */}
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((s) => {
                  const earned = s <= hud.completion!.stars;
                  return (
                    <div
                      key={s}
                      style={earned ? { animationDelay: `${(s - 1) * 140}ms` } : undefined}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 ${
                        earned
                          ? 'animate-star-pop border-amber-300 bg-amber-50 shadow-md'
                          : 'border-slate-200 bg-slate-100'
                      }`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          earned ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Key Stats Strip */}
            <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Score</div>
                <div className="font-mono-num text-base font-extrabold text-slate-900">
                  {hud.completion.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Coins</div>
                <div className="font-mono-num flex items-center gap-1 text-base font-extrabold text-amber-600">
                  <Coins className="h-3.5 w-3.5" />+{hud.completion.coinsRewarded}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Happiness</div>
                <div
                  className={`font-mono-num text-base font-extrabold ${
                    hud.completion.happiness >= 70
                      ? 'text-emerald-600'
                      : hud.completion.happiness >= 40
                        ? 'text-amber-600'
                        : 'text-rose-600'
                  }`}
                >
                  {hud.completion.happiness}%
                </div>
                <div className="text-[10px] font-bold text-slate-500">
                  {hud.completion.happinessRating}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Dodged</div>
                <div className="font-mono-num flex items-center gap-1 text-sm font-extrabold text-slate-800">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  {hud.completion.obstaclesAvoided}/{hud.completion.totalObstacles}
                </div>
              </div>
            </div>

            {/* Mission Results Summary */}
            <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                  Mission Goals ({hud.completion.goodCount}G · {hud.completion.specialCount}S · {hud.completion.badCount}B)
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${
                    hud.completion.mission.missionComplete
                      ? 'text-emerald-600'
                      : 'text-amber-600'
                  }`}
                >
                  {hud.completion.mission.missionComplete ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accomplished
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" /> Partial
                    </>
                  )}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {hud.completion.mission.targets.map((t) => (
                  <div
                    key={t.type}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-sm"
                      style={{ backgroundColor: t.color }}
                    />
                    <span>{shortIngredientName(t.type)}:</span>
                    <span
                      className={`font-mono-num font-extrabold ${
                        t.completed ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {t.collected}/{t.required}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Rewarded Ad Integration Slot */}
            <div className="mt-2.5 flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={rewardedClaimed}
                onClick={handleDoubleCoinsReward}
                className={`w-full rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  rewardedClaimed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                {rewardedClaimed
                  ? '2x Coins Bonus Applied'
                  : 'Rewarded Ad Slot: 2x Coins Bonus'}
              </button>
              {rewardedNotice && (
                <p className="text-[11px] font-semibold text-slate-500">{rewardedNotice}</p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-2.5 flex flex-col gap-2">
              <button
                disabled={advancingInterstitial}
                onClick={() => handleNextLevel(hud.level + 1)}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 py-2.5 text-xl font-extrabold text-white hover:bg-emerald-400 disabled:opacity-60"
              >
                <Play className="h-5 w-5 fill-current" />
                NEXT LEVEL ({hud.level + 1})
                {autoNextSec !== null && !autoNextPaused && autoNextSec > 0 && (
                  <span className="ml-1 rounded-md bg-emerald-700/60 px-2 py-0.5 text-xs font-extrabold">
                    Auto in {autoNextSec}s
                  </span>
                )}
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setAutoNextPaused(true);
                    setRewardedClaimed(false);
                    setRewardedNotice(null);
                    engineRef.current?.restartLevel();
                  }}
                  className="font-display flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 py-2 text-sm font-extrabold text-amber-900 hover:bg-amber-100"
                >
                  <RotateCcw className="h-4 w-4" />
                  REPLAY
                </button>
                {hud.mode === 'auto' && (
                  <button
                    type="button"
                    onClick={() => setAutoNextPaused((prev) => !prev)}
                    className="font-display flex items-center justify-center gap-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-600 hover:bg-slate-50"
                  >
                    {autoNextPaused ? 'Auto Off' : 'Pause Auto'}
                  </button>
                )}
                <button
                  onClick={() => {
                    setAutoNextPaused(true);
                    engineRef.current?.returnToMenu();
                  }}
                  className="font-display flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-slate-100 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-200"
                >
                  <Home className="h-4 w-4" />
                  MAIN MENU
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SCREEN */}
      {hud.status === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-white bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <Skull className="h-7 w-7" />
            </div>
            <h2 className="font-display text-3xl font-extrabold text-rose-600">GAME OVER</h2>
            <p className="mt-1 text-sm font-bold text-slate-600">
              {hud.failReason ?? 'Your sandwich crumbled!'}
            </p>

            <div className="my-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Final Score</div>
                <div className="font-mono-num text-xl font-extrabold text-slate-900">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Best Score</div>
                <div className="font-mono-num text-xl font-extrabold text-amber-600">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={() => engineRef.current?.restartLevel()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-b-4 border-orange-700 bg-orange-500 py-3 text-xl font-extrabold text-white hover:bg-orange-400"
              >
                <RotateCcw className="h-5 w-5" />
                RETRY LEVEL {hud.level}
              </button>
              <button
                onClick={() => engineRef.current?.returnToMenu()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-slate-100 py-2.5 text-base font-extrabold text-slate-700 hover:bg-slate-200"
              >
                <Home className="h-4 w-4" />
                MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
