import type { SpriteFrameMeta } from '../types';

export type SeagullPhase = 'idle' | 'takeoff' | 'flying' | 'gone';

export interface SeagullFrameMeta {
  id: string;
  src: string;
  width: number;
  height: number;
}

export interface SeagullState {
  phase: SeagullPhase;
  /** Posição atual dos pés/base da gaivota no mundo */
  x: number;
  y: number;
  /** Velocidade horizontal e vertical ao levantar voo */
  vx: number;
  vy: number;
  /** Altura acima da pedra (usada apenas para reduzir/suavizar a sombra) */
  altitude: number;
  /** Tempo acumulado na fase atual */
  phaseTime: number;
  /** Índice do frame atual dentro da lista da fase */
  frameIndex: number;
  /** Cronômetro da pose parada */
  idlePoseTimer: number;
  /** Sequência natural de poses enquanto empoleirada */
  idleStep: number;
  /** Opacidade (desvanece suavemente bem longe sobre o mar) */
  alpha: number;
}

const SG = '/assets/aistudio/seagull';

/** Escala proporcional ao personagem e à pedra grande da praia (~41px parada vs ~104px da Clara) */
export const SEAGULL_SCALE = 0.285;

/** Coordenadas da pedra grande da praia (beach_49_5) e do platô plano no topo */
export const SEAGULL_ROCK_META = {
  rockX: 1560,
  rockY: -1111.28,
  rockWidth: 128,
  rockHeight: 116,
  /** Centro da pedra usado para medir a aproximação do jogador */
  triggerCenterX: 1554,
  triggerCenterY: -1168,
  /** Distância em pixels em que a gaivota se assusta e levanta voo */
  scareRadius: 138,
  /** Distância para a gaivota voltar à pedra quando o jogador se afasta bastante da praia */
  respawnRadius: 980,
  /** Centro horizontal e superfície plana do topo da pedra onde ficam os pés */
  perchX: 1547,
  perchY: -1208,
} as const;

export const SEAGULL_IDLE_FRAMES: readonly SeagullFrameMeta[] = [
  { id: 'sg_idle_01', src: `${SG}/idle_01.png`, width: 147, height: 144 },
  { id: 'sg_idle_02', src: `${SG}/idle_02.png`, width: 148, height: 144 },
  { id: 'sg_idle_03', src: `${SG}/idle_03.png`, width: 135, height: 142 },
  { id: 'sg_idle_04', src: `${SG}/idle_04.png`, width: 145, height: 144 },
  { id: 'sg_idle_05', src: `${SG}/idle_05.png`, width: 149, height: 149 },
  { id: 'sg_idle_06', src: `${SG}/idle_06.png`, width: 148, height: 144 },
];

export const SEAGULL_TAKEOFF_FRAMES: readonly SeagullFrameMeta[] = [
  { id: 'sg_takeoff_01', src: `${SG}/takeoff_01.png`, width: 160, height: 109 },
  { id: 'sg_takeoff_02', src: `${SG}/takeoff_02.png`, width: 159, height: 149 },
  { id: 'sg_takeoff_03', src: `${SG}/takeoff_03.png`, width: 165, height: 164 },
  { id: 'sg_takeoff_04', src: `${SG}/takeoff_04.png`, width: 169, height: 133 },
  { id: 'sg_takeoff_05', src: `${SG}/takeoff_05.png`, width: 159, height: 162 },
  { id: 'sg_takeoff_06', src: `${SG}/takeoff_06.png`, width: 159, height: 164 },
];

export const SEAGULL_FLY_FRAMES: readonly SeagullFrameMeta[] = [
  { id: 'sg_fly_01', src: `${SG}/fly_01.png`, width: 163, height: 143 },
  { id: 'sg_fly_02', src: `${SG}/fly_02.png`, width: 164, height: 120 },
  { id: 'sg_fly_03', src: `${SG}/fly_03.png`, width: 164, height: 127 },
  { id: 'sg_fly_04', src: `${SG}/fly_04.png`, width: 171, height: 83 },
  { id: 'sg_fly_05', src: `${SG}/fly_05.png`, width: 162, height: 132 },
  { id: 'sg_fly_06', src: `${SG}/fly_06.png`, width: 169, height: 109 },
];

/** Sequência orgânica enquanto observa o mar em cima da pedra */
const IDLE_SEQUENCE: readonly { frame: number; duration: number }[] = [
  { frame: 0, duration: 2.2 },
  { frame: 4, duration: 1.5 },
  { frame: 1, duration: 1.2 },
  { frame: 5, duration: 1.8 },
  { frame: 2, duration: 1.4 },
  { frame: 3, duration: 0.9 },
  { frame: 0, duration: 2.0 },
];

export function getSeagullSpriteFrames(): SpriteFrameMeta[] {
  return [...SEAGULL_IDLE_FRAMES, ...SEAGULL_TAKEOFF_FRAMES, ...SEAGULL_FLY_FRAMES];
}

export function createInitialSeagullState(): SeagullState {
  return {
    phase: 'idle',
    x: SEAGULL_ROCK_META.perchX,
    y: SEAGULL_ROCK_META.perchY,
    vx: 0,
    vy: 0,
    altitude: 0,
    phaseTime: 0,
    frameIndex: 0,
    idlePoseTimer: IDLE_SEQUENCE[0].duration,
    idleStep: 0,
    alpha: 1,
  };
}

export function getSeagullCurrentFrame(seagull: SeagullState): SeagullFrameMeta {
  if (seagull.phase === 'idle') {
    return SEAGULL_IDLE_FRAMES[seagull.frameIndex % SEAGULL_IDLE_FRAMES.length];
  }
  if (seagull.phase === 'takeoff') {
    const idx = Math.max(0, Math.min(SEAGULL_TAKEOFF_FRAMES.length - 1, seagull.frameIndex));
    return SEAGULL_TAKEOFF_FRAMES[idx];
  }
  return SEAGULL_FLY_FRAMES[seagull.frameIndex % SEAGULL_FLY_FRAMES.length];
}

export function updateSeagull(
  seagull: SeagullState,
  playerX: number,
  playerY: number,
  dt: number,
): void {
  const distToRock = Math.hypot(
    playerX - SEAGULL_ROCK_META.triggerCenterX,
    playerY - SEAGULL_ROCK_META.triggerCenterY,
  );

  if (seagull.phase === 'idle') {
    seagull.phaseTime += dt;
    seagull.idlePoseTimer -= dt;
    if (seagull.idlePoseTimer <= 0) {
      seagull.idleStep = (seagull.idleStep + 1) % IDLE_SEQUENCE.length;
      seagull.frameIndex = IDLE_SEQUENCE[seagull.idleStep].frame;
      seagull.idlePoseTimer = IDLE_SEQUENCE[seagull.idleStep].duration;
    }

    if (distToRock < SEAGULL_ROCK_META.scareRadius) {
      seagull.phase = 'takeoff';
      seagull.phaseTime = 0;
      seagull.frameIndex = 0;
      seagull.vx = 52;
      seagull.vy = -34;
    }
    return;
  }

  if (seagull.phase === 'takeoff') {
    seagull.phaseTime += dt;
    const takeoffFps = 10.5;
    const rawIdx = Math.floor(seagull.phaseTime * takeoffFps);

    // Pequena agachada no primeiro frame antes de saltar para o ar
    if (rawIdx === 0) {
      seagull.vx = 18;
      seagull.vy = 0;
    } else {
      seagull.vx = Math.min(220, seagull.vx + 360 * dt);
      seagull.vy = Math.max(-118, seagull.vy - 180 * dt);
    }

    seagull.x += seagull.vx * dt;
    seagull.y += seagull.vy * dt;
    seagull.altitude = Math.max(0, SEAGULL_ROCK_META.perchY - seagull.y);

    if (rawIdx >= SEAGULL_TAKEOFF_FRAMES.length) {
      seagull.phase = 'flying';
      seagull.phaseTime = 0;
      seagull.frameIndex = 0;
      seagull.vx = 232;
      seagull.vy = -96;
    } else {
      seagull.frameIndex = rawIdx;
    }
    return;
  }

  if (seagull.phase === 'flying') {
    seagull.phaseTime += dt;
    seagull.frameIndex = Math.floor(seagull.phaseTime * 11) % SEAGULL_FLY_FRAMES.length;
    const waveVy = Math.sin(seagull.phaseTime * 5.2) * 18;
    seagull.x += seagull.vx * dt;
    seagull.y += (seagull.vy + waveVy) * dt;
    seagull.altitude = Math.max(0, SEAGULL_ROCK_META.perchY - seagull.y);

    const flyDist = Math.hypot(
      seagull.x - SEAGULL_ROCK_META.perchX,
      seagull.y - SEAGULL_ROCK_META.perchY,
    );
    if (flyDist > 740) {
      seagull.alpha = Math.max(0, 1 - (flyDist - 740) / 220);
    }
    if (flyDist > 960) {
      seagull.phase = 'gone';
      seagull.alpha = 0;
    }
    return;
  }

  // Quando o jogador sai bem longe da praia, a gaivota retorna para a pedra
  if (seagull.phase === 'gone' && distToRock > SEAGULL_ROCK_META.respawnRadius) {
    const reset = createInitialSeagullState();
    Object.assign(seagull, reset);
  }
}
