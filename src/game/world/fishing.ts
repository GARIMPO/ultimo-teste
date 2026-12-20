import type { PlayerState } from '../types';
import { PIER_META } from './worldAssets';
import { getWaterStartX, isOnPier, type GeneratedWorld } from './worldMap';

export type FishingPhase = 'idle' | 'casting' | 'waiting' | 'bite' | 'caught';

export interface FishingState {
  phase: FishingPhase;
  phaseTimer: number;
  waitDuration: number;
  biteSplashTimer: number;
  bobberX: number;
  bobberY: number;
  rippleTime: number;
}

export interface FishingCallbacks {
  onCastSplash?: (x: number, y: number) => void;
  onBite?: (x: number, y: number) => void;
  onBiteRipple?: (x: number, y: number) => void;
  onEscape?: (x: number, y: number) => void;
  onCatchEnd?: () => void;
}

export function createInitialFishingState(): FishingState {
  return {
    phase: 'idle',
    phaseTimer: 0,
    waitDuration: 3.2,
    biteSplashTimer: 0,
    bobberX: 0,
    bobberY: 0,
    rippleTime: 0,
  };
}

/**
 * Permite pescar SOMENTE na beira do mar (água rasa ou areia molhada junto à espuma)
 * ou na beirada do cais sobre a água. Nunca permite em terra firme longe do mar nem nadando.
 */
export function canFishAt(world: GeneratedWorld, player: PlayerState): boolean {
  if (!player.grounded || player.isSwimming) {
    return false;
  }

  const waterStartX = getWaterStartX(world);

  // Caso 1: Beirada do cais/píer de madeira sobre o mar
  if (isOnPier(world, player.x, player.y)) {
    const nearTip = player.x >= PIER_META.walkRight - 96;
    const overWaterSide =
      player.x >= waterStartX - 28 &&
      (player.y <= PIER_META.walkTop + 34 || player.y >= PIER_META.walkBottom - 34);
    return nearTip || overWaterSide;
  }

  // Caso 2: Beira do mar (areia úmida encostada na espuma ou dentro da água rasa)
  const nearShoreLine = player.x >= waterStartX - 72;
  const notDeepWater = player.waterDepth < 0.92 && player.x < waterStartX + 120;
  return nearShoreLine && notDeepWater;
}

export function startFishing(state: FishingState, player: PlayerState): void {
  state.phase = 'casting';
  state.phaseTimer = 0;
  state.waitDuration = 2.4 + Math.random() * 2.8;
  state.biteSplashTimer = 0;
  state.rippleTime = 0;
  // A vara vira para a direita (mar aberto), alinhando a boia exatamente à frente do anzol
  state.bobberX = player.x + 86;
  state.bobberY = player.y - 2;
}

export function cancelFishing(state: FishingState): void {
  state.phase = 'idle';
  state.phaseTimer = 0;
  state.biteSplashTimer = 0;
  state.rippleTime = 0;
}

export function triggerHook(state: FishingState): boolean {
  if (state.phase !== 'bite') return false;
  state.phase = 'caught';
  state.phaseTimer = 0;
  state.biteSplashTimer = 0;
  return true;
}

export function updateFishing(
  state: FishingState,
  dt: number,
  callbacks: FishingCallbacks = {},
): void {
  if (state.phase === 'idle') return;

  state.phaseTimer += dt;
  state.rippleTime += dt;

  if (state.phase === 'casting') {
    if (state.phaseTimer >= 0.62) {
      state.phase = 'waiting';
      state.phaseTimer = 0;
      state.rippleTime = 0;
      callbacks.onCastSplash?.(state.bobberX, state.bobberY);
    }
    return;
  }

  if (state.phase === 'waiting') {
    if (state.phaseTimer >= state.waitDuration) {
      state.phase = 'bite';
      state.phaseTimer = 0;
      state.biteSplashTimer = 0.72;
      state.rippleTime = 0;
      callbacks.onBite?.(state.bobberX, state.bobberY);
    }
    return;
  }

  if (state.phase === 'bite') {
    state.biteSplashTimer -= dt;
    if (state.biteSplashTimer <= 0) {
      state.biteSplashTimer = 0.72;
      callbacks.onBiteRipple?.(state.bobberX, state.bobberY);
    }
    if (state.phaseTimer >= 2.95) {
      const bx = state.bobberX;
      const by = state.bobberY;
      cancelFishing(state);
      callbacks.onEscape?.(bx, by);
    }
    return;
  }

  if (state.phase === 'caught') {
    if (state.phaseTimer >= 1.55) {
      cancelFishing(state);
      callbacks.onCatchEnd?.();
    }
  }
}

/** Retorna o índice exato (0..4) dos sprites fishing_01..fishing_05 para Marcos e Clara */
export function getFishingFrameIndex(state: FishingState): number {
  switch (state.phase) {
    case 'casting':
      if (state.phaseTimer < 0.2) return 0; // segurando a vara
      if (state.phaseTimer < 0.42) return 1; // preparando o lançamento
      return 2; // linha lançada
    case 'waiting':
      // Alterna suavemente entre linha esticada (2) e boia boiando (3)
      return state.phaseTimer < 0.35 ? 2 : 3;
    case 'bite':
      return 3; // boia afundando com força!
    case 'caught':
      return 4; // comemorando com o peixe!
    default:
      return 0;
  }
}

/** Pequeno balanço vertical do personagem durante espera, mordida ou comemoração do peixe */
export function getFishingBobOffsetY(state: FishingState): number {
  switch (state.phase) {
    case 'waiting':
      return Math.sin(state.rippleTime * 2.8) * 0.9;
    case 'bite':
      return Math.sin(state.rippleTime * 24) * 2.4;
    case 'caught':
      return -Math.abs(Math.sin(state.phaseTimer * 9.5)) * 4.2;
    default:
      return 0;
  }
}
