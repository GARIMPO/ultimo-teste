import {
  CHARACTER_MAP,
  getAllCharacterSpriteFrames,
  getNextCharacterId,
} from './animation/characters';
import { MarcosAnimator, type RenderPose } from './animation/MarcosAnimator';
import { SpriteLoader } from './animation/SpriteLoader';
import { SoundFX } from './audio/SoundFX';
import { ARENA_CONFIG, PLAYER_PHYSICS_CONFIG } from './config';
import { InputManager } from './input/InputManager';
import { PlayerPhysics } from './physics/PlayerPhysics';
import { GameRenderer } from './render/GameRenderer';
import { ParticlePool } from './render/ParticlePool';
import type { CharacterActionId, CharacterId, GameMode, TelemetrySnapshot } from './types';
import { ChimneySmoke } from './world/ChimneySmoke';
import { updateChickens } from './world/chickenCoop';
import {
  canFishAt,
  cancelFishing,
  getFishingBobOffsetY,
  getFishingFrameIndex,
  startFishing,
  triggerHook,
  updateFishing,
} from './world/fishing';
import {
  addCaughtFishToCrate,
  depositToCrate,
  findPlotAtWorldPoint,
  getGardenSnapshot,
  getNearestGardenPlot,
  harvestPlot,
  isPlayerNearCrate,
  isPlayerNearGarden,
  isPointOnCrate,
  plantCrop,
  removeCrop,
  saveGardenState,
  showWorldPopup,
  updateGarden,
  waterPlot,
  withdrawFromCrate,
  type CrateItemType,
  type GardenSnapshot,
  type VeggieType,
} from './world/garden';
import {
  FLOWER_CATALOG,
  depositFlowersToCrate,
  findFlowerBushAtWorldPoint,
  findFlowerSpotAtWorldPoint,
  getFlowerSnapshot,
  getFlowerSpotMeta,
  getNearestFlowerBush,
  getNearestFlowerSpot,
  holdBouquetFromBag,
  interactFlowerSpot,
  pickFlowerFromBush,
  stowHeldBouquetToBag,
  updateFlowerState,
  withdrawFlowersFromCrate,
  type FlowerSnapshot,
  type FlowerSpotId,
  type FlowerType,
} from './world/flowers';
import {
  createInitialDogState,
  getDogTelemetryState,
  updatePetDog,
  whistleForDog,
} from './world/petDog';
import { updateSeagull } from './world/seagull';
import { updatePigpen } from './world/pigpen';
import {
  findChairAtWorldPoint,
  getChairDismountWorldPos,
  getChairInteractionState,
  getChairSeatWorldPos,
  updateBreakfastChairs,
  type ChairSide,
} from './world/oakBreakfastSpot';
import {
  TREE_SWING_META,
  dismountSwing,
  getSwingInteractionState,
  mountSwing,
  updateTreeSwing,
} from './world/treeSwing';
import { HOUSE_MARCOS_META, getAllWorldSpriteFrames } from './world/worldAssets';
import {
  SWIM_ENTER_DEPTH,
  SWIM_EXIT_DEPTH,
  createWorldMap,
  getWaterDepthAt,
  isWorldBlocked,
  updateWorldCrabs,
  type GeneratedWorld,
} from './world/worldMap';

export interface GameEngineCallbacks {
  onTelemetry?: (snapshot: TelemetrySnapshot) => void;
  onModeRequest?: (action: 'start' | 'pause-toggle') => void;
  onMuteChange?: (muted: boolean) => void;
  onCharacterChange?: (characterId: CharacterId) => void;
  onActionChange?: (actionId: CharacterActionId | null) => void;
  onCommandsToggle?: () => void;
  onGardenChange?: (snapshot: GardenSnapshot) => void;
  onFlowerChange?: (snapshot: FlowerSnapshot) => void;
  onCrateOpenRequest?: () => void;
}

/**
 * Loop principal isolado a 60fps para movimentação 2.5D top-down (Harvest Moon / Zelda).
 * Conecta Input -> Física -> Animação -> Partículas/Áudio -> Renderização Canvas.
 */
export class GameEngine {
  public readonly input: InputManager;
  public readonly sound: SoundFX;

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private physics: PlayerPhysics;
  private animator: MarcosAnimator;
  private sprites: SpriteLoader;
  private particles: ParticlePool;
  private renderer: GameRenderer;
  private world: GeneratedWorld;
  private smoke: ChimneySmoke;
  private callbacks: GameEngineCallbacks;

  private mode: GameMode = 'TITLE_MENU';
  private inputBlocked = false;
  private activeCharacterId: CharacterId = 'marcos';
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private worldTime = 0;
  private viewportWidth = 1;
  private viewportHeight = 1;
  private telemetryTimer = 0;
  private lastTelemetryKey = '';
  private lastGardenKey = '';
  private lastFlowerKey = '';
  private lastPose: RenderPose | null = null;

  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Não foi possível inicializar o contexto 2D do Canvas.');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.sound = new SoundFX();
    this.input = new InputManager({
      onPauseToggle: () => this.callbacks.onModeRequest?.('pause-toggle'),
      onStartShortcut: () => {
        if (this.mode === 'TITLE_MENU') {
          this.callbacks.onModeRequest?.('start');
        }
      },
      onMuteToggle: () => {
        const muted = this.sound.toggleMute();
        this.callbacks.onMuteChange?.(muted);
      },
      onResetShortcut: () => {
        if (this.mode === 'PLAYING') {
          this.resetPlayer();
        }
      },
      onCharacterToggle: () => {
        if (this.mode !== 'PAUSED') {
          this.cycleCharacter();
        }
      },
      onActionTrigger: (actionId) => {
        if (this.mode === 'PLAYING') {
          this.triggerAction(actionId);
        }
      },
      onCommandsToggle: () => {
        if (this.mode === 'PLAYING') {
          this.callbacks.onCommandsToggle?.();
        }
      },
      onInteract: () => {
        if (this.mode === 'PLAYING') {
          if (!this.toggleSwing()) {
            this.toggleBreakfastChair();
          }
        }
      },
      onWhistle: () => {
        if (this.mode === 'PLAYING') {
          this.whistleDog();
        }
      },
      onFlowerInteract: () => {
        if (this.mode === 'PLAYING') {
          this.interactNearbyFlower();
        }
      },
    });

    this.world = createWorldMap();

    const houseDrawW = HOUSE_MARCOS_META.width * HOUSE_MARCOS_META.scale;
    const houseDrawH = HOUSE_MARCOS_META.height * HOUSE_MARCOS_META.scale;
    const houseLeft = HOUSE_MARCOS_META.worldX - houseDrawW * 0.5;
    const houseTop = HOUSE_MARCOS_META.worldBaseY - houseDrawH;
    const chimneyWorldX = houseLeft + HOUSE_MARCOS_META.chimneyOffsetX * HOUSE_MARCOS_META.scale;
    const chimneyWorldY = houseTop + HOUSE_MARCOS_META.chimneyOffsetY * HOUSE_MARCOS_META.scale;
    this.smoke = new ChimneySmoke(chimneyWorldX, chimneyWorldY);

    this.physics = new PlayerPhysics(
      PLAYER_PHYSICS_CONFIG,
      ARENA_CONFIG,
      this.world.spawnX,
      this.world.spawnY,
    );
    this.animator = new MarcosAnimator();
    this.sprites = new SpriteLoader();
    this.particles = new ParticlePool();
    this.renderer = new GameRenderer();
  }

  public start(): void {
    this.updateCanvasSize();
    this.renderer.resetCamera(
      this.physics.state.x,
      this.physics.state.y,
      this.viewportWidth,
      this.viewportHeight,
      ARENA_CONFIG,
    );
    this.input.attach();
    this.input.setEnabled(this.mode === 'PLAYING' && !this.inputBlocked);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', this.handleWindowResize);
    }

    void this.sprites.preload([
      ...getAllCharacterSpriteFrames(),
      ...getAllWorldSpriteFrames(),
    ]);

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
    this.emitTelemetry(true);
    this.emitGarden(true);
    this.emitFlowers(true);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleWindowResize);
    }
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.input.setEnabled(mode === 'PLAYING' && !this.inputBlocked);
    if (mode !== 'PLAYING') {
      this.input.clearAll();
    }
  }

  public setInputBlocked(blocked: boolean): void {
    if (this.inputBlocked === blocked) return;
    this.inputBlocked = blocked;
    this.input.setEnabled(this.mode === 'PLAYING' && !this.inputBlocked);
    if (blocked) {
      this.input.clearAll();
    }
  }

  public resetPlayer(): void {
    if (this.world.swing.occupied) {
      dismountSwing(this.world.swing);
    }
    this.world.breakfastChair.occupied = null;
    this.world.breakfastChair.nearby = null;
    this.world.breakfastChair.cooldown = 0;
    cancelFishing(this.world.fishing);
    this.world.dog = createInitialDogState();
    this.physics.reset(this.world.spawnX, this.world.spawnY);
    this.animator.reset();
    this.particles.clear();
    this.renderer.resetCamera(
      this.physics.state.x,
      this.physics.state.y,
      this.viewportWidth,
      this.viewportHeight,
      ARENA_CONFIG,
    );
    this.callbacks.onActionChange?.(null);
    this.emitTelemetry(true);
  }

  public whistleDog(): void {
    this.sound.unlock();
    this.sound.playWhistle();
    whistleForDog(this.world.dog);
    this.emitTelemetry(true);
  }

  public setSelectedSeed(seed: VeggieType): void {
    this.world.garden.selectedSeed = seed;
    this.world.garden.revision += 1;
    saveGardenState(this.world.garden);
    this.emitGarden(true);
  }

  public waterTargetPlot(plotId?: number): boolean {
    const plot =
      plotId !== undefined
        ? this.world.garden.plots.find((p) => p.id === plotId) ?? null
        : getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
    if (!plot) return false;
    this.sound.unlock();
    this.faceWorldPoint(plot.x, plot.y);
    const ok = waterPlot(this.world.garden, plot.id);
    if (!ok) return false;
    this.animator.setForcedAction('watering');
    this.callbacks.onActionChange?.('watering');
    this.sound.playWaterPour();
    this.particles.emitGardenWater(plot.x, plot.y);
    this.emitGarden(true);
    this.emitTelemetry(true);
    return true;
  }

  public plantTargetPlot(plotId?: number, seed?: VeggieType): boolean {
    const plot =
      plotId !== undefined
        ? this.world.garden.plots.find((p) => p.id === plotId) ?? null
        : getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
    if (!plot) return false;
    this.sound.unlock();
    this.faceWorldPoint(plot.x, plot.y);
    const ok = plantCrop(this.world.garden, plot.id, seed ?? this.world.garden.selectedSeed);
    if (!ok) return false;
    this.animator.setForcedAction('planting');
    this.callbacks.onActionChange?.('planting');
    this.sound.playPlantSeed();
    this.particles.emitGardenSoil(plot.x, plot.y, false);
    this.emitGarden(true);
    this.emitTelemetry(true);
    return true;
  }

  public harvestTargetPlot(plotId?: number): boolean {
    const plot =
      plotId !== undefined
        ? this.world.garden.plots.find((p) => p.id === plotId) ?? null
        : getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
    if (!plot) return false;
    this.sound.unlock();
    this.faceWorldPoint(plot.x, plot.y);
    const harvested = harvestPlot(this.world.garden, plot.id);
    if (!harvested) return false;
    this.animator.setForcedAction('harvesting');
    this.callbacks.onActionChange?.('harvesting');
    this.sound.playHarvestPop();
    this.particles.emitGardenSoil(plot.x, plot.y, true);
    this.emitGarden(true);
    this.emitTelemetry(true);
    return true;
  }

  public removeTargetPlot(plotId?: number): boolean {
    const plot =
      plotId !== undefined
        ? this.world.garden.plots.find((p) => p.id === plotId) ?? null
        : getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
    if (!plot) return false;
    this.sound.unlock();
    this.faceWorldPoint(plot.x, plot.y);
    const removed = removeCrop(this.world.garden, plot.id);
    if (!removed) return false;
    this.animator.setForcedAction('harvesting');
    this.callbacks.onActionChange?.('harvesting');
    this.sound.playRemoveCrop();
    this.particles.emitGardenSoil(plot.x, plot.y, true);
    this.emitGarden(true);
    this.emitTelemetry(true);
    return true;
  }

  public depositVeggies(target: CrateItemType | 'all'): void {
    this.sound.unlock();
    const moved = depositToCrate(this.world.garden, target);
    if (moved > 0) {
      this.sound.playPlantSeed();
      this.emitGarden(true);
    }
  }

  public withdrawVeggies(target: CrateItemType | 'all'): void {
    this.sound.unlock();
    const moved = withdrawFromCrate(this.world.garden, target);
    if (moved > 0) {
      this.sound.playHarvestPop();
      this.emitGarden(true);
    }
  }

  public playCrateSound(open: boolean): void {
    this.sound.unlock();
    this.sound.playCrateToggle(open);
  }

  public pickFlowerBush(bushId?: string): boolean {
    if (this.physics.state.isSwimming || this.world.swing.occupied) return false;
    const bush = bushId
      ? this.world.bushes.find((b) => b.id === bushId && (b.variant === 'pinkFlower' || b.variant === 'whiteFlower'))
      : getNearestFlowerBush(this.world.bushes, this.physics.state.x, this.physics.state.y);
    if (!bush || (bush.variant !== 'pinkFlower' && bush.variant !== 'whiteFlower')) return false;
    this.sound.unlock();
    this.faceWorldPoint(bush.x, bush.y);
    const result = pickFlowerFromBush(
      this.world.flowers,
      this.world.garden,
      bush as typeof bush & { variant: FlowerType },
    );
    if (!result) return false;
    this.animator.setForcedAction('harvesting');
    this.callbacks.onActionChange?.('harvesting');
    this.sound.playPickFlower();
    this.particles.emitFlowerPetals(
      bush.x,
      bush.y - 46,
      FLOWER_CATALOG[result.type].petalColors,
    );
    this.emitFlowers(true);
    this.emitTelemetry(true);
    return true;
  }

  public interactFlowerSpotById(spotId: FlowerSpotId): boolean {
    if (this.physics.state.isSwimming || this.world.swing.occupied) return false;
    const meta = getFlowerSpotMeta(spotId);
    this.sound.unlock();
    this.faceWorldPoint(meta.worldX, meta.worldY);
    const outcome = interactFlowerSpot(this.world.flowers, this.world.garden, spotId);
    if (outcome === 'none') return false;
    if (outcome === 'taken') {
      this.sound.playPickFlower();
    } else {
      const placedType = this.world.flowers.placed[spotId];
      this.sound.playPlaceBouquet();
      if (placedType) {
        this.particles.emitFlowerPetals(
          meta.worldX,
          meta.worldY - 22,
          FLOWER_CATALOG[placedType].petalColors,
        );
      }
    }
    this.emitFlowers(true);
    this.emitTelemetry(true);
    return true;
  }

  public interactNearbyFlower(): boolean {
    const spot = getNearestFlowerSpot(this.physics.state.x, this.physics.state.y);
    if (spot && (this.world.flowers.heldBouquet !== null || this.world.flowers.placed[spot.id] !== null)) {
      return this.interactFlowerSpotById(spot.id);
    }
    const bush = getNearestFlowerBush(this.world.bushes, this.physics.state.x, this.physics.state.y);
    if (bush) {
      return this.pickFlowerBush(bush.id);
    }
    return false;
  }

  public holdBouquet(type: FlowerType): void {
    this.sound.unlock();
    if (holdBouquetFromBag(this.world.flowers, type)) {
      this.sound.playPickFlower();
      this.emitFlowers(true);
      this.emitTelemetry(true);
    }
  }

  public stowHeldBouquet(): void {
    this.sound.unlock();
    if (
      stowHeldBouquetToBag(
        this.world.flowers,
        this.world.garden,
        this.physics.state.x,
        this.physics.state.y,
      )
    ) {
      this.sound.playPlantSeed();
      this.emitFlowers(true);
      this.emitTelemetry(true);
    }
  }

  public depositFlowers(target: FlowerType | 'held' | 'all'): void {
    this.sound.unlock();
    const moved = depositFlowersToCrate(this.world.flowers, this.world.garden, target);
    if (moved > 0) {
      this.sound.playPlantSeed();
      this.emitFlowers(true);
      this.emitTelemetry(true);
    }
  }

  public withdrawFlowers(target: FlowerType | 'all'): void {
    this.sound.unlock();
    const moved = withdrawFlowersFromCrate(this.world.flowers, target);
    if (moved > 0) {
      this.sound.playHarvestPop();
      this.emitFlowers(true);
      this.emitTelemetry(true);
    }
  }

  public handleCanvasClick(clientX: number, clientY: number): boolean {
    if (this.mode !== 'PLAYING' || this.inputBlocked || this.world.swing.occupied) {
      return false;
    }
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const worldPt = this.renderer.screenToWorld(sx, sy, this.viewportWidth, this.viewportHeight);

    if (isPointOnCrate(worldPt.x, worldPt.y)) {
      if (isPlayerNearCrate(this.physics.state.x, this.physics.state.y, 260)) {
        this.sound.unlock();
        this.callbacks.onCrateOpenRequest?.();
        return true;
      }
      return false;
    }

    // Clique em um arbusto de flores próximo para colher o buquê igual ao arbusto
    const clickedBush = findFlowerBushAtWorldPoint(this.world.bushes, worldPt.x, worldPt.y);
    if (clickedBush && Math.hypot(this.physics.state.x - clickedBush.x, this.physics.state.y - (clickedBush.y - 28)) <= 165) {
      return this.pickFlowerBush(clickedBush.id);
    }

    // Clique no vaso ou na mesa / toalha de piquenique para colocar ou pegar o buquê
    const clickedSpot = findFlowerSpotAtWorldPoint(worldPt.x, worldPt.y);
    if (
      clickedSpot &&
      (this.world.flowers.heldBouquet !== null || this.world.flowers.placed[clickedSpot.id] !== null) &&
      Math.hypot(this.physics.state.x - clickedSpot.interactX, this.physics.state.y - clickedSpot.interactY) <=
        clickedSpot.interactRadius + 45
    ) {
      return this.interactFlowerSpotById(clickedSpot.id);
    }

    const plot = findPlotAtWorldPoint(this.world.garden, worldPt.x, worldPt.y);
    if (plot && isPlayerNearGarden(this.physics.state.x, this.physics.state.y, 200)) {
      if (!plot.crop) {
        return this.plantTargetPlot(plot.id);
      }
      if (plot.stage >= 3) {
        return this.harvestTargetPlot(plot.id);
      }
      if (!plot.watered) {
        return this.waterTargetPlot(plot.id);
      }
    }
    const chairSide = findChairAtWorldPoint(worldPt.x, worldPt.y);
    if (chairSide) {
      if (this.world.breakfastChair.occupied === chairSide) {
        return this.toggleBreakfastChair(chairSide);
      }
      const seat = getChairSeatWorldPos(chairSide);
      if (Math.hypot(this.physics.state.x - seat.x, this.physics.state.y - seat.y) <= 135) {
        return this.toggleBreakfastChair(chairSide);
      }
    }
    return false;
  }

  private faceWorldPoint(wx: number, wy: number): void {
    const dx = wx - this.physics.state.x;
    if (Math.abs(dx) > 4) {
      this.physics.state.facing = dx >= 0 ? 'right' : 'left';
    }
  }

  public toggleSwing(): boolean {
    const swing = this.world.swing;
    if (this.physics.state.isSwimming) return false;

    if (swing.occupied) {
      dismountSwing(swing);
      this.physics.reset(TREE_SWING_META.dismountX, TREE_SWING_META.dismountY);
      this.physics.state.facing = 'down';
      this.animator.clearAction();
      this.sound.unlock();
      this.sound.playStep(0.6);
      this.emitTelemetry(true);
      return false;
    }

    if (swing.playerNear && swing.cooldown <= 0) {
      this.animator.clearAction();
      this.callbacks.onActionChange?.(null);
      mountSwing(swing);
      this.physics.state.vx = 0;
      this.physics.state.vy = 0;
      this.physics.state.vz = 0;
      this.physics.state.z = 0;
      this.physics.state.grounded = true;
      this.physics.state.facing = 'down';
      this.sound.unlock();
      this.sound.playSwingCreak();
      this.emitTelemetry(true);
      return true;
    }
    return false;
  }

  public toggleBreakfastChair(explicitSide?: ChairSide): boolean {
    const chair = this.world.breakfastChair;
    if (this.physics.state.isSwimming || this.world.swing.occupied) return false;

    if (chair.occupied !== null) {
      const dismount = getChairDismountWorldPos(chair.occupied);
      const exitFacing = chair.occupied === 'left' ? 'left' : 'right';
      chair.occupied = null;
      chair.cooldown = 0.25;
      this.physics.reset(dismount.x, dismount.y);
      this.physics.state.facing = exitFacing;
      this.animator.clearAction();
      this.sound.unlock();
      this.sound.playStep(0.55);
      this.emitTelemetry(true);
      return false;
    }

    const side = explicitSide ?? chair.nearby;
    if (side && chair.cooldown <= 0) {
      cancelFishing(this.world.fishing);
      this.animator.clearAction();
      this.callbacks.onActionChange?.(null);
      chair.occupied = side;
      chair.nearby = side;
      chair.cooldown = 0.25;
      const seat = getChairSeatWorldPos(side);
      this.physics.state.x = seat.x;
      this.physics.state.y = seat.y + 34;
      this.physics.state.vx = 0;
      this.physics.state.vy = 0;
      this.physics.state.vz = 0;
      this.physics.state.z = 0;
      this.physics.state.grounded = true;
      this.physics.state.facing = side === 'left' ? 'down_right' : 'down_left';
      this.sound.unlock();
      this.sound.playStep(0.45);
      this.emitTelemetry(true);
      return true;
    }
    return false;
  }

  public unlockAudio(): void {
    this.sound.unlock();
  }

  public setCharacter(characterId: CharacterId): void {
    const next = CHARACTER_MAP[characterId];
    if (!next || this.activeCharacterId === characterId) return;
    this.activeCharacterId = characterId;
    this.animator.setCharacter(next);
    this.lastPose = this.animator.update(0, this.physics.state, PLAYER_PHYSICS_CONFIG);
    this.callbacks.onCharacterChange?.(characterId);
    this.emitTelemetry(true);
  }

  public cycleCharacter(): CharacterId {
    const nextId = getNextCharacterId(this.activeCharacterId);
    this.setCharacter(nextId);
    return nextId;
  }

  public triggerAction(actionId: CharacterActionId): CharacterActionId | null {
    // Se estiver no balanço ou na cadeira de café da manhã, levanta suavemente antes de outra ação
    if (this.world.swing.occupied) {
      dismountSwing(this.world.swing);
      this.physics.reset(TREE_SWING_META.dismountX, TREE_SWING_META.dismountY);
    }
    if (this.world.breakfastChair.occupied !== null) {
      const dismount = getChairDismountWorldPos(this.world.breakfastChair.occupied);
      this.world.breakfastChair.occupied = null;
      this.physics.reset(dismount.x, dismount.y);
    }
    // Nadar (4) só funciona automaticamente dentro do mar fundo
    if (actionId === 'swimming') {
      if (!this.physics.state.isSwimming) {
        return this.animator.getActiveAction();
      }
      return 'swimming';
    }
    // Enquanto estiver nadando no mar fundo, não permite ações de terra firme (dormir, sentar, bater porta etc.)
    if (this.physics.state.isSwimming) {
      return 'swimming';
    }
    // Pescaria interativa (tecla 3 / botão Pescar): lança a isca, aguarda mordida com som e fisga com o mesmo botão!
    if (actionId === 'fishing') {
      const fishing = this.world.fishing;
      this.sound.unlock();

      if (fishing.phase === 'bite') {
        if (triggerHook(fishing)) {
          this.sound.playFishCatch();
          this.particles.emitWaterSplash(fishing.bobberX, fishing.bobberY, 1.0);
          addCaughtFishToCrate(this.world.garden, this.physics.state.x, this.physics.state.y);
          this.animator.setForcedAction('fishing');
          this.callbacks.onActionChange?.('fishing');
          this.emitGarden(true);
          this.emitTelemetry(true);
        }
        return 'fishing';
      }

      if (fishing.phase === 'caught') {
        return 'fishing';
      }

      if (fishing.phase === 'casting' || fishing.phase === 'waiting') {
        cancelFishing(fishing);
        this.animator.clearActionIf('fishing');
        showWorldPopup(this.world.garden, this.physics.state.x, this.physics.state.y - 84, 'Isca recolhida', '#e2e8f0');
        this.callbacks.onActionChange?.(null);
        this.emitTelemetry(true);
        return null;
      }

      // Só permite iniciar pescaria na beira do mar ou na beirada do cais
      if (!canFishAt(this.world, this.physics.state)) {
        this.sound.playFishingDenied();
        showWorldPopup(
          this.world.garden,
          this.physics.state.x,
          this.physics.state.y - 88,
          'Vá até a beira do mar ou do cais',
          '#fde68a',
        );
        return this.animator.getActiveAction();
      }

      this.physics.state.facing = 'right';
      this.physics.state.vx = 0;
      this.physics.state.vy = 0;
      startFishing(fishing, this.physics.state);
      this.sound.playCastLine();
      this.animator.setForcedAction('fishing');
      this.callbacks.onActionChange?.('fishing');
      this.lastPose = this.animator.update(0, this.physics.state, PLAYER_PHYSICS_CONFIG, {
        fishingFrameIndex: getFishingFrameIndex(fishing),
        fishingBobOffsetY: getFishingBobOffsetY(fishing),
      });
      this.emitTelemetry(true);
      return 'fishing';
    }
    // Se apertar Regar (G) perto da horta, rega o canteiro alvo automaticamente!
    if (actionId === 'watering') {
      const target = getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
      if (target && target.crop && !target.watered && target.stage < 3) {
        this.waterTargetPlot(target.id);
        return 'watering';
      }
    }
    // Se apertar Colher (X) perto da horta, colhe madura ou remove planta existente!
    if (actionId === 'harvesting') {
      const target = getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
      if (target && target.crop) {
        if (target.stage >= 3) {
          this.harvestTargetPlot(target.id);
        } else {
          this.removeTargetPlot(target.id);
        }
        return 'harvesting';
      }
    }
    // Se apertar Plantar (Z) perto de um canteiro vazio, planta a semente selecionada!
    if (actionId === 'planting') {
      const target = getNearestGardenPlot(this.world.garden, this.physics.state.x, this.physics.state.y);
      if (target && !target.crop) {
        this.plantTargetPlot(target.id);
        return 'planting';
      }
    }
    // Outras ações cancelam a pescaria pendente
    if (this.world.fishing.phase !== 'idle') {
      cancelFishing(this.world.fishing);
    }
    this.sound.unlock();
    const next = this.animator.triggerAction(actionId);
    this.lastPose = this.animator.update(0, this.physics.state, PLAYER_PHYSICS_CONFIG);
    this.callbacks.onActionChange?.(next);
    this.emitTelemetry(true);
    return next;
  }

  public clearAction(): void {
    // Não cancela nado manualmente enquanto o personagem ainda está no mar fundo
    if (this.physics.state.isSwimming) {
      return;
    }
    if (this.world.fishing.phase !== 'idle') {
      cancelFishing(this.world.fishing);
    }
    this.animator.clearAction();
    this.lastPose = this.animator.update(0, this.physics.state, PLAYER_PHYSICS_CONFIG);
    this.callbacks.onActionChange?.(null);
    this.emitTelemetry(true);
  }

  public toggleMute(): boolean {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.callbacks.onMuteChange?.(muted);
    return muted;
  }

  private handleWindowResize = (): void => {
    this.updateCanvasSize();
  };

  private updateCanvasSize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewportWidth = Math.max(1, Math.round(rect.width));
    this.viewportHeight = Math.max(1, Math.round(rect.height));

    this.canvas.width = Math.round(this.viewportWidth * dpr);
    this.canvas.height = Math.round(this.viewportHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.tick(dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private tick(dt: number): void {
    if (this.mode === 'PLAYING') {
      this.worldTime += dt;
      this.smoke.update(dt);
      updateWorldCrabs(this.world, dt);
      updatePigpen(
        this.world.pigpen,
        this.physics.state.x,
        this.physics.state.y,
        PLAYER_PHYSICS_CONFIG.footRadiusX,
        PLAYER_PHYSICS_CONFIG.footRadiusY,
        dt,
        (open) => this.sound.playGateToggle(open),
      );
      updateChickens(this.world.chickens, dt);
      updateSeagull(this.world.seagull, this.physics.state.x, this.physics.state.y, dt);
      updateTreeSwing(
        this.world.swing,
        this.physics.state.x,
        this.physics.state.y,
        dt,
        () => this.sound.playSwingCreak(),
      );
      updateBreakfastChairs(
        this.world.breakfastChair,
        this.physics.state.x,
        this.physics.state.y,
        dt,
      );
      updatePetDog(
        this.world.dog,
        this.physics.state.x,
        this.physics.state.y,
        this.physics.state.facing,
        dt,
        (x, y, rx, ry) => isWorldBlocked(this.world, x, y, rx, ry),
        (x, y) => getWaterDepthAt(this.world, x, y),
        () => this.sound.playDogBark(),
      );
      if (updateGarden(this.world.garden, dt)) {
        saveGardenState(this.world.garden);
      }
      updateFlowerState(this.world.flowers, dt);

      const snapshot = this.input.consumeSnapshot();

      // Se estiver no balanço: mover ou pular desce suavemente para a grama
      if (this.world.swing.occupied) {
        const moveMag = Math.hypot(snapshot.moveX, snapshot.moveY);
        if (moveMag > 0.25 || snapshot.jumpJustPressed) {
          dismountSwing(this.world.swing);
          this.physics.reset(TREE_SWING_META.dismountX, TREE_SWING_META.dismountY);
          this.physics.state.facing = 'down';
          this.emitTelemetry(true);
        } else {
          // Mantém o personagem posicionado suavemente no balanço
          this.physics.state.x = TREE_SWING_META.dismountX;
          this.physics.state.y = TREE_SWING_META.dismountY - 26;
          this.physics.state.vx = 0;
          this.physics.state.vy = 0;
          this.physics.state.z = 0;
          this.physics.state.grounded = true;

          this.particles.update(dt);
          const pose = this.animator.update(dt, this.physics.state, PLAYER_PHYSICS_CONFIG);
          this.lastPose = pose;
          this.renderer.updateCamera(
            dt,
            this.physics.state,
            this.viewportWidth,
            this.viewportHeight,
            ARENA_CONFIG,
          );
          this.renderer.render(
            this.ctx,
            this.viewportWidth,
            this.viewportHeight,
            ARENA_CONFIG,
            this.physics.state,
            pose,
            this.sprites,
            this.particles,
            this.world,
            this.smoke,
            this.worldTime,
            this.activeCharacterId,
          );
          this.telemetryTimer += dt;
          if (this.telemetryTimer >= 0.065) {
            this.telemetryTimer = 0;
            this.emitTelemetry(false);
          }
          return;
        }
      }

      // Se estiver sentado na cadeira tomando chá: mover ou pular levanta suavemente
      if (this.world.breakfastChair.occupied !== null) {
        const moveMag = Math.hypot(snapshot.moveX, snapshot.moveY);
        if (moveMag > 0.25 || snapshot.jumpJustPressed) {
          this.toggleBreakfastChair();
        } else {
          const seat = getChairSeatWorldPos(this.world.breakfastChair.occupied);
          this.physics.state.x = seat.x;
          this.physics.state.y = seat.y + 34;
          this.physics.state.vx = 0;
          this.physics.state.vy = 0;
          this.physics.state.z = 0;
          this.physics.state.grounded = true;
          this.particles.update(dt);
          const pose = this.animator.update(dt, this.physics.state, PLAYER_PHYSICS_CONFIG);
          this.lastPose = pose;
          this.renderer.updateCamera(
            dt,
            this.physics.state,
            this.viewportWidth,
            this.viewportHeight,
            ARENA_CONFIG,
          );
          this.renderer.render(
            this.ctx,
            this.viewportWidth,
            this.viewportHeight,
            ARENA_CONFIG,
            this.physics.state,
            pose,
            this.sprites,
            this.particles,
            this.world,
            this.smoke,
            this.worldTime,
            this.activeCharacterId,
          );
          this.telemetryTimer += dt;
          if (this.telemetryTimer >= 0.065) {
            this.telemetryTimer = 0;
            this.emitTelemetry(false);
          }
          return;
        }
      }

      const prevDepth = this.physics.state.waterDepth;
      const prevSwimming = this.physics.state.isSwimming;
      const speedMultiplier = prevSwimming
        ? 0.78
        : prevDepth > 0.02
          ? 1 - prevDepth * 0.36
          : 1;
      const disableJump = prevSwimming || prevDepth > 0.5;

      const player = this.physics.update(
        dt,
        snapshot,
        {
          onJump: () => {
            this.sound.playJump();
            this.particles.emitJump(this.physics.state.x, this.physics.state.y);
          },
          onLand: (impactSpeed) => {
            if (impactSpeed > 120) {
              if (this.physics.state.waterDepth > 0.06) {
                this.sound.playSplash(Math.min(0.85, impactSpeed / 420));
                this.particles.emitWaterSplash(
                  this.physics.state.x,
                  this.physics.state.y,
                  Math.min(0.9, impactSpeed / 420),
                );
              } else {
                this.sound.playLand(impactSpeed);
                this.particles.emitLand(this.physics.state.x, this.physics.state.y, impactSpeed);
              }
            }
          },
          onStep: (speedRatio) => {
            const speed = Math.hypot(this.physics.state.vx, this.physics.state.vy) || 1;
            const dirX = this.physics.state.vx / speed;
            const dirY = this.physics.state.vy / speed;
            if (this.physics.state.waterDepth > 0.08 || this.physics.state.isSwimming) {
              this.sound.playWaterStep(speedRatio, this.physics.state.isSwimming);
              this.particles.emitWaterWake(
                this.physics.state.x,
                this.physics.state.y,
                dirX,
                dirY,
                this.physics.state.isSwimming,
              );
            } else {
              this.sound.playStep(speedRatio);
              this.particles.emitStep(this.physics.state.x, this.physics.state.y, dirX, dirY);
            }
          },
        },
        (x, y, rx, ry) => isWorldBlocked(this.world, x, y, rx, ry),
        { speedMultiplier, disableJump },
      );

      // Profundidade progressiva do mar e ativação automática da animação de nadar
      const targetDepth = getWaterDepthAt(this.world, player.x, player.y);
      const blendRate = targetDepth > player.waterDepth ? 9 : 11;
      player.waterDepth += (targetDepth - player.waterDepth) * Math.min(1, dt * blendRate);
      if (Math.abs(targetDepth - player.waterDepth) < 0.004) {
        player.waterDepth = targetDepth;
      }

      if (!player.isSwimming && player.waterDepth >= 0.94 && targetDepth >= SWIM_ENTER_DEPTH && player.grounded) {
        player.isSwimming = true;
        this.animator.setForcedAction('swimming');
        this.sound.playSplash(0.85);
        this.particles.emitWaterSplash(player.x, player.y, 0.95);
        this.callbacks.onActionChange?.('swimming');
        this.emitTelemetry(true);
      } else if (player.isSwimming && targetDepth < SWIM_EXIT_DEPTH) {
        player.isSwimming = false;
        if (this.animator.clearActionIf('swimming')) {
          this.callbacks.onActionChange?.(null);
        }
        this.emitTelemetry(true);
      }

      // Atualiza ciclo da pescaria (tempo de espera, mordida com som e encerramento)
      updateFishing(this.world.fishing, dt, {
        onCastSplash: (bx, by) => {
          this.sound.playSplash(0.42);
          this.particles.emitWaterSplash(bx, by, 0.55);
        },
        onBite: (bx, by) => {
          this.sound.playFishBite();
          this.particles.emitWaterSplash(bx, by, 0.9);
          this.emitTelemetry(true);
        },
        onBiteRipple: (bx, by) => {
          this.sound.playSplash(0.32);
          this.particles.emitWaterSplash(bx, by, 0.45);
        },
        onEscape: (bx, by) => {
          this.sound.playFishEscape();
          this.particles.emitWaterSplash(bx, by, 0.5);
          showWorldPopup(this.world.garden, this.physics.state.x, this.physics.state.y - 84, 'O peixe escapou...', '#fca5a5');
          this.animator.clearActionIf('fishing');
          this.callbacks.onActionChange?.(null);
          this.emitTelemetry(true);
        },
        onCatchEnd: () => {
          this.animator.clearActionIf('fishing');
          this.callbacks.onActionChange?.(null);
          this.emitTelemetry(true);
        },
      });

      this.particles.update(dt);
      const isFishingActive = this.world.fishing.phase !== 'idle';
      const pose = this.animator.update(dt, player, PLAYER_PHYSICS_CONFIG, {
        onKnock: (knockIndex) => {
          this.sound.playDoorKnock(knockIndex);
        },
        onActionEnd: (ended) => {
          if (ended === 'fishing') {
            cancelFishing(this.world.fishing);
          }
          this.callbacks.onActionChange?.(null);
        },
        fishingFrameIndex: isFishingActive ? getFishingFrameIndex(this.world.fishing) : undefined,
        fishingBobOffsetY: isFishingActive ? getFishingBobOffsetY(this.world.fishing) : undefined,
      });
      this.lastPose = pose;
      this.renderer.updateCamera(
        dt,
        player,
        this.viewportWidth,
        this.viewportHeight,
        ARENA_CONFIG,
      );
      this.renderer.render(
        this.ctx,
        this.viewportWidth,
        this.viewportHeight,
        ARENA_CONFIG,
        player,
        pose,
        this.sprites,
        this.particles,
        this.world,
        this.smoke,
        this.worldTime,
        this.activeCharacterId,
      );

      this.telemetryTimer += dt;
      if (this.telemetryTimer >= 0.065) {
        this.telemetryTimer = 0;
        this.emitTelemetry(false);
        this.emitGarden(false);
        this.emitFlowers(false);
      }
    } else if (this.mode === 'TITLE_MENU') {
      this.worldTime += dt;
      this.smoke.update(dt);
      updateWorldCrabs(this.world, dt);
      updatePigpen(
        this.world.pigpen,
        this.physics.state.x,
        this.physics.state.y,
        PLAYER_PHYSICS_CONFIG.footRadiusX,
        PLAYER_PHYSICS_CONFIG.footRadiusY,
        dt,
      );
      updateChickens(this.world.chickens, dt);
      updateSeagull(this.world.seagull, this.physics.state.x, this.physics.state.y, dt);
      updateTreeSwing(this.world.swing, this.physics.state.x, this.physics.state.y, dt);
      updatePetDog(
        this.world.dog,
        this.physics.state.x,
        this.physics.state.y,
        this.physics.state.facing,
        dt,
      );

      const idlePose = this.animator.update(dt, this.physics.state, PLAYER_PHYSICS_CONFIG);
      this.lastPose = idlePose;
      this.renderer.updateCamera(
        dt,
        this.physics.state,
        this.viewportWidth,
        this.viewportHeight,
        ARENA_CONFIG,
      );
      this.renderer.render(
        this.ctx,
        this.viewportWidth,
        this.viewportHeight,
        ARENA_CONFIG,
        this.physics.state,
        idlePose,
        this.sprites,
        this.particles,
        this.world,
        this.smoke,
        this.worldTime,
        this.activeCharacterId,
      );
    } else {
      const frozenPose =
        this.lastPose ?? this.animator.update(0, this.physics.state, PLAYER_PHYSICS_CONFIG);
      this.lastPose = frozenPose;
      this.renderer.render(
        this.ctx,
        this.viewportWidth,
        this.viewportHeight,
        ARENA_CONFIG,
        this.physics.state,
        frozenPose,
        this.sprites,
        this.particles,
        this.world,
        this.smoke,
        this.worldTime,
        this.activeCharacterId,
      );
    }
  }

  private emitTelemetry(force: boolean): void {
    if (!this.callbacks.onTelemetry) return;
    const p = this.physics.state;
    const animState = this.animator.getState();
    const activeAction = this.animator.getActiveAction();
    const xMeters = Math.round((p.x / ARENA_CONFIG.tileSize) * 10) / 10;
    const yMeters = Math.round((p.y / ARENA_CONFIG.tileSize) * 10) / 10;
    const zMeters = Math.round((p.z / 80) * 10) / 10;
    const speed = Math.round(Math.hypot(p.vx, p.vy));

    const depthPct = Math.round(p.waterDepth * 100);
    const swingState = getSwingInteractionState(this.world.swing);
    const dogState = getDogTelemetryState(this.world.dog);
    const canFish = canFishAt(this.world, p);
    const fishingPhase = this.world.fishing.phase;
    const chairState = getChairInteractionState(this.world.breakfastChair);
    const key = `${xMeters}|${yMeters}|${zMeters}|${speed}|${p.grounded}|${p.facing}|${animState}|${activeAction ?? ''}|${depthPct}|${p.isSwimming}|${swingState}|${dogState}|${canFish}|${fishingPhase}|${chairState}`;
    if (!force && key === this.lastTelemetryKey) return;
    this.lastTelemetryKey = key;

    this.callbacks.onTelemetry({
      xMeters,
      yMeters,
      zMeters,
      speed,
      grounded: p.grounded,
      facing: p.facing,
      animState,
      activeAction,
      waterDepth: p.waterDepth,
      isSwimming: p.isSwimming,
      swingState,
      dogState,
      canFish,
      fishingPhase,
      chairState,
    });
  }

  private emitGarden(force: boolean): void {
    if (!this.callbacks.onGardenChange) return;
    const snap = getGardenSnapshot(this.world.garden, this.physics.state.x, this.physics.state.y);
    const key = `${snap.revision}|${snap.nearGarden}|${snap.nearCrate}|${snap.targetPlot?.id ?? -1}|${snap.selectedSeed}`;
    if (!force && key === this.lastGardenKey) return;
    this.lastGardenKey = key;
    this.callbacks.onGardenChange(snap);
  }

  private emitFlowers(force: boolean): void {
    if (!this.callbacks.onFlowerChange) return;
    const snap = getFlowerSnapshot(
      this.world.flowers,
      this.world.bushes,
      this.physics.state.x,
      this.physics.state.y,
    );
    const key = `${snap.revision}|${snap.heldBouquet ?? ''}|${snap.nearBush?.id ?? ''}|${snap.nearBush?.cooldownSec ?? 0}|${snap.nearSpot?.id ?? ''}|${snap.nearSpot?.placedFlower ?? ''}`;
    if (!force && key === this.lastFlowerKey) return;
    this.lastFlowerKey = key;
    this.callbacks.onFlowerChange(snap);
  }
}
