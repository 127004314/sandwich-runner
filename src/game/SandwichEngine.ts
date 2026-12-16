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
  createFinishStation,
  createIngredientModel,
  createMenuPlatter,
  createObstacleModel,
  createSideBarrierSegment,
  createTopBread,
  createTrackPillar,
} from './models';
import { computeAiDecision } from './aiController';
import { setIngredientIcon } from './iconCache';
import { getLevelConfig } from './levels';
import { loadSaveData, writeSaveData } from './save';
import { SoundManager } from './sound';
import { VoiceManager } from './voice';
import {
  CustomerReactionType,
  GameMode,
  GameStatus,
  GateOption,
  GraphicsQuality,
  HappinessRating,
  HudSnapshot,
  INGREDIENT_CATALOG,
  IngredientType,
  LevelCompletionSummary,
  LevelConfig,
  LiveCustomerMood,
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
  avoidedReacted?: boolean;
  warned?: boolean;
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

interface FlyingIngredientEntity {
  mesh: THREE.Group;
  startPos: THREE.Vector3;
  elapsed: number;
  duration: number;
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
const _tmpBubbleAnchorWorld = new THREE.Vector3();
const _tmpThoughtAnchorWorld = new THREE.Vector3();
const _tmpProjected = new THREE.Vector3();

export class SandwichEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private palette: MaterialPalette;
  private skyTex: THREE.CanvasTexture;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private sound: SoundManager;
  private voice = new VoiceManager();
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
  private musicEnabled = true;
  private sfxEnabled = true;
  private masterVolume = 0.85;
  private graphicsQuality: GraphicsQuality = 'high';
  private hugeSurprisedTriggered = false;
  private laneWhooshCooldown = 0;
  private obstacleWarningCooldown = 0;
  private manualMoveDir: -1 | 0 | 1 = 0;
  private lastManualLane = 1;
  private level = 1;
  private levelConfig: LevelConfig = getLevelConfig(1);
  private score = 0;
  private highScore = 0;
  private totalCoins = 0;
  private qualityPercent = 80;
  private happiness = 65;
  private goodCount = 0;
  private specialCount = 0;
  private badCount = 0;
  private wrongCount = 0;
  private spicyCount = 0;
  private obstaclesHit = 0;
  private elapsedRunSec = 0;
  private missionIntroRemaining = 0;
  private introActive = false;
  private introSpeakingNow = false;
  private midRunVoiceActive = false;
  private spokenWordIndex = 0;
  private speechBubbleText: string | null = null;
  private speechBubbleKey = 0;
  private mouthScreenPos: { xPct: number; yPct: number } | null = null;
  private thoughtScreenPos: { xPct: number; yPct: number } | null = null;
  private liveReactionText: string | null = null;
  private liveReactionMood: LiveCustomerMood = 'idle';
  private liveReactionTimer = 0;
  private activeRequestIndex = 0;
  private activeRequestKey = 0;
  private requestTransitionTimer = 0;
  private timeLimitRemaining: number | null = null;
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
  private topBreadDropOffset = 0;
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
  private flyingIngredients: FlyingIngredientEntity[] = [];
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
    this.mode = save.preferredMode === 'manual' ? 'manual' : 'auto';
    this.graphicsQuality = save.graphicsQuality ?? 'high';
    this.musicEnabled = save.musicEnabled ?? save.soundEnabled ?? true;
    this.sfxEnabled = save.sfxEnabled ?? save.soundEnabled ?? true;
    this.masterVolume = save.masterVolume ?? 0.85;
    this.sound.setMusicEnabled(this.musicEnabled);
    this.sound.setSfxEnabled(this.sfxEnabled);
    this.sound.setMasterVolume(this.masterVolume);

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
      this.palette.oceanMat,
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
      this.palette.spilledSauceMat,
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
    this.scene.fog = new THREE.Fog(initAtmo.fogHex, 190, 640);

    // Studio RoomEnvironment IBL reflections for glossy food clearcoats, chrome & golden cheese
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 820);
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

    // Pre-render 3D food icons from actual Three.js ingredient models for the thought cloud
    this.renderIngredientIcons3D();

    // Load menu showcase course + preview sandwich
    this.buildCourse(1, true);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.emitHud();

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private renderIngredientIcons3D(): void {
    try {
      const size = 128;
      const rt = new THREE.WebGLRenderTarget(size, size, {
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
      });
      const iconScene = new THREE.Scene();
      if (this.envRT) {
        iconScene.environment = this.envRT.texture;
        iconScene.environmentIntensity = 0.88;
      }
      const hemi = new THREE.HemisphereLight(0xffffff, 0xffedd5, 1.35);
      const key = new THREE.DirectionalLight(0xfffbeb, 2.25);
      key.position.set(2.4, 3.8, 3.2);
      const rim = new THREE.DirectionalLight(0xe0f2fe, 0.95);
      rim.position.set(-2.4, 1.8, -2.2);
      iconScene.add(hemi, key, rim);

      const iconCam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
      iconCam.position.set(0.32, 1.32, 1.82);
      iconCam.lookAt(0, 0.02, 0);
      iconCam.updateProjectionMatrix();

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rt.dispose();
        return;
      }
      const imgData = ctx.createImageData(size, size);
      const rawBuf = new Uint8Array(size * size * 4);
      const srgbLut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const lin = i / 255;
        const srgb = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
        srgbLut[i] = clamp(Math.round(srgb * 255), 0, 255);
      }

      const prevTarget = this.renderer.getRenderTarget();
      const prevClear = new THREE.Color();
      this.renderer.getClearColor(prevClear);
      const prevAlpha = this.renderer.getClearAlpha();

      const box = new THREE.Box3();
      const center = new THREE.Vector3();
      const boxSize = new THREE.Vector3();

      const types: IngredientType[] = [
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
        'chilli',
        'hotsauce',
        'goldencheese',
        'truffle',
      ];

      this.renderer.setRenderTarget(rt);
      this.renderer.setClearColor(0x000000, 0);

      for (const type of types) {
        const model = createIngredientModel(type, this.palette);
        box.setFromObject(model);
        box.getCenter(center);
        box.getSize(boxSize);
        const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z, 0.1);
        const scale = 1.06 / maxDim;
        model.position.set(-center.x, -center.y, -center.z);
        const holder = new THREE.Group();
        holder.scale.setScalar(scale);
        holder.add(model);

        iconScene.add(holder);
        this.renderer.clear(true, true, false);
        this.renderer.render(iconScene, iconCam);
        this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, rawBuf);

        const dst = imgData.data;
        for (let y = 0; y < size; y++) {
          const srcRow = (size - 1 - y) * size * 4;
          const dstRow = y * size * 4;
          for (let x = 0; x < size * 4; x += 4) {
            dst[dstRow + x] = srgbLut[rawBuf[srcRow + x]];
            dst[dstRow + x + 1] = srgbLut[rawBuf[srcRow + x + 1]];
            dst[dstRow + x + 2] = srgbLut[rawBuf[srcRow + x + 2]];
            dst[dstRow + x + 3] = rawBuf[srcRow + x + 3];
          }
        }
        ctx.putImageData(imgData, 0, 0);
        setIngredientIcon(type, canvas.toDataURL('image/png'));

        iconScene.remove(holder);
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
          }
        });
      }

      this.renderer.setRenderTarget(prevTarget);
      this.renderer.setClearColor(prevClear, prevAlpha);
      rt.dispose();
    } catch {
      // SVG fallback inside IngredientPicture handles any software readback error.
    }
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
    if (e.code === 'Escape') {
      if (this.status === 'playing') this.pauseGame();
      else if (this.status === 'paused') this.resumeGame();
      return;
    }
    if (
      this.mode === 'manual' &&
      this.status === 'playing' &&
      this.missionIntroRemaining <= 0 &&
      !this.finishingActive
    ) {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.sound.unlock();
        this.tryJump();
      } else if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyA' ||
        e.code === 'KeyD'
      ) {
        this.sound.unlock();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (
      this.mode === 'manual' &&
      this.status === 'playing' &&
      this.missionIntroRemaining <= 0 &&
      !this.finishingActive
    ) {
      this.pointerDown = true;
      this.lastPointerX = e.clientX;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (
      !this.pointerDown ||
      this.mode !== 'manual' ||
      this.status !== 'playing' ||
      this.missionIntroRemaining > 0 ||
      this.finishingActive
    ) {
      return;
    }
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    const w = Math.max(this.container.clientWidth, 320);
    const sensitivity = (TRACK_WIDTH * 1.15) / w;
    this.targetX = clamp(this.targetX + dx * sensitivity, -PLAYER_MAX_X, PLAYER_MAX_X);
  };

  private onPointerUp = () => {
    this.pointerDown = false;
  };

  private onTouchStart = (e: TouchEvent) => {
    this.sound.unlock();
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    this.touchStartX = t.clientX;
    this.touchStartY = t.clientY;
  };

  private onTouchMove = (e: TouchEvent) => {
    if (
      this.mode !== 'manual' ||
      this.status !== 'playing' ||
      this.missionIntroRemaining > 0 ||
      this.finishingActive ||
      e.touches.length === 0
    ) {
      return;
    }
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - this.touchStartX;
    const dy = t.clientY - this.touchStartY;
    this.touchStartX = t.clientX;

    if (dy < -42) {
      this.tryJump();
      this.touchStartY = t.clientY;
    }

    const w = Math.max(this.container.clientWidth, 320);
    const sensitivity = (TRACK_WIDTH * 1.25) / w;
    this.targetX = clamp(this.targetX + dx * sensitivity, -PLAYER_MAX_X, PLAYER_MAX_X);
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

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.sound.setMusicEnabled(enabled);
    const save = loadSaveData();
    save.musicEnabled = enabled;
    save.soundEnabled = this.musicEnabled || this.sfxEnabled;
    writeSaveData(save);
    if (enabled && this.status === 'playing') {
      this.sound.startMusic();
    }
    this.emitHud();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    this.sound.setSfxEnabled(enabled);
    const save = loadSaveData();
    save.sfxEnabled = enabled;
    save.soundEnabled = this.musicEnabled || this.sfxEnabled;
    writeSaveData(save);
    this.emitHud();
  }

  public setSoundEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.sfxEnabled = enabled;
    this.sound.setMusicEnabled(enabled);
    this.sound.setSfxEnabled(enabled);
    if (!enabled) {
      this.voice.stop();
    }
    const save = loadSaveData();
    save.musicEnabled = enabled;
    save.sfxEnabled = enabled;
    save.soundEnabled = enabled;
    writeSaveData(save);
    if (enabled && this.status === 'playing') {
      this.sound.startMusic();
    }
    this.emitHud();
  }

  public setMasterVolume(vol: number): void {
    const clamped = clamp(vol, 0, 1);
    this.masterVolume = clamped;
    this.sound.setMasterVolume(clamped);
    const save = loadSaveData();
    save.masterVolume = clamped;
    writeSaveData(save);
    this.emitHud();
  }

  public playClickSound(): void {
    this.sound.unlock();
    this.sound.playButton();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.keys.clear();
    this.pointerDown = false;
    this.manualMoveDir = 0;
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

  public setManualMoveInput(dir: -1 | 0 | 1): void {
    this.sound.unlock();
    this.manualMoveDir = dir;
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

  private getActiveRequestType(): IngredientType | null {
    const reqs = this.levelConfig.missionRequirements ?? [];
    if (this.activeRequestIndex >= reqs.length) return null;
    return reqs[this.activeRequestIndex]?.type ?? null;
  }

  private syncSequentialRequestState(dt = 0): boolean {
    const reqs = this.levelConfig.missionRequirements ?? [];
    if (reqs.length === 0 || this.activeRequestIndex >= reqs.length) {
      this.requestTransitionTimer = 0;
      return false;
    }

    const currentReq = reqs[this.activeRequestIndex];
    const collected = this.missionCollectedCounts.get(currentReq.type) ?? 0;

    if (collected >= currentReq.required) {
      if (this.requestTransitionTimer <= 0) {
        this.requestTransitionTimer = 0.42;
        return false;
      }
      this.requestTransitionTimer = Math.max(0, this.requestTransitionTimer - dt);
      if (this.requestTransitionTimer <= 0) {
        let nextIdx = this.activeRequestIndex + 1;
        while (nextIdx < reqs.length) {
          const nextReq = reqs[nextIdx];
          const nextCol = this.missionCollectedCounts.get(nextReq.type) ?? 0;
          if (nextCol < nextReq.required) break;
          nextIdx++;
        }
        this.activeRequestIndex = nextIdx;
        this.activeRequestKey += 1;
        return true;
      }
    } else {
      this.requestTransitionTimer = 0;
    }
    return false;
  }

  private updateMouthScreenPosition(): void {
    if (!this.customerGroup) {
      this.mouthScreenPos = null;
      this.thoughtScreenPos = null;
      return;
    }
    const head = this.customerGroup.getObjectByName('customerHead');
    this.camera.updateMatrixWorld();

    const bubbleAnchor =
      head?.getObjectByName('mouthBubbleAnchor') ?? head?.getObjectByName('mouthAnchor');
    if (bubbleAnchor) {
      bubbleAnchor.updateWorldMatrix(true, false);
      bubbleAnchor.getWorldPosition(_tmpBubbleAnchorWorld);
    } else {
      _tmpBubbleAnchorWorld.set(4.5, 5.0, -this.totalDistance - 5.5);
    }
    _tmpProjected.copy(_tmpBubbleAnchorWorld).project(this.camera);
    if (_tmpProjected.z > 1 || _tmpProjected.z < -1) {
      this.mouthScreenPos = null;
    } else {
      const xPct = Math.round((_tmpProjected.x * 0.5 + 0.5) * 1000) / 10;
      const yPct = Math.round((-_tmpProjected.y * 0.5 + 0.5) * 1000) / 10;
      this.mouthScreenPos = { xPct, yPct };
    }

    const thoughtAnchor = head?.getObjectByName('thoughtCloudAnchor');
    if (thoughtAnchor) {
      thoughtAnchor.updateWorldMatrix(true, false);
      thoughtAnchor.getWorldPosition(_tmpThoughtAnchorWorld);
      _tmpProjected.copy(_tmpThoughtAnchorWorld).project(this.camera);
      if (_tmpProjected.z > 1 || _tmpProjected.z < -1) {
        this.thoughtScreenPos = null;
      } else {
        const txPct = Math.round((_tmpProjected.x * 0.5 + 0.5) * 1000) / 10;
        const tyPct = Math.round((-_tmpProjected.y * 0.5 + 0.5) * 1000) / 10;
        this.thoughtScreenPos = { xPct: txPct, yPct: tyPct };
      }
    } else {
      this.thoughtScreenPos = null;
    }
  }

  public replayCustomerVoice(): void {
    // Voice disabled strictly: customer requests are visual thought clouds only.
  }

  public skipIntroDialogue(): void {
    this.voice.stop();
    this.introSpeakingNow = false;
    this.midRunVoiceActive = false;
    this.speechBubbleText = null;
    this.introActive = false;
    this.liveReactionMood = 'idle';
    this.liveReactionTimer = 0;
    this.liveReactionText = null;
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

  public startLevel(levelNum: number, modeOverride?: GameMode): void {
    this.sound.unlock();
    this.sound.playButton();
    this.sound.stopMusic();
    this.voice.stop();
    if (modeOverride) {
      this.mode = modeOverride;
      const save = loadSaveData();
      save.preferredMode = modeOverride;
      writeSaveData(save);
    }
    const validLevel = Math.max(1, Math.floor(levelNum));
    this.level = validLevel;
    this.status = 'playing';
    this.buildCourse(validLevel, false);
    this.introActive = false;
    this.introSpeakingNow = false;
    this.midRunVoiceActive = false;
    this.speechBubbleText = null;
    this.liveReactionText = null;
    this.liveReactionMood = 'idle';
    this.updateMouthScreenPosition();
    this.sound.setEnvironmentTheme(validLevel);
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
    this.manualMoveDir = 0;
    this.keys.clear();
    this.pointerDown = false;
    this.voice.stop();
    this.sound.stopMusic();
    this.sound.playButton();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.status !== 'paused') return;
    this.status = 'playing';
    this.introActive = false;
    this.sound.playButton();
    this.sound.startMusic();
    this.lastTime = performance.now();
    this.emitHud();
  }

  public stopGame(): void {
    this.returnToMenu();
  }

  public returnToMenu(): void {
    this.voice.stop();
    this.sound.stopMusic();
    this.sound.playButton();
    this.status = 'menu';
    this.introActive = false;
    this.manualMoveDir = 0;
    this.keys.clear();
    this.pointerDown = false;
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

    for (const f of this.flyingIngredients) {
      this.scene.remove(f.mesh);
      f.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    }
    this.flyingIngredients = [];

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
    this.happiness = 65;
    this.goodCount = 0;
    this.specialCount = 0;
    this.badCount = 0;
    this.wrongCount = 0;
    this.spicyCount = 0;
    this.obstaclesHit = 0;
    this.elapsedRunSec = 0;
    this.missionIntroRemaining = isShowcaseMenu ? 0 : 2.0;
    this.hugeSurprisedTriggered = false;
    this.laneWhooshCooldown = 0;
    this.obstacleWarningCooldown = 0;
    this.manualMoveDir = 0;
    this.lastManualLane = 1;
    this.introActive = false;
    this.introSpeakingNow = false;
    this.midRunVoiceActive = false;
    this.spokenWordIndex = 0;
    this.speechBubbleText = null;
    this.speechBubbleKey = 0;
    this.mouthScreenPos = null;
    this.thoughtScreenPos = null;
    this.liveReactionText = null;
    this.liveReactionMood = 'idle';
    this.liveReactionTimer = 0;
    this.activeRequestIndex = 0;
    this.activeRequestKey += 1;
    this.requestTransitionTimer = 0;
    this.timeLimitRemaining =
      !isShowcaseMenu && cfg.specialEvent?.type === 'speed_rush'
        ? (cfg.specialEvent.timeLimitSec ?? 25)
        : null;
    this.missionCollectedCounts.clear();
    this.aiCommittedLane = 1;
    this.aiCommitTimer = 0;
    this.aiActionLabel = isShowcaseMenu
      ? null
      : this.mode === 'auto'
        ? 'Checking order'
        : null;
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
    this.topBreadDropOffset = 0;
    this.stackSquash = 0;
    this.stackSquashVel = 0;
    this.bottomBread.visible = true;
    this.topBread.visible = isShowcaseMenu;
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

    if (!isShowcaseMenu) {
      this.camPos.set(0, 3.85, 8.6);
      this.camLook.set(0, 1.4, -15.0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    }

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

    // Clean Pink-and-White Side Curbs & Support Pillars over the Blue Ocean
    const railColors = [0xf472b6, 0xffffff, 0xf472b6, 0xf9a8d4];
    const segLen = 28;
    for (let z = 6; z > -cfg.length - 4; z -= segLen) {
      const color = railColors[Math.abs(Math.floor(z / segLen)) % railColors.length];
      for (const bx of [-TRACK_WIDTH * 0.5 - 0.12, TRACK_WIDTH * 0.5 + 0.12]) {
        const rail = createSideBarrierSegment(segLen, color);
        rail.position.set(bx, 0, z - segLen * 0.5);
        this.courseGroup.add(rail);
      }
      const pillar = createTrackPillar();
      pillar.position.set(0, 0, z - segLen * 0.5);
      this.courseGroup.add(pillar);
    }

    // Vast Blue Ocean Surrounding Both Sides of the Pink-and-Cream Runway
    const oceanGeo = new THREE.PlaneGeometry(900, totalLen + 650);
    const ocean = new THREE.Mesh(oceanGeo, this.palette.oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -1.45, -cfg.length * 0.5 - 120);
    ocean.receiveShadow = true;
    this.courseGroup.add(ocean);

    // Floating 3D Sky Clouds framing the left/right bright cyan sky (clear of center face)
    for (let i = 0; i < 16; i++) {
      const cloud = createCloudCluster();
      const side = i % 2 === 0 ? -1 : 1;
      cloud.position.set(
        side * (16 + rng() * 44),
        16 + rng() * 14,
        -i * (cfg.length / 14) + 10,
      );
      cloud.scale.setScalar(0.95 + rng() * 0.9);
      this.clouds.push(cloud);
      this.courseGroup.add(cloud);
    }

    // Finish Station + Giant Hungry Cartoon Man at Far End of Runway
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
    this.updateGiantCustomerHorizonScale(0);

    if (isShowcaseMenu) {
      // Showcase sandwich matching the clean cartoon reference sandwich (bottom bread + lettuce + tomato + top bread)
      const previewLayers: IngredientType[] = ['lettuce', 'tomato'];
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
        avoidedReacted: false,
        moveAmp: moving ? (obsType === 'barrier' ? 1.5 : 0.9) : 0,
        moveSpeed: 1.22 + rng() * 1.1,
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

    const reqCount = cfg.missionRequirements?.length ?? 0;
    const reqIdxForZ = (zPos: number): number | undefined => {
      if (reqCount <= 1) return reqCount === 1 ? 0 : undefined;
      const p = clamp(-zPos / Math.max(cfg.length, 1), 0, 0.99);
      return Math.min(reqCount - 1, Math.floor(p * reqCount));
    };

    for (let z = -12; z > -cfg.length + 10; z -= step, row++) {
      if (nearGate(z)) continue;
      const prefIdx: number | undefined = undefined;

      if (pattern === 'classic_weave') {
        // Gentle flowing ribbons across lanes with occasional single obstacles
        const lane = weaveSeq[row % weaveSeq.length];
        if (row > 2 && row % 6 === 0 && rng() < cfg.obstacleRate * 2.1) {
          const obs = pickObstacle();
          const obsLane = (lane + 1 + Math.floor(rng() * 2)) % 3;
          if (obs) spawnObstacle(obsLane, z, obs);
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
        } else {
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate, prefIdx));
          if (row % 6 === 3 && cfg.level >= 2) {
            spawnBoostPad((lane + 2) % 3, z);
          }
        }
      } else if (pattern === 'double_choice') {
        // Twin parallel choices: tempting special/good lane vs rotten/bad or obstacle lane
        const goodLane = row % 4 < 2 ? 0 : 2;
        const altLane = goodLane === 0 ? 2 : 0;
        spawnIngredient(goodLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
        if (row % 5 === 2 && rng() < cfg.obstacleRate * 1.9) {
          const obs = pickObstacle();
          if (obs) spawnObstacle(altLane, z, obs);
        } else {
          const forceGoodAlt = rng() > Math.max(0.35, cfg.badIngRate * 1.6);
          spawnIngredient(altLane, z, this.pickCollectibleType(cfg, rng, forceGoodAlt, prefIdx));
        }
        if (row % 7 === 4) {
          spawnBoostPad(1, z);
        }
      } else if (pattern === 'zigzag_combo') {
        // Flowing slalom runs with light hazards
        const lane = zigzagSeq[row % zigzagSeq.length];
        if (row % 7 === 5 && rng() < cfg.obstacleRate * 2.5 + 0.25) {
          const obs = pickObstacle(['rotten', 'spilled_sauce', 'barrier', 'blade']);
          const safeLane = lane;
          const hazardLane = (safeLane + (row % 2 === 0 ? 1 : 2)) % 3;
          if (obs) spawnObstacle(hazardLane, z, obs);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
        } else {
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < cfg.badIngRate) {
            spawnIngredient((lane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false, prefIdx));
          }
          if (row % 9 === 2) spawnBoostPad((lane + 1) % 3, z);
        }
      } else if (pattern === 'gap_gauntlet') {
        // High-reward craving lines flanking jumps + hazard lanes
        const safeLane = (row % 3);
        if (row % 5 === 0 && rng() < cfg.obstacleRate * 2.0) {
          const obs = pickObstacle(['rotten', 'spilled_sauce', 'spinner', 'barrier']);
          const hazardLane = (safeLane + 1) % 3;
          if (obs) spawnObstacle(hazardLane, z, obs);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
        } else {
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < cfg.badIngRate + 0.14) {
            spawnIngredient((safeLane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false, prefIdx));
          }
        }
      } else if (pattern === 'blade_corridor') {
        // Spacious food lanes with single-lane hazards (never double mechanical walls)
        const safeLane = [1, 0, 1, 2][Math.floor(row / 3) % 4];
        if (row % 5 === 2) {
          const otherLanes = [0, 1, 2].filter((l) => l !== safeLane);
          const obsA = pickObstacle(['rotten', 'spilled_sauce', 'blade', 'knife', 'spinner']);
          if (obsA) spawnObstacle(otherLanes[0], z, obsA, true);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < 0.45) {
            spawnIngredient(otherLanes[1], z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate, prefIdx));
          }
        } else {
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < cfg.badIngRate) {
            spawnIngredient((safeLane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false, prefIdx));
          }
          if (row % 6 === 0) {
            spawnBoostPad((safeLane + 1) % 3, z);
          }
        }
      } else if (pattern === 'gate_bonanza') {
        // Dense feeder lines between frequent multiplier gates
        const lane = row % 2 === 0 ? (row % 4 === 0 ? 0 : 2) : 1;
        spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
        if (row % 6 === 3) {
          const obs = pickObstacle();
          const obsLane = (lane + 1) % 3;
          if (obs) spawnObstacle(obsLane, z, obs);
        } else if (rng() < 0.45) {
          const sideLane = (lane + 2) % 3;
          spawnIngredient(sideLane, z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate, prefIdx));
        }
        if (row % 8 === 1) spawnBoostPad(1, z);
      } else if (pattern === 'crusher_press') {
        // Single-lane obstacles with plentiful craving pickups
        if (row % 5 === 2) {
          const safeLane = (row % 3);
          const obsLane = (safeLane + 1) % 3;
          const obs = pickObstacle(['crusher', 'wall', 'rotten', 'spilled_sauce']);
          if (obs) spawnObstacle(obsLane, z, obs, true);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
        } else {
          const lane = weaveSeq[row % weaveSeq.length];
          spawnIngredient(lane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < cfg.badIngRate) {
            spawnIngredient((lane + 2) % 3, z, this.pickCollectibleType(cfg, rng, false, prefIdx));
          }
          if (row % 7 === 0) spawnBoostPad((lane + 1) % 3, z);
        }
      } else {
        // 'chef_finale': Energetic mix of food lines & single-lane hazards
        const safeLane = [0, 1, 2, 1][row % 4];
        if (row % 5 === 2) {
          const others = [0, 1, 2].filter((l) => l !== safeLane);
          const obsA = pickObstacle(['rotten', 'spilled_sauce', 'crusher', 'blade', 'fire']);
          if (obsA) spawnObstacle(others[0], z, obsA, true);
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < 0.42) {
            spawnIngredient(others[1], z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate, prefIdx));
          }
        } else {
          spawnIngredient(safeLane, z, this.pickCollectibleType(cfg, rng, true, prefIdx));
          if (rng() < 0.48) {
            const altLane = (safeLane + 1) % 3;
            spawnIngredient(altLane, z, this.pickCollectibleType(cfg, rng, rng() > cfg.badIngRate, prefIdx));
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
              b.type !== req.type &&
              (INGREDIENT_CATALOG[b.type].category === 'bad' ||
                (cfg.forbiddenIngredients ?? []).includes(b.type)) &&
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

    // Spawn tempting forbidden ingredient decoys (chilli, onion, cheese, etc.) in open alternate lanes
    const decoyForbidden = (cfg.forbiddenIngredients ?? []).filter(
      (t) => INGREDIENT_CATALOG[t].category !== 'bad',
    );
    if (decoyForbidden.length > 0) {
      let spawnedDecoys = 0;
      for (let z = -22; z > -cfg.length + 22 && spawnedDecoys < 6; z -= 24) {
        if (nearGate(z)) continue;
        for (let l = 0; l < 3; l++) {
          const lane = (l + Math.floor(rng() * 3)) % 3;
          const x = LANE_CENTERS[lane];
          if (nearGap(z, x) || laneHasObstacleNear(lane, z, 2.8)) continue;
          const occupied = this.collectibles.some(
            (c) => Math.abs(c.z - z) < 2.6 && Math.abs(c.x - x) < 1.0,
          );
          if (occupied) continue;
          const decoy = decoyForbidden[spawnedDecoys % decoyForbidden.length];
          spawnIngredient(lane, z, decoy);
          spawnedDecoys++;
          break;
        }
      }
    }
  }

  private pickCollectibleType(
    cfg: LevelConfig,
    rng: () => number,
    preferGood: boolean,
    preferredReqIdx?: number,
  ): IngredientType {
    const forbidden = cfg.forbiddenIngredients ?? [];
    if (!preferGood) {
      const nonBadForbidden = forbidden.filter((t) => INGREDIENT_CATALOG[t].category !== 'bad');
      if (nonBadForbidden.length > 0 && rng() < 0.45) {
        return nonBadForbidden[Math.floor(rng() * nonBadForbidden.length)];
      }
      if (cfg.badPool.length > 0) {
        return cfg.badPool[Math.floor(rng() * cfg.badPool.length)];
      }
    }
    const missionReqs = cfg.missionRequirements ?? [];
    if (missionReqs.length > 0 && cfg.specialEvent?.type !== 'sky_tall') {
      if (
        preferredReqIdx !== undefined &&
        preferredReqIdx >= 0 &&
        preferredReqIdx < missionReqs.length &&
        rng() < 0.72
      ) {
        return missionReqs[preferredReqIdx].type;
      }
      return missionReqs[Math.floor(rng() * missionReqs.length)].type;
    }
    if (missionReqs.length > 0 && rng() < 0.68) {
      return missionReqs[Math.floor(rng() * missionReqs.length)].type;
    }
    const allowedSpecial = cfg.specialPool.filter((t) => !forbidden.includes(t));
    if (allowedSpecial.length > 0 && rng() < 0.14) {
      return allowedSpecial[Math.floor(rng() * allowedSpecial.length)];
    }
    const allowedCravings = cfg.customer.cravingIngredients.filter((t) => !forbidden.includes(t));
    if (allowedCravings.length > 0 && rng() < 0.25) {
      return allowedCravings[Math.floor(rng() * allowedCravings.length)];
    }
    const allowedGood = cfg.goodPool.filter((t) => !forbidden.includes(t));
    const pool = allowedGood.length > 0 ? allowedGood : cfg.goodPool;
    return pool[Math.floor(rng() * pool.length)];
  }

  private isIngredientForbidden(type: IngredientType): boolean {
    if (INGREDIENT_CATALOG[type].category === 'bad') return true;
    const forbidden = this.levelConfig.forbiddenIngredients ?? [];
    if (forbidden.includes(type)) return true;
    const ev = this.levelConfig.specialEvent?.type;
    if (ev === 'green_only' && type !== 'lettuce' && type !== 'cucumber' && type !== 'pickle') {
      return true;
    }
    if (ev === 'meat_only' && type !== 'patty' && type !== 'bacon' && type !== 'chicken' && type !== 'sausage') {
      return true;
    }
    if (ev === 'no_cheese' && type === 'cheese') return true;
    if (ev === 'no_chilli_rage' && type === 'chilli') return true;
    return false;
  }

  private buildGatePair(cfg: LevelConfig, rng: () => number): [GateOption, GateOption] {
    const forbidden = new Set<IngredientType>(cfg.forbiddenIngredients ?? []);
    const reqs = cfg.missionRequirements ?? [];
    const ev = cfg.specialEvent?.type;
    const candidates: GateOption[] = [];

    if (reqs.length > 0 && ev !== 'sky_tall') {
      // Strictly build gates from the customer's requested ingredients so unrequested toppings never sneak onto the sandwich
      for (const req of reqs) {
        const meta = INGREDIENT_CATALOG[req.type];
        const shortName = meta.name.split(' ')[0].toUpperCase();
        candidates.push({
          label: `+2 ${shortName}`,
          subLabel: 'ORDER BOOST!',
          kind: 'add_ingredient',
          ingredient: req.type,
          value: 2,
          accentColor: meta.color,
          positive: true,
        });
        candidates.push({
          label: `x2 ${shortName}`,
          subLabel: 'DOUBLE LAYER!',
          kind: 'multiply_ingredient',
          ingredient: req.type,
          value: 2,
          accentColor: meta.color,
          positive: true,
        });
      }
      if (reqs.length >= 2) {
        candidates.push({
          label: 'ORDER COMBO',
          subLabel: 'EXTRA TOPPINGS!',
          kind: 'add_combo',
          comboIngredients: reqs.map((r) => r.type),
          value: Math.min(3, reqs.length),
          accentColor: '#16a34a',
          positive: true,
        });
      }
      candidates.push({
        label: 'x2 STACK',
        subLabel: 'TOWER BOOST!',
        kind: 'multiply_stack',
        value: 2,
        accentColor: '#0284c7',
        positive: true,
      });
    } else {
      candidates.push(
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
          label: '+3 TOMATO',
          subLabel: 'JUICY STACK',
          kind: 'add_ingredient',
          ingredient: 'tomato',
          value: 3,
          accentColor: '#ef4444',
          positive: true,
        },
        {
          label: '+3 MEAT',
          subLabel: 'EXTRA PATTIES',
          kind: 'add_ingredient',
          ingredient: 'patty',
          value: 3,
          accentColor: '#9a3412',
          positive: true,
        },
        {
          label: 'EXTRA BACON',
          subLabel: '+3 CRISPY STRIPS',
          kind: 'add_ingredient',
          ingredient: 'bacon',
          value: 3,
          accentColor: '#dc2626',
          positive: true,
        },
        {
          label: '+3 CHICKEN',
          subLabel: 'GRILLED FILLETS',
          kind: 'add_ingredient',
          ingredient: 'chicken',
          value: 3,
          accentColor: '#d97706',
          positive: true,
        },
        {
          label: 'FRESH GREENS',
          subLabel: 'LETTUCE + PICKLE',
          kind: 'add_combo',
          comboIngredients: ['lettuce', 'cucumber', 'pickle'],
          value: 3,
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
      );
    }

    const isGateAllowed = (opt: GateOption): boolean => {
      const checkType = (t: IngredientType): boolean => {
        if (forbidden.has(t)) return false;
        if (ev === 'green_only' && t !== 'lettuce' && t !== 'cucumber' && t !== 'pickle') return false;
        if (ev === 'meat_only' && t !== 'patty' && t !== 'bacon' && t !== 'chicken' && t !== 'sausage') return false;
        if (ev === 'no_cheese' && t === 'cheese') return false;
        if (ev === 'no_chilli_rage' && t === 'chilli') return false;
        return true;
      };
      if (opt.ingredient && !checkType(opt.ingredient)) return false;
      if (opt.comboIngredients && !opt.comboIngredients.every(checkType)) return false;
      return true;
    };

    const filtered = candidates.filter(isGateAllowed);
    const pool = filtered.length >= 2 ? filtered : candidates;

    const idxA = Math.floor(rng() * pool.length);
    let idxB = Math.floor(rng() * pool.length);
    if (idxB === idxA) idxB = (idxA + 1) % pool.length;

    return [pool[idxA], pool[idxB]];
  }

  private addIngredientToStack(type: IngredientType, instant = false, dropDelay = 0): void {
    const meta = INGREDIENT_CATALOG[type];
    const model = createIngredientModel(type, this.palette);
    const measuredHeight = (model.userData.stackHeight as number) || meta.thickness;

    // Neat, well-proportioned alignment so every layer sits cleanly on the previous layer
    const jitterRot = instant ? 0 : (Math.random() - 0.5) * 0.12;
    const jitterX = instant ? 0 : (Math.random() - 0.5) * 0.014;
    const jitterZ = instant ? 0 : (Math.random() - 0.5) * 0.014;
    model.rotation.y = jitterRot;

    const targetY = this.bottomBreadHeight + this.currentFillHeight;
    const dropOffset = instant ? 0 : 0.36;
    model.position.set(jitterX, targetY + dropOffset, jitterZ);
    model.scale.setScalar(instant ? 1 : 0.9);

    this.sandwichStackGroup.add(model);

    const layer: StackedLayer = {
      type,
      mesh: model,
      thickness: measuredHeight,
      jitterX,
      jitterZ,
      dropOffset,
      dropVel: instant ? 0 : -1.0,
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
    } else if (this.topBread.visible) {
      this.topBreadBounceVel = Math.max(this.topBreadBounceVel, 2.2);
    }

    if (!instant) {
      if (meta.category === 'good') this.goodCount += 1;
      else if (meta.category === 'special') {
        this.specialCount += 1;
        if (meta.spicy) this.spicyCount += 1;
      } else {
        this.badCount += 1;
      }

      const isForbidden = this.isIngredientForbidden(type);
      const isRequested = (this.levelConfig.missionRequirements ?? []).some((r) => r.type === type);

      if (!isForbidden) {
        this.missionCollectedCounts.set(
          type,
          (this.missionCollectedCounts.get(type) ?? 0) + 1,
        );
      }

      if (isForbidden) {
        this.score = Math.max(0, this.score - 20);
        this.qualityPercent = clamp(this.qualityPercent - 16, 0, 100);
      } else {
        this.score = Math.max(0, this.score + meta.points + (isRequested ? 12 : 0));
        this.qualityPercent = clamp(this.qualityPercent + meta.qualityDelta, 0, 100);
      }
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
    const tallOk =
      this.levelConfig.specialEvent?.type !== 'sky_tall' ||
      (this.finishingActive || this.status === 'victory'
        ? this.deliveredStackCount >= (this.levelConfig.specialEvent.minStack ?? 16)
        : this.stackedItems.length >= (this.levelConfig.specialEvent.minStack ?? 16));
    const reachFinishSafely = this.finishingActive || this.status === 'victory';
    const missionComplete =
      allIngredientsCollected &&
      tallOk &&
      this.badCount === 0 &&
      this.wrongCount === 0 &&
      !this.fallingIntoGap;
    return {
      targets,
      avoidRotten: true,
      rottenCollected: this.badCount,
      wrongCollected: this.wrongCount,
      forbiddenIngredients: this.levelConfig.forbiddenIngredients ?? [],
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

  private getHappinessRating(happiness: number): HappinessRating {
    if (happiness >= 90) return 'Extremely Happy';
    if (happiness >= 70) return 'Happy';
    if (happiness >= 40) return 'Disappointed';
    return 'Angry';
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

    if (deliveredBad >= 1 || this.badCount >= 1) return 'rotten';
    if ((deliveredSpicy >= 1 && !cust.spicyTolerant) || (this.wrongCount >= 2 && this.happiness < 45)) {
      return 'spicy';
    }
    if (deliveredGoodOrSpecial <= 4) return 'small';
    if (this.happiness >= 85 && cravingMatches >= 2) return 'craving';
    if (deliveredGoodOrSpecial >= 16) return 'huge';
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
    const finalHappiness = Math.round(this.happiness);
    const happinessRating = this.getHappinessRating(finalHappiness);

    const missionBonus = mission.missionComplete ? 250 : 0;
    const bonus =
      this.deliveredStackCount * 25 +
      Math.round(this.qualityPercent * 2 + finalHappiness * 2) +
      missionBonus;
    const finalScore = Math.max(0, this.score + bonus);
    this.score = finalScore;

    let stars: 1 | 2 | 3 = 1;
    if (finalHappiness >= 80 && mission.missionComplete && this.obstaclesHit <= 1) {
      stars = 3;
    } else if (finalHappiness >= 60 || mission.allIngredientsCollected) {
      stars = 2;
    }
    if (this.pendingReaction === 'rotten' || finalHappiness < 40) stars = 1;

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
        quote: mission.missionComplete ? '"THAT\'S EXACTLY WHAT I WANTED!"' : cust.cravingQuote,
      },
      perfect: {
        title: mission.missionComplete ? 'ORDER NAILED!!' : 'DELICIOUS!',
        quote: mission.missionComplete ? '"THAT\'S EXACTLY WHAT I WANTED!"' : cust.perfectQuote,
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
      wrongCount: this.wrongCount,
      obstaclesHit: this.obstaclesHit,
      obstaclesAvoided,
      totalObstacles,
      totalIngredients: totalCollected,
      sandwichHeight: Number((this.deliveredHeight + 0.2).toFixed(1)),
      qualityPercent: Math.round(this.qualityPercent),
      happiness: finalHappiness,
      happinessRating,
      completionTimeSec,
      stars,
      coinsRewarded,
      mode: this.mode,
      mission,
      customerName: cust.name,
      personalityTag: cust.personalityTag,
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
        happiness: finalHappiness,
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
    if (stars === 3) {
      this.sound.playThreeStarFanfare();
    } else {
      this.sound.playVictory();
    }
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
    // Animate clouds, ocean waves, boost pad chevrons, and finish balloons
    for (const c of this.clouds) {
      c.position.x += dt * 0.45;
      if (c.position.x > 65) c.position.x = -65;
    }
    this.palette.oceanTex.offset.y = (this.palette.oceanTex.offset.y - dt * 0.18) % 1;
    this.palette.oceanTex.offset.x = Math.sin(this.elapsedTime * 0.28) * 0.06;
    this.palette.boostPadTex.offset.y = (this.palette.boostPadTex.offset.y - dt * 2.2) % 1;
    for (let i = 0; i < this.animatedProps.length; i++) {
      const prop = this.animatedProps[i];
      if (prop.name === 'balloon') {
        prop.position.y = 3.2 + Math.sin(this.elapsedTime * 2.4 + i) * 0.14;
      } else {
        prop.rotation.y += dt * 0.9;
      }
    }

    if (this.status === 'menu') {
      // Smooth gourmet menu showcase framing the sandwich with runway, ocean & Giant Man behind
      this.sandwichStackGroup.rotation.y += dt * 0.8;
      this.menuPlatter.rotation.y += dt * 0.8;
      _tmpCamPos.set(
        Math.sin(this.elapsedTime * 0.42) * 1.35,
        2.6 + Math.sin(this.elapsedTime * 0.7) * 0.1,
        4.6,
      );
      _tmpCamLook.set(0, 1.35, -8.0);
      this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-6 * dt));
      this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov = damp(this.camera.fov, 50, 8, dt);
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
    this.updateFlyingIngredients(dt);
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
      this.updateGiantCustomerHorizonScale(0);
      this.animateCustomerReaction(dt, this.elapsedTime);
      const finishZ = -this.totalDistance;
      _tmpCamPos.set(
        1.15 + Math.sin(this.elapsedTime * 0.65) * 0.45,
        6.55,
        finishZ + 7.8,
      );
      _tmpCamLook.set(0, 6.25, finishZ - 8.4);
      this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-3.5 * dt));
      this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-3.5 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.updateMouthScreenPosition();
      if (this.liveReactionTimer > 0) {
        this.liveReactionTimer = Math.max(0, this.liveReactionTimer - dt);
        if (this.liveReactionTimer <= 0) {
          this.liveReactionText = null;
          this.emitHud();
        }
      }
      return;
    }

    // Active Gameplay ('playing')
    if (this.finishingActive) {
      this.updateFinishSequence(dt);
      this.updateMouthScreenPosition();
      if (this.liveReactionTimer > 0) {
        this.liveReactionTimer = Math.max(0, this.liveReactionTimer - dt);
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Pre-level 2-second customer food request phase before starting the run
    if (this.missionIntroRemaining > 0) {
      this.missionIntroRemaining = Math.max(0, this.missionIntroRemaining - dt);
      const idleBob = Math.sin(this.elapsedTime * 4.2) * 0.03;
      this.playerRoot.position.set(0, idleBob, 0);
      this.playerShadow.scale.setScalar(1.0);
      this.playerShadow.position.y = -idleBob + 0.03;
      this.sandwichStackGroup.rotation.z = damp(this.sandwichStackGroup.rotation.z, 0, 10, dt);

      this.animateApproachingCustomer(dt);

      const introPortraitPull = this.camera.aspect < 1.0 ? (1.0 - this.camera.aspect) * 2.5 : 0;
      _tmpCamPos.set(0, 3.85 + introPortraitPull * 0.35, 8.6 + introPortraitPull);
      _tmpCamLook.set(0, 1.4, -15.0);
      this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-7 * dt));
      this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-7 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.dirLight.position.set(12, 22, 14);
      this.dirLight.target.position.set(0, 0, -6);
      this.dirLight.target.updateMatrixWorld();
      this.updateMouthScreenPosition();

      if (this.missionIntroRemaining <= 0) {
        this.aiActionLabel = this.mode === 'auto' ? 'Collecting order' : null;
        this.emitHud();
      } else {
        this.hudEmitAccum += dt;
        if (this.hudEmitAccum >= 0.08) {
          this.hudEmitAccum = 0;
          this.emitHud();
        }
      }
      return;
    }

    if (this.liveReactionTimer > 0) {
      this.liveReactionTimer = Math.max(0, this.liveReactionTimer - dt);
      if (this.liveReactionTimer <= 0) {
        this.liveReactionMood = 'idle';
        this.liveReactionText = null;
      }
    }

    this.elapsedRunSec += dt;
    if (this.timeLimitRemaining !== null) {
      this.timeLimitRemaining = Math.max(0, this.timeLimitRemaining - dt);
      if (this.timeLimitRemaining <= 0) {
        this.triggerGameOver('Time ran out on the Lunch Rush!');
        return;
      }
    }

    // Forward speed estimate for AI lookahead & gameplay
    const speedMult = this.boostTimer > 0 ? 1.34 : this.hitStumbleTimer > 0 ? 0.65 : 1.0;
    const forwardSpeed = this.baseSpeed * speedMult;

    this.laneWhooshCooldown = Math.max(0, this.laneWhooshCooldown - dt);
    this.obstacleWarningCooldown = Math.max(0, this.obstacleWarningCooldown - dt);

    if (this.mode === 'auto') {
      this.aiCommitTimer = Math.max(0, this.aiCommitTimer - dt);
      const prevAiLane = this.aiCommittedLane;
      const missionSnap = this.getMissionSnapshot();
      const decision = computeAiDecision({
        playerX: this.playerX,
        playerY: this.playerY,
        playerZ: this.playerZ,
        forwardSpeed,
        elapsedTime: this.elapsedTime,
        spicyTolerant: Boolean(this.levelConfig.customer.spicyTolerant),
        mission: missionSnap,
        activeRequestType: null,
        forbiddenIngredients: this.levelConfig.forbiddenIngredients ?? [],
        specialEvent: this.levelConfig.specialEvent ?? null,
        stackCount: this.stackedItems.length,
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
      if (decision.chosenLane !== prevAiLane && this.laneWhooshCooldown <= 0) {
        this.sound.playLaneWhoosh();
        this.laneWhooshCooldown = 0.24;
      }
      if (decision.shouldJump) {
        this.tryJump();
      }
    } else {
      // Manual Play: smooth keyboard (ArrowLeft/Right, A/D, Space/Up/W), touch swipe/buttons & pointer drag
      let moveDir = 0;
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) moveDir -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) moveDir += 1;
      moveDir = clamp(moveDir + this.manualMoveDir, -1, 1);

      if (moveDir !== 0) {
        this.targetX = clamp(this.targetX + moveDir * 10.4 * dt, -PLAYER_MAX_X, PLAYER_MAX_X);
      }
      if (this.keys.has('Space') || this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
        this.tryJump();
      }

      const nearestLane = this.targetX < -1.1 ? 0 : this.targetX > 1.1 ? 2 : 1;
      if (nearestLane !== this.lastManualLane) {
        this.lastManualLane = nearestLane;
        if (this.laneWhooshCooldown <= 0) {
          this.sound.playLaneWhoosh();
          this.laneWhooshCooldown = 0.22;
        }
      }
      this.aiActionLabel = null;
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

    // Keep the sandwich continuously visible without flickering
    this.sandwichStackGroup.visible = true;

    // Shadow tracking
    const shadowScale = clamp(1 - this.playerY * 0.14, 0.45, 1.0);
    this.playerShadow.scale.setScalar(shadowScale);
    this.playerShadow.position.y = -this.playerY - bob + 0.03;

    // Animate collectibles & check pickup
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const spin = c.mesh.getObjectByName('spinModel');
      if (spin) {
        spin.rotation.y += dt * 1.85;
        spin.position.y = 0.3 + Math.sin(this.elapsedTime * 2.8 + c.phase) * 0.08;
        const stink = spin.getObjectByName('stinkGroup');
        if (stink) {
          stink.rotation.y -= dt * 2.8;
          stink.position.y = Math.sin(this.elapsedTime * 4 + c.phase) * 0.04;
        }
      }
      const halo = c.mesh.getObjectByName('haloRing');
      if (halo) {
        const s = 1 + Math.sin(this.elapsedTime * 4.5 + c.phase) * 0.09;
        halo.scale.setScalar(s);
      }

      if (Math.abs(this.playerZ - c.z) < 0.9 && Math.abs(this.playerX - c.x) < 1.05 && this.playerY < 1.4) {
        c.collected = true;
        c.mesh.visible = false;
        const meta = INGREDIENT_CATALOG[c.type];
        const reqs = this.levelConfig.missionRequirements ?? [];
        const prevMissionTarget = this.getMissionSnapshot().targets.find((t) => t.type === c.type);
        const isForbidden = this.isIngredientForbidden(c.type);
        const isSkyTall = this.levelConfig.specialEvent?.type === 'sky_tall';
        const isRequested = reqs.length === 0 || isSkyTall || reqs.some((r) => r.type === c.type);

        _tmpBurstPos.set(c.x, 0.45, c.z);
        if (isForbidden || !isRequested) {
          // Wrong ingredients MUST NOT be added to the sandwich
          this.wrongCount += 1;
          this.midRunVoiceActive = false;

          if (!isForbidden && !isRequested) {
            this.score = Math.max(0, this.score - 12);
            this.happiness = clamp(this.happiness - 8, 0, 100);
            this.sound.playWrongOrderBuzzer();
            this.liveReactionMood = 'angry_wrong';
            this.liveReactionTimer = 1.15;
            this.showBanner(`Not Ordered: ${meta.name}!`, 'bad', 0.85);
            this.spawnBurst(_tmpBurstPos, 0xf97316, 10);
            this.spawnPickupRing(_tmpBurstPos, 0xf97316, 1.5);
          } else {
            if (meta.category === 'bad') {
              this.badCount += 1;
            }
            this.score = Math.max(0, this.score - 20);
            this.qualityPercent = clamp(this.qualityPercent - 16, 0, 100);
            this.happiness = clamp(this.happiness - 20, 0, 100);
            if (c.type === 'chilli' || c.type === 'hotsauce') {
              this.sound.playSpicyAlarm();
              this.liveReactionMood = 'angry_spicy';
              this.liveReactionTimer = 1.75;
              this.showBanner(`NO ${meta.name.toUpperCase()}! -20%`, 'bad', 1.1);
              this.spawnBurst(_tmpBurstPos, 0xef4444, 14);
              this.spawnPickupRing(_tmpBurstPos, 0xef4444, 1.8);
            } else if (c.type === 'onion') {
              this.sound.playWrongOrderBuzzer();
              this.liveReactionMood = 'angry_onion';
              this.liveReactionTimer = 1.65;
              this.showBanner('NO ONIONS! -20%', 'bad', 1.0);
              this.spawnBurst(_tmpBurstPos, 0xc084fc, 12);
              this.spawnPickupRing(_tmpBurstPos, 0xc084fc, 1.7);
            } else if (meta.category === 'bad') {
              this.sound.playBadCollect();
              this.liveReactionMood = 'angry_rotten';
              this.liveReactionTimer = 1.75;
              this.showBanner(`${meta.name}! -20%`, 'bad', 0.95);
              this.spawnBurst(_tmpBurstPos, 0x84cc16, 12);
              this.spawnPickupRing(_tmpBurstPos, 0x84cc16, 1.6);
            } else {
              this.sound.playWrongOrderBuzzer();
              this.liveReactionMood = 'angry_wrong';
              this.liveReactionTimer = 1.65;
              this.showBanner(`Wrong: ${meta.name}! -20%`, 'bad', 0.95);
              this.spawnBurst(_tmpBurstPos, 0xf97316, 12);
              this.spawnPickupRing(_tmpBurstPos, 0xf97316, 1.6);
            }
          }
        } else {
          this.addIngredientToStack(c.type, false, 0.14);
          this.spawnFlyingIngredient(c.type, c.x, 0.34, c.z);
          this.sound.playCollect(this.stackedItems.length, c.type);

          if (prevMissionTarget) {
            this.happiness = clamp(this.happiness + 10, 0, 100);
            this.sound.playHappySparkle();
            this.liveReactionMood = 'happy';
            this.liveReactionTimer = 1.05;
          }

          if (
            prevMissionTarget &&
            !prevMissionTarget.completed &&
            prevMissionTarget.remaining === 1
          ) {
            this.sound.playCustomerGiggle();
            this.showBanner(`${meta.name} Goal Done!`, 'special', 0.95);
            this.spawnBurst(_tmpBurstPos, 0xfde047, 14);
            this.spawnPickupRing(_tmpBurstPos, 0xfde047, 2.25);
          } else if (!this.hugeSurprisedTriggered && this.stackedItems.length >= 12) {
            this.hugeSurprisedTriggered = true;
            this.sound.playHugeSurprise();
            this.liveReactionMood = 'surprised';
            this.liveReactionTimer = 1.25;
            this.showBanner('MEGA TOWER!', 'special', 0.95);
            this.spawnBurst(_tmpBurstPos, 0xfde047, 14);
            this.spawnPickupRing(_tmpBurstPos, 0xfde047, 2.1);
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
          anim.rotation.z -= dt * 6.8;
        } else if (o.type === 'knife') {
          anim.rotation.z = Math.sin(this.elapsedTime * 2.75 + o.phase) * 0.72;
        } else if (o.type === 'spinner') {
          anim.rotation.y += dt * 3.4;
        } else if (o.type === 'crusher') {
          // Cycles cleanly between lowered (y ~ 0.6) and raised (y ~ 2.05)
          const cycle = (Math.sin(this.elapsedTime * 2.5 + o.phase) + 1) * 0.5;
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

      if (
        !o.hit &&
        !o.warned &&
        this.obstacleWarningCooldown <= 0 &&
        o.z < this.playerZ - 1.5 &&
        o.z > this.playerZ - 10.5 &&
        Math.abs(this.playerX - o.x) < o.width * 0.85 + 0.55
      ) {
        o.warned = true;
        this.obstacleWarningCooldown = 1.2;
        this.sound.playNearObstacleWarning();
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
        } else if (o.type === 'spilled_sauce') {
          this.sound.playBadCollect();
          this.qualityPercent = clamp(this.qualityPercent - 15, 0, 100);
          this.score = Math.max(0, this.score - 25);
          if (this.stackedItems.length > 0) {
            this.removeTopIngredients(1);
          }
          this.showBanner('Slipped in Sauce! -15% Quality', 'bad');
          this.spawnBurst(new THREE.Vector3(this.playerX, 0.4, this.playerZ), 0x7f1d1d, 14);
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
      } else if (!o.hit && !o.avoidedReacted && this.playerZ < o.z - 0.85) {
        o.avoidedReacted = true;
        if (
          Math.abs(this.playerX - o.x) < 2.25 &&
          (this.liveReactionTimer <= 0 ||
            this.liveReactionMood === 'happy' ||
            this.liveReactionMood === 'surprised')
        ) {
          this.liveReactionMood = 'surprised';
          this.liveReactionTimer = 0.85;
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
      this.topBread.visible = true;
      this.topBreadDropOffset = 1.35;
      this.deliveredStackCount = this.stackedItems.length;
      this.deliveredHeight = this.topBreadY;
      this.sandwichStackGroup.visible = true;
      this.pendingReaction = this.evaluateReaction();
      this.sound.stopMusic();
    }

    // Animate Giant Hungry Man noticing, eye-tracking, blinking & opening mouth as sandwich nears!
    this.animateApproachingCustomer(dt);

    // Smooth third-person forward-facing camera: continuous visibility of sandwich in foreground & customer ahead
    this.runIntroTimer += dt;
    const stackH = this.topBreadY + 0.24;
    const portraitPull = this.camera.aspect < 1.0 ? (1.0 - this.camera.aspect) * 2.5 : 0;
    const boostBack = this.boostTimer > 0 ? 0.35 : 0;
    _tmpCamPos.set(
      this.playerX * 0.45,
      3.85 + Math.min(stackH * 0.56, 3.3) + portraitPull * 0.35 - this.camLandDip,
      this.playerZ + 8.6 + Math.min(stackH * 0.92, 5.0) + portraitPull + boostBack,
    );
    _tmpCamLook.set(
      this.playerX * 0.25,
      1.4 + Math.min(stackH * 0.46, 2.7) - this.camLandDip * 0.3,
      this.playerZ - 15.0,
    );

    const camFollowSpeed = this.runIntroTimer < 0.85 ? 6.5 : 10.5;
    this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-camFollowSpeed * dt));
    this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-camFollowSpeed * dt));

    const targetFov = this.boostTimer > 0 ? 52 : 50;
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

    this.updateMouthScreenPosition();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateGiantCustomerHorizonScale(bounceY: number): void {
    if (!this.customerGroup) return;
    const distToFinish = Math.max(0, this.playerZ - -this.totalDistance);
    const farScale = 3.4 + distToFinish * 0.064;
    this.customerGroup.scale.setScalar(farScale);
    this.customerGroup.position.set(
      0,
      -0.92 * farScale + bounceY,
      -10.5 - (farScale - 3.4) * 1.6,
    );
  }

  private animateApproachingCustomer(dt: number): void {
    if (!this.customerGroup) return;
    const head = this.customerGroup.getObjectByName('customerHead');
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
    const upperLip = head?.getObjectByName('upperLip');
    const lowerLip = jawGroup?.getObjectByName('lowerLip');
    const wateryTearL = head?.getObjectByName('wateryTearL');
    const wateryTearR = head?.getObjectByName('wateryTearR');
    const leftArm = this.customerGroup.getObjectByName('leftArm');
    const thumbsArm = this.customerGroup.getObjectByName('thumbsUpArm');
    const steamGroup = head?.getObjectByName('steamGroup');
    const sweatGroup = head?.getObjectByName('sweatGroup');
    const flameGroup = head?.getObjectByName('flameGroup');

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

    const bounceY = Math.abs(Math.sin(this.elapsedTime * (2.6 + excitement * 2.2))) * (0.1 + excitement * 0.18);
    this.updateGiantCustomerHorizonScale(bounceY);

    // Big dark pupils track the approaching sandwich across left/center/right lanes
    const gazeYaw = clamp(this.playerX * 0.14, -0.35, 0.35) * (0.3 + excitement * 0.7);
    const gazePitch = 0.12 + excitement * 0.12;
    if (leftGaze) {
      leftGaze.rotation.y = damp(leftGaze.rotation.y, gazeYaw, 10, dt);
      leftGaze.rotation.x = damp(leftGaze.rotation.x, gazePitch, 10, dt);
    }
    if (rightGaze) {
      rightGaze.rotation.y = damp(rightGaze.rotation.y, gazeYaw, 10, dt);
      rightGaze.rotation.x = damp(rightGaze.rotation.x, gazePitch, 10, dt);
    }

    // Live angry / surprised / happy mid-run reactions that smoothly recover to normal
    const reacting = this.liveReactionTimer > 0 && this.liveReactionMood !== 'idle';
    if (reacting && (this.liveReactionMood === 'angry_spicy' || this.liveReactionMood === 'angry_onion' || this.liveReactionMood === 'angry_rotten' || this.liveReactionMood === 'angry_wrong')) {
      const isSpicy = this.liveReactionMood === 'angry_spicy';
      const targetColor =
        this.liveReactionMood === 'angry_rotten'
          ? 0x84cc16
          : 0xef4444;
      if (this.customerHeadMat) {
        this.customerHeadMat.color.lerp(new THREE.Color(targetColor), 1 - Math.exp(-12 * dt));
      }
      const wideEye = isSpicy ? 1.36 : 1.24;
      if (leftEye) leftEye.scale.setScalar(wideEye);
      if (rightEye) rightEye.scale.setScalar(wideEye);
      if (wateryTearL) wateryTearL.visible = false;
      if (wateryTearR) wateryTearR.visible = false;
      if (leftBrow) {
        leftBrow.position.y = 0.84;
        leftBrow.rotation.z = Math.PI / 2 - 0.36;
      }
      if (rightBrow) {
        rightBrow.position.y = 0.84;
        rightBrow.rotation.z = Math.PI / 2 + 0.36;
      }
      if (upperLip) upperLip.scale.set(0.92, 0.85, 1);
      if (lowerLip) lowerLip.scale.set(0.92, 1.15, 1);
      if (leftCheek) leftCheek.scale.set(1.18, 0.78, 0.5);
      if (rightCheek) rightCheek.scale.set(1.18, 0.78, 0.5);
      if (head) {
        head.rotation.y = Math.sin(this.elapsedTime * 18) * 0.2;
        head.rotation.x = -0.05;
      }
      if (jawGroup) {
        jawGroup.rotation.x = damp(jawGroup.rotation.x, 0.76 + Math.sin(this.elapsedTime * 14) * 0.08, 12, dt);
      }
      if (steamGroup) {
        steamGroup.visible = isSpicy;
        steamGroup.position.y = Math.sin(this.elapsedTime * 12) * 0.14;
        steamGroup.rotation.y = Math.sin(this.elapsedTime * 8) * 0.12;
      }
      if (sweatGroup) {
        sweatGroup.visible = isSpicy;
        sweatGroup.position.y = -Math.abs(Math.sin(this.elapsedTime * 8)) * 0.12;
      }
      if (flameGroup) {
        flameGroup.visible = isSpicy;
        for (let fi = 0; fi < flameGroup.children.length; fi++) {
          const fw = flameGroup.children[fi];
          const fWave = Math.sin(this.elapsedTime * 16 + fi * 1.4);
          fw.scale.set(0.9 + fWave * 0.18, 0.86 + fWave * 0.28, 0.9);
        }
      }
      if (leftArm) leftArm.rotation.z = damp(leftArm.rotation.z, -1.6 + Math.sin(this.elapsedTime * 16) * 0.4, 10, dt);
      if (thumbsArm) thumbsArm.rotation.z = damp(thumbsArm.rotation.z, 1.6 - Math.sin(this.elapsedTime * 16) * 0.4, 10, dt);
      return;
    }

    if (steamGroup) steamGroup.visible = false;
    if (sweatGroup) sweatGroup.visible = false;
    if (flameGroup) flameGroup.visible = false;

    if (reacting && this.liveReactionMood === 'surprised') {
      if (wateryTearL) wateryTearL.visible = false;
      if (wateryTearR) wateryTearR.visible = false;
      if (this.customerHeadMat) {
        this.customerHeadMat.color.lerp(new THREE.Color(this.customerBaseSkinHex), 1 - Math.exp(-8 * dt));
      }
      if (leftEye) leftEye.scale.setScalar(1.42);
      if (rightEye) rightEye.scale.setScalar(1.42);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.62;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.62;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.56;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.56;
      if (leftBrow) {
        leftBrow.position.y = 1.18;
        leftBrow.rotation.z = Math.PI / 2 + 0.12;
      }
      if (rightBrow) {
        rightBrow.position.y = 1.18;
        rightBrow.rotation.z = Math.PI / 2 - 0.12;
      }
      if (upperLip) upperLip.scale.set(1.08, 1.18, 1);
      if (lowerLip) lowerLip.scale.set(1.08, 1.18, 1);
      if (leftCheek) leftCheek.scale.set(1.24, 0.82, 0.52);
      if (rightCheek) rightCheek.scale.set(1.24, 0.82, 0.52);
      if (head) {
        head.rotation.y = damp(head.rotation.y, clamp(this.playerX * 0.1, -0.25, 0.25), 10, dt);
        head.rotation.x = damp(head.rotation.x, -0.06, 10, dt);
      }
      if (jawGroup) {
        jawGroup.rotation.x = damp(jawGroup.rotation.x, 0.68, 14, dt);
      }
      if (leftArm) leftArm.rotation.z = damp(leftArm.rotation.z, -1.25, 10, dt);
      if (thumbsArm) thumbsArm.rotation.z = damp(thumbsArm.rotation.z, 1.25, 10, dt);
      return;
    }

    const isHappyReact = this.liveReactionMood === 'happy' && reacting;
    if (wateryTearL) {
      wateryTearL.visible = !isHappyReact;
      const tearPulse = 1 + Math.sin(this.elapsedTime * 5) * 0.14;
      wateryTearL.scale.set(1.3 * tearPulse, 0.72 * tearPulse, 0.8);
    }
    if (wateryTearR) {
      wateryTearR.visible = !isHappyReact;
      const tearPulse = 1 + Math.sin(this.elapsedTime * 5 + 0.5) * 0.14;
      wateryTearR.scale.set(1.3 * tearPulse, 0.72 * tearPulse, 0.8);
    }
    if (upperLip) {
      upperLip.scale.set(isHappyReact ? 1.15 : 1.0, isHappyReact ? 0.92 : 1.0, 1);
    }
    if (lowerLip) {
      lowerLip.scale.set(isHappyReact ? 1.15 : 1.0, isHappyReact ? 0.94 : 1.0, 1);
    }
    if (leftCheek) {
      leftCheek.scale.set(isHappyReact ? 1.32 : 1.24, isHappyReact ? 0.9 : 0.82, 0.52);
    }
    if (rightCheek) {
      rightCheek.scale.set(isHappyReact ? 1.32 : 1.24, isHappyReact ? 0.9 : 0.82, 0.52);
    }
    if (leftEye) leftEye.scale.setScalar(isHappyReact ? 1.08 : 1.0);
    if (rightEye) rightEye.scale.setScalar(isHappyReact ? 1.08 : 1.0);
    if (this.customerHeadMat) {
      this.customerHeadMat.color.lerp(new THREE.Color(this.customerBaseSkinHex), 1 - Math.exp(-6 * dt));
    }

    if (head) {
      const happyNod = isHappyReact ? Math.sin(this.elapsedTime * 12) * 0.08 : 0;
      const targetHeadYaw = clamp(this.playerX * 0.075, -0.24, 0.24) * excitement;
      head.rotation.y = damp(head.rotation.y, targetHeadYaw, 7, dt);
      head.rotation.x = damp(head.rotation.x, 0.05 + excitement * 0.06 + happyNod, 6, dt);
    }

    const happyBoost = isHappyReact ? 0.08 : 0;
    const browY = 0.96 + excitement * 0.08 + happyBoost + Math.sin(this.elapsedTime * 5) * 0.02;
    if (leftBrow) {
      leftBrow.position.y = browY;
      leftBrow.rotation.z = damp(leftBrow.rotation.z, Math.PI / 2 + happyBoost, 10, dt);
    }
    if (rightBrow) {
      rightBrow.position.y = browY;
      rightBrow.rotation.z = damp(rightBrow.rotation.z, Math.PI / 2 - happyBoost, 10, dt);
    }

    if (jawGroup) {
      const closeGap = clamp(1 - distToFinish / 38, 0, 1);
      const hungryIdleOpen = isHappyReact
        ? 0.44 + Math.abs(Math.sin(this.elapsedTime * 12)) * 0.22
        : 0.54 + Math.sin(this.elapsedTime * 3.8) * 0.05;
      const targetJaw = THREE.MathUtils.lerp(hungryIdleOpen, 0.74, closeGap);
      jawGroup.rotation.x = damp(jawGroup.rotation.x, targetJaw, 10, dt);
    }

    if (leftArm && thumbsArm) {
      const wave = Math.sin(this.elapsedTime * 6.5) * 0.28 * excitement;
      const cheerOffset = isHappyReact ? 0.45 : 0;
      leftArm.rotation.z = damp(leftArm.rotation.z, -0.35 - excitement * 0.55 - cheerOffset + wave, 8, dt);
      thumbsArm.rotation.z = damp(thumbsArm.rotation.z, 0.35 + excitement * 0.55 + cheerOffset - wave, 8, dt);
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
    const leftCheek = head?.getObjectByName('leftCheek');
    const rightCheek = head?.getObjectByName('rightCheek');
    const upperLip = head?.getObjectByName('upperLip');
    const lowerLip = jawGroup?.getObjectByName('lowerLip');
    const wateryTearL = head?.getObjectByName('wateryTearL');
    const wateryTearR = head?.getObjectByName('wateryTearR');
    const steamGroup = head?.getObjectByName('steamGroup');
    const sweatGroup = head?.getObjectByName('sweatGroup');
    const flameGroup = head?.getObjectByName('flameGroup');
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
    if (wateryTearL) wateryTearL.visible = false;
    if (wateryTearR) wateryTearR.visible = false;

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
      if (upperLip) upperLip.scale.set(0.95, 1.08, 1);
      if (lowerLip) lowerLip.scale.set(0.95, 1.15, 1);
      if (steamGroup) {
        steamGroup.visible = true;
        steamGroup.position.y = Math.sin(tClock * 12) * 0.14;
        steamGroup.rotation.y = Math.sin(tClock * 8) * 0.12;
      }
      if (sweatGroup) {
        sweatGroup.visible = true;
        sweatGroup.position.y = -Math.abs(Math.sin(tClock * 9)) * 0.14;
      }
      if (flameGroup) {
        flameGroup.visible = true;
        for (let fi = 0; fi < flameGroup.children.length; fi++) {
          const fw = flameGroup.children[fi];
          const fWave = Math.sin(tClock * 18 + fi * 1.4);
          fw.scale.set(0.92 + fWave * 0.2, 0.88 + fWave * 0.3, 0.92);
        }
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
      if (steamGroup) steamGroup.visible = false;
      if (sweatGroup) sweatGroup.visible = false;
      if (flameGroup) flameGroup.visible = false;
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
      if (upperLip) upperLip.scale.set(0.88, 0.86, 1);
      if (lowerLip) lowerLip.scale.set(0.88, 1.14, 1);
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
      if (steamGroup) steamGroup.visible = false;
      if (sweatGroup) sweatGroup.visible = false;
      if (flameGroup) flameGroup.visible = false;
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
      if (upperLip) upperLip.scale.set(0.9, 0.9, 1);
      if (lowerLip) lowerLip.scale.set(0.9, 1.1, 1);
      if (jawGroup) jawGroup.rotation.x = 0.08;
      if (head) head.rotation.x = 0.22 + Math.sin(tClock * 2.5) * 0.04;
      if (leftArm) leftArm.rotation.x = 0.22;
      if (thumbsArm) thumbsArm.rotation.x = 0.22;
    } else {
      // Perfect, Craving-Matched, or Huge delighted celebration!
      if (steamGroup) steamGroup.visible = false;
      if (sweatGroup) sweatGroup.visible = false;
      if (flameGroup) flameGroup.visible = false;
      if (this.customerHeadMat) this.customerHeadMat.color.setHex(this.customerBaseSkinHex);
      const isBigCheer =
        this.pendingReaction === 'huge' || this.pendingReaction === 'craving';
      this.updateGiantCustomerHorizonScale(
        Math.abs(Math.sin(tClock * 7.5)) * (isBigCheer ? 0.55 : 0.35),
      );
      if (leftEye) leftEye.scale.setScalar(isBigCheer ? 1.28 : 1.1);
      if (rightEye) rightEye.scale.setScalar(isBigCheer ? 1.28 : 1.1);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.44;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.44;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.32;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.32;
      if (leftBrow) {
        leftBrow.position.y = 1.04 + Math.sin(tClock * 8) * 0.03;
        leftBrow.rotation.z = Math.PI / 2 + 0.1;
      }
      if (rightBrow) {
        rightBrow.position.y = 1.04 + Math.sin(tClock * 8) * 0.03;
        rightBrow.rotation.z = Math.PI / 2 - 0.1;
      }
      if (upperLip) upperLip.scale.set(1.16, 0.92, 1);
      if (lowerLip) lowerLip.scale.set(1.16, 0.94, 1);
      if (leftCheek) leftCheek.scale.set(1.34, 0.92, 0.54);
      if (rightCheek) rightCheek.scale.set(1.34, 0.92, 0.54);
      if (head) {
        head.rotation.x = -0.06 + Math.sin(tClock * 7.5) * 0.06;
        head.rotation.y = Math.sin(tClock * 3.2) * 0.14;
      }
      if (jawGroup) jawGroup.rotation.x = (isBigCheer ? 0.52 : 0.38) + Math.sin(tClock * 10) * 0.06;
      if (thumbsArm) thumbsArm.rotation.z = 2.45 + Math.sin(tClock * 8) * 0.16;
      if (leftArm) {
        leftArm.rotation.z = isBigCheer ? -2.45 - Math.sin(tClock * 8) * 0.16 : -0.65;
      }
    }
  }

  private updateFinishSequence(dt: number): void {
    this.finishTimer += dt;
    const finishZ = -this.totalDistance;
    const approachZ = finishZ - 1.4;
    this.updateGiantCustomerHorizonScale(0);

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
      _tmpMouthPos.set(0, 4.83, finishZ - 4.79);
    }
    const mouthTarget = _tmpMouthPos;

    // Smooth camera zoom toward the Giant Hungry Man's face as sandwich enters his mouth
    const finishPortraitPull = this.camera.aspect < 1.0 ? (1.0 - this.camera.aspect) * 3.0 : 0;
    const finishStackPull = Math.min(this.deliveredHeight * 0.4, 1.8);
    if (this.finishPhase === 'approach') {
      _tmpCamPos.set(1.55, 5.2 + finishStackPull * 0.35, finishZ + 11.4 + finishPortraitPull + finishStackPull);
      _tmpCamLook.set(0, 5.45 + finishStackPull * 0.25, finishZ - 6.2);
    } else if (this.finishPhase === 'lift' || this.finishPhase === 'eat_bites') {
      _tmpCamPos.set(1.25, 6.25, finishZ + 8.6 + finishPortraitPull + finishStackPull * 0.4);
      _tmpCamLook.set(0, 5.95, finishZ - 7.8);
    } else if (this.finishPhase === 'chew') {
      _tmpCamPos.set(1.1, 6.55, finishZ + 7.8 + finishPortraitPull);
      _tmpCamLook.set(0, 6.25, finishZ - 8.4);
    } else {
      _tmpCamPos.set(1.2, 6.45, finishZ + 8.0 + finishPortraitPull);
      _tmpCamLook.set(0, 6.15, finishZ - 8.2);
    }

    this.camPos.lerp(_tmpCamPos, 1 - Math.exp(-5.0 * dt));
    this.camLook.lerp(_tmpCamLook, 1 - Math.exp(-5.0 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - 47) > 0.05) {
      this.camera.fov = damp(this.camera.fov, 47, 6, dt);
      this.camera.updateProjectionMatrix();
    }
    this.dirLight.position.set(12, 22, finishZ + 12);
    this.dirLight.target.position.set(0, 5.5, finishZ - 7.5);
    this.dirLight.target.updateMatrixWorld();

    if (this.finishPhase === 'approach') {
      // 1 & 2. Drop top bread slice cleanly onto the finished stack & customer opens mouth wider
      const t = clamp(this.finishTimer / 0.72, 0, 1);
      const prevDrop = this.topBreadDropOffset;
      this.topBreadDropOffset = THREE.MathUtils.lerp(1.35, 0, clamp(t * 1.45, 0, 1));
      if (prevDrop > 0 && this.topBreadDropOffset <= 0) {
        this.stackSquashVel = -0.95;
        this.sound.playStackThud();
      }
      this.playerRoot.position.set(
        THREE.MathUtils.lerp(this.playerX, 0, t),
        THREE.MathUtils.lerp(this.playerY, 1.4, t) + Math.sin(t * Math.PI) * 0.4,
        THREE.MathUtils.lerp(this.playerZ, approachZ, t),
      );
      this.sandwichStackGroup.rotation.z = damp(this.sandwichStackGroup.rotation.z, 0, 10, dt);

      if (head) head.rotation.y = damp(head.rotation.y, 0, 8, dt);
      if (leftGaze) {
        leftGaze.rotation.y = damp(leftGaze.rotation.y, 0, 10, dt);
        leftGaze.rotation.x = THREE.MathUtils.lerp(0.24, 0.34, t);
      }
      if (rightGaze) {
        rightGaze.rotation.y = damp(rightGaze.rotation.y, 0, 10, dt);
        rightGaze.rotation.x = THREE.MathUtils.lerp(0.24, 0.34, t);
      }
      if (jawGroup) jawGroup.rotation.x = THREE.MathUtils.lerp(0.68, 0.84, t);
      if (leftBrow) leftBrow.position.y = 0.98 + t * 0.06;
      if (rightBrow) rightBrow.position.y = 0.98 + t * 0.06;
      if (leftArm) leftArm.rotation.x = -t * 0.75;
      if (thumbsArm) thumbsArm.rotation.x = -t * 0.75;

      if (t >= 1) {
        this.topBreadDropOffset = 0;
        this.finishPhase = 'lift';
        this.finishTimer = 0;
      }
    } else if (this.finishPhase === 'lift') {
      // 3 & 4. Sandwich moves directly toward his wide-open mouth as camera smoothly zooms in
      const t = clamp(this.finishTimer / 0.62, 0, 1);
      const stackLiftOffset = Math.min(this.topBreadY * 0.32, 0.75);
      this.playerRoot.position.set(
        0,
        THREE.MathUtils.lerp(1.4, mouthTarget.y - 0.55 - stackLiftOffset, t),
        THREE.MathUtils.lerp(approachZ, mouthTarget.z + 0.85, t),
      );
      this.sandwichStackGroup.rotation.x = THREE.MathUtils.lerp(0, 0.24, t);
      this.sandwichStackGroup.scale.setScalar(THREE.MathUtils.lerp(1.0, 1.15, t));

      if (leftGaze) leftGaze.rotation.x = THREE.MathUtils.lerp(0.34, 0.2, t);
      if (rightGaze) rightGaze.rotation.x = THREE.MathUtils.lerp(0.34, 0.2, t);
      if (jawGroup) jawGroup.rotation.x = 0.88;
      if (leftEye) leftEye.scale.setScalar(1.16);
      if (rightEye) rightEye.scale.setScalar(1.16);

      if (t >= 1) {
        this.finishPhase = 'eat_bites';
        this.finishTimer = 0;
        this.finishBiteIndex = 0;
      }
    } else if (this.finishPhase === 'eat_bites') {
      // 5. Sandwich enters his dark mouth interior with chomping bites
      const biteDuration = 0.34;
      const totalBites = 4;
      const biteIdx = Math.min(totalBites - 1, Math.floor(this.finishTimer / biteDuration));
      const localPhase = (this.finishTimer % biteDuration) / biteDuration;

      const jawOpen = Math.sin(localPhase * Math.PI);
      if (jawGroup) jawGroup.rotation.x = 0.16 + (1 - jawOpen) * 0.68;
      if (head) head.rotation.x = 0.1 - jawOpen * 0.12;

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
      this.playerRoot.position.z = THREE.MathUtils.lerp(mouthTarget.z + 0.85, mouthTarget.z - 0.55, overallProgress);
      this.playerRoot.position.y = THREE.MathUtils.lerp(mouthTarget.y - 0.55, mouthTarget.y - 0.15, overallProgress);

      if (this.finishTimer >= biteDuration * totalBites) {
        this.finishPhase = 'chew';
        this.finishTimer = 0;
      }
    } else if (this.finishPhase === 'chew') {
      // 6. Rhythmic chewing animation with puffing cheeks
      const t = clamp(this.finishTimer / 0.78, 0, 1);
      if (jawGroup) {
        jawGroup.rotation.x = 0.08 + Math.abs(Math.sin(this.finishTimer * 18)) * 0.28;
        jawGroup.rotation.y = Math.sin(this.finishTimer * 9) * 0.09;
      }
      const puff = 1 + Math.abs(Math.sin(this.finishTimer * 18)) * 0.28;
      if (leftCheek) leftCheek.scale.set(1.24 * puff, 0.82 * puff, 0.62);
      if (rightCheek) rightCheek.scale.set(1.24 * puff, 0.82 * puff, 0.62);
      if (leftUpperLid) leftUpperLid.rotation.x = -Math.PI * 0.22;
      if (rightUpperLid) rightUpperLid.rotation.x = -Math.PI * 0.22;
      if (leftLowerLid) leftLowerLid.rotation.x = Math.PI * 0.24;
      if (rightLowerLid) rightLowerLid.rotation.x = Math.PI * 0.24;

      if (t >= 1) {
        if (jawGroup) jawGroup.rotation.y = 0;
        if (leftCheek) leftCheek.scale.set(1.24, 0.82, 0.52);
        if (rightCheek) rightCheek.scale.set(1.24, 0.82, 0.52);
        this.finishPhase = 'react';
        this.finishTimer = 0;
        this.sound.playReaction(this.pendingReaction);
        this.liveReactionTimer = 2.0;
        this.emitHud();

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

      if (this.finishTimer >= 1.45) {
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
        layer.mesh.visible = false;
      } else {
        layer.mesh.visible = true;
        if (layer.dropOffset > 0) {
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
    this.topBread.position.set(
      topSwayX,
      runningY + this.topBreadBounce + this.topBreadDropOffset,
      topSwayZ,
    );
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

  private spawnFlyingIngredient(type: IngredientType, x: number, y: number, z: number): void {
    const mesh = createIngredientModel(type, this.palette);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(1.12);
    this.scene.add(mesh);
    this.flyingIngredients.push({
      mesh,
      startPos: new THREE.Vector3(x, y, z),
      elapsed: 0,
      duration: 0.16,
    });
  }

  private updateFlyingIngredients(dt: number): void {
    for (let i = this.flyingIngredients.length - 1; i >= 0; i--) {
      const f = this.flyingIngredients[i];
      f.elapsed += dt;
      const t = clamp(f.elapsed / f.duration, 0, 1);
      if (t >= 1) {
        this.scene.remove(f.mesh);
        f.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
          }
        });
        this.flyingIngredients.splice(i, 1);
        continue;
      }
      const targetY = this.playerRoot.position.y + this.topBreadY + 0.12;
      const arc = Math.sin(t * Math.PI) * 0.72;
      f.mesh.position.set(
        THREE.MathUtils.lerp(f.startPos.x, this.playerRoot.position.x, t),
        THREE.MathUtils.lerp(f.startPos.y, targetY, t) + arc,
        THREE.MathUtils.lerp(f.startPos.z, this.playerRoot.position.z, t),
      );
      f.mesh.rotation.y += dt * 10;
      f.mesh.scale.setScalar(THREE.MathUtils.lerp(1.12, 0.96, t));
    }
  }

  private emitHud(): void {
    const totalObstacles = this.obstacles.length + this.gaps.length;
    const obstaclesAvoided = Math.max(0, totalObstacles - this.obstaclesHit);
    this.onHudUpdate({
      status: this.status,
      mode: this.mode,
      musicEnabled: this.musicEnabled,
      sfxEnabled: this.sfxEnabled,
      masterVolume: this.masterVolume,
      graphicsQuality: this.graphicsQuality,
      level: this.level,
      levelTitle: this.levelConfig.title,
      difficulty: this.levelConfig.difficulty,
      customerName: this.levelConfig.customer.name,
      personalityTag: this.levelConfig.customer.personalityTag,
      customerCraving: this.levelConfig.customer.cravingLabel,
      dialogue: '',
      introActive: false,
      spokenWordIndex: 0,
      speechBubbleText: null,
      speechBubbleKey: 0,
      mouthScreenPos: this.mouthScreenPos,
      thoughtScreenPos: this.thoughtScreenPos,
      activeRequestType: this.getActiveRequestType(),
      activeRequestKey: this.activeRequestKey,
      liveReactionText: null,
      liveReactionMood: this.liveReactionMood,
      specialEvent: this.levelConfig.specialEvent ?? null,
      timeLimitRemaining:
        this.timeLimitRemaining !== null ? Number(this.timeLimitRemaining.toFixed(1)) : null,
      score: this.score,
      distance: Math.min(this.totalDistance, Math.max(0, Math.round(-this.playerZ))),
      totalDistance: this.totalDistance,
      stackCount: this.stackedItems.length,
      goodCount: this.goodCount,
      badCount: this.badCount,
      specialCount: this.specialCount,
      obstaclesAvoided,
      qualityPercent: Math.round(this.qualityPercent),
      happiness: Math.round(this.happiness),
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
    this.voice.stop();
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
