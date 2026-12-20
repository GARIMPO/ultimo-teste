import type { FlowerType } from './flowers';

export interface FlowerSpriteSet {
  bouquet: HTMLCanvasElement;
  bouquetDataUrl: string;
  vase: HTMLCanvasElement;
  vaseDataUrl: string;
}

const OUTLINE = '#232d1b';
const LEAF_DARK = '#2d4d20';
const LEAF_MID = '#426e2a';
const LEAF_LIGHT = '#629438';
const STEM_DARK = '#335424';
const STEM_LIGHT = '#527e35';

const RIBBON_MAIN = '#d97706';
const RIBBON_LIGHT = '#fbbf24';
const RIBBON_DARK = '#92400e';
const WRAP_LIGHT = '#f5ead6';
const WRAP_MID = '#e4cfa8';
const WRAP_DARK = '#be9d6b';

const VASE_OUTLINE = '#3d2a1c';
const VASE_LIGHT = '#fff9ed';
const VASE_MID = '#ede0c8';
const VASE_DARK = '#c8b290';
const VASE_BAND = '#b45309';

// Paleta exata retirada dos arbustos em /assets/aistudio/9b2f0ff3-6f36-45f2-ac4d-fd1a5150f6f6_6774bec3.webp
const PINK_FLOWER = {
  outer: '#6b1d45',
  dark: '#d64580',
  mid: '#ec6ea1',
  light: '#f9a8c9',
  centerOuter: '#c97a16',
  center: '#f7c948',
  centerHi: '#fff3a1',
};

const WHITE_FLOWER = {
  outer: '#5d6647',
  shadow: '#cfd4c4',
  mid: '#f5f6ee',
  light: '#ffffff',
  centerOuter: '#b4690e',
  center: '#f5b82e',
  centerHi: '#fff3a1',
};

const YELLOW_FLOWER = {
  outer: '#6e5214',
  dark: '#d9961e',
  mid: '#f2c144',
  light: '#ffe47a',
  centerOuter: '#99520a',
  center: '#f59e0b',
  centerHi: '#fff7c2',
};

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/**
 * Desenha uma flor de 5 pétalas rosa (idêntica ao arbusto pinkFlower).
 */
function drawPinkBloom(ctx: CanvasRenderingContext2D, cx: number, cy: number, big = true): void {
  if (!big) {
    // Botão / flor menor de 5 pétalas
    const petals: [number, number][] = [
      [0, -2],
      [2, 0],
      [1, 2],
      [-1, 2],
      [-2, 0],
    ];
    for (const [dx, dy] of petals) {
      px(ctx, cx + dx - 1, cy + dy - 1, PINK_FLOWER.outer, 3, 3);
    }
    for (const [dx, dy] of petals) {
      px(ctx, cx + dx, cy + dy, PINK_FLOWER.mid, 1, 1);
    }
    px(ctx, cx, cy - 1, PINK_FLOWER.light);
    px(ctx, cx, cy, PINK_FLOWER.center);
    return;
  }

  // Contorno externo orgânico
  px(ctx, cx - 2, cy - 4, PINK_FLOWER.outer, 5, 2);
  px(ctx, cx - 4, cy - 2, PINK_FLOWER.outer, 9, 5);
  px(ctx, cx - 3, cy + 2, PINK_FLOWER.outer, 7, 3);
  px(ctx, cx - 1, cy + 4, PINK_FLOWER.outer, 3, 1);

  // Pétalas principais
  px(ctx, cx - 1, cy - 3, PINK_FLOWER.mid, 3, 2);
  px(ctx, cx - 3, cy - 1, PINK_FLOWER.mid, 7, 3);
  px(ctx, cx - 2, cy + 1, PINK_FLOWER.mid, 5, 2);

  // Brilho superior de cada pétala
  px(ctx, cx - 1, cy - 3, PINK_FLOWER.light, 2, 1);
  px(ctx, cx - 3, cy - 1, PINK_FLOWER.light, 1, 1);
  px(ctx, cx + 2, cy - 1, PINK_FLOWER.light, 2, 1);
  px(ctx, cx - 2, cy + 2, PINK_FLOWER.dark, 1, 1);
  px(ctx, cx + 2, cy + 2, PINK_FLOWER.dark, 1, 1);

  // Separadores sutis entre pétalas
  px(ctx, cx, cy - 2, PINK_FLOWER.dark);
  px(ctx, cx - 2, cy, PINK_FLOWER.dark);
  px(ctx, cx + 2, cy, PINK_FLOWER.dark);
  px(ctx, cx, cy + 2, PINK_FLOWER.dark);

  // Miolo dourado
  px(ctx, cx - 1, cy - 1, PINK_FLOWER.centerOuter, 3, 3);
  px(ctx, cx, cy, PINK_FLOWER.center);
  px(ctx, cx - 1, cy, PINK_FLOWER.centerHi);
}

/**
 * Desenha um botão de flor rosa lateral (como nos galhos do arbusto pinkFlower).
 */
function drawPinkBud(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  px(ctx, cx - 1, cy - 2, PINK_FLOWER.outer, 3, 4);
  px(ctx, cx, cy - 1, PINK_FLOWER.mid, 1, 2);
  px(ctx, cx, cy - 1, PINK_FLOWER.light);
  px(ctx, cx - 1, cy + 1, LEAF_DARK, 3, 1);
  px(ctx, cx, cy + 1, LEAF_MID);
}

/**
 * Desenha uma flor branca de 4/5 pétalas (idêntica ao arbusto whiteFlower).
 */
function drawWhiteBloom(ctx: CanvasRenderingContext2D, cx: number, cy: number, big = true): void {
  if (!big) {
    px(ctx, cx - 1, cy - 2, WHITE_FLOWER.outer, 3, 5);
    px(ctx, cx - 2, cy - 1, WHITE_FLOWER.outer, 5, 3);
    px(ctx, cx, cy - 1, WHITE_FLOWER.light, 1, 3);
    px(ctx, cx - 1, cy, WHITE_FLOWER.mid, 3, 1);
    px(ctx, cx, cy, WHITE_FLOWER.center);
    return;
  }

  px(ctx, cx - 2, cy - 3, WHITE_FLOWER.outer, 5, 7);
  px(ctx, cx - 3, cy - 2, WHITE_FLOWER.outer, 7, 5);

  // Pétalas brancas cremosas
  px(ctx, cx - 1, cy - 2, WHITE_FLOWER.light, 3, 5);
  px(ctx, cx - 2, cy - 1, WHITE_FLOWER.light, 5, 3);
  px(ctx, cx - 2, cy + 1, WHITE_FLOWER.shadow, 1, 1);
  px(ctx, cx + 2, cy + 1, WHITE_FLOWER.shadow, 1, 1);
  px(ctx, cx - 1, cy + 2, WHITE_FLOWER.shadow, 2, 1);

  // Miolo quente
  px(ctx, cx - 1, cy - 1, WHITE_FLOWER.centerOuter, 3, 3);
  px(ctx, cx, cy, WHITE_FLOWER.center);
  px(ctx, cx, cy - 1, WHITE_FLOWER.centerHi);
}

/**
 * Desenha uma flor amarela dourada (misturada no arbusto whiteFlower).
 */
function drawYellowBloom(ctx: CanvasRenderingContext2D, cx: number, cy: number, big = true): void {
  if (!big) {
    px(ctx, cx - 1, cy - 2, YELLOW_FLOWER.outer, 3, 5);
    px(ctx, cx - 2, cy - 1, YELLOW_FLOWER.outer, 5, 3);
    px(ctx, cx, cy - 1, YELLOW_FLOWER.light, 1, 3);
    px(ctx, cx - 1, cy, YELLOW_FLOWER.mid, 3, 1);
    px(ctx, cx, cy, YELLOW_FLOWER.centerOuter);
    return;
  }

  px(ctx, cx - 2, cy - 3, YELLOW_FLOWER.outer, 5, 7);
  px(ctx, cx - 3, cy - 2, YELLOW_FLOWER.outer, 7, 5);

  px(ctx, cx - 1, cy - 2, YELLOW_FLOWER.mid, 3, 5);
  px(ctx, cx - 2, cy - 1, YELLOW_FLOWER.mid, 5, 3);
  px(ctx, cx - 1, cy - 2, YELLOW_FLOWER.light, 2, 1);
  px(ctx, cx - 2, cy - 1, YELLOW_FLOWER.light, 1, 1);
  px(ctx, cx + 1, cy + 1, YELLOW_FLOWER.dark, 2, 1);
  px(ctx, cx - 1, cy + 2, YELLOW_FLOWER.dark, 2, 1);

  px(ctx, cx - 1, cy - 1, YELLOW_FLOWER.centerOuter, 3, 3);
  px(ctx, cx, cy, YELLOW_FLOWER.center);
  px(ctx, cx - 1, cy, YELLOW_FLOWER.centerHi);
}

/**
 * Desenha um par de folhas pixel art arredondadas como as dos arbustos.
 */
function drawLeafCluster(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number): void {
  px(ctx, cx - w, cy - h, OUTLINE, w * 2 + 1, h * 2 + 1);
  px(ctx, cx - w + 1, cy - h + 1, LEAF_DARK, w * 2 - 1, h * 2 - 1);
  px(ctx, cx - w + 2, cy - h + 1, LEAF_MID, Math.max(1, w * 2 - 3), Math.max(1, h * 2 - 2));
  // Realces individuais de folhas no topo
  px(ctx, cx - w + 2, cy - h + 2, LEAF_LIGHT, 2, 1);
  px(ctx, cx, cy - h + 1, LEAF_LIGHT, 3, 1);
  px(ctx, cx + Math.max(0, w - 4), cy - h + 2, LEAF_LIGHT, 2, 1);
  px(ctx, cx - Math.floor(w * 0.5), cy, LEAF_LIGHT, 2, 1);
  px(ctx, cx + 2, cy + 1, LEAF_MID, 2, 1);
}

/**
 * Desenha a folhagem e as flores exatamente iguais ao arbusto escolhido.
 */
function drawFlowerCrown(ctx: CanvasRenderingContext2D, type: FlowerType, cx: number, cy: number): void {
  // Folhas salientes atrás
  drawLeafCluster(ctx, cx - 8, cy - 1, 3, 3);
  drawLeafCluster(ctx, cx + 8, cy - 1, 3, 3);
  drawLeafCluster(ctx, cx - 4, cy - 5, 4, 3);
  drawLeafCluster(ctx, cx + 4, cy - 5, 4, 3);
  drawLeafCluster(ctx, cx, cy, 9, 5);
  drawLeafCluster(ctx, cx, cy + 3, 6, 3);

  if (type === 'pinkFlower') {
    // Ramos com botõezinhos rosas nas pontas
    drawPinkBud(ctx, cx - 9, cy - 6);
    drawPinkBud(ctx, cx + 9, cy - 5);
    drawPinkBud(ctx, cx, cy - 10);

    // Flores rosas de 5 pétalas com miolo dourado
    drawPinkBloom(ctx, cx - 5, cy - 4, true);
    drawPinkBloom(ctx, cx + 5, cy - 3, true);
    drawPinkBloom(ctx, cx, cy + 1, true);
    drawPinkBloom(ctx, cx - 7, cy + 3, false);
    drawPinkBloom(ctx, cx + 7, cy + 4, false);
    drawPinkBloom(ctx, cx, cy - 6, false);
  } else {
    // Arbusto branco e amarelo: mistura equilibrada exatamente igual à sprite
    drawYellowBloom(ctx, cx - 5, cy - 4, true);
    drawWhiteBloom(ctx, cx + 5, cy - 4, true);
    drawWhiteBloom(ctx, cx - 1, cy + 1, true);
    drawYellowBloom(ctx, cx + 6, cy + 3, false);
    drawWhiteBloom(ctx, cx - 7, cy + 2, false);
    drawYellowBloom(ctx, cx + 1, cy - 6, false);
    drawWhiteBloom(ctx, cx - 9, cy - 2, false);
    drawYellowBloom(ctx, cx + 9, cy - 1, false);
    drawWhiteBloom(ctx, cx + 2, cy + 5, false);
  }
}

function createBouquetCanvas(type: FlowerType): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 34;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;

  const cx = 14;

  // Papel kraft creme envolvendo os caules (cone embaixo)
  for (let row = 0; row < 10; row += 1) {
    const halfW = Math.max(2, Math.round(7 - row * 0.52));
    px(ctx, cx - halfW - 1, 18 + row, OUTLINE, halfW * 2 + 2, 1);
    px(ctx, cx - halfW, 18 + row, WRAP_MID, halfW * 2, 1);
    px(ctx, cx - halfW, 18 + row, WRAP_LIGHT, Math.max(1, halfW - 1), 1);
    px(ctx, cx + Math.max(0, halfW - 2), 18 + row, WRAP_DARK, Math.min(2, halfW), 1);
  }
  // Caules saindo na base
  px(ctx, cx - 3, 28, OUTLINE, 6, 4);
  px(ctx, cx - 2, 28, STEM_DARK, 4, 3);
  px(ctx, cx - 1, 28, STEM_LIGHT, 2, 3);
  px(ctx, cx - 2, 31, STEM_LIGHT);
  px(ctx, cx + 1, 31, STEM_DARK);

  // Lacinho de fita dourada/âmbar
  px(ctx, cx - 4, 22, OUTLINE, 8, 3);
  px(ctx, cx - 3, 23, RIBBON_MAIN, 6, 1);
  px(ctx, cx - 1, 22, RIBBON_LIGHT, 2, 2);
  // Pontas do laço
  px(ctx, cx - 5, 21, OUTLINE, 3, 2);
  px(ctx, cx - 4, 21, RIBBON_LIGHT, 1, 1);
  px(ctx, cx + 2, 21, OUTLINE, 3, 2);
  px(ctx, cx + 3, 21, RIBBON_LIGHT, 1, 1);
  px(ctx, cx - 2, 24, RIBBON_DARK, 1, 3);
  px(ctx, cx + 1, 24, RIBBON_DARK, 1, 3);

  // Copa do buquê com as flores exatas do arbusto
  drawFlowerCrown(ctx, type, cx, 12);

  return c;
}

function createVaseCanvas(type: FlowerType): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 34;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;

  const cx = 14;

  // Pequeno vaso cerâmico creme com faixa terracota (combina com a mesa e a toalha)
  // Gargalo
  px(ctx, cx - 5, 17, VASE_OUTLINE, 10, 3);
  px(ctx, cx - 4, 18, VASE_MID, 8, 1);
  px(ctx, cx - 3, 18, VASE_LIGHT, 3, 1);

  // Corpo arredondado do vaso
  const profile: [number, number][] = [
    [20, 4],
    [21, 5],
    [22, 6],
    [23, 6],
    [24, 6],
    [25, 6],
    [26, 6],
    [27, 5],
    [28, 5],
    [29, 4],
    [30, 4],
  ];
  for (const [y, hw] of profile) {
    px(ctx, cx - hw - 1, y, VASE_OUTLINE, hw * 2 + 2, 1);
    px(ctx, cx - hw, y, VASE_MID, hw * 2, 1);
    px(ctx, cx - hw, y, VASE_LIGHT, Math.max(1, hw - 1), 1);
    px(ctx, cx + Math.max(0, hw - 2), y, VASE_DARK, Math.min(2, hw), 1);
  }
  // Faixa decorativa terracota no meio do vaso
  px(ctx, cx - 6, 24, VASE_BAND, 12, 2);
  px(ctx, cx - 5, 24, '#d97706', 4, 1);
  // Base do vaso
  px(ctx, cx - 5, 31, VASE_OUTLINE, 10, 1);

  // Copa florida exatamente igual ao arbusto escolhido
  drawFlowerCrown(ctx, type, cx, 11);

  return c;
}

const cache: Partial<Record<FlowerType, FlowerSpriteSet>> = {};

export function getFlowerSprites(type: FlowerType): FlowerSpriteSet {
  const existing = cache[type];
  if (existing) return existing;

  const bouquet = createBouquetCanvas(type);
  const vase = createVaseCanvas(type);
  const set: FlowerSpriteSet = {
    bouquet,
    bouquetDataUrl: bouquet.toDataURL('image/png'),
    vase,
    vaseDataUrl: vase.toDataURL('image/png'),
  };
  cache[type] = set;
  return set;
}
