import type { SpriteFrameMeta } from '../types';
import type { SolidRect } from './worldMap';

export type BushVariant =
  | 'round'
  | 'hedge'
  | 'berry'
  | 'whiteFlower'
  | 'small'
  | 'pinkFlower';

export const BUSH_SHEET_SRC =
  '/assets/aistudio/9b2f0ff3-6f36-45f2-ac4d-fd1a5150f6f6_6774bec3.webp';

export interface BushVariantMeta {
  variant: BushVariant;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  drawWidth: number;
  drawHeight: number;
  shadowRadiusX: number;
  shadowRadiusY: number;
  /** Colisão apenas no miolo da base para manter Y-sort natural na copa */
  colliderHalfW: number;
  colliderTopOffset: number;
  colliderBottomOffset: number;
}

export interface BushInstance {
  id: string;
  variant: BushVariant;
  /** Base central do arbusto no mundo (usada para Y-sort, sombra e colisão) */
  x: number;
  y: number;
  flipX: boolean;
  scale: number;
  swayPhase: number;
}

/** Recortes exatos da folha 1152×864 (3×2) com fundo transparente */
export const BUSH_VARIANTS: Record<BushVariant, BushVariantMeta> = {
  round: {
    variant: 'round',
    sx: 77,
    sy: 133,
    sw: 267,
    sh: 258,
    drawWidth: 112,
    drawHeight: 108,
    shadowRadiusX: 44,
    shadowRadiusY: 13,
    colliderHalfW: 36,
    colliderTopOffset: 28,
    colliderBottomOffset: 2,
  },
  hedge: {
    variant: 'hedge',
    sx: 401,
    sy: 141,
    sw: 352,
    sh: 246,
    drawWidth: 150,
    drawHeight: 105,
    shadowRadiusX: 60,
    shadowRadiusY: 14,
    colliderHalfW: 54,
    colliderTopOffset: 28,
    colliderBottomOffset: 2,
  },
  berry: {
    variant: 'berry',
    sx: 793,
    sy: 134,
    sw: 289,
    sh: 256,
    drawWidth: 124,
    drawHeight: 110,
    shadowRadiusX: 48,
    shadowRadiusY: 14,
    colliderHalfW: 40,
    colliderTopOffset: 28,
    colliderBottomOffset: 2,
  },
  whiteFlower: {
    variant: 'whiteFlower',
    sx: 71,
    sy: 498,
    sw: 286,
    sh: 253,
    drawWidth: 114,
    drawHeight: 101,
    shadowRadiusX: 44,
    shadowRadiusY: 13,
    colliderHalfW: 36,
    colliderTopOffset: 26,
    colliderBottomOffset: 2,
  },
  small: {
    variant: 'small',
    sx: 468,
    sy: 533,
    sw: 215,
    sh: 213,
    drawWidth: 82,
    drawHeight: 81,
    shadowRadiusX: 30,
    shadowRadiusY: 10,
    colliderHalfW: 24,
    colliderTopOffset: 22,
    colliderBottomOffset: 2,
  },
  pinkFlower: {
    variant: 'pinkFlower',
    sx: 786,
    sy: 494,
    sw: 299,
    sh: 257,
    drawWidth: 120,
    drawHeight: 103,
    shadowRadiusX: 46,
    shadowRadiusY: 13,
    colliderHalfW: 38,
    colliderTopOffset: 26,
    colliderBottomOffset: 2,
  },
};

export function getBushSpriteFrames(): SpriteFrameMeta[] {
  return [
    {
      id: 'bushes_sheet',
      src: BUSH_SHEET_SRC,
      width: 1152,
      height: 864,
    },
  ];
}

/**
 * Posiciona os 3 grupos de arbustos sem conflitar com nenhum objeto do mapa:
 * 1) 5 arbustos frutíferos acima do galinheiro (perto do limite norte, onde foram removidos).
 * 2) Arbustos de flores (brancas e rosas) emoldurando a casa principal sem bloquear
 *    a entrada de pedra, spawn (-292, 120), casinha do cachorro, poço, balanço ou horta.
 * 3) Demais arbustos (redondo, cerca-viva e pequeno) ao longo da borda sul do gramado,
 *    bem afastados dos coqueiros (x >= 1002) e da praia (x >= 1280).
 */
export function createWorldBushes(): BushInstance[] {
  return [
    // 1. Exatamente 5 arbustos frutíferos acima do galinheiro
    { id: 'berry_n1', variant: 'berry', x: -2140, y: -1435, flipX: false, scale: 1.0, swayPhase: 0.2 },
    { id: 'berry_n2', variant: 'berry', x: -1980, y: -1462, flipX: true, scale: 1.08, swayPhase: 1.1 },
    { id: 'berry_n3', variant: 'berry', x: -1820, y: -1418, flipX: false, scale: 0.98, swayPhase: 2.0 },
    { id: 'berry_n4', variant: 'berry', x: -1655, y: -1460, flipX: true, scale: 1.08, swayPhase: 2.9 },
    { id: 'berry_n5', variant: 'berry', x: -1490, y: -1428, flipX: false, scale: 1.02, swayPhase: 3.8 },

    // 2. Arbustos de flores perto da casa principal (agrupados perto da cerca esquerda)
    { id: 'flower_house_w1', variant: 'whiteFlower', x: -580, y: -25, flipX: false, scale: 0.98, swayPhase: 0.5 },
    { id: 'flower_house_w2', variant: 'pinkFlower', x: -582, y: -128, flipX: false, scale: 0.96, swayPhase: 1.4 },
    { id: 'flower_house_s1', variant: 'pinkFlower', x: -692, y: -108, flipX: false, scale: 0.96, swayPhase: 2.3 },
    { id: 'flower_house_s2', variant: 'whiteFlower', x: -635, y: -216, flipX: true, scale: 0.95, swayPhase: 3.1 },
    { id: 'flower_house_e1', variant: 'pinkFlower', x: 590, y: 42, flipX: true, scale: 1.0, swayPhase: 4.0 },
    { id: 'flower_house_e2', variant: 'whiteFlower', x: 585, y: -155, flipX: false, scale: 0.94, swayPhase: 4.9 },

    // 3. Outros arbustos (redondo, cerca-viva e pequeno) na parte de baixo do mapa
    { id: 'south_bush_1', variant: 'round', x: -2140, y: 1455, flipX: false, scale: 1.04, swayPhase: 0.3 },
    { id: 'south_bush_2', variant: 'hedge', x: -1880, y: 1485, flipX: false, scale: 1.02, swayPhase: 1.0 },
    { id: 'south_bush_3', variant: 'small', x: -1630, y: 1440, flipX: true, scale: 1.02, swayPhase: 1.7 },
    { id: 'south_bush_4', variant: 'round', x: -1370, y: 1480, flipX: true, scale: 1.06, swayPhase: 2.4 },
    { id: 'south_bush_5', variant: 'hedge', x: -1090, y: 1460, flipX: true, scale: 1.0, swayPhase: 3.1 },
    { id: 'south_bush_6', variant: 'small', x: -820, y: 1490, flipX: false, scale: 1.0, swayPhase: 3.8 },
    { id: 'south_bush_7', variant: 'round', x: -555, y: 1455, flipX: false, scale: 1.05, swayPhase: 4.5 },
    { id: 'south_bush_8', variant: 'hedge', x: -275, y: 1485, flipX: false, scale: 1.04, swayPhase: 5.2 },
    { id: 'south_bush_9', variant: 'small', x: 10, y: 1445, flipX: true, scale: 1.04, swayPhase: 0.8 },
    { id: 'south_bush_10', variant: 'round', x: 280, y: 1480, flipX: true, scale: 1.02, swayPhase: 1.5 },
    { id: 'south_bush_11', variant: 'hedge', x: 560, y: 1465, flipX: true, scale: 1.0, swayPhase: 2.2 },
    { id: 'south_bush_12', variant: 'small', x: 805, y: 1490, flipX: false, scale: 0.98, swayPhase: 2.9 },
  ];
}

export function getBushSolidRects(bushes: BushInstance[]): SolidRect[] {
  return bushes.map((bush) => {
    const meta = BUSH_VARIANTS[bush.variant];
    const hw = meta.colliderHalfW * bush.scale;
    return {
      left: bush.x - hw,
      right: bush.x + hw,
      top: bush.y - meta.colliderTopOffset * bush.scale,
      bottom: bush.y + meta.colliderBottomOffset * bush.scale,
    };
  });
}
