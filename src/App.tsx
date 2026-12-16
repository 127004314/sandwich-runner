import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Hand,
  History,
  Home,
  Layers,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { SandwichEngine } from './game/SandwichEngine';
import { AdPlacement, adService } from './game/ads';
import { BASE_CAMPAIGN_COUNT, getLevelConfig, getLevelList } from './game/levels';
import { loadSaveData } from './game/save';
import {
  CustomerReactionType,
  GameMode,
  GraphicsQuality,
  HudSnapshot,
  INGREDIENT_CATALOG,
  IngredientType,
  MissionSnapshot,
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
    reachFinishSafely: false,
    allIngredientsCollected: false,
    missionComplete: false,
  };
}

const INITIAL_CFG = getLevelConfig(1);

const INITIAL_HUD: HudSnapshot = {
  status: 'menu',
  mode: 'auto',
  graphicsQuality: 'high',
  level: 1,
  levelTitle: INITIAL_CFG.title,
  customerName: INITIAL_CFG.customer.name,
  customerCraving: INITIAL_CFG.customer.cravingLabel,
  score: 0,
  distance: 0,
  totalDistance: INITIAL_CFG.length,
  stackCount: 0,
  goodCount: 0,
  badCount: 0,
  specialCount: 0,
  obstaclesAvoided: 0,
  qualityPercent: 82,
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

function reactionBadgeStyle(type: CustomerReactionType): {
  bg: string;
  text: string;
  border: string;
} {
  switch (type) {
    case 'craving':
      return { bg: 'bg-fuchsia-600', text: 'text-white', border: 'border-fuchsia-200' };
    case 'spicy':
      return { bg: 'bg-red-500', text: 'text-white', border: 'border-red-300' };
    case 'rotten':
      return { bg: 'bg-lime-600', text: 'text-white', border: 'border-lime-300' };
    case 'small':
      return { bg: 'bg-slate-600', text: 'text-white', border: 'border-slate-300' };
    case 'huge':
      return { bg: 'bg-amber-500', text: 'text-slate-950', border: 'border-amber-200' };
    default:
      return { bg: 'bg-emerald-500', text: 'text-white', border: 'border-emerald-200' };
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SandwichEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [selectedLevel, setSelectedLevel] = useState<number>(() => loadSaveData().unlockedLevel);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSaveData().soundEnabled);
  const [mode, setMode] = useState<GameMode>(() => loadSaveData().preferredMode);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(
    () => loadSaveData().graphicsQuality ?? 'high',
  );
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    mode: loadSaveData().preferredMode,
    graphicsQuality: loadSaveData().graphicsQuality ?? 'high',
  }));
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [modalTab, setModalTab] = useState<'levels' | 'history'>('levels');
  const [rewardedClaimed, setRewardedClaimed] = useState(false);
  const [rewardedNotice, setRewardedNotice] = useState<string | null>(null);
  const [advancingInterstitial, setAdvancingInterstitial] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new SandwichEngine(el, (nextHud) => {
      setHud(nextHud);
      setMode(nextHud.mode);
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

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    engineRef.current?.setSoundEnabled(next);
    if (next) engineRef.current?.playClickSound();
  };

  const handleSetMode = (nextMode: GameMode) => {
    setMode(nextMode);
    engineRef.current?.playClickSound();
    engineRef.current?.setMode(nextMode);
  };

  const handleSetGraphicsQuality = (nextQuality: GraphicsQuality) => {
    setGraphicsQuality(nextQuality);
    engineRef.current?.playClickSound();
    engineRef.current?.setGraphicsQuality(nextQuality);
  };

  const handlePlayLevel = (lvl: number) => {
    setShowLevelSelect(false);
    setRewardedClaimed(false);
    setRewardedNotice(null);
    setSelectedLevel(lvl);
    engineRef.current?.startLevel(lvl);
  };

  const handleNextLevel = async (nextLvl: number) => {
    if (advancingInterstitial) return;
    setAdvancingInterstitial(true);
    try {
      await adService.maybeShowInterstitial(nextLvl);
      setRewardedClaimed(false);
      setRewardedNotice(null);
      setSelectedLevel(nextLvl);
      engineRef.current?.nextLevel();
    } finally {
      setAdvancingInterstitial(false);
    }
  };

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
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-800 shadow-md transition hover:bg-slate-50 active:scale-95"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4 text-emerald-600" />
                    <span className="hidden sm:inline">Sound On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-rose-500" />
                    <span className="hidden sm:inline">Sound Off</span>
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
                  50+ Endless Deli Levels · Auto AI & Manual
                </div>
                <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_0_rgba(194,65,12,0.95)] sm:text-6xl">
                  SANDWICH DASH 3D
                </h1>
                <p className="mt-1 text-sm font-bold text-slate-800 drop-shadow-[0_1px_0_rgba(255,255,255,0.85)] sm:text-base">
                  Complete chef missions, dodge hazards & stack to the finish!
                </p>
              </div>

              {/* Bottom Controls Panel */}
              <div className="pointer-events-auto mx-auto mb-1 flex w-full max-w-md flex-col items-center gap-2.5 rounded-2xl border-2 border-white bg-white/95 p-4 shadow-xl">
                {/* Auto AI / Manual Mode Toggle */}
                <div className="grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => handleSetMode('auto')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold whitespace-nowrap transition ${
                      mode === 'auto'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Bot className="h-4 w-4" />
                    AUTO AI MODE
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMode('manual')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold whitespace-nowrap transition ${
                      mode === 'manual'
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Hand className="h-4 w-4" />
                    MANUAL MODE
                  </button>
                </div>

                {/* Selected Level Mission Preview */}
                <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-left">
                  <div className="flex items-center justify-between text-xs font-extrabold text-amber-950">
                    <span>
                      Level {selectedLevel}: {selectedLevelCfg.title}
                    </span>
                    <span className="text-orange-700">{selectedLevelCfg.customer.name}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-slate-700">
                    {(selectedLevelCfg.missionRequirements ?? []).map((req) => (
                      <span key={req.type} className="inline-flex items-center gap-1">
                        <span
                          className="inline-block h-2 w-2 rounded-sm"
                          style={{ backgroundColor: INGREDIENT_CATALOG[req.type].color }}
                        />
                        {req.required} {INGREDIENT_CATALOG[req.type].name}
                      </span>
                    ))}
                    <span className="text-slate-500">· Avoid rotten</span>
                  </div>
                </div>

                <button
                  onClick={() => handlePlayLevel(selectedLevel)}
                  className="font-display flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 py-3 text-2xl font-extrabold text-white shadow-lg transition hover:bg-emerald-400 active:translate-y-0.5"
                >
                  <Play className="h-6 w-6 fill-current" />
                  {mode === 'auto' ? `WATCH AI PLAY LVL ${selectedLevel}` : `PLAY LEVEL ${selectedLevel}`}
                </button>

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
                  {mode === 'auto'
                    ? 'AI scans lanes, prioritizes mission items & dodges hazards automatically'
                    : 'Desktop: Mouse / A-D / Arrows (Space to Jump) · Mobile: Swipe Left/Right'}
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
                <div className="grid max-h-[60vh] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
                  {visibleLevels.map((lvl) => {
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
                          {record?.missionCompleted && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          )}
                        </div>
                        <span className="mt-0.5 line-clamp-1 text-[11px] font-extrabold text-slate-800">
                          {lvl.title}
                        </span>
                        <span className="line-clamp-1 text-[10px] font-semibold text-orange-700">
                          {lvl.missionRequirements?.length ?? 1} goals · {lvl.customer.name}
                        </span>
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

      {/* GAMEPLAY HUD - COMPACT TOP BAR ONLY, CLEAR CENTER VIEW */}
      {hud.status === 'playing' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between px-2.5 pt-2.5 pb-3 sm:px-4 sm:pt-3">
          <div className="relative mx-auto w-full max-w-4xl">
            <div className="rounded-xl border border-white/15 bg-slate-950/70 px-2.5 py-1.5 text-white shadow-lg sm:px-3.5 sm:py-2">
              {/* Row 1: Level, Score, Distance Progress & Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <span className="font-display text-xs font-extrabold text-amber-400 sm:text-sm">
                      LVL {hud.level}
                    </span>
                    <span className="hidden truncate text-xs font-semibold text-slate-200 md:inline">
                      {hud.levelTitle}
                    </span>
                  </div>

                  <span className="h-3 w-px bg-white/20" aria-hidden="true" />

                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span className="text-[10px] font-bold uppercase text-slate-300">Score</span>
                    <span className="font-mono-num text-xs font-extrabold text-white sm:text-sm">
                      {hud.score.toLocaleString()}
                    </span>
                  </div>

                  <div className="hidden items-baseline gap-1 whitespace-nowrap sm:flex">
                    <span className="h-3 w-px bg-white/20 mr-1" aria-hidden="true" />
                    <span className="font-mono-num text-xs font-bold text-slate-200">
                      {hud.stackCount} pcs
                    </span>
                    <span
                      className={`font-mono-num text-xs font-extrabold ${
                        hud.qualityPercent >= 70
                          ? 'text-emerald-400'
                          : hud.qualityPercent >= 45
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      · {hud.qualityPercent}%
                    </span>
                  </div>
                </div>

                {/* Inline Progress Bar on Desktop */}
                <div className="hidden max-w-[180px] flex-1 items-center gap-1.5 lg:flex">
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
                    onClick={() => engineRef.current?.toggleMode()}
                    className={`pointer-events-auto flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-extrabold transition active:scale-95 sm:h-8 sm:px-2.5 sm:text-xs ${
                      hud.mode === 'auto'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'bg-orange-500 text-white hover:bg-orange-400'
                    }`}
                  >
                    {hud.mode === 'auto' ? (
                      <>
                        <Bot className="h-3.5 w-3.5" />
                        <span>AI</span>
                        <span className="hidden sm:inline">AUTO</span>
                      </>
                    ) : (
                      <>
                        <Hand className="h-3.5 w-3.5" />
                        <span>MANUAL</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={toggleSound}
                    aria-label="Toggle sound"
                    className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25 active:scale-95 sm:h-8 sm:w-8"
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-400 sm:h-4 sm:w-4" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-rose-400 sm:h-4 sm:w-4" />
                    )}
                  </button>

                  <button
                    onClick={() => engineRef.current?.pauseGame()}
                    aria-label="Pause game"
                    className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25 active:scale-95 sm:h-8 sm:w-8"
                  >
                    <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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

              {/* Row 2: Compact Horizontal Ingredient Mission Tracker */}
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
                </div>

                <div className="flex items-center gap-2 text-[10px] font-bold sm:text-[11px]">
                  <span
                    className={
                      hud.mission.rottenCollected === 0 ? 'text-emerald-300' : 'text-rose-400'
                    }
                  >
                    {hud.mission.rottenCollected === 0
                      ? 'Clean'
                      : `${hud.mission.rottenCollected} Rotten`}
                  </span>
                  {hud.mode === 'auto' && hud.aiActionLabel && (
                    <span className="hidden text-slate-300 md:inline">
                      · {hud.aiActionLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Small Top-Anchored Ingredient Notification (fades out cleanly in ~0.85s, never blocks center view) */}
            {hud.eventBanner && (
              <div className="pointer-events-none absolute top-full left-1/2 mt-1.5 -translate-x-1/2">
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

          {/* Bottom-Right Jump Button in Manual Mode for Touch */}
          <div className="flex justify-end pb-1">
            {hud.mode === 'manual' && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.tryJump();
                }}
                className="pointer-events-auto font-display rounded-xl border-b-4 border-orange-700 bg-orange-500 px-5 py-2.5 text-sm font-extrabold tracking-wide text-white shadow-lg transition hover:bg-orange-400 active:translate-y-0.5 sm:hidden"
              >
                JUMP
              </button>
            )}
          </div>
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

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 py-3 text-lg font-extrabold text-white hover:bg-emerald-400"
              >
                <Play className="h-5 w-5 fill-current" />
                RESUME
              </button>
              <button
                onClick={() => engineRef.current?.toggleMode()}
                className="font-display flex items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 text-sm font-extrabold text-slate-800 hover:bg-slate-100"
              >
                {hud.mode === 'auto' ? (
                  <>
                    <Hand className="h-4 w-4 text-orange-500" />
                    SWITCH TO MANUAL MODE
                  </>
                ) : (
                  <>
                    <Bot className="h-4 w-4 text-emerald-600" />
                    SWITCH TO AUTO AI MODE
                  </>
                )}
              </button>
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

      {/* LEVEL COMPLETION SCREEN (Docked below Giant Hungry Man so his live reaction shines above!) */}
      {hud.status === 'victory' && hud.completion && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent p-3 sm:p-5">
          {/* Top Customer Live Reaction Bubble */}
          {(() => {
            const badge = reactionBadgeStyle(hud.completion.reactionType);
            return (
              <div className="mt-1 flex flex-col items-center gap-1 text-center">
                <div
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-lg sm:text-sm ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {hud.completion.reactionType === 'spicy' ? (
                    <Flame className="h-4 w-4" />
                  ) : hud.completion.reactionType === 'rotten' ? (
                    <Skull className="h-4 w-4" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {hud.completion.customerName}: {hud.completion.reactionTitle}
                </div>
                <p className="rounded-lg bg-slate-950/75 px-3 py-1 text-xs font-bold italic text-white shadow sm:text-sm">
                  {hud.completion.reactionQuote}
                </p>
              </div>
            );
          })()}

          {/* Bottom Summary & Action Card */}
          <div className="pointer-events-auto max-h-[56vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-white bg-white/95 p-4 text-center shadow-2xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-left">
                <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  LEVEL {hud.level} COMPLETE!
                </h2>
                <div className="flex items-center gap-1 text-xs font-bold text-slate-500">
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
                <div className="text-[10px] font-bold uppercase text-slate-400">Quality</div>
                <div className="font-mono-num text-base font-extrabold text-emerald-600">
                  {hud.completion.qualityPercent}%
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
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setRewardedClaimed(false);
                    setRewardedNotice(null);
                    engineRef.current?.restartLevel();
                  }}
                  className="font-display flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 py-2 text-sm font-extrabold text-amber-900 hover:bg-amber-100"
                >
                  <RotateCcw className="h-4 w-4" />
                  REPLAY
                </button>
                <button
                  onClick={() => engineRef.current?.returnToMenu()}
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
