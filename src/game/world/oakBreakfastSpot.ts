import type { CharacterId, SpriteFrameMeta } from '../types';
import type { SolidRect } from './worldMap';

export type ChairSide = 'left' | 'right';
export type ChairInteractionState =
  | 'idle'
  | 'near_left'
  | 'near_right'
  | 'sitting_left'
  | 'sitting_right';

export interface BreakfastChairState {
  /** Qual cadeira está ocupada no momento (null = livre) */
  occupied: ChairSide | null;
  /** Cadeira mais próxima do jogador quando em pé */
  nearby: ChairSide | null;
  /** Cooldown curto para evitar sentar/levantar duas vezes seguidas no mesmo toque */
  cooldown: number;
}

export const GRAND_OAK_TREE_META = {
  id: 'grand_oak_tree',
  src: '/assets/aistudio/world/grand_oak_tree.png',
  width: 920,
  height: 740,
  /** Exatamente na posição de referência da personagem na imagem enviada */
  x: -1272,
  y: 62,
  drawWidth: 540,
  drawHeight: 434,
  /** Proporção vertical da base das raízes dentro do PNG (666 / 740) */
  anchorYRatio: 0.9,
  /** Retângulo sólido apenas no miolo do tronco para permitir andar ao redor */
  solidRect: {
    left: -1316,
    right: -1228,
    top: 24,
    bottom: 70,
  } satisfies SolidRect,
} as const;

export const COOP_OAK_TREE_META = {
  id: 'coop_oak_tree',
  src: '/assets/aistudio/world/coop_oak_tree.png',
  width: 630,
  height: 740,
  /** Exatamente na posição de referência da Clara ao lado do galinheiro */
  x: -2160,
  y: -688,
  drawWidth: 340,
  drawHeight: 399,
  /** Proporção vertical da base das raízes dentro do PNG (668 / 740) */
  anchorYRatio: 0.9,
  /** Colisão apenas no miolo do tronco (mantém 86px livres até o galinheiro) */
  solidRect: {
    left: -2196,
    right: -2124,
    top: -718,
    bottom: -678,
  } satisfies SolidRect,
} as const;

export const CAMP_OAK_TREE_META = {
  id: 'camp_oak_tree',
  src: '/assets/aistudio/world/coop_oak_tree.png',
  width: 630,
  height: 740,
  /** Atrás e à esquerda da barraca, na posição de referência da Clara */
  x: 455,
  y: -1310,
  drawWidth: 320,
  drawHeight: 376,
  /** Proporção vertical da base das raízes dentro do PNG (668 / 740) */
  anchorYRatio: 0.9,
  /** Colisão apenas no miolo do tronco para circular livremente em volta */
  solidRect: {
    left: 422,
    right: 488,
    top: -1342,
    bottom: -1302,
  } satisfies SolidRect,
} as const;

export const BREAKFAST_TABLE_META = {
  id: 'oak_breakfast_table',
  src: '/assets/aistudio/world/breakfast_table.png',
  width: 868,
  height: 598,
  /** Logo abaixo da árvore frondosa, dentro da sombra top-down da copa */
  x: -1272,
  y: 240,
  /** Escala generosa para acomodar Marcos e Clara sentados no tamanho real */
  drawWidth: 224,
  drawHeight: 154,
  /** Retângulo sólido cobrindo mesa e cadeiras (mantém 76px livres até o tronco da árvore) */
  solidRect: {
    left: -1374,
    right: -1170,
    top: 146,
    bottom: 230,
  } satisfies SolidRect,
  /** Assentos exatos das cadeiras diagonais medidos no PNG 868×598 */
  chairs: {
    left: {
      seatRx: 0.138,
      seatRy: 0.432,
      interactRadius: 88,
      dismountOffsetX: -136,
      dismountOffsetY: -62,
    },
    right: {
      seatRx: 0.892,
      seatRy: 0.442,
      interactRadius: 88,
      dismountOffsetX: 138,
      dismountOffsetY: -62,
    },
  },
  /** Recorte do tampo e da toalha (frente da mesa) para encaixar as pernas naturalmente embaixo da mesa */
  tabletopClipLeft: [
    [0.24, 0.34],
    [0.214, 0.395],
    [0.205, 0.455],
    [0.208, 0.515],
    [0.228, 0.585],
    [0.258, 0.635],
    [0.258, 0.72],
    [0.415, 0.785],
    [0.416, 0.7],
    [0.5, 0.7],
    [0.5, 0.34],
  ] as readonly (readonly [number, number])[],
  tabletopClipRight: [
    [0.5, 0.34],
    [0.755, 0.34],
    [0.79, 0.395],
    [0.808, 0.458],
    [0.805, 0.525],
    [0.795, 0.595],
    [0.768, 0.655],
    [0.68, 0.695],
    [0.5, 0.7],
  ] as readonly (readonly [number, number])[],
} as const;

/** Sprites sentados na diagonal segurando a caneca (tamanho 1:1 fiel ao personagem em pé) */
export const SEATED_TEA_SPRITES: Record<
  CharacterId,
  {
    id: string;
    src: string;
    width: number;
    height: number;
    drawWidth: number;
    drawHeight: number;
    /** Fração horizontal/vertical do quadril que apoia no centro do assento da cadeira */
    hipAnchorX: number;
    hipAnchorY: number;
  }
> = {
  marcos: {
    id: 'marcos_sit_tea',
    src: '/assets/aistudio/world/marcos_sit_tea.png',
    width: 682,
    height: 1114,
    drawWidth: 68,
    drawHeight: 111,
    hipAnchorX: 0.34,
    hipAnchorY: 0.68,
  },
  clara: {
    id: 'clara_sit_tea',
    src: '/assets/aistudio/world/clara_sit_tea.png',
    width: 730,
    height: 1090,
    drawWidth: 74,
    drawHeight: 110,
    hipAnchorX: 0.34,
    hipAnchorY: 0.67,
  },
};

export function createInitialBreakfastChairState(): BreakfastChairState {
  return {
    occupied: null,
    nearby: null,
    cooldown: 0,
  };
}

export function getChairSeatWorldPos(side: ChairSide): { x: number; y: number } {
  const tableLeft = BREAKFAST_TABLE_META.x - BREAKFAST_TABLE_META.drawWidth * 0.5;
  const tableTop = BREAKFAST_TABLE_META.y - BREAKFAST_TABLE_META.drawHeight;
  const chair = BREAKFAST_TABLE_META.chairs[side];
  return {
    x: tableLeft + BREAKFAST_TABLE_META.drawWidth * chair.seatRx,
    y: tableTop + BREAKFAST_TABLE_META.drawHeight * chair.seatRy,
  };
}

export function getChairDismountWorldPos(side: ChairSide): { x: number; y: number } {
  const chair = BREAKFAST_TABLE_META.chairs[side];
  return {
    x: BREAKFAST_TABLE_META.x + chair.dismountOffsetX,
    y: BREAKFAST_TABLE_META.y + chair.dismountOffsetY,
  };
}

export function updateBreakfastChairs(
  state: BreakfastChairState,
  playerX: number,
  playerY: number,
  dt: number,
): void {
  if (state.cooldown > 0) {
    state.cooldown = Math.max(0, state.cooldown - dt);
  }
  if (state.occupied !== null) {
    state.nearby = state.occupied;
    return;
  }

  const leftPos = getChairSeatWorldPos('left');
  const rightPos = getChairSeatWorldPos('right');
  const leftDist = Math.hypot(playerX - (leftPos.x - 18), playerY - (leftPos.y + 38));
  const rightDist = Math.hypot(playerX - (rightPos.x + 18), playerY - (rightPos.y + 38));
  const leftOk = leftDist <= BREAKFAST_TABLE_META.chairs.left.interactRadius;
  const rightOk = rightDist <= BREAKFAST_TABLE_META.chairs.right.interactRadius;

  if (leftOk && (!rightOk || leftDist <= rightDist)) {
    state.nearby = 'left';
  } else if (rightOk) {
    state.nearby = 'right';
  } else {
    state.nearby = null;
  }
}

export function findChairAtWorldPoint(wx: number, wy: number): ChairSide | null {
  const tableLeft = BREAKFAST_TABLE_META.x - BREAKFAST_TABLE_META.drawWidth * 0.5;
  const tableTop = BREAKFAST_TABLE_META.y - BREAKFAST_TABLE_META.drawHeight;
  const w = BREAKFAST_TABLE_META.drawWidth;
  const h = BREAKFAST_TABLE_META.drawHeight;

  if (wy < tableTop - 8 || wy > BREAKFAST_TABLE_META.y + 10) return null;
  if (wx >= tableLeft - 14 && wx <= tableLeft + w * 0.30) return 'left';
  if (wx >= tableLeft + w * 0.70 && wx <= tableLeft + w + 14) return 'right';
  return null;
}

export function getChairInteractionState(state: BreakfastChairState): ChairInteractionState {
  if (state.occupied === 'left') return 'sitting_left';
  if (state.occupied === 'right') return 'sitting_right';
  if (state.nearby === 'left') return 'near_left';
  if (state.nearby === 'right') return 'near_right';
  return 'idle';
}

export function getOakBreakfastSpriteFrames(): SpriteFrameMeta[] {
  return [
    {
      id: GRAND_OAK_TREE_META.id,
      src: GRAND_OAK_TREE_META.src,
      width: GRAND_OAK_TREE_META.width,
      height: GRAND_OAK_TREE_META.height,
    },
    {
      id: BREAKFAST_TABLE_META.id,
      src: BREAKFAST_TABLE_META.src,
      width: BREAKFAST_TABLE_META.width,
      height: BREAKFAST_TABLE_META.height,
    },
    {
      id: SEATED_TEA_SPRITES.marcos.id,
      src: SEATED_TEA_SPRITES.marcos.src,
      width: SEATED_TEA_SPRITES.marcos.width,
      height: SEATED_TEA_SPRITES.marcos.height,
    },
    {
      id: SEATED_TEA_SPRITES.clara.id,
      src: SEATED_TEA_SPRITES.clara.src,
      width: SEATED_TEA_SPRITES.clara.width,
      height: SEATED_TEA_SPRITES.clara.height,
    },
    {
      id: COOP_OAK_TREE_META.id,
      src: COOP_OAK_TREE_META.src,
      width: COOP_OAK_TREE_META.width,
      height: COOP_OAK_TREE_META.height,
    },
  ];
}

export function getOakBreakfastSolidRects(): SolidRect[] {
  return [
    { ...GRAND_OAK_TREE_META.solidRect },
    { ...BREAKFAST_TABLE_META.solidRect },
    { ...COOP_OAK_TREE_META.solidRect },
    { ...CAMP_OAK_TREE_META.solidRect },
  ];
}

/**
 * Sombra de árvore em vista estritamente top-down (visão de cima):
 * copa arredondada formada por lóbulos de folhagem orgânicos e clareiras suaves de sol,
 * sem caule/tronco saindo da borda inferior.
 */
export class OakCanopyShadowCache {
  private canvas: HTMLCanvasElement | null = null;

  public getShadowCanvas(): HTMLCanvasElement | null {
    if (this.canvas) return this.canvas;

    const w = 580;
    const h = 360;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext('2d');
    if (!tctx) return null;

    // 1. Forma orgânica top-down da copa (anel cheio de lóbulos folhosos sem tronco!)
    tctx.fillStyle = '#0f260c';
    tctx.beginPath();
    tctx.ellipse(cx, cy, 206, 118, 0, 0, Math.PI * 2);
    tctx.fill();

    // Lóbulos externos arredondados simulando galhos e folhas vistos de cima
    const lobes: [number, number, number, number, number][] = [
      // [angleDeg, distRx, distRy, lobeRx, lobeRy]
      [0, 198, 108, 66, 46],
      [24, 202, 112, 62, 44],
      [48, 204, 116, 68, 46],
      [72, 196, 122, 64, 44],
      [96, 196, 122, 68, 44],
      [122, 200, 118, 66, 46],
      [148, 202, 112, 64, 44],
      [174, 200, 108, 66, 46],
      [200, 202, 110, 62, 44],
      [226, 204, 114, 68, 46],
      [252, 198, 118, 66, 44],
      [278, 198, 118, 66, 44],
      [304, 204, 114, 68, 46],
      [332, 200, 110, 62, 44],
    ];
    for (const [deg, dx, dy, lr, ly] of lobes) {
      const rad = (deg * Math.PI) / 180;
      const lx = cx + Math.cos(rad) * dx;
      const lyPos = cy + Math.sin(rad) * dy;
      tctx.beginPath();
      tctx.ellipse(lx, lyPos, lr, ly, rad * 0.25, 0, Math.PI * 2);
      tctx.fill();
    }

    // 2. Gradiente verde-sombra natural (mais denso sob a copa, mais suave nas pontas)
    tctx.globalCompositeOperation = 'source-in';
    const grad = tctx.createRadialGradient(cx, cy, 24, cx, cy, 275);
    grad.addColorStop(0, 'rgba(14, 36, 12, 0.34)');
    grad.addColorStop(0.68, 'rgba(16, 40, 14, 0.28)');
    grad.addColorStop(1, 'rgba(16, 40, 14, 0.14)');
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, w, h);

    // 3. Pequenas clareiras suaves de sol filtrado entre as folhas
    tctx.globalCompositeOperation = 'destination-out';
    const dapples: [number, number, number, number][] = [
      [-115, -44, 20, 11],
      [-42, -62, 16, 9],
      [68, -50, 18, 10],
      [138, -14, 19, 10],
      [-132, 34, 17, 10],
      [-58, 60, 18, 10],
      [48, 68, 16, 9],
      [118, 42, 15, 9],
    ];
    for (const [ox, oy, rx, ry] of dapples) {
      const gx = cx + ox;
      const gy = cy + oy;
      const sg = tctx.createRadialGradient(gx, gy, 1, gx, gy, rx);
      sg.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      tctx.fillStyle = sg;
      tctx.beginPath();
      tctx.ellipse(gx, gy, rx, ry, -0.15, 0, Math.PI * 2);
      tctx.fill();
    }

    // 4. Desfoque suave para integração perfeita na grama
    ctx.save();
    ctx.filter = 'blur(4px)';
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();

    this.canvas = canvas;
    return canvas;
  }
}
