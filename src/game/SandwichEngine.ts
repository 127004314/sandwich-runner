import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MaterialPalette,
  createMaterialPalette,
  createSkyGradientTexture,
  getLevelAtmosphere,
} from './materials';
import {
  createBoostPad,
  createBottomBread,
  createChoiceGate,
  createCloudCluster,
  createCollectibleProp,
  createFestiveArch,
  createFinishStation,
  createFoodDecorProp,
  createHorizonHills,
  createIngredientModel,
  createMenuPlatter,
  createObstacleModel,
  createRestaurantBuilding,
  createSideBarrierSegment,
  createSidewalkLamp,
  createStylizedTree,
  createTopBread,
  createTrackPillar,
} from './models';
import { computeAiDecision } from './aiController';
import { getLevelConfig } from './levels';
import { loadSaveData, writeSaveData } from './save';
import { SoundManager } from './sound';
import {
  CustomerReactionType,
  GameMode,
  GameStatus,
  GateOption,
  GraphicsQuality,
  HudSnapshot,
  INGREDIENT_CATALOG,
  IngredientType,
  LevelCompletionSummary,
  LevelConfig,
  MissionSnapshot,
  MissionTargetStatus,
  ObstacleType,
} from './types';

const TRACK_WIDTH = 7.4;
const LANE_CENTERS = [-2.2, 0, 2.2];
const PLAYER_MAX_X = 2.75;
const BASE_SLICE_HEIGHT = 0.2;

interface StackedLayer {
  type: IngredientType;
  mesh: THREE.Group;
  thickness: number;
  jitterX: number;
  jitterZ: number;
  dropOffset: number;
  dropVel: number;
  dropDelay: number;
  squashTimer: number;
  swayX: number;
  swayZ: number;
  swayVelX: number;
  swayVelZ: number;
}

interface CollectibleEntity {
  id: number;
  type: IngredientType;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  phase: number;
}

interface ObstacleEntity {
  id: number;
  type: ObstacleType;
  x: number;
  baseX: number;
  z: number;
  width: number;
  mesh: THREE.Group;
  hit: boolean;
  moveAmp: number;
  moveSpeed: number;
  phase: number;
}

interface GapEntity {
  zStart: number; // closer to 0 (more positive)
  zEnd: number; // deeper negative
  xMin: number;
  xMax: number;
}

interface GateEntity {
  z: number;
  left: GateOption;
  right: GateOption;
  mesh: THREE.Group;
  triggered: boolean;
}

interface BoostPadEntity {
  x: number;
  z: number;
  mesh: THREE.Mesh;
  triggered: boolean;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface PickupRingEntity {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface FloatingWord {
  text: string;
  tone: 'good' | 'bad' | 'gate' | 'special';
  ttl: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const _tmpCamPos = new THREE.Vector3();
const _tmpCamLook = new THREE.Vector3();
const _tmpBurstPos = new THREE.Vector3();
const _tmpMouthPos = new THREE.Vector3();

export class SandwichEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private palette: MaterialPalette;
  private skyTex: THREE.CanvasTexture;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private sound: SoundManager;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private isSoftwareGl = false;
  private glCtx: WebGL2RenderingContext | null = null;
  private pendingFence: WebGLSync | null = null;
  private resizeObserver: ResizeObserver;

  private courseGroup = new THREE.Group();
  private playerRoot = new THREE.Group();
  private sandwichStackGroup = new THREE.Group();
  private bottomBread: THREE.Group;
  private topBread: THREE.Group;
  private menuPlatter: THREE.Group;
  private playerShadow: THREE.Mesh;
  private speedTrailGroup = new THREE.Group();

  private customerGroup: THREE.Group | null = null;
  private customerHeadMat: THREE.MeshPhysicalMaterial | null = null;
  private customerBaseSkinHex = 0xfdba74;
  private blinkTimer = 2.2;
  private blinkProgress = 0;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private camRoll = 0;
  private camLandDip = 0;
  private runIntroTimer = 0;
  private wasAirborne = false;

  // Game State
  private status: GameStatus = 'menu';
  private mode: GameMode = 'auto';
  private graphicsQuality: GraphicsQuality = 'high';
  private level = 1;
  private levelConfig: LevelConfig = getLevelConfig(1);
  private score = 0;
  private highScore = 0;
  private totalCoins = 0;
  private qualityPercent = 80;
  private goodCount = 0;
  private specialCount = 0;
  private badCount = 0;
  private spicyCount = 0;
  private obstaclesHit = 0;
  private elapsedRunSec = 0;
  private missionIntroRemaining = 0;
  private missionCollectedCounts = new Map<IngredientType, number>();
  private aiCommittedLane = 1;
  private aiCommitTimer = 0;
  private aiActionLabel: string | null = null;
  private failReason: string | null = null;
  private completionSummary: LevelCompletionSummary | null = null;

  // Player Physics
  private playerX = 0;
  private targetX = 0;
  private playerY = 0;
  private playerVelY = 0;
  private playerZ = 0;
  private totalDistance = 170;
  private baseSpeed = 13.0;
  private boostTimer = 0;
  private invulnTimer = 0;
  private hitStumbleTimer = 0;
  private screenShake = 0;
  private fallingIntoGap = false;
  private fallTimer = 0;

  // Finish Animation Sequence
  private finishingActive = false;
  private finishPhase: 'approach' | 'lift' | 'eat_bites' | 'chew' | 'react' = 'approach';
  private finishTimer = 0;
  private finishBiteIndex = 0;
  private deliveredStackCount = 0;
  private deliveredHeight = BASE_SLICE_HEIGHT;
  private pendingReaction: CustomerReactionType = 'perfect';

  // Camera
  private camPos = new THREE.Vector3(0, 4.8, 7.6);
  private camLook = new THREE.Vector3(0, 1.4, -7.0);

  // Sandwich Stack
  private stackedItems: StackedLayer[] = [];
  private bottomBreadHeight = BASE_SLICE_HEIGHT;
  private currentFillHeight = 0;
  private topBreadY = BASE_SLICE_HEIGHT;
  private topBreadBounce = 0;
  private topBreadBounceVel = 0;
  private playerVelX = 0;
  private prevPlayerX = 0;
  private stackSquash = 0;
  private stackSquashVel = 0;

  // Course Entities
  private collectibles: CollectibleEntity[] = [];
  private obstacles: ObstacleEntity[] = [];
  private gaps: GapEntity[] = [];
  private gates: GateEntity[] = [];
  private boostPads: BoostPadEntity[] = [];
  private particles: ParticleEntity[] = [];
  private pickupRings: PickupRingEntity[] = [];
  private clouds: THREE.Group[] = [];
  private animatedProps: THREE.Object3D[] = [];
  private sharedMaterials: Set<THREE.Material>;
  private courseGeos: THREE.BufferGeometry[] = [];
  private courseMats: THREE.Material[] = [];
  private courseTexs: THREE.Texture[] = [];

  // Input
  private keys = new Set<string>();
  private pointerDown = false;
  private lastPointerX = 0;
  private touchStartX = 0;
  private touchStartY = 0;
  private banner: FloatingWord | null = null;

  // Loop
  private rafId = 0;
  private lastTime = 0;
  private elapsedTime = 0;
  private hudEmitAccum = 0;
  private disposed = false;

  // Reusable particle & highlight geometries and material cache
  private particleBoxGeo = new THREE.BoxGeometry(0.16, 0.12, 0.16);
  private particleSphereGeo = new THREE.SphereGeometry(0.11, 6, 5);
  private pickupRingGeo: THREE.RingGeometry;
  private particleMats = new Map<number, THREE.MeshBasicMaterial>();

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.sound = new SoundManager();

    this.pickupRingGeo = new THREE.RingGeometry(0.42, 0.72, 24);
    this.pickupRingGeo.rotateX(-Math.PI / 2);

    const save = loadSaveData();
    this.highScore = save.highestScore;
    this.totalCoins = save.totalCoins;
    this.mode = save.preferredMode;
    this.graphicsQuality = save.graphicsQuality ?? 'high';
    this.sound.setMuted(!save.soundEnabled);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    const gl = this.renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
      : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    if (this.isSoftwareGl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      this.glCtx = gl;
      this.renderer.setPixelRatio(1);
    }

    const anisotropy = this.isSoftwareGl
      ? 1
      : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.palette = createMaterialPalette(anisotropy);
    this.sharedMaterials = new Set<THREE.Material>([
      this.palette.trackMat,
      this.palette.trackTrimMat,
      this.palette.sidewalkMat,
      this.palette.grassMat,
      this.palette.finishMat,
      this.palette.hazardMat,
      this.palette.barrierMat,
      this.palette.brickWallMat,
      this.palette.chromeMat,
      this.palette.woodPlatterMat,
      this.palette.flameOuterMat,
      this.palette.flameCoreMat,
      this.palette.humanIrisMat,
      this.palette.humanLipMat,
      this.palette.humanTongueMat,
      this.palette.humanInnerMouthMat,
      this.palette.humanTeethMat,
      this.palette.breadCrustMat,
      this.palette.breadCrumbMat,
      this.palette.sesameMat,
      this.palette.cheeseMat,
      this.palette.goldenCheeseMat,
      this.palette.tomatoOuterMat,
      this.palette.tomatoSliceMat,
      this.palette.onionMat,
      this.palette.cucumberOuterMat,
      this.palette.cucumberSliceMat,
      this.palette.lettuceMat,
      this.palette.chickenMat,
      this.palette.pattyMat,
      this.palette.sausageMat,
      this.palette.baconMat,
      this.palette.pickleOuterMat,
      this.palette.pickleSliceMat,
      this.palette.eggWhiteMat,
      this.palette.eggYolkMat,
      this.palette.chilliMat,
      this.palette.hotSauceMat,
      this.palette.truffleMat,
      this.palette.rottenMat,
      this.palette.moldPurpleMat,
      this.palette.garbageMat,
      this.palette.dirtyMat,
      this.palette.bootMat,
      this.palette.contactShadowMat,
      this.palette.pedestalGlowMat,
      this.palette.specialPedestalGlowMat,
      this.palette.badPedestalGlowMat,
    ]);

    this.scene = new THREE.Scene();
    const initAtmo = getLevelAtmosphere(1);
    this.skyTex = createSkyGradientTexture(initAtmo);
    this.scene.background = this.skyTex;
    this.scene.fog = new THREE.Fog(initAtmo.fogHex, 46, 155);

    // Studio RoomEnvironment IBL reflections for glossy food clearcoats, chrome & golden cheese
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(53, w / h, 0.1, 260);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.hemiLight = new THREE.HemisphereLight(initAtmo.hemiSky, initAtmo.hemiGround, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(initAtmo.keyColor, initAtmo.keyIntensity);
    this.dirLight.position.set(14, 24, 16);
    this.dirLight.castShadow = true;
    const shadowSize = this.isSoftwareGl ? 512 : 2048;
    this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    this.dirLight.shadow.radius = 2.4;
    const d = 18;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.025;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Cool sky rim light so food & characters separate crisply from background
    this.rimLight = new THREE.DirectionalLight(initAtmo.rimColor, initAtmo.rimIntensity);
    this.rimLight.position.set(-12, 10, -14);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.applyGraphicsQuality();

    this.scene.add(this.courseGroup);

    // Player & Sandwich Assembly
    this.playerShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), this.palette.contactShadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.y = 0.03;
    this.playerRoot.add(this.playerShadow);

    this.menuPlatter = createMenuPlatter(this.palette);
    this.menuPlatter.visible = true;
    this.playerRoot.add(this.menuPlatter);

    this.bottomBread = createBottomBread(this.palette);
    this.bottomBreadHeight = (this.bottomBread.userData.stackHeight as number) || BASE_SLICE_HEIGHT;
    this.topBread = createTopBread(this.palette);
    this.topBread.position.y = this.bottomBreadHeight;

    this.sandwichStackGroup.add(this.bottomBread);
    this.sandwichStackGroup.add(this.topBread);
    this.playerRoot.add(this.sandwichStackGroup);

    // Speed lines around player during boost
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    this.courseMats.push(streakMat);
    const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 1.4);
    this.courseGeos.push(streakGeo);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(streakGeo, streakMat);
      m.position.set(
        (i % 2 === 0 ? -1 : 1) * (0.9 + (i % 3) * 0.25),
        0.35 + (i % 3) * 0.45,
        0.4 + (i % 2) * 0.6,
      );
      this.speedTrailGroup.add(m);
    }
    this.speedTrailGroup.visible = false;
    this.playerRoot.add(this.speedTrailGroup);
    this.scene.add(this.playerRoot);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();

    // Load menu showcase course + preview sandwich
    this.buildCourse(1, true);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.emitHud();

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.rafId = requestAnimationFrame(this.loop);
      });
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.glCtx;
    if (!gl) {
      cb();
      return;
    }
    if (this.pendingFence) {
      gl.deleteSync(this.pendingFence);
      this.pendingFence = null;
    }
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) {
      cb();
      return;
    }
    this.pendingFence = fence;
    const poll = () => {
      if (this.disposed) return;
      const status = gl.clientWaitSync(fence, 0, 0);
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        gl.deleteSync(fence);
        if (this.pendingFence === fence) this.pendingFence = null;
        cb();
      } else {
        setTimeout(poll, 4);
      }
    };
    setTimeout(poll, 0);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (this.status === 'playing' && !this.finishingActive && this.mode === 'manual') {
        this.tryJump();
      }
    }
    if (e.code === 'Escape') {
      if (this.status === 'playing') this.pauseGame();
      else if (this.status === 'paused') this.resumeGame();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.status !== 'playing' || this.finishingActive || this.mode !== 'manual') return;
    this.pointerDown = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.status !== 'playing' || this.finishingActive || this.mode !== 'manual') return;
    // Allow both mouse drag AND responsive mouse cursor movement on desktop
    if (e.pointerType === 'mouse') {
      if (this.pointerDown) {
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        const w = Math.max(this.container.clientWidth, 320);
        this.targetX = clamp(this.targetX + (dx / w) * (PLAYER_MAX_X * 3.1), -PLAYER_MAX_X, PLAYER_MAX_X);
      } else if (this.keys.size === 0) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const normX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
        this.targetX = clamp(normX * (PLAYER_MAX_X * 1.15), -PLAYER_MAX_X, PLAYER_MAX_X);
      }
    } else if (this.pointerDown) {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      const w = Math.max(this.container.clientWidth, 320);
      this.targetX = clamp(this.targetX + (dx / w) * (PLAYER_MAX_X * 3.4), -PLAYER_MAX_X, PLAYER_MAX_X);
    }
  };

  private onPointerUp = () => {
    this.pointerDown = false;
  };

  private onTouchStart = (e: TouchEvent) => {
    this.sound.unlock();
    if (
      this.status === 'playing' &&
      !this.finishingActive &&
      this.mode === 'manual' &&
      e.touches.length > 0
    ) {
      e.preventDefault();
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (
      this.status !== 'playing' ||
      this.finishingActive ||
      this.mode !== 'manual' ||
      e.touches.length === 0
    ) {
      return;
    }
    e.preventDefault();
    const x = e.touches[0].clientX;
    const y = e.touches[0].clientY;
    const dx = x - this.touchStartX;
    const dy = y - this.touchStartY;
    this.touchStartX = x;
    this.touchStartY = y;

    const w = Math.max(this.container.clientWidth, 320);
    this.targetX = clamp(this.targetX + (dx / w) * (PLAYER_MAX_X * 3.8), -PLAYER_MAX_X, PLAYER_MAX_X);

    if (dy < -28) {
      this.tryJump();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.rafId);
  };

  private onContextRestored = () => {
    this.lastTime = performance.now();
    this.scheduleNextTick();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('touchstart', this.onTouchStart, { passive: false });
    dom.addEventListener('touchmove', this.onTouchMove, { passive: false });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('touchstart', this.onTouchStart);
    dom.removeEventListener('touchmove', this.onTouchMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  public tryJump(): void {
    if (this.playerY <= 0.04 && !this.fallingIntoGap && !this.finishingActive) {
      this.playerVelY = 9.2;
      this.sound.playJump();
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.sound.setMuted(!enabled);
    const save = loadSaveData();
    save.soundEnabled = enabled;
    writeSaveData(save);
    if (enabled && this.status === 'playing') {
      this.sound.startMusic();
    }
  }

  public playClickSound(): void {
    this.sound.unlock();
    this.sound.playButton();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.keys.clear();
    this.pointerDown = false;
    this.aiActionLabel = mode === 'auto' ? 'Scanning track' : null;
    const save = loadSaveData();
    save.preferredMode = mode;
    writeSaveData(save);
    this.emitHud();
  }

  public toggleMode(): GameMode {
    const next: GameMode = this.mode === 'auto' ? 'manual' : 'auto';
    this.setMode(next);
    return next;
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const save = loadSaveData();
    save.graphicsQuality = quality;
    writeSaveData(save);
    this.applyGraphicsQuality();
    this.emitHud();
  }

  private getParticleScale(): number {
    if (this.isSoftwareGl) return 0.65;
    if (this.graphicsQuality === 'low') return 0.5;
    if (this.graphicsQuality === 'medium') return 0.8;
    return 1.2;
  }

  private applyGraphicsQuality(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = true;
      this.dirLight.castShadow = true;
      this.scene.environmentIntensity = 0.62;
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    let targetShadowSize = 2048;

    if (this.graphicsQuality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.dirLight.castShadow = false;
      this.scene.environmentIntensity = 0.44;
      this.renderer.toneMappingExposure = 1.0;
      targetShadowSize = 512;
    } else if (this.graphicsQuality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.dirLight.castShadow = true;
      this.scene.environmentIntensity = 0.64;
      this.renderer.toneMappingExposure = 1.04;
      targetShadowSize = 1024;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.dirLight.castShadow = true;
      this.scene.environmentIntensity = 0.78;
      this.renderer.toneMappingExposure = 1.08;
      targetShadowSize = 2048;
    }

    if (this.dirLight.shadow.mapSize.x !== targetShadowSize) {
      this.dirLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  public dismissMissionIntro(): void {
    this.missionIntroRemaining = 0;
    this.emitHud();
  }

  public grantRewardedDoubleCoins(): number {
    if (!this.completionSummary) return 0;
    const bonus = this.completionSummary.coinsRewarded;
    const save = loadSaveData();
    save.totalCoins += bonus;
    writeSaveData(save);
    this.totalCoins = save.totalCoins;
    this.completionSummary = {
      ...this.completionSummary,
      coinsRewarded: this.completionSummary.coinsRewarded + bonus,
    };
    this.emitHud();
    return bonus;
  }

  public startLevel(levelNum: number): void {
    this.sound.unlock();
    this.sound.playButton();
    const validLevel = Math.max(1, Math.floor(levelNum));
    this.level = validLevel;
    this.status = 'playing';
    this.buildCourse(validLevel, false);
    this.sound.startMusic();
    this.emitHud();
  }

  public restartLevel(): void {
    this.startLevel(this.level);
  }

  public nextLevel(): void {
    this.startLevel(this.level + 1);
  }

  public pauseGame(): void {
    if (this.status !== 'playing' || this.finishingActive) return;
    this.status = 'paused';
    this.sound.stopMusic();
    this.sound.playButton();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.status !== 'paused') return;
    this.status = 'playing';
    this.sound.playButton();
    this.sound.startMusic();
    this.lastTime = performance.now();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.sound.stopMusic();
    this.sound.playButton();
    this.status = 'menu';
    this.buildCourse(1, true);
    this.emitHud();
  }

  private clearCourse(): void {
    while (this.courseGroup.children.length > 0) {
      const child = this.courseGroup.children[0];
      this.courseGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry !== this.particleBoxGeo && mesh.geometry !== this.particleSphereGeo) {
            mesh.geometry.dispose();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat && !this.sharedMaterials.has(mat)) {
              const basic = mat as THREE.MeshBasicMaterial;
              if (basic.map) basic.map.dispose();
              mat.dispose();
            }
          }
        }
      });
    }

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      if (p.mesh.material && !this.sharedMaterials.has(p.mesh.material as THREE.Material)) {
        (p.mesh.material as THREE.Material).dispose();
      }
    }
    this.particles = [];

    for (const r of this.pickupRings) {
      this.scene.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.pickupRings = [];

    for (const item of this.stackedItems) {
      this.sandwichStackGroup.remove(item.mesh);
      item.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    }
    this.stackedItems = [];

    this.courseGeos.forEach((g) => g.dispose());
    this.courseMats.forEach((m) => m.dispose());
    this.courseTexs.forEach((t) => t.dispose());
    this.courseGeos = [];
    this.courseMats = [];
    this.courseTexs = [];

    this.collectibles = [];
    this.obstacles = [];
    this.gaps = [];
    this.gates = [];
    this.boostPads = [];
    this.clouds = [];
    this.animatedProps = [];
    this.customerGroup = null;
    this.customerHeadMat = null;
  }

  private applyLevelAtmosphere(levelNum: number): void {
    const atmo = getLevelAtmosphere(levelNum);
    this.skyTex.dispose();
    this.skyTex = createSkyGradientTexture(atmo);
    this.scene.background = this.skyTex;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(atmo.fogHex);
    }
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.dirLight.color.setHex(atmo.keyColor);
    this.dirLight.intensity = atmo.keyIntensity;
    this.rimLight.color.setHex(atmo.rimColor);
    this.rimLight.intensity = atmo.rimIntensity;
    this.palette.grassMat.color.setHex(atmo.grassTint);
  }

  private buildCourse(levelNum: number, isShowcaseMenu: boolean): void {
    this.clearCourse();
    this.applyLevelAtmosphere(levelNum);

    const cfg = getLevelConfig(levelNum);
    this.levelConfig = cfg;
    this.totalDistance = cfg.length;
    this.baseSpeed = cfg.speed;

    this.score = 0;
    this.qualityPercent = 82;
    this.goodCount = 0;
    this.specialCount = 0;
    this.badCount = 0;
    this.spicyCount = 0;
    this.obstaclesHit = 0;
    this.elapsedRunSec = 0;
    this.missionIntroRemaining = isShowcaseMenu ? 0 : 2.6;
    this.missionCollectedCounts.clear();
    this.aiCommittedLane = 1;
    this.aiCommitTimer = 0;
    this.aiActionLabel = this.mode === 'auto' ? 'Scanning track' : null;
    this.failReason = null;
    this.completionSummary = null;
    this.banner = null;

    this.playerX = 0;
    this.targetX = 0;
    this.prevPlayerX = 0;
    this.playerVelX = 0;
    this.playerY = 0;
    this.playerVelY = 0;
    this.playerZ = 0;
    this.boostTimer = 0;
    this.invulnTimer = 0;
    this.hitStumbleTimer = 0;
    this.screenShake = 0;
    this.fallingIntoGap = false;
    this.fallTimer = 0;
    this.finishingActive = false;
    this.finishPhase = 'approach';
    this.finishTimer = 0;
    this.finishBiteIndex = 0;
    this.runIntroTimer = 0;
    this.camRoll = 0;
    this.camLandDip = 0;
    this.wasAirborne = false;

    this.currentFillHeight = 0;
    this.topBreadY = this.bottomBreadHeight;
    this.topBreadBounce = 0;
    this.topBreadBounceVel = 0;
    this.stackSquash = 0;
    this.stackSquashVel = 0;
    this.bottomBread.visible = true;
    this.topBread.visible = true;
    this.topBread.position.set(0, this.topBreadY, 0);
    this.topBread.rotation.set(0, 0, 0);
    this.sandwichStackGroup.visible = true;
    this.sandwichStackGroup.scale.setScalar(1);
    this.sandwichStackGroup.rotation.set(0, 0, 0);
    this.playerRoot.position.set(0, 0, 0);
    this.playerRoot.rotation.set(0, 0, 0);
    this.menuPlatter.visible = isShowcaseMenu;
    this.playerShadow.visible = !isShowcaseMenu;
    this.speedTrailGroup.visible = false;
    this.blinkTimer = 2.0;
    this.blinkProgress = 0;

    const rng = seededRand(levelNum * 9973 + 1337);
    const anisotropy = this.isSoftwareGl
      ? 1
      : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    // Generate track gaps first so we can omit track segments cleanly
    this.gaps = [];
    if (!isShowcaseMenu && cfg.gapCount > 0) {
      const usableLen = cfg.length - 44;
      const span = usableLen / cfg.gapCount;
      for (let g = 0; g < cfg.gapCount; g++) {
        const zCenter = -(26 + g * span + span * (0.32 + rng() * 0.34));
        const lane =
          cfg.layoutPattern === 'gap_gauntlet'
            ? (g % 2 === 0 ? 1 : g % 3)
            : Math.floor(rng() * 3);
        const xCenter = LANE_CENTERS[lane];
        this.gaps.push({
          zStart: zCenter + 1.45,
          zEnd: zCenter - 1.45,
          xMin: xCenter - 1.08,
          xMax: xCenter + 1.08,
        });
      }
    }

    // Track slabs (split around gaps so holes look genuinely bottomless!)
    const totalLen = cfg.length + 22;
    const buildTrackSlab = (zA: number, zB: number, xA: number, xB: number) => {
      const len = Math.abs(zB - zA);
      const w = Math.abs(xB - xA);
      if (len < 0.2 || w < 0.2) return;
      const slabGeo = new THREE.BoxGeometry(w, 0.7, len);
      const slab = new THREE.Mesh(slabGeo, this.palette.trackMat);
      slab.position.set((xA + xB) * 0.5, -0.35, (zA + zB) * 0.5);
      slab.receiveShadow = true;
      this.courseGroup.add(slab);
    };

    // Build solid track strips per gap slice
    let cursorZ = 10;
    const sortedGaps = [...this.gaps].sort((a, b) => b.zStart - a.zStart);
    for (const gap of sortedGaps) {
      if (cursorZ > gap.zStart) {
        buildTrackSlab(cursorZ, gap.zStart, -TRACK_WIDTH * 0.5, TRACK_WIDTH * 0.5);
      }
      // Left and right solid shoulders beside the hole
      buildTrackSlab(gap.zStart, gap.zEnd, -TRACK_WIDTH * 0.5, gap.xMin);
      buildTrackSlab(gap.zStart, gap.zEnd, gap.xMax, TRACK_WIDTH * 0.5);

      // Hazard warning edge around the hole
      const warnGeo = new THREE.BoxGeometry(gap.xMax - gap.xMin + 0.2, 0.08, 0.25);
      const frontWarn = new THREE.Mesh(warnGeo, this.palette.hazardMat);
      frontWarn.position.set((gap.xMin + gap.xMax) * 0.5, 0.02, gap.zStart);
      const backWarn = new THREE.Mesh(warnGeo, this.palette.hazardMat);
      backWarn.position.set((gap.xMin + gap.xMax) * 0.5, 0.02, gap.zEnd);
      this.courseGroup.add(frontWarn, backWarn);

      cursorZ = gap.zEnd;
    }
    buildTrackSlab(cursorZ, -cfg.length - 12, -TRACK_WIDTH * 0.5, TRACK_WIDTH * 0.5);

    // Colorful Side Barriers & Elevated Sidewalks
    const sidewalkGeo = new THREE.BoxGeometry(3.2, 0.55, totalLen);
    for (const sx of [-TRACK_WIDTH * 0.5 - 1.65, TRACK_WIDTH * 0.5 + 1.65]) {
      const sw = new THREE.Mesh(sidewalkGeo, this.palette.sidewalkMat);
      sw.position.set(sx, -0.45, -cfg.length * 0.5);
      sw.receiveShadow = true;
      this.courseGroup.add(sw);
    }

    const railColors = [cfg.railAccent, 0xfbbf24, cfg.railAccent, 0x38bdf8];
    const segLen = 28;
    for (let z = 6; z > -cfg.length - 4; z -= segLen) {
      const color = railColors[Math.abs(Math.floor(z / segLen)) % railColors.length];
      for (const bx of [-TRACK_WIDTH * 0.5 - 0.12, TRACK_WIDTH * 0.5 + 0.12]) {
        const rail = createSideBarrierSegment(segLen, color);
        rail.position.set(bx, 0, z - segLen * 0.5);
        this.courseGroup.add(rail);
      }
      if (!isShowcaseMenu) {
        for (const side of [-1, 1] as const) {
          const lamp = createSidewalkLamp(color);
          lamp.position.set(side * (TRACK_WIDTH * 0.5 + 0.68), -0.18, z - segLen * 0.5);
          lamp.rotation.y = side < 0 ? Math.PI : 0;
          this.courseGroup.add(lamp);
        }
      }
      const pillar = createTrackPillar();
      pillar.position.set(0, 0, z - segLen * 0.5);
      this.courseGroup.add(pillar);
    }

    // Festive Pennant Arches spanning across the track
    if (!isShowcaseMenu) {
      for (let az = -18; az > -cfg.length + 14; az -= 42) {
        const arch = createFestiveArch();
        arch.position.set(0, 0, az);
        this.courseGroup.add(arch);
      }
    }

    // Lush Lower Ground Plane & Background Restaurants / Rooftop Mascots
    const grassGeo = new THREE.PlaneGeometry(170, totalLen + 110);
    const grass = new THREE.Mesh(grassGeo, this.palette.grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -1.85, -cfg.length * 0.5);
    grass.receiveShadow = true;
    this.courseGroup.add(grass);

    // Rolling horizon hills framing the world edges
    const hills = createHorizonHills(cfg.length);
    this.courseGroup.add(hills);

    const wallColors = [0xffe4e6, 0xfef3c7, 0xdbeafe, 0xdcfce7, 0xf3e8ff];
    const awningColors = ['#ef4444', '#f97316', '#0ea5e9', '#10b981', '#a855f7'];
    let envIdx = 0;
    for (let z = 0; z > -cfg.length - 10; z -= 18) {
      for (const side of [-1, 1]) {
        const xBase = side * (9.8 + rng() * 2.4);
        if (envIdx % 2 === 0) {
          const b = createRestaurantBuilding(
            wallColors[envIdx % wallColors.length],
            awningColors[envIdx % awningColors.length],
            anisotropy,
            4.8 + rng() * 1.4,
            4.6 + rng() * 2.8,
            4.8,
            envIdx,
          );
          b.position.set(xBase, -1.85, z - rng() * 5);
          b.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          const sign = b.getObjectByName('roofSign');
          if (sign) this.animatedProps.push(sign);
          this.courseGroup.add(b);
        } else {
          const tree = createStylizedTree(0.95 + rng() * 0.55);
          tree.position.set(side * (7.4 + rng() * 2.4), -1.85, z - rng() * 4);
          this.courseGroup.add(tree);

          if (envIdx % 3 === 0) {
            const prop = createFoodDecorProp(envIdx);
            prop.position.set(side * 10.6, 2.4 + rng() * 1.8, z - 4);
            prop.rotation.y = side * 0.4;
            this.animatedProps.push(prop);
            this.courseGroup.add(prop);
          }
        }
        envIdx++;
      }
    }

    // Floating 3D Sky Clouds
    for (let i = 0; i < 16; i++) {
      const cloud = createCloudCluster();
      cloud.position.set(
        (rng() - 0.5) * 90,
        14 + rng() * 11,
        -i * (cfg.length / 14) + 10,
      );
      cloud.scale.setScalar(0.9 + rng() * 0.9);
      this.clouds.push(cloud);
      this.courseGroup.add(cloud);
    }

    // Finish Station + Expressive Cartoon Customer customized per level
    const finish = createFinishStation(
      this.palette,
      anisotropy,
      isShowcaseMenu ? undefined : cfg.customer,
    );
    finish.group.position.set(0, 0, -cfg.length);
    finish.group.traverse((obj) => {
      if (obj.name === 'balloon') this.animatedProps.push(obj);
    });
    this.customerGroup = finish.customerGroup;
    this.customerHeadMat = finish.customerHeadMat;
    this.customerBaseSkinHex = isShowcaseMenu ? 0xfdba74 : cfg.customer.skinColor;
    this.courseGroup.add(finish.group);

    if (isShowcaseMenu) {
      // Populate an appetizing gourmet preview sandwich on the Main Menu platter!
      const previewLayers: IngredientType[] = [
        'lettuce',
        'patty',
        'cheese',
        'tomato',
        'bacon',
        'pickle',
        'egg',
      ];
      for (const layerType of previewLayers) {
        this.addIngredientToStack(layerType, true);
      }
      return;
    }

    // Populate Gameplay Course: Gates, Collectibles, Obstacles, Boost Pads
    const gateZPositions: number[] = [];
    if (cfg.hasGates && cfg.gateCount > 0) {
      const gateStep = (cfg.length - 40) / cfg.gateCount;
      for (let i = 0; i < cfg.gateCount; i++) {
        const gz = -(28 + i * gateStep + gateStep * 0.35);
        gateZPositions.push(gz);
        const [leftOpt, rightOpt] = this.buildGatePair(cfg, rng);
        const gateMesh = createChoiceGate(leftOpt, rightOpt, anisotropy);
        gateMesh.position.set(0, 0, gz);
        this.courseGroup.add(gateMesh);
        this.gates.push({
          z: gz,
          left: leftOpt,
          right: rightOpt,
          mesh: gateMesh,
          triggered: false,
        });
      }
    }

    this.populateTrackLayout(cfg, gateZPositions, rng);
  }

  private populateTrackLayout(
    cfg: LevelConfig,
    gateZPositions: number[],
    rng: () => number,
  ): void {
    let itemId = 1;
    const nearGap = (z: number, x: number): boolean =>
      this.gaps.some(
        (gp) =>
          z <= gp.zStart + 2.1 &&
          z >= gp.zEnd - 2.1 &&
          x >= gp.xMin - 0.5 &&
          x <= gp.xMax + 0.5,
      );
    const nearGate = (z: number): boolean =>
      gateZPositions.some((gz) => Math.abs(z - gz) < 4.2);

    const spawnIngredient = (lane: number, z: number, type: IngredientType) => {
      const x = LANE_CENTERS[lane];
      if (nearGap(z, x) || nearGate(z)) return;
      const isBad = INGREDIENT_CATALOG[type].category === 'bad';
      const mesh = createCollectibleProp(type, this.palette, isBad);
      mesh.position.set(x, 0, z);
      this.courseGroup.add(mesh);
      this.collectibles.push({
        id: itemId++,
        type,
        x,
        z,
        mesh,
        collected: false,
        phase: rng() * Math.PI * 2,
      });
    };

    const spawnBoostPad = (lane: number, z: number): boolean => {
      const x = LANE_CENTERS[lane];
      if (nearGap(z, x) || nearGate(z)) return false;
      const pad = createBoostPad(this.palette);
      pad.position.set(x, 0.032, z);
      this.courseGroup.add(pad);
      this.boostPads.push({ x, z, mesh: pad, triggered: false });
      return true;
    };

    const laneHasObstacleNear = (lane: number, z: number, zRadius = 2.4): boolean => {
      const lx = LANE_CENTERS[lane];
      return this.obstacles.some(
        (o) => Math.abs(o.z - z) < zRadius && Math.abs(o.baseX - lx) < 0.95,
      );
    };

    const spawnObstacle = (
      lane: number,
      z: number,
      obsType: Exclude<ObstacleType, 'gap'>,
      staticOverride = false,
    ): boolean => {
      const x = LANE_CENTERS[lane];
      if (nearGap(z, x) || nearGate(z)) return false;

      // Solvability Safety Guarantee: ensure at least 1 safe lane remains open at this Z band
      let freeAfterSpawn = 0;
      for (let l = 0; l < 3; l++) {
        if (l === lane) continue;
        if (!nearGap(z, LANE_CENTERS[l]) && !laneHasObstacleNear(l, z, 2.3)) {
          freeAfterSpawn++;
        }
      }
      if (freeAfterSpawn < 1) return false;

      const obsMesh = createObstacleModel(obsType, this.palette);
      obsMesh.position.set(x, 0, z);
      this.courseGroup.add(obsMesh);
      const moving =
        !staticOverride &&
        (obsType === 'barrier' || obsType === 'blade' || obsType === 'knife');
      this.obstacles.push({
        id: itemId++,
        type: obsType,
        x,
        baseX: x,
        z,
        width: obsType === 'spinner' ? 1.55 : 1.35,
        mesh: obsMesh,
        hit: false,
        moveAmp: moving ? (obsType === 'barrier' ? 1.5 : 0.9) : 0,
        moveSpeed: 1.5 + rng() * 1.35,
        phase: rng() * Math.PI * 2,
      });
      return true;
    };

    const pickObstacle = (
      preferred?: Exclude<ObstacleType, 'gap'>[],
    ): Exclude<ObstacleType, 'gap'> | null => {
      const nonGap = cfg.obstaclePool.filter(
        (o): o is Exclude<ObstacleType, 'gap'> => o !== 'gap',
      );
      if (nonGap.length === 0) return null;
      if (preferred) {
        const match = preferred.filter((p) => nonGap.includes(p));
        if (match.length > 0) return match[Math.floor(rng() * match.length)];
      }
      return nonGap[Math.floor(rng() * nonGap.length)];
    };

    // Place helpful speed boost pads right before selected gaps in gap-heavy courses
    if (cfg.level >= 2) {
      this.gaps.forEach((gp, idx) => {
        if (cfg.layoutPattern === 'gap_gauntlet' || idx % 2 === 0) {
          const laneIdx = LANE_CENTERS.findIndex((lx) => Math.abs(lx - (gp.xMin + gp.xMax) * 0.5) < 0.6);
          if (laneIdx >= 0) {
            spawnBoostPad(laneIdx, gp.zStart + 5.2);
          }
        }
      });
    }

    const pattern = cfg.layoutPattern;
    const step =
      pattern === 'zigzag_combo' || pattern === 'gate_bonanza'
        ? 3.7
        : pattern === 'crusher_press' || pattern === 'chef_finale'
          ? 4.0
          : 4.2;

    let row = 0;
    const weaveSeq = [0, 1, 2, 1];
    const zigzagSeq = [0, 0, 1, 2, 2, 1];

    for (let z = -12; z > -cfg.length + 10; z -= step, row++) {
      if (nearGate(z)) continue;

      if (pattern === 'classic_weave') {
        // Gentle flowing ribbons across lanes with occasional single obstacles
        const lane = weaveSeq[row % weaveSeq.length];
        if (row > 2 && row % 5 === 0 && rng() < cfg.obstacleRate * 2.4) {
          const obs = pickObstacle();
          const obsLane = (lane + 1 + Math.floor(rng() * 2)) % 3;
          if (obs) spawnObstacle(obsLane, z, obs);
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true));
        } else {
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate));
          if (row % 6 === 3 && cfg.level >= 2) {
            spawnBoostPad((lane + 2) % 3, z);
          }
        }
      } else if (pattern === 'double_choice') {
        // Twin parallel choices: tempting special/good lane vs rotten/bad or obstacle lane
        const goodLane = row % 4 < 2 ? 0 : 2;
        const altLane = goodLane === 0 ? 2 : 0;
        spawnIngredient(goodLane, z, this.pickCollectibleType(cfg, rng, true));
        if (row % 4 === 2 && rng() < cfg.obstacleRate * 2.2) {
          const obs = pickObstacle();
          if (obs) spawnObstacle(altLane, z, obs);
        } else {
          const forceGoodAlt = rng() > Math.max(0.35, cfg.badIngRate * 1.8);
          spawnIngredient(altLane, z, this.pickCollectibleType(cfg, rng, forceGoodAlt));
        }
        if (row % 7 === 4) {
          spawnBoostPad(1, z);
        }
      } else if (pattern === 'zigzag_combo') {
        // Fast slalom runs separated by sweeping hazards
        const lane = zigzagSeq[row % zigzagSeq.length];
        if (row % 6 === 5) {
          const obs = pickObstacle(['barrier', 'blade', 'knife', 'spinner']);
          const safeLane = lane;
          const hazardLane = (safeLane + (row % 2 === 0 ? 1 : 2)) % 3;
          if (obs) spawnObstacle(hazardLane, z, obs);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
        } else {
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true));
          if (rng() < cfg.badIngRate) {
            spawnIngredient((lane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false));
          }
          if (row % 9 === 2) spawnBoostPad((lane + 1) % 3, z);
        }
      } else if (pattern === 'gap_gauntlet') {
        // High-reward craving lines flanking jumps + hazard lanes
        const safeLane = (row % 3);
        if (row % 4 === 0 && rng() < cfg.obstacleRate * 2.1) {
          const obs = pickObstacle(['spinner', 'rotten', 'barrier', 'wall']);
          const hazardLane = (safeLane + 1) % 3;
          if (obs) spawnObstacle(hazardLane, z, obs);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
        } else {
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
          if (rng() < cfg.badIngRate + 0.18) {
            spawnIngredient((safeLane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false));
          }
        }
      } else if (pattern === 'blade_corridor') {
        // Two-lane obstacle gauntlets leaving 1 clean safe corridor filled with food
        const safeLane = [1, 0, 1, 2][Math.floor(row / 3) % 4];
        if (row % 3 === 1) {
          const otherLanes = [0, 1, 2].filter((l) => l !== safeLane);
          const obsA = pickObstacle(['blade', 'knife', 'spinner']);
          const obsB = pickObstacle(['rotten', 'wall', 'barrier', 'blade']);
          if (obsA) spawnObstacle(otherLanes[0], z, obsA, true);
          if (obsB && rng() < 0.72) spawnObstacle(otherLanes[1], z, obsB, true);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
        } else {
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
          if (rng() < cfg.badIngRate) {
            spawnIngredient((safeLane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false));
          }
          if (row % 5 === 0) {
            spawnBoostPad((safeLane + 1) % 3, z);
          }
        }
      } else if (pattern === 'gate_bonanza') {
        // Dense feeder lines between frequent multiplier gates
        const lane = row % 2 === 0 ? (row % 4 === 0 ? 0 : 2) : 1;
        spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true));
        if (row % 5 === 3) {
          const obs = pickObstacle();
          const obsLane = (lane + 1) % 3;
          if (obs) spawnObstacle(obsLane, z, obs);
        } else if (rng() < 0.45) {
          const sideLane = (lane + 2) % 3;
          spawnIngredient(sideLane, z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate));
        }
        if (row % 8 === 1) spawnBoostPad(1, z);
      } else if (pattern === 'crusher_press') {
        // Rhythmic overhead crushers + wall blockers with craving treasures right behind
        if (row % 4 === 2) {
          const safeLane = (row % 3);
          const obsLane = (safeLane + 1) % 3;
          const obs = pickObstacle(['crusher', 'wall']);
          if (obs) spawnObstacle(obsLane, z, obs, true);
          if (rng() < 0.65) {
            const obs2 = pickObstacle(['blade', 'spinner', 'crusher']);
            if (obs2) spawnObstacle((safeLane + 2) % 3, z, obs2, true);
          }
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
        } else {
          const lane = weaveSeq[row % weaveSeq.length];
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true));
          if (rng() < cfg.badIngRate) {
            spawnIngredient((lane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false));
          }
          if (row % 7 === 0) spawnBoostPad((lane + 1) % 3, z);
        }
      } else {
        // 'chef_finale': High-tempo grand mix of crushers, blades, boost lanes & rare loot
        const safeLane = [0, 1, 2, 1][row % 4];
        if (row % 3 === 2) {
          const others = [0, 1, 2].filter((l) => l !== safeLane);
          const obsA = pickObstacle(['crusher', 'blade', 'knife']);
          const obsB = pickObstacle(['spinner', 'wall', 'barrier', 'rotten']);
          if (obsA) spawnObstacle(others[0], z, obsA, true);
          if (obsB && rng() < 0.82) spawnObstacle(others[1], z, obsB, true);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
        } else {
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true));
          if (rng() < 0.48) {
            const altLane = (safeLane + 1) % 3;
            spawnIngredient(altLane, z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate));
          }
          if (row % 6 === 1) spawnBoostPad((safeLane + 2) % 3, z);
        }
      }
    }

    // Solvability Guarantee: ensure every mission requirement has ample safe, reachable pickups
    const missionReqs = cfg.missionRequirements ?? [];
    for (const req of missionReqs) {
      const targetSupply = Math.max(req.required * 3, req.required + 6);
      let existingReachable = this.collectibles.filter(
        (c) =>
          c.type === req.type &&
          !this.obstacles.some((o) => Math.abs(o.z - c.z) < 2.6 && Math.abs(o.baseX - c.x) < 1.1) &&
          !this.collectibles.some(
            (b) =>
              INGREDIENT_CATALOG[b.type].category === 'bad' &&
              Math.abs(b.x - c.x) < 0.8 &&
              Math.abs(b.z - c.z) < 4.4,
          ),
      ).length;

      if (existingReachable < targetSupply) {
        const zStart = -14;
        const zEnd = -cfg.length + 14;
        for (let z = zStart; z > zEnd && existingReachable < targetSupply; z -= 2.5) {
          if (nearGate(z)) continue;
          const laneOrder = [0, 1, 2].sort(() => rng() - 0.5);
          for (const lane of laneOrder) {
            const x = LANE_CENTERS[lane];
            if (nearGap(z, x)) continue;
            const obstacleBlocking = this.obstacles.some(
              (o) => Math.abs(o.z - z) < 2.6 && (o.moveAmp > 0 || Math.abs(o.baseX - x) < 1.1),
            );
            if (obstacleBlocking) continue;
            const itemOccupied = this.collectibles.some(
              (c) => Math.abs(c.z - z) < 2.2 && Math.abs(c.x - x) < 0.9,
            );
            if (itemOccupied) continue;
            spawnIngredient(lane, z, req.type);
            existingReachable++;
            break;
          }
        }
      }
    }
  }

  private pickCollectibleType(
    cfg: LevelConfig,
    rng: () => number,
    preferGood: boolean,
  ): IngredientType {
    if (!preferGood && cfg.badPool.length > 0) {
      return cfg.badPool[Math.floor(rng() * cfg.badPool.length)];
    }
    const missionReqs = cfg.missionRequirements ?? [];
    if (missionReqs.length > 0 && rng() < 0.44) {
      return missionReqs[Math.floor(rng() * missionReqs.length)].type;
    }
    if (cfg.specialPool.length > 0 && rng() < 0.16) {
      return cfg.specialPool[Math.floor(rng() * cfg.specialPool.length)];
    }
    if (cfg.customer.cravingIngredients.length > 0 && rng() < 0.25) {
      const craving = cfg.customer.cravingIngredients[
        Math.floor(rng() * cfg.customer.cravingIngredients.length)
      ];
      return craving;
    }
    return cfg.goodPool[Math.floor(rng() * cfg.goodPool.length)];
  }

  private buildGatePair(cfg: LevelConfig, rng: () => number): [GateOption, GateOption] {
    const candidates: GateOption[] = [
      {
        label: 'x2 CHEESE',
        subLabel: 'DOUBLE CHEESE!',
        kind: 'multiply_ingredient',
        ingredient: 'cheese',
        value: 2,
        accentColor: '#f59e0b',
        positive: true,
      },
      {
        label: '+5 TOMATO',
        subLabel: 'JUICY STACK',
        kind: 'add_ingredient',
        ingredient: 'tomato',
        value: 5,
        accentColor: '#ef4444',
        positive: true,
      },
      {
        label: '+4 MEAT',
        subLabel: 'EXTRA PATTIES',
        kind: 'add_ingredient',
        ingredient: 'patty',
        value: 4,
        accentColor: '#9a3412',
        positive: true,
      },
      {
        label: 'EXTRA BACON',
        subLabel: '+4 CRISPY STRIPS',
        kind: 'add_ingredient',
        ingredient: 'bacon',
        value: 4,
        accentColor: '#dc2626',
        positive: true,
      },
      {
        label: '+4 CHICKEN',
        subLabel: 'GRILLED FILLETS',
        kind: 'add_ingredient',
        ingredient: 'chicken',
        value: 4,
        accentColor: '#d97706',
        positive: true,
      },
      {
        label: 'FRESH VEGGIES',
        subLabel: 'LETTUCE + CUCUMBER',
        kind: 'add_combo',
        comboIngredients: ['lettuce', 'cucumber', 'pickle', 'onion'],
        value: 4,
        accentColor: '#16a34a',
        positive: true,
      },
      {
        label: 'x2 STACK',
        subLabel: 'TOWER BOOST!',
        kind: 'multiply_stack',
        value: 2,
        accentColor: '#0284c7',
        positive: true,
      },
    ];

    if (cfg.specialPool.includes('goldencheese')) {
      candidates.push({
        label: 'GOLD CHEESE',
        subLabel: '+2 ROYAL SLICES',
        kind: 'add_ingredient',
        ingredient: 'goldencheese',
        value: 2,
        accentColor: '#eab308',
        positive: true,
      });
    }
    if (cfg.specialPool.includes('truffle')) {
      candidates.push({
        label: 'TRUFFLE DROP',
        subLabel: '+2 RARE TRUFFLES',
        kind: 'add_ingredient',
        ingredient: 'truffle',
        value: 2,
        accentColor: '#a855f7',
        positive: true,
      });
    }
    if (cfg.specialPool.includes('chilli') || cfg.specialPool.includes('hotsauce')) {
      candidates.push({
        label: 'SPICY FIESTA',
        subLabel: 'CHILLI + HOT SAUCE',
        kind: 'add_combo',
        comboIngredients: ['chilli', 'hotsauce'],
        value: 3,
        accentColor: '#ef4444',
        positive: true,
      });
    }

    const idxA = Math.floor(rng() * candidates.length);
    let idxB = Math.floor(rng() * candidates.length);
    if (idxB === idxA) idxB = (idxA + 1) % candidates.length;

    return [candidates[idxA], candidates[idxB]];
  }

  private addIngredientToStack(type: IngredientType, instant = false, dropDelay = 0): void {
    const meta = INGREDIENT_CATALOG[type];
    const model = createIngredientModel(type, this.palette);
    const measuredHeight = (model.userData.stackHeight as number) || meta.thickness;

    // Slight organic rotation & horizontal variation so every layer looks hand-stacked
    const jitterRot = (Math.random() - 0.5) * 0.36;
    const jitterX = (Math.random() - 0.5) * 0.035;
    const jitterZ = (Math.random() - 0.5) * 0.035;
    model.rotation.y = jitterRot;

    const targetY = this.bottomBreadHeight + this.currentFillHeight;
    const dropOffset = instant ? 0 : 0.68;
    model.position.set(jitterX, targetY + dropOffset, jitterZ);
    model.scale.setScalar(instant ? 1 : 0.85);

    this.sandwichStackGroup.add(model);

    const layer: StackedLayer = {
      type,
      mesh: model,
      thickness: measuredHeight,
      jitterX,
      jitterZ,
      dropOffset,
      dropVel: instant ? 0 : -1.2,
      dropDelay,
      squashTimer: instant ? 1 : -1,
      swayX: 0,
      swayZ: 0,
      swayVelX: 0,
      swayVelZ: 0,
    };
    this.stackedItems.push(layer);

    this.currentFillHeight += measuredHeight;
    this.topBreadY = this.bottomBreadHeight + this.currentFillHeight;
    if (instant) {
      this.topBread.position.set(0, this.topBreadY, 0);
    } else {
      // Pop top bread slightly upward to welcome the incoming layer
      this.topBreadBounceVel = Math.max(this.topBreadBounceVel, 2.4);
    }

    if (!instant) {
      if (meta.category === 'good') this.goodCount += 1;
      else if (meta.category === 'special') {
        this.specialCount += 1;
        if (meta.spicy) this.spicyCount += 1;
      } else {
        this.badCount += 1;
      }
      this.missionCollectedCounts.set(
        type,
        (this.missionCollectedCounts.get(type) ?? 0) + 1,
      );
      this.score = Math.max(0, this.score + meta.points);
      this.qualityPercent = clamp(this.qualityPercent + meta.qualityDelta, 0, 100);
    }
  }

  private getMissionSnapshot(): MissionSnapshot {
    const reqs = this.levelConfig.missionRequirements ?? [];
    const targets: MissionTargetStatus[] = reqs.map((req) => {
      const meta = INGREDIENT_CATALOG[req.type];
      const collected = this.missionCollectedCounts.get(req.type) ?? 0;
      const remaining = Math.max(0, req.required - collected);
      return {
        type: req.type,
        name: meta.name,
        color: meta.color,
        required: req.required,
        collected,
        remaining,
        completed: remaining === 0,
      };
    });
    const allIngredientsCollected = targets.every((t) => t.completed);
    const reachFinishSafely = this.finishingActive || this.status === 'victory';
    const missionComplete =
      allIngredientsCollected && this.badCount === 0 && !this.fallingIntoGap;
    return {
      targets,
      avoidRotten: true,
      rottenCollected: this.badCount,
      reachFinishSafely,
      allIngredientsCollected,
      missionComplete,
    };
  }

  private removeTopIngredients(count: number, originWorld?: THREE.Vector3): number {
    let removed = 0;
    for (let i = 0; i < count && this.stackedItems.length > 0; i++) {
      const layer = this.stackedItems.pop()!;
      const worldY = this.bottomBreadHeight + this.currentFillHeight;
      this.sandwichStackGroup.remove(layer.mesh);
      this.currentFillHeight = Math.max(0, this.currentFillHeight - layer.thickness);

      const meta = INGREDIENT_CATALOG[layer.type];
      const burstPos = originWorld ?? new THREE.Vector3(this.playerX, this.playerY + worldY, this.playerZ);
      this.spawnBurst(burstPos, new THREE.Color(meta.color).getHex(), 6, 3.4);

      layer.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      removed++;
    }
    this.topBreadY = this.bottomBreadHeight + this.currentFillHeight;
    return removed;
  }

  private spawnPickupRing(origin: THREE.Vector3, colorHex: number, maxScale = 1.7): void {
    if (this.graphicsQuality === 'low' && !this.isSoftwareGl) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.pickupRingGeo, mat);
    mesh.position.set(origin.x, 0.08, origin.z);
    mesh.scale.setScalar(0.55);
    this.scene.add(mesh);
    this.pickupRings.push({
      mesh,
      life: 0,
      maxLife: 0.36,
      maxScale,
    });
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: number, count: number, upwardBias = 4.2): void {
    const scaledCount = Math.max(2, Math.round(count * this.getParticleScale()));
    let mat = this.particleMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMats.set(colorHex, mat);
      this.sharedMaterials.add(mat);
    }
    for (let i = 0; i < scaledCount; i++) {
      const mesh = new THREE.Mesh(
        i % 2 === 0 ? this.particleBoxGeo : this.particleSphereGeo,
        mat,
      );
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 4.5;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          upwardBias + Math.random() * 3.8,
          Math.sin(angle) * speed,
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: 14,
      });
    }
  }

  private showBanner(text: string, tone: FloatingWord['tone'], ttl = 0.85): void {
    this.banner = { text, tone, ttl };
  }

  private applyGateOption(opt: GateOption): void {
    this.sound.playGate(opt.positive);
    const maxLayers = 90;
    if (opt.kind === 'add_ingredient' && opt.ingredient) {
      const cap = Math.min(opt.value, maxLayers - this.stackedItems.length);
      for (let i = 0; i < cap; i++) {
        this.addIngredientToStack(opt.ingredient, false, i * 0.045);
      }
      this.showBanner(`${opt.label}!`, 'gate');
    } else if (opt.kind === 'add_combo' && opt.comboIngredients) {
      for (let i = 0; i < opt.value && this.stackedItems.length < maxLayers; i++) {
        const t = opt.comboIngredients[i % opt.comboIngredients.length];
        this.addIngredientToStack(t, false, i * 0.045);
      }
      this.showBanner(`${opt.label}!`, 'gate');
    } else if (opt.kind === 'multiply_ingredient' && opt.ingredient) {
      const existing = this.stackedItems.filter((l) => l.type === opt.ingredient).length;
      const addCount = Math.max(2, Math.min(8, existing * (opt.value - 1)));
      for (let i = 0; i < addCount && this.stackedItems.length < maxLayers; i++) {
        this.addIngredientToStack(opt.ingredient, false, i * 0.045);
      }
      this.showBanner(`${opt.label}!`, 'gate');
    } else if (opt.kind === 'multiply_stack') {
      const copyCount = Math.min(10, this.stackedItems.length);
      const snapshot = this.stackedItems.slice(-copyCount).map((l) => l.type);
      snapshot.forEach((t, idx) => {
        if (this.stackedItems.length < maxLayers) {
          this.addIngredientToStack(t, false, idx * 0.04);
        }
      });
      this.showBanner(`${opt.label}!`, 'special');
    }
    this.spawnBurst(
      new THREE.Vector3(this.playerX, this.playerY + this.topBreadY + 0.3, this.playerZ),
      new THREE.Color(opt.accentColor).getHex(),
      14,
    );
    this.emitHud();
  }

  private evaluateReaction(): CustomerReactionType {
    const cust = this.levelConfig.customer;
    let deliveredSpicy = 0;
    let deliveredBad = 0;
    let deliveredGoodOrSpecial = 0;
    let cravingMatches = 0;

    for (const item of this.stackedItems) {
      const meta = INGREDIENT_CATALOG[item.type];
      if (meta.spicy) deliveredSpicy += 1;
      if (meta.category === 'bad') deliveredBad += 1;
      else deliveredGoodOrSpecial += 1;
      if (cust.cravingIngredients.includes(item.type)) {
        cravingMatches += 1;
      }
    }

    if (deliveredBad >= 2 || (deliveredBad >= 1 && this.qualityPercent < 45)) return 'rotten';
    if (deliveredSpicy >= 2 && !cust.spicyTolerant) return 'spicy';
    if (deliveredGoodOrSpecial <= 4) return 'small';
    if (cravingMatches >= 3 && this.qualityPercent >= 70) return 'craving';
    if (deliveredGoodOrSpecial >= 18) return 'huge';
    return 'perfect';
  }

  private finalizeLevelVictory(): void {
    this.status = 'victory';
    this.sound.stopMusic();

    const cust = this.levelConfig.customer;
    const mission = this.getMissionSnapshot();
    const totalCollected = this.goodCount + this.specialCount + this.badCount;
    const totalObstacles = this.obstacles.length + this.gaps.length;
    const obstaclesAvoided = Math.max(0, totalObstacles - this.obstaclesHit);
    const completionTimeSec = Number(this.elapsedRunSec.toFixed(1));

    const missionBonus = mission.missionComplete ? 250 : 0;
    const bonus =
      this.deliveredStackCount * 25 + Math.round(this.qualityPercent * 3) + missionBonus;
    const finalScore = Math.max(0, this.score + bonus);
    this.score = finalScore;

    let stars: 1 | 2 | 3 = 1;
    if (
      this.qualityPercent >= 78 &&
      this.deliveredStackCount >= 8 &&
      this.obstaclesHit <= 1 &&
      mission.allIngredientsCollected
    ) {
      stars = 3;
    } else if (
      (this.qualityPercent >= 55 && this.deliveredStackCount >= 5) ||
      mission.allIngredientsCollected
    ) {
      stars = 2;
    }
    if (this.pendingReaction === 'rotten') stars = 1;

    const cravingCoinBonus = this.pendingReaction === 'craving' ? 20 : 0;
    const missionCoinBonus = mission.missionComplete ? 40 : 0;
    const coinsRewarded =
      stars * 25 +
      this.specialCount * 10 +
      Math.floor(finalScore / 50) +
      cravingCoinBonus +
      missionCoinBonus;

    const reactionCopy: Record<CustomerReactionType, { title: string; quote: string }> = {
      craving: {
        title: cust.cravingTitle,
        quote: cust.cravingQuote,
      },
      perfect: {
        title: 'DELICIOUS!',
        quote: cust.perfectQuote,
      },
      spicy: {
        title: 'TOO SPICY!!',
        quote: cust.spicyQuote,
      },
      rotten: {
        title: 'YUCK!! ROTTEN!',
        quote: cust.rottenQuote,
      },
      small: {
        title: 'STILL HUNGRY...',
        quote: cust.smallQuote,
      },
      huge: {
        title: 'MEGA FEAST!!',
        quote: cust.hugeQuote,
      },
    };

    const summary: LevelCompletionSummary = {
      score: finalScore,
      goodCount: this.goodCount,
      specialCount: this.specialCount,
      badCount: this.badCount,
      obstaclesHit: this.obstaclesHit,
      obstaclesAvoided,
      totalObstacles,
      totalIngredients: totalCollected,
      sandwichHeight: Number((this.deliveredHeight + 0.2).toFixed(1)),
      qualityPercent: Math.round(this.qualityPercent),
      completionTimeSec,
      stars,
      coinsRewarded,
      mode: this.mode,
      mission,
      customerName: cust.name,
      reactionType: this.pendingReaction,
      reactionTitle: reactionCopy[this.pendingReaction].title,
      reactionQuote: reactionCopy[this.pendingReaction].quote,
    };

    this.completionSummary = summary;

    // Save persistent progress (unlimited levels + mission history)
    const save = loadSaveData();
    save.totalCoins += coinsRewarded;
    if (finalScore > save.highestScore) {
      save.highestScore = finalScore;
    }
    if (this.level >= save.unlockedLevel) {
      save.unlockedLevel = this.level + 1;
    }
    const prev = save.completedLevels[this.level];
    save.completedLevels[this.level] = {
      stars: Math.max(prev?.stars ?? 0, stars),
      bestScore: Math.max(prev?.bestScore ?? 0, finalScore),
      bestTimeSec:
        prev?.bestTimeSec != null
          ? Math.min(prev.bestTimeSec, completionTimeSec)
          : completionTimeSec,
      missionCompleted: Boolean(prev?.missionCompleted || mission.missionComplete),
    };
    save.missionHistory = [
      {
        level: this.level,
        levelTitle: this.levelConfig.title,
        mode: this.mode,
        missionComplete: mission.missionComplete,
        score: finalScore,
        qualityPercent: Math.round(this.qualityPercent),
        stars,
        coinsRewarded,
        completionTimeSec,
        timestamp: Date.now(),
      },
      ...save.missionHistory,
    ].slice(0, 50);
    writeSaveData(save);

    this.highScore = save.highestScore;
    this.totalCoins = save.totalCoins;
    this.emitHud();
  }

  private triggerGameOver(reason: string): void {
    this.status = 'gameover';
    this.failReason = reason;
    this.sound.stopMusic();
    this.sound.playGameOver();

    const save = loadSaveData();
    if (this.score > save.highestScore) {
      save.highestScore = this.score;
      writeSaveData(save);
      this.highScore = save.highestScore;
    }
    this.emitHud();
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsedTime += dt;

    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private update(dt: number): void {
    // Animate clouds, boost pad chevrons, rooftop food signs, and finish balloons
    for (const c of this.clouds) {
      c.position.x += dt * 0.45;
      if (c.position.x > 52) c.position.x = -52;
    }
    this.palette.boostPadTex.offset.y = (this.palette.boostPadTex.offset.y - dt * 2.2) % 1;
    for (let i = 0; i < this.animatedProps.length; i++) {
      const prop = this.animatedProps[i];
      if (prop.name === 'balloon') {
        prop.position.y = 2.85 + Math.sin(this.elapsedTime * 2.4 + i) * 0.14;
      } else {
        prop.rotation.y += dt * 0.9;
      }
    }

    if (this.status === 'menu') {
      // Smooth gourmet menu showcase orbit framing the sandwich on its wooden platter
      this.sandwichStackGroup.rotation.y += dt * 0.8;
      this.menuPlatter.rotation.y += dt * 0.8;
      _tmpCamPos.set(
        Math.sin(this.elapsedTime * 0.42) * 1.45,
        2.35 + Math.sin(this.elapsedTime * 0.7) * 0.12,
        4.15,
      );
      _tmpCamLook.set(0, 0.88, 0);
      this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-6 * dt));
      this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov = damp(this.camera.fov, 49, 8, dt);
      this.camera.updateProjectionMatrix();
      this.dirLight.position.set(8, 18, 12);
      this.dirLight.target.position.set(0, 0.5, 0);
      this.dirLight.target.updateMatrixWorld();
      return;
    }

    if (this.status === 'paused') {
      return;
    }

    this.updateParticles(dt);
    this.updateStackVisuals(dt);

    if (this.banner) {
      this.banner.ttl -= dt;
      if (this.banner.ttl <= 0) this.banner = null;
    }

    if (this.status === 'gameover') {
      if (this.fallingIntoGap) {
        this.fallTimer += dt;
        this.playerY -= 16 * dt;
        this.playerRoot.position.y = this.playerY;
        this.playerRoot.rotation.x += dt * 4.5;
        this.playerRoot.rotation.z += dt * 3.0;
      }
      return;
    }

    if (this.status === 'victory') {
      this.animateCustomerReaction(dt, this.elapsedTime);
      const finishZ = -this.totalDistance;
      _tmpCamPos.set(
        1.65 + Math.sin(this.elapsedTime * 0.65) * 0.45,
        4.35,
        finishZ - 1.15,
      );
      _tmpCamLook.set(0, 3.6, finishZ - 5.95);
      this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-3.5 * dt));
      this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-3.5 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    // Active Gameplay ('playing')
    if (this.finishingActive) {
      this.updateFinishSequence(dt);
      return;
    }

    this.elapsedRunSec += dt;
    if (this.missionIntroRemaining > 0) {
      this.missionIntroRemaining = Math.max(0, this.missionIntroRemaining - dt);
    }

    // Forward speed estimate for AI lookahead
    const speedMult = this.boostTimer > 0 ? 1.48 : this.hitStumbleTimer > 0 ? 0.65 : 1.0;
    const forwardSpeed = this.baseSpeed * speedMult;

    if (this.mode === 'auto') {
      this.aiCommitTimer = Math.max(0, this.aiCommitTimer - dt);
      const missionSnap = this.getMissionSnapshot();
      const decision = computeAiDecision({
        playerX: this.playerX,
        playerY: this.playerY,
        playerZ: this.playerZ,
        forwardSpeed,
        elapsedTime: this.elapsedTime,
        spicyTolerant: Boolean(this.levelConfig.customer.spicyTolerant),
        mission: missionSnap,
        stackedTypes: this.stackedItems.map((l) => l.type),
        collectibles: this.collectibles,
        obstacles: this.obstacles,
        gaps: this.gaps,
        gates: this.gates,
        boostPads: this.boostPads,
        committedLane: this.aiCommittedLane,
        commitTimer: this.aiCommitTimer,
      });
      this.targetX = clamp(decision.targetX, -PLAYER_MAX_X, PLAYER_MAX_X);
      this.aiCommittedLane = decision.chosenLane;
      this.aiCommitTimer = decision.nextCommitTimer;
      this.aiActionLabel = decision.actionLabel;
      if (decision.shouldJump) {
        this.tryJump();
      }
    } else {
      // Manual keyboard movement
      const moveSpeed = 10.5;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
        this.targetX = clamp(this.targetX - moveSpeed * dt, -PLAYER_MAX_X, PLAYER_MAX_X);
      }
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
        this.targetX = clamp(this.targetX + moveSpeed * dt, -PLAYER_MAX_X, PLAYER_MAX_X);
      }
    }

    this.prevPlayerX = this.playerX;
    this.playerX = damp(this.playerX, this.targetX, 16, dt);
    this.playerVelX = dt > 0.0001 ? (this.playerX - this.prevPlayerX) / dt : 0;

    // Jump physics + subtle landing impact compression
    if (this.playerY > 0 || this.playerVelY > 0) {
      this.wasAirborne = true;
      this.playerY += this.playerVelY * dt;
      this.playerVelY -= 26 * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVelY = 0;
        if (this.wasAirborne) {
          this.wasAirborne = false;
          this.stackSquashVel = -1.1;
          this.camLandDip = 0.22;
        }
      }
    }
    this.camLandDip = damp(this.camLandDip, 0, 12, dt);

    // Forward movement
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hitStumbleTimer > 0) this.hitStumbleTimer -= dt;

    this.playerZ -= forwardSpeed * dt;
    this.speedTrailGroup.visible = this.boostTimer > 0;

    // Slight bank & running bob
    const bank = clamp((this.playerX - this.targetX) * 0.14, -0.22, 0.22);
    const bob = this.playerY <= 0.02 ? Math.abs(Math.sin(this.elapsedTime * 11)) * 0.06 : 0;
    this.playerRoot.position.set(this.playerX, this.playerY + bob, this.playerZ);
    this.sandwichStackGroup.rotation.z = damp(this.sandwichStackGroup.rotation.z, bank, 12, dt);

    // Invulnerability flicker
    this.sandwichStackGroup.visible =
      this.invulnTimer <= 0 || Math.floor(this.elapsedTime * 18) % 2 === 0;

    // Shadow tracking
    const shadowScale = clamp(1 - this.playerY * 0.14, 0.45, 1.0);
    this.playerShadow.scale.setScalar(shadowScale);
    this.playerShadow.position.y = -this.playerY - bob + 0.03;

    // Animate collectibles & check pickup
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const spin = c.mesh.getObjectByName('spinModel');
      if (spin) {
        spin.rotation.y += dt * 2.4;
        spin.position.y = 0.3 + Math.sin(this.elapsedTime * 3.5 + c.phase) * 0.08;
        const stink = spin.getObjectByName('stinkGroup');
        if (stink) {
          stink.rotation.y -= dt * 3.6;
          stink.position.y = Math.sin(this.elapsedTime * 5 + c.phase) * 0.04;
        }
      }
      const halo = c.mesh.getObjectByName('haloRing');
      if (halo) {
        const s = 1 + Math.sin(this.elapsedTime * 4.5 + c.phase) * 0.09;
        halo.scale.setScalar(s);
      }

      if (Math.abs(this.playerZ - c.z) < 0.85 && Math.abs(this.playerX - c.x) < 1.02 && this.playerY < 1.4) {
        c.collected = true;
        c.mesh.visible = false;
        const meta = INGREDIENT_CATALOG[c.type];
        const prevMissionTarget = this.getMissionSnapshot().targets.find((t) => t.type === c.type);
        this.addIngredientToStack(c.type);
        this.sound.playCollect(this.stackedItems.length, c.type);

        _tmpBurstPos.set(c.x, 0.45, c.z);
        if (meta.category === 'bad') {
          this.showBanner(`${meta.name}!`, 'bad', 0.85);
          this.spawnBurst(_tmpBurstPos, 0x84cc16, 10);
          this.spawnPickupRing(_tmpBurstPos, 0x84cc16, 1.5);
        } else if (
          prevMissionTarget &&
          !prevMissionTarget.completed &&
          prevMissionTarget.remaining === 1
        ) {
          this.showBanner(`${meta.name} Goal Done!`, 'special', 0.95);
          this.spawnBurst(_tmpBurstPos, 0xfde047, 14);
          this.spawnPickupRing(_tmpBurstPos, 0xfde047, 2.25);
        } else if (meta.category === 'special') {
          this.showBanner(`+${meta.points} ${meta.name}!`, 'special', 0.85);
          this.spawnBurst(_tmpBurstPos, 0xfde047, 12);
          this.spawnPickupRing(_tmpBurstPos, 0xfde047, 2.0);
        } else {
          const itemColor = new THREE.Color(meta.color).getHex();
          this.showBanner(`+1 ${meta.name}`, 'good', 0.7);
          this.spawnBurst(_tmpBurstPos, itemColor, 8);
          this.spawnPickupRing(_tmpBurstPos, itemColor, 1.6);
        }
        this.emitHud();
      }
    }

    // Animate obstacles & check collisions
    for (const o of this.obstacles) {
      if (o.moveAmp > 0) {
        o.x = clamp(
          o.baseX + Math.sin(this.elapsedTime * o.moveSpeed + o.phase) * o.moveAmp,
          -PLAYER_MAX_X,
          PLAYER_MAX_X,
        );
        o.mesh.position.x = o.x;
      }

      const anim = o.mesh.getObjectByName('animatedPart');
      if (anim) {
        if (o.type === 'blade') {
          anim.rotation.z -= dt * 8.5;
        } else if (o.type === 'knife') {
          anim.rotation.z = Math.sin(this.elapsedTime * 3.4 + o.phase) * 0.72;
        } else if (o.type === 'spinner') {
          anim.rotation.y += dt * 4.2;
        } else if (o.type === 'crusher') {
          // Cycles cleanly between lowered (y ~ 0.6) and raised (y ~ 2.05)
          const cycle = (Math.sin(this.elapsedTime * 3.1 + o.phase) + 1) * 0.5;
          anim.position.y = 0.58 + cycle * 1.48;
        } else if (o.type === 'fire') {
          for (let fi = 0; fi < anim.children.length; fi++) {
            const fWrap = anim.children[fi];
            const wave = Math.sin(this.elapsedTime * 14 + o.phase + fi * 1.7);
            const wave2 = Math.cos(this.elapsedTime * 19 + fi * 2.3);
            fWrap.scale.set(0.9 + wave2 * 0.14, 0.82 + wave * 0.28, 0.9 - wave2 * 0.12);
            fWrap.rotation.z = wave2 * 0.12;
          }
        }
      }

      if (!o.hit && this.invulnTimer <= 0 && Math.abs(this.playerZ - o.z) < 0.75 && Math.abs(this.playerX - o.x) < o.width * 0.62) {
        // Jump clears low obstacles (rotten, barrier, blade, spinner)
        if (this.playerY > 1.15 && o.type !== 'wall' && o.type !== 'crusher') {
          continue;
        }
        // Crusher only hits when lowered
        if (o.type === 'crusher' && anim && anim.position.y > 1.38) {
          continue;
        }

        o.hit = true;
        this.obstaclesHit += 1;
        this.screenShake = 0.45;
        this.invulnTimer = 0.75;
        this.hitStumbleTimer = 0.4;

        if (o.type === 'rotten') {
          this.sound.playBadCollect();
          this.qualityPercent = clamp(this.qualityPercent - 20, 0, 100);
          this.score = Math.max(0, this.score - 30);
          this.showBanner('Rotten Slop! -20% Quality', 'bad');
          this.spawnBurst(new THREE.Vector3(this.playerX, 0.6, this.playerZ), 0x65a30d, 14);
        } else {
          this.sound.playHit();
          const cutAmount = o.type === 'crusher' || o.type === 'wall' ? 3 : 2;
          if (this.stackedItems.length === 0) {
            this.triggerGameOver(
              o.type === 'fire' ? 'Scorched by grill fire!' : `Smashed by a ${o.type}!`,
            );
            return;
          }
          const lost = this.removeTopIngredients(cutAmount);
          this.qualityPercent = clamp(this.qualityPercent - 10, 0, 100);
          this.showBanner(`-${lost} Ingredients!`, 'bad');
        }
      }
    }

    // Check Gaps (holes in track)
    for (const gp of this.gaps) {
      if (
        this.playerZ <= gp.zStart &&
        this.playerZ >= gp.zEnd &&
        this.playerX >= gp.xMin &&
        this.playerX <= gp.xMax &&
        this.playerY < 0.25
      ) {
        this.fallingIntoGap = true;
        this.playerShadow.visible = false;
        this.triggerGameOver('Fell into a track gap!');
        return;
      }
    }

    // Check Choice Gates
    for (const gt of this.gates) {
      if (!gt.triggered && this.playerZ <= gt.z) {
        gt.triggered = true;
        const chosen = this.playerX < 0 ? gt.left : gt.right;
        this.applyGateOption(chosen);
      }
    }

    // Check Boost Pads
    for (const bp of this.boostPads) {
      if (!bp.triggered && Math.abs(this.playerZ - bp.z) < 1.35 && Math.abs(this.playerX - bp.x) < 1.15 && this.playerY < 0.5) {
        bp.triggered = true;
        this.boostTimer = 1.8;
        this.sound.playBoost();
        this.showBanner('SPEED BOOST!', 'special');
      }
    }

    // Check Finish Line!
    if (this.playerZ <= -this.totalDistance) {
      this.finishingActive = true;
      this.finishPhase = 'approach';
      this.finishTimer = 0;
      this.finishBiteIndex = 0;
      this.playerVelX = 0;
      this.deliveredStackCount = this.stackedItems.length;
      this.deliveredHeight = this.topBreadY;
      this.sandwichStackGroup.visible = true;
      this.pendingReaction = this.evaluateReaction();
      this.sound.stopMusic();
    }

    // Animate Giant Hungry Man noticing, eye-tracking, blinking & opening mouth as sandwich nears!
    this.animateApproachingCustomer(dt);

    // Update Follow Camera: keeps sandwich in lower-middle view while showing plenty of track ahead
    this.runIntroTimer += dt;
    const stackCamLift = Math.min(this.currentFillHeight * 0.42, 2.4);
    const boostBack = this.boostTimer > 0 ? 0.68 : 0;
    _tmpCamPos.set(
      this.playerX * 0.52,
      4.55 + stackCamLift - this.camLandDip,
      this.playerZ + 7.45 + stackCamLift * 0.5 + boostBack,
    );
    _tmpCamLook.set(
      this.playerX * 0.3,
      1.6 + stackCamLift * 0.52 - this.camLandDip * 0.35,
      this.playerZ - 8.6,
    );

    const camFollowSpeed = this.runIntroTimer < 0.85 ? 5.2 : 10.5;
    this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-camFollowSpeed * dt));
    this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-camFollowSpeed * dt));

    const targetFov = this.boostTimer > 0 ? 60 : 52;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 1.6);
      const gentleShake = Math.min(0.24, this.screenShake * 0.42);
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * gentleShake,
        this.camPos.y + (Math.random() - 0.5) * gentleShake,
        this.camPos.z,
      );
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);

    // Subtle juicy bank roll when swerving across lanes
    this.camRoll = damp(this.camRoll, clamp(-this.playerVelX * 0.0035, -0.038, 0.038), 10, dt);
    this.camera.rotation.z += this.camRoll;

    this.dirLight.position.set(this.playerX + 12, 22, this.playerZ + 14);
    this.dirLight.target.position.set(this.playerX, 0, this.playerZ - 6);
    this.dirLight.target.updateMatrixWorld();

    this.rimLight.position.set(this.playerX - 12, 10, this.playerZ - 14);
    this.rimLight.target.position.set(this.playerX, 0, this.playerZ - 2);
    this.rimLight.target.updateMatrixWorld();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private animateApproachingCustomer(dt: number): void {
    if (!this.customerGroup) return;
    const head = this.customerGroup.getObjectByName('customerHead');
    const jawGroup = head?.getObjectByName('jawGroup');
    const leftGaze = head?.getObjectByName('leftGaze');
    const rightGaze = head?.getObjectByName('rightGaze');
    const leftUpperLid = head?.getObjectByName('leftUpperLid');
    const rightUpperLid = head?.getObjectByName('rightUpperLid');
    const leftLowerLid = head?.getObjectByName('leftLowerLid');
    const rightLowerLid = head?.getObjectByName('rightLowerLid');
    const leftBrow = head?.getObjectByName('leftBrow');
    const rightBrow = head?.getObjectByName('rightBrow');
    const leftArm = this.customerGroup.getObjectByName('leftArm');
    const thumbsArm = this.customerGroup.getObjectByName('thumbsUpArm');

    // Natural periodic eye blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt / 0.16;
      if (this.blinkProgress >= 1) {
        this.blinkProgress = 0;
        this.blinkTimer = 2.0 + Math.random() * 2.2;
      }
    }
    const blinkAmt = this.blinkProgress > 0 ? Math.sin(this.blinkProgress * Math.PI) : 0;
    const upperBlinkAngle = THREE.MathUtils.lerp(-Math.PI * 0.48, -Math.PI * 0.04, blinkAmt);
    const lowerBlinkAngle = THREE.MathUtils.lerp(Math.PI * 0.48, Math.PI * 0.08, blinkAmt);
    if (leftUpperLid) leftUpperLid.rotation.x = upperBlinkAngle;
    if (rightUpperLid) rightUpperLid.rotation.x = upperBlinkAngle;
    if (leftLowerLid) leftLowerLid.rotation.x = lowerBlinkAngle;
    if (rightLowerLid) rightLowerLid.rotation.x = lowerBlinkAngle;

    const distToFinish = Math.max(0, this.playerZ - -this.totalDistance);
    const excitement = clamp(1 - distToFinish / 65, 0, 1);

    // Subtle hungry bounce & anticipation
    this.customerGroup.position.y = Math.abs(Math.sin(this.elapsedTime * (2.6 + excitement * 2.5))) * (0.06 + excitement * 0.1);

    if (head) {
      const targetHeadYaw = clamp(this.playerX * 0.075, -0.24, 0.24) * excitement;
      head.rotation.y = damp(head.rotation.y, targetHeadYaw, 7, dt);
      head.rotation.x = damp(head.rotation.x, 0.04 + excitement * 0.06, 6, dt);
    }

    // Pupils track the approaching sandwich across lanes!
    const gazeYaw = clamp(this.playerX * 0.14, -0.35, 0.35) * (0.25 + excitement * 0.75);
    const gazePitch = 0.08 + (1 - excitement) * 0.12;
    if (leftGaze) {
      leftGaze.rotation.y = damp(leftGaze.rotation.y, gazeYaw, 10, dt);
      leftGaze.rotation.x = damp(leftGaze.rotation.x, gazePitch, 10, dt);
    }
    if (rightGaze) {
      rightGaze.rotation.y = damp(rightGaze.rotation.y, gazeYaw, 10, dt);
      rightGaze.rotation.x = damp(rightGaze.rotation.x, gazePitch, 10, dt);
    }

    // Eyebrows lift & arms wave eagerly as sandwich gets close
    const browY = 0.82 + excitement * 0.1 + Math.sin(this.elapsedTime * 5) * 0.02;
    if (leftBrow) leftBrow.position.y = browY;
    if (rightBrow) rightBrow.position.y = browY;

    if (jawGroup) {
      const closeGap = clamp(1 - distToFinish / 34, 0, 1);
      const eagerChomp = 0.12 + Math.abs(Math.sin(this.elapsedTime * 4.5)) * 0.1;
      const targetJaw = THREE.MathUtils.lerp(eagerChomp, 0.56, closeGap);
      jawGroup.rotation.x = damp(jawGroup.rotation.x, targetJaw, 8, dt);
    }

    if (leftArm && thumbsArm) {
      const wave = Math.sin(this.elapsedTime * 6.5) * 0.28 * excitement;
      leftArm.rotation.z = damp(leftArm.rotation.z, -0.35 - excitement * 0.55 + wave, 8, dt);
      thumbsArm.rotation.z = damp(thumbsArm.rotation.z, 0.35 + excitement * 0.55 - wave, 8, dt);
    }
  }

  private animateCustomerReaction(dt: number, tClock: number): void {
    if (!this.customerGroup) return;
    const head = this.customerGroup.getObjectByName('customerHead');
    const jawGroup = head?.getObjectByName('jawGroup');
    const tongue = jawGroup?.getObjectByName('tongue');
    const leftEye = head?.getObjectByName('leftEye');
    const rightEye = head?.getObjectByName('rightEye');
    const leftGaze = head?.getObjectByName('leftGaze');
    const rightGaze = head?.getObjectByName('rightGaze');
    const leftUpperLid = head?.getObjectByName('leftUpperLid');
    const rightUpperLid = head?.getObjectByName('rightUpperLid');
    const leftLowerLid = head?.getObjectByName('leftLowerLid');
    const rightLowerLid = head?.getObjectByName('rightLowerLid');
    const leftBrow = head?.getObjectByName('leftBrow');
    const rightBrow = head?.getObjectByName('rightBrow');
    const leftArm = this.customerGroup.getObjectByName('leftArm');
    const thumbsArm = this.customerGroup.getObjectByName('thumbsUpArm');
    const mouthAnchor = head?.getObjectByName('mouthAnchor');

    if (mouthAnchor) {
      mouthAnchor.getWorldPosition(_tmpMouthPos);
    } else {
      _tmpMouthPos.set(0, 3.96, -this.totalDistance - 4.96);
    }

    if (leftGaze) {
      leftGaze.rotation.set(0, 0, 0);
    }
    if (rightGaze) {
      rightGaze.rotation.set(0, 0, 0);
    }

    if (this.pendingReaction === 'spicy') {
      if (this.customerHeadMat) this.customerHeadMat.color.setHex(0xef4444);
      if (leftEye) leftEye.scale.setScalar(1.38);
      if (rightEye) rightEye.scale.setScalar(1.38);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.62;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.62;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.56;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.56;
      if (leftBrow) {
        leftBrow.position.y = 0.88;
        leftBrow.rotation.z = Math.PI / 2 - 0.34;
      }
      if (rightBrow) {
        rightBrow.position.y = 0.88;
        rightBrow.rotation.z = Math.PI / 2 + 0.34;
      }
      if (jawGroup) jawGroup.rotation.x = 0.66 + Math.sin(tClock * 16) * 0.06;
      if (tongue) {
        tongue.position.z = 0.88;
        tongue.scale.set(1.16, 1.1, 1.3);
      }
      if (head) {
        head.rotation.y = Math.sin(tClock * 22) * 0.26;
        head.rotation.x = -0.06;
      }
      if (leftArm) leftArm.rotation.z = -1.7 + Math.sin(tClock * 20) * 0.55;
      if (thumbsArm) thumbsArm.rotation.z = 1.7 + Math.cos(tClock * 20) * 0.55;
      if (Math.random() < 0.35 * dt * 60) {
        this.spawnBurst(_tmpMouthPos, Math.random() < 0.5 ? 0xef4444 : 0xf97316, 2, 2.8);
      }
    } else if (this.pendingReaction === 'rotten') {
      if (this.customerHeadMat) this.customerHeadMat.color.setHex(0x84cc16);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.14;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.14;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.2;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.2;
      if (leftBrow) {
        leftBrow.position.y = 0.78;
        leftBrow.rotation.z = Math.PI / 2 - 0.35;
      }
      if (rightBrow) {
        rightBrow.position.y = 0.78;
        rightBrow.rotation.z = Math.PI / 2 + 0.35;
      }
      if (jawGroup) jawGroup.rotation.x = 0.34 + Math.sin(tClock * 9) * 0.08;
      if (tongue) {
        tongue.position.z = 0.82;
        tongue.scale.set(1.05, 1.0, 1.18);
      }
      if (head) head.rotation.z = Math.sin(tClock * 8) * 0.22;
      if (leftArm) leftArm.rotation.z = 0.75;
      if (thumbsArm) thumbsArm.rotation.z = 0.85 + Math.sin(tClock * 12) * 0.28;
      if (Math.random() < 0.22 * dt * 60) {
        this.spawnBurst(_tmpMouthPos, 0x65a30d, 2, 1.8);
      }
    } else if (this.pendingReaction === 'small') {
      if (this.customerHeadMat) this.customerHeadMat.color.setHex(this.customerBaseSkinHex);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.22;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.22;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.36;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.36;
      if (leftBrow) {
        leftBrow.position.y = 0.78;
        leftBrow.rotation.z = Math.PI / 2 + 0.28;
      }
      if (rightBrow) {
        rightBrow.position.y = 0.78;
        rightBrow.rotation.z = Math.PI / 2 - 0.28;
      }
      if (jawGroup) jawGroup.rotation.x = 0.08;
      if (head) head.rotation.x = 0.22 + Math.sin(tClock * 2.5) * 0.04;
      if (leftArm) leftArm.rotation.x = 0.22;
      if (thumbsArm) thumbsArm.rotation.x = 0.22;
    } else {
      // Perfect, Craving-Matched, or Huge delighted celebration!
      if (this.customerHeadMat) this.customerHeadMat.color.setHex(this.customerBaseSkinHex);
      const isBigCheer =
        this.pendingReaction === 'huge' || this.pendingReaction === 'craving';
      this.customerGroup.position.y =
        Math.abs(Math.sin(tClock * 7.5)) * (isBigCheer ? 0.34 : 0.22);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.44;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.44;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.32;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.32;
      if (leftBrow) {
        leftBrow.position.y = 0.92 + Math.sin(tClock * 8) * 0.03;
        leftBrow.rotation.z = Math.PI / 2 + 0.08;
      }
      if (rightBrow) {
        rightBrow.position.y = 0.92 + Math.sin(tClock * 8) * 0.03;
        rightBrow.rotation.z = Math.PI / 2 - 0.08;
      }
      if (head) {
        head.rotation.x = -0.06 + Math.sin(tClock * 7.5) * 0.06;
        head.rotation.y = Math.sin(tClock * 3.2) * 0.14;
      }
      if (jawGroup) jawGroup.rotation.x = (isBigCheer ? 0.46 : 0.34) + Math.sin(tClock * 10) * 0.05;
      if (thumbsArm) thumbsArm.rotation.z = 2.45 + Math.sin(tClock * 8) * 0.16;
      if (leftArm) {
        leftArm.rotation.z = isBigCheer ? -2.45 - Math.sin(tClock * 8) * 0.16 : -0.65;
      }
    }
  }

  private updateFinishSequence(dt: number): void {
    this.finishTimer += dt;
    const finishZ = -this.totalDistance;
    const plateZ = finishZ - 3.5;

    const head = this.customerGroup?.getObjectByName('customerHead');
    const jawGroup = head?.getObjectByName('jawGroup');
    const leftEye = head?.getObjectByName('leftEye');
    const rightEye = head?.getObjectByName('rightEye');
    const leftGaze = head?.getObjectByName('leftGaze');
    const rightGaze = head?.getObjectByName('rightGaze');
    const leftUpperLid = head?.getObjectByName('leftUpperLid');
    const rightUpperLid = head?.getObjectByName('rightUpperLid');
    const leftLowerLid = head?.getObjectByName('leftLowerLid');
    const rightLowerLid = head?.getObjectByName('rightLowerLid');
    const leftBrow = head?.getObjectByName('leftBrow');
    const rightBrow = head?.getObjectByName('rightBrow');
    const leftCheek = head?.getObjectByName('leftCheek');
    const rightCheek = head?.getObjectByName('rightCheek');
    const leftArm = this.customerGroup?.getObjectByName('leftArm');
    const thumbsArm = this.customerGroup?.getObjectByName('thumbsUpArm');
    const mouthAnchor = head?.getObjectByName('mouthAnchor');

    if (mouthAnchor) {
      mouthAnchor.getWorldPosition(_tmpMouthPos);
    } else {
      _tmpMouthPos.set(0, 3.96, finishZ - 4.96);
    }
    const mouthTarget = _tmpMouthPos;

    // Smooth cinematic camera moving closer to the Giant Hungry Man's face
    if (this.finishPhase === 'approach') {
      _tmpCamPos.set(2.35, 4.05, finishZ - 0.15);
      _tmpCamLook.set(0, 3.25, finishZ - 5.4);
    } else if (this.finishPhase === 'lift' || this.finishPhase === 'eat_bites') {
      _tmpCamPos.set(1.75, 4.35, finishZ - 1.55);
      _tmpCamLook.set(0, 3.85, finishZ - 5.35);
    } else if (this.finishPhase === 'chew') {
      _tmpCamPos.set(1.55, 4.42, finishZ - 1.45);
      _tmpCamLook.set(0, 4.05, finishZ - 5.65);
    } else {
      _tmpCamPos.set(1.9, 4.35, finishZ - 1.15);
      _tmpCamLook.set(0, 3.75, finishZ - 5.85);
    }

    this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-5.0 * dt));
    this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-5.0 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - 47) > 0.05) {
      this.camera.fov = damp(this.camera.fov, 47, 6, dt);
      this.camera.updateProjectionMatrix();
    }
    this.dirLight.position.set(10, 20, finishZ + 8);
    this.dirLight.target.position.set(0, 2.8, finishZ - 5.2);
    this.dirLight.target.updateMatrixWorld();

    if (this.finishPhase === 'approach') {
      // Slide sandwich onto the serving plate while giant man tracks it & opens mouth wide
      const t = clamp(this.finishTimer / 0.78, 0, 1);
      this.playerRoot.position.set(
        THREE.MathUtils.lerp(this.playerX, 0, t),
        THREE.MathUtils.lerp(this.playerY, 1.24, t) + Math.sin(t * Math.PI) * 0.45,
        THREE.MathUtils.lerp(this.playerZ, plateZ, t),
      );
      this.sandwichStackGroup.rotation.z = damp(this.sandwichStackGroup.rotation.z, 0, 10, dt);

      if (head) head.rotation.y = damp(head.rotation.y, 0, 8, dt);
      if (leftGaze) {
        leftGaze.rotation.y = damp(leftGaze.rotation.y, 0, 10, dt);
        leftGaze.rotation.x = THREE.MathUtils.lerp(0.14, 0.24, t);
      }
      if (rightGaze) {
        rightGaze.rotation.y = damp(rightGaze.rotation.y, 0, 10, dt);
        rightGaze.rotation.x = THREE.MathUtils.lerp(0.14, 0.24, t);
      }
      if (jawGroup) jawGroup.rotation.x = THREE.MathUtils.lerp(0.24, 0.64, t);
      if (leftBrow) leftBrow.position.y = 0.88 + t * 0.06;
      if (rightBrow) rightBrow.position.y = 0.88 + t * 0.06;
      if (leftArm) leftArm.rotation.x = -t * 0.75;
      if (thumbsArm) thumbsArm.rotation.x = -t * 0.75;

      if (t >= 1) {
        this.finishPhase = 'lift';
        this.finishTimer = 0;
      }
    } else if (this.finishPhase === 'lift') {
      // Lift complete sandwich from counter platter up into his wide-open giant mouth
      const t = clamp(this.finishTimer / 0.62, 0, 1);
      const stackLiftOffset = Math.min(this.topBreadY * 0.4, 0.85);
      this.playerRoot.position.set(
        0,
        THREE.MathUtils.lerp(1.24, mouthTarget.y - 0.28 - stackLiftOffset * 0.35, t),
        THREE.MathUtils.lerp(plateZ, mouthTarget.z + 0.36, t),
      );
      this.sandwichStackGroup.rotation.x = THREE.MathUtils.lerp(0, 0.28, t);
      this.sandwichStackGroup.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.82, t));

      if (leftGaze) leftGaze.rotation.x = THREE.MathUtils.lerp(0.24, 0.14, t);
      if (rightGaze) rightGaze.rotation.x = THREE.MathUtils.lerp(0.24, 0.14, t);
      if (jawGroup) jawGroup.rotation.x = 0.7;
      if (leftEye) leftEye.scale.setScalar(1.16);
      if (rightEye) rightEye.scale.setScalar(1.16);

      if (t >= 1) {
        this.finishPhase = 'eat_bites';
        this.finishTimer = 0;
        this.finishBiteIndex = 0;
      }
    } else if (this.finishPhase === 'eat_bites') {
      // Multi-bite consumption: 4 distinct chomps physically biting through real layers!
      const biteDuration = 0.36;
      const totalBites = 4;
      const biteIdx = Math.min(totalBites - 1, Math.floor(this.finishTimer / biteDuration));
      const localPhase = (this.finishTimer % biteDuration) / biteDuration;

      const jawOpen = Math.sin(localPhase * Math.PI);
      if (jawGroup) jawGroup.rotation.x = 0.08 + (1 - jawOpen) * 0.62;
      if (head) head.rotation.x = 0.1 - jawOpen * 0.14;

      if (biteIdx >= this.finishBiteIndex) {
        this.finishBiteIndex = biteIdx + 1;
        this.sound.playChomp();

        if (biteIdx < totalBites - 1) {
          const remaining = this.stackedItems.length;
          const consumeCount = Math.max(1, Math.ceil(remaining / (totalBites - biteIdx)));
          if (remaining > 0) {
            this.removeTopIngredients(consumeCount, mouthTarget);
          } else {
            this.spawnBurst(mouthTarget, 0xe2882b, 8, 2.2);
          }
        } else {
          if (this.stackedItems.length > 0) {
            this.removeTopIngredients(this.stackedItems.length, mouthTarget);
          }
          this.spawnBurst(mouthTarget, 0xf3b766, 12, 2.6);
          this.bottomBread.visible = false;
          this.topBread.visible = false;
          this.sandwichStackGroup.visible = false;
        }
      }

      const overallProgress = clamp(this.finishTimer / (biteDuration * totalBites), 0, 1);
      this.playerRoot.position.z = THREE.MathUtils.lerp(mouthTarget.z + 0.36, mouthTarget.z - 0.08, overallProgress);
      this.playerRoot.position.y = THREE.MathUtils.lerp(mouthTarget.y - 0.38, mouthTarget.y - 0.14, overallProgress);

      if (this.finishTimer >= biteDuration * totalBites) {
        this.finishPhase = 'chew';
        this.finishTimer = 0;
      }
    } else if (this.finishPhase === 'chew') {
      const t = clamp(this.finishTimer / 0.72, 0, 1);
      // Realistic rhythmic chewing (up-down + side-to-side + puffing rosy cheeks)
      if (jawGroup) {
        jawGroup.rotation.x = 0.06 + Math.abs(Math.sin(this.finishTimer * 18)) * 0.25;
        jawGroup.rotation.y = Math.sin(this.finishTimer * 9) * 0.09;
      }
      const puff = 1 + Math.abs(Math.sin(this.finishTimer * 18)) * 0.28;
      if (leftCheek) leftCheek.scale.set(1.22 * puff, 0.82 * puff, 0.62);
      if (rightCheek) rightCheek.scale.set(1.22 * puff, 0.82 * puff, 0.62);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.22;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.22;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.24;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.24;

      if (t >= 1) {
        if (jawGroup) jawGroup.rotation.y = 0;
        if (leftCheek) leftCheek.scale.set(1.22, 0.82, 0.52);
        if (rightCheek) rightCheek.scale.set(1.22, 0.82, 0.52);
        this.finishPhase = 'react';
        this.finishTimer = 0;
        this.sound.playReaction(this.pendingReaction);

        if (this.pendingReaction === 'spicy') {
          this.spawnBurst(mouthTarget, 0xef4444, 24, 3.2);
          this.spawnBurst(mouthTarget, 0xf97316, 16, 4.5);
        } else if (this.pendingReaction === 'rotten') {
          this.spawnBurst(mouthTarget, 0x84cc16, 20, 2.2);
        } else if (
          this.pendingReaction === 'perfect' ||
          this.pendingReaction === 'huge' ||
          this.pendingReaction === 'craving'
        ) {
          this.spawnBurst(mouthTarget, 0xfacc15, 22, 5.2);
          this.spawnBurst(mouthTarget, 0x38bdf8, 16, 5.0);
        }
      }
    } else if (this.finishPhase === 'react') {
      this.animateCustomerReaction(dt, this.finishTimer);

      if (this.finishTimer >= 1.55) {
        this.finishingActive = false;
        this.finalizeLevelVictory();
      }
    }
  }

  private updateStackVisuals(dt: number): void {
    // Spring compression of the stack when layers land
    const squashForce = -110 * this.stackSquash - 14 * this.stackSquashVel;
    this.stackSquashVel += squashForce * dt;
    this.stackSquash += this.stackSquashVel * dt;
    this.stackSquash = clamp(this.stackSquash, -0.14, 0.1);

    let runningY = this.bottomBreadHeight * (1 + this.stackSquash * 0.35);
    const totalCount = Math.max(1, this.stackedItems.length);
    const speedFactor = this.status === 'playing' && !this.finishingActive ? 1 : 0.2;

    for (let i = 0; i < this.stackedItems.length; i++) {
      const layer = this.stackedItems[i];
      if (layer.dropDelay > 0) {
        layer.dropDelay = Math.max(0, layer.dropDelay - dt);
      } else if (layer.dropOffset > 0) {
        layer.dropVel -= 22 * dt;
        layer.dropOffset += layer.dropVel * dt;
        if (layer.dropOffset <= 0) {
          layer.dropOffset = 0;
          layer.dropVel = 0;
          layer.squashTimer = 0;
          this.stackSquashVel = -0.75;
          if (!this.finishingActive) {
            this.sound.playStackThud();
          }
        }
      }

      // Squash-and-stretch spring on landing
      let squashY = 1 + this.stackSquash * 0.4;
      let squashXZ = 1;
      if (layer.squashTimer >= 0 && layer.squashTimer < 0.32) {
        layer.squashTimer += dt;
        const p = clamp(layer.squashTimer / 0.32, 0, 1);
        const dampOsc = Math.sin(p * Math.PI * 2.5) * (1 - p);
        squashY = clamp(1 - dampOsc * 0.26, 0.74, 1.18);
        squashXZ = 1 + (1 - squashY) * 0.45;
      }

      // Natural inertial tower wobble scaled by height in stack
      const heightRatio = (i + 1) / Math.max(4, totalCount);
      const swayStrength = Math.min(1.6, 0.35 + heightRatio * 1.15);
      const targetSwayX =
        -this.playerVelX * 0.0085 * swayStrength +
        Math.sin(this.elapsedTime * 5.2 - i * 0.45) * 0.012 * swayStrength * speedFactor;
      const targetSwayZ =
        Math.cos(this.elapsedTime * 4.4 - i * 0.35) * 0.01 * swayStrength * speedFactor;

      const fx = 68 * (targetSwayX - layer.swayX) - 9.5 * layer.swayVelX;
      const fz = 68 * (targetSwayZ - layer.swayZ) - 9.5 * layer.swayVelZ;
      layer.swayVelX += fx * dt;
      layer.swayVelZ += fz * dt;
      layer.swayX += layer.swayVelX * dt;
      layer.swayZ += layer.swayVelZ * dt;

      const scaleFactor = layer.dropOffset > 0 ? THREE.MathUtils.lerp(1, 0.85, clamp(layer.dropOffset / 0.68, 0, 1)) : 1;
      layer.mesh.scale.set(squashXZ * scaleFactor, squashY * scaleFactor, squashXZ * scaleFactor);
      layer.mesh.position.set(
        layer.jitterX + layer.swayX,
        runningY + layer.dropOffset,
        layer.jitterZ + layer.swayZ,
      );
      layer.mesh.rotation.z = -layer.swayX * 0.32;
      layer.mesh.rotation.x = layer.swayZ * 0.25;

      // Advance Y by exact scaled thickness so zero floating or clipping ever occurs
      runningY += layer.thickness * squashY * scaleFactor;
    }

    // Spring-bounce for top bread sitting flush on top of the stack
    const breadSpringForce = -130 * this.topBreadBounce - 12 * this.topBreadBounceVel;
    this.topBreadBounceVel += breadSpringForce * dt;
    this.topBreadBounce += this.topBreadBounceVel * dt;
    this.topBreadBounce = Math.max(0, this.topBreadBounce);

    const lastLayer = this.stackedItems[this.stackedItems.length - 1];
    const topSwayX = lastLayer ? lastLayer.swayX * 1.06 : 0;
    const topSwayZ = lastLayer ? lastLayer.swayZ * 1.06 : 0;
    this.topBreadY = runningY;
    this.topBread.position.set(topSwayX, runningY + this.topBreadBounce, topSwayZ);
    this.topBread.rotation.z = -topSwayX * 0.34;
    this.topBread.rotation.x = topSwayZ * 0.28;
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      const s = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, s));
    }

    for (let i = this.pickupRings.length - 1; i >= 0; i--) {
      const r = this.pickupRings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.pickupRings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(0.55, r.maxScale, p));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.78 * (1 - p);
    }
  }

  private emitHud(): void {
    const totalObstacles = this.obstacles.length + this.gaps.length;
    const obstaclesAvoided = Math.max(0, totalObstacles - this.obstaclesHit);
    this.onHudUpdate({
      status: this.status,
      mode: this.mode,
      graphicsQuality: this.graphicsQuality,
      level: this.level,
      levelTitle: this.levelConfig.title,
      customerName: this.levelConfig.customer.name,
      customerCraving: this.levelConfig.customer.cravingLabel,
      score: this.score,
      distance: Math.min(this.totalDistance, Math.max(0, Math.round(-this.playerZ))),
      totalDistance: this.totalDistance,
      stackCount: this.stackedItems.length,
      goodCount: this.goodCount,
      badCount: this.badCount,
      specialCount: this.specialCount,
      obstaclesAvoided,
      qualityPercent: Math.round(this.qualityPercent),
      elapsedRunSec: Number(this.elapsedRunSec.toFixed(1)),
      missionIntroRemaining: this.missionIntroRemaining,
      aiActionLabel: this.mode === 'auto' ? this.aiActionLabel : null,
      mission: this.getMissionSnapshot(),
      coins: this.totalCoins,
      highScore: this.highScore,
      eventBanner: this.banner ? this.banner.text : null,
      eventTone: this.banner ? this.banner.tone : 'good',
      failReason: this.failReason,
      completion: this.completionSummary,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.sound.stopMusic();
    this.unbindEvents();
    this.resizeObserver.disconnect();
    this.clearCourse();
    this.particleBoxGeo.dispose();
    this.particleSphereGeo.dispose();
    this.pickupRingGeo.dispose();
    this.particleMats.forEach((m) => m.dispose());
    this.particleMats.clear();
    this.palette.dispose();
    this.skyTex.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
