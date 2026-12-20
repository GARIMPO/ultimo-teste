import { ARENA_CONFIG } from '../config';
import {
  createWorldBushes,
  getBushSolidRects,
  type BushInstance,
} from './bushes';
import {
  createInitialChickens,
  getChickenCoopSolidRects,
  type ChickenNpc,
} from './chickenCoop';
import { createInitialFishingState, type FishingState } from './fishing';
import {
  PIGPEN_GATE_RECT,
  PIGPEN_META,
  createInitialPigpenState,
  getPigpenSolidRects,
  type PigpenState,
} from './pigpen';
import {
  CRATE_META,
  GARDEN_META,
  SCARECROW_META,
  createInitialGardenState,
  type GardenState,
} from './garden';
import {
  BREAKFAST_TABLE_META,
  CAMP_OAK_TREE_META,
  GRAND_OAK_TREE_META,
  createInitialBreakfastChairState,
  getOakBreakfastSolidRects,
  type BreakfastChairState,
} from './oakBreakfastSpot';
import {
  createPalmTrees,
  getPalmSolidRects,
  type PalmTreeInstance,
} from './palmTrees';
import { createInitialDogState, type PetDogState } from './petDog';
import { createInitialFlowerState, type FlowerWorldState } from './flowers';
import { createInitialSeagullState, type SeagullState } from './seagull';
import { createInitialSwingState, type TreeSwingState } from './treeSwing';
import { HOUSE_MARCOS_META, PIER_META, PROP_SRCS, SEAMLESS_TILE_SRCS, VEG_SRCS } from './worldAssets';

const CAMP_SCALE = 0.42;

export const CAMP_TENT_META = {
  scale: CAMP_SCALE,
  x: 615,
  y: -1245,
  width: Math.round(643 * CAMP_SCALE),
  height: Math.round(511 * CAMP_SCALE),
  // Preserva o deslocamento exato da ilustração original entre a toalha e a barraca
  picnicX: 615 - Math.round(188 * CAMP_SCALE),
  picnicY: -1245 + Math.round(168 * CAMP_SCALE),
  picnicWidth: Math.round(417 * CAMP_SCALE),
  picnicHeight: Math.round(248 * CAMP_SCALE),
} as const;

/** Linha diagonal do chão sob as paredes frontais e a porta da barraca para o Y-sort */
export function getCampTentFloorY(worldX: number): number {
  const dx = Math.max(-100, Math.min(97, worldX - CAMP_TENT_META.x));
  const floorDy = dx <= 10 ? -21 - 0.5 * (10 - dx) : -21 - 0.46 * (dx - 10);
  return CAMP_TENT_META.y + floorDy;
}

/**
 * Mantém personagens e o cachorro na frente da barraca quando estão abaixo da borda
 * diagonal da base/porta, sem alterar a ordem da árvore do acampamento atrás dela.
 */
export function resolveCampTentSortY(worldX: number, worldY: number): number {
  const halfSpan = CAMP_TENT_META.width * 0.5 + 8;
  if (
    worldY < CAMP_TENT_META.y + 0.5 &&
    Math.abs(worldX - CAMP_TENT_META.x) <= halfSpan &&
    worldY >= getCampTentFloorY(worldX)
  ) {
    return CAMP_TENT_META.y + 0.25 + (worldY - (CAMP_TENT_META.y - 120)) * 0.001;
  }
  return worldY;
}

export interface TileOverlay {
  src: string;
  alpha?: number;
}

export interface WorldProp {
  id: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Props 'ground' são desenhados sob o personagem; 'solid' entram no Y-sort */
  layer: 'ground' | 'solid';
}

export interface SolidRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface WorldCrab {
  id: string;
  homeX: number;
  y: number;
  patrolSpan: number;
  x: number;
  vx: number;
  state: 'walk' | 'idle';
  stateTimer: number;
  animTime: number;
}

export interface GeneratedWorld {
  cols: number;
  rows: number;
  tileSize: number;
  /** Tile base opaco (sempre preenchido) */
  baseTiles: string[];
  /** Sobreposições opcionais (horta) */
  overlays: (TileOverlay | null)[];
  /** Posições exatas das faixas animadas de onda e brilho */
  shoreWaveRows: { col: number; row: number }[];
  oceanTiles: { col: number; row: number }[];
  /** Props estáticos harmonizados por bioma */
  props: WorldProp[];
  /** Caranguejos animados andando pela praia */
  crabs: WorldCrab[];
  /** Retângulos sólidos (casa, tronco da árvore, pedras grandes, cercado dos porquinhos) */
  solidRects: SolidRect[];
  /** Estado do cercado dos porquinhos (porteira automática + NPCs) */
  pigpen: PigpenState;
  /** Galinhas e pintinhos livres perto do galinheiro */
  chickens: ChickenNpc[];
  /** Estado do balanço animado na árvore ao lado da casa principal */
  swing: TreeSwingState;
  /** Cachorrinho companheiro (dorme na casinha até ser chamado com assovio) */
  dog: PetDogState;
  /** Nova horta compacta interativa com 4 hortaliças e caixa de armazenamento */
  garden: GardenState;
  /** Coqueiros altos com animação de vento na grama logo após a divisa da areia */
  palmTrees: PalmTreeInstance[];
  /** Arbustos frutíferos (galinheiro), floridos (casa principal) e verdes (borda sul) */
  bushes: BushInstance[];
  /** Estado interativo da pescaria na beira do mar ou do cais */
  fishing: FishingState;
  /** Estado interativo das cadeiras da mesa de café da manhã sob a árvore frondosa */
  breakfastChair: BreakfastChairState;
  /** Gaivota empoleirada na pedra grande da praia (levanta voo ao se aproximar) */
  seagull: SeagullState;
  /** Estado interativo de colheita, buquês e decoração com flores dos arbustos */
  flowers: FlowerWorldState;
  /** Ponto inicial ideal logo na entrada de pedra em frente à varanda de Marcos */
  spawnX: number;
  spawnY: number;
}

/** Limite vertical uniforme da praia e do mar no canto direito (zero quebra de água!) */
const SAND_START_COL = 46;
const SHORE_COL = 52;

function tileCenterWorld(col: number, row: number, cols: number, rows: number, ts: number) {
  return {
    x: (col - cols * 0.5 + 0.5) * ts,
    y: (row - rows * 0.5 + 0.5) * ts,
  };
}

export function createWorldMap(): GeneratedWorld {
  const ts = ARENA_CONFIG.tileSize;
  const cols = Math.round(ARENA_CONFIG.width / ts); // 60
  const rows = Math.round(ARENA_CONFIG.height / ts); // 40
  const total = cols * rows;

  const baseTiles = new Array<string>(total);
  const overlays = new Array<TileOverlay | null>(total).fill(null);
  const shoreWaveRows: { col: number; row: number }[] = [];
  const oceanTiles: { col: number; row: number }[] = [];
  const props: WorldProp[] = [];
  const solidRects: SolidRect[] = [];

  // 1. Camada base uniforme e contínua (grama contínua / areia ondulada / mar uniforme — sem caminhos nem lago!)
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;

      if (c >= SHORE_COL + 1) {
        // Oceano aberto navegável a nado (lado direito)
        baseTiles[idx] = SEAMLESS_TILE_SRCS.ocean;
        oceanTiles.push({ col: c, row: r });
      } else if (c === SHORE_COL) {
        // Linha d'água rasa caminhável (o personagem vai afundando pouco a pouco)
        baseTiles[idx] = SEAMLESS_TILE_SRCS.shoreEdge;
        shoreWaveRows.push({ col: c, row: r });
      } else if (c > SAND_START_COL) {
        // Toda a praia coberta pela mesma areia ondulada contínua
        baseTiles[idx] = SEAMLESS_TILE_SRCS.sandWavy;
      } else if (c === SAND_START_COL) {
        // Transição reta e contínua grama -> areia ondulada
        baseTiles[idx] = SEAMLESS_TILE_SRCS.grassToSand;
      } else {
        // Gramado limpo e uniforme (sem caminhos de terra e sem lago)
        baseTiles[idx] = SEAMLESS_TILE_SRCS.grass;
      }
    }
  }

  // (Antiga horta gigante vazia removida — a nova horta compacta com caixa é desenhada em camada dedicada)

  // 4. Píer único de madeira proporcional (seco e caminhável sobre a areia e o mar, sem emendas!)
  props.push({
    id: 'pier_wooden',
    src: PIER_META.src,
    x: (PIER_META.left + PIER_META.right) * 0.5,
    y: PIER_META.bottom,
    width: PIER_META.width,
    height: PIER_META.height,
    layer: 'ground',
  });

  // 5. Casa de Marcos centralizada — caixas de colisão EXATAS em pixels do PNG (escaladas!)
  const s = HOUSE_MARCOS_META.scale;
  const houseDrawW = HOUSE_MARCOS_META.width * s;
  const houseDrawH = HOUSE_MARCOS_META.height * s;
  const houseLeft = HOUSE_MARCOS_META.worldX - houseDrawW * 0.5;
  const houseTop = HOUSE_MARCOS_META.worldBaseY - houseDrawH;
  const addHouseBox = (x1: number, y1: number, x2: number, y2: number) => {
    solidRects.push({
      left: houseLeft + x1 * s,
      right: houseLeft + x2 * s,
      top: houseTop + y1 * s,
      bottom: houseTop + y2 * s,
    });
  };

  // Paredes sólidas da casa (permite subir na varanda/degraus até a porta sem atravessar a parede!)
  addHouseBox(182, 355, 232, 520); // Pilastra esquerda junto à varanda
  addHouseBox(232, 295, 404, 502); // Corpo principal atrás da varanda (porta em y=502..512)
  addHouseBox(392, 388, 548, 552); // Parede frontal direita (janela com flores)
  addHouseBox(474, 552, 524, 602); // Barril azul d'água na frente
  // Ala direita em diagonal (atrás da casinha do cachorro e do poço)
  addHouseBox(540, 402, 628, 534);
  addHouseBox(622, 382, 710, 496);
  addHouseBox(702, 368, 756, 470);
  // Casinha do cachorro, poço de pedra e pilha de lenha
  addHouseBox(570, 538, 650, 594);
  addHouseBox(688, 478, 778, 540);
  // Cercinha de madeira à esquerda e caixa de correio (pedras de entrada 190..280 livres!)
  addHouseBox(42, 468, 120, 544);
  addHouseBox(118, 438, 180, 506);
  addHouseBox(145, 536, 174, 568);
  // Tronco grosso da árvore (gramado em volta das raízes e debaixo do balanço ficam livres!)
  addHouseBox(818, 476, 896, 574);

  // 5b. Cercado dos porquinhos (paredes, cocho de ração e tigela d'água — zero atravessar como fantasma!)
  for (const rect of getPigpenSolidRects()) {
    solidRects.push(rect);
  }

  // 5c. Galinheiro de madeira no lado esquerdo (paredes, ninho lateral e rampa sólidos)
  for (const rect of getChickenCoopSolidRects()) {
    solidRects.push(rect);
  }

  // 6. Caixa de madeira sólida e espantalho/regador ao lado da horta pixel art
  solidRects.push({ ...CRATE_META.solidRect });
  solidRects.push({ ...SCARECROW_META.solidRect });

  // 6b. Coqueiros na grama logo após a divisa da areia (apenas a base do tronco é sólida)
  const palmTrees = createPalmTrees();
  for (const rect of getPalmSolidRects(palmTrees)) {
    solidRects.push(rect);
  }

  // 6c. Arbustos frutíferos (galinheiro), floridos (casa) e demais (parte de baixo do mapa)
  const bushes = createWorldBushes();
  for (const rect of getBushSolidRects(bushes)) {
    solidRects.push(rect);
  }

  // 6d. Árvore frondosa de referência e mesa de café da manhã logo abaixo
  for (const rect of getOakBreakfastSolidRects()) {
    solidRects.push(rect);
  }

  // 7. Vegetação rica e harmoniosa por todo o gramado (usando todos os 34 novos sprites!)
  interface VegTemplate {
    src: string;
    w: number;
    h: number;
    layer: 'ground' | 'solid';
    hasCollision?: boolean;
  }

  const VEG_GROUND_TUFTS: VegTemplate[] = [
    { src: VEG_SRCS.grassTuftTall, w: 50, h: 51, layer: 'ground' },
    { src: VEG_SRCS.weedWhiteTop, w: 46, h: 57, layer: 'ground' },
    { src: VEG_SRCS.grassTuftM1, w: 42, h: 44, layer: 'ground' },
    { src: VEG_SRCS.grassTuftM2, w: 42, h: 40, layer: 'ground' },
    { src: VEG_SRCS.grassTuftS1, w: 36, h: 27, layer: 'ground' },
    { src: VEG_SRCS.grassTuftB1, w: 46, h: 38, layer: 'ground' },
    { src: VEG_SRCS.grassTuftB2, w: 42, h: 36, layer: 'ground' },
    { src: VEG_SRCS.grassTuftS2, w: 32, h: 24, layer: 'ground' },
  ];

  const VEG_FLOWERS: VegTemplate[] = [
    { src: VEG_SRCS.dandelionPair, w: 50, h: 57, layer: 'ground' },
    { src: VEG_SRCS.daisyPair, w: 48, h: 58, layer: 'ground' },
    { src: VEG_SRCS.whiteGrassFlowers, w: 46, h: 46, layer: 'ground' },
    { src: VEG_SRCS.buttercup, w: 44, h: 54, layer: 'ground' },
    { src: VEG_SRCS.yellowMeadow, w: 46, h: 54, layer: 'ground' },
    { src: VEG_SRCS.whiteDaisyBush, w: 44, h: 53, layer: 'ground' },
    { src: VEG_SRCS.yellowBud, w: 46, h: 47, layer: 'ground' },
    { src: VEG_SRCS.clover, w: 46, h: 41, layer: 'ground' },
  ];

  const VEG_FOLIAGE: VegTemplate[] = [
    { src: VEG_SRCS.fern, w: 62, h: 53, layer: 'ground' },
    { src: VEG_SRCS.broadleaf, w: 64, h: 54, layer: 'ground' },
    { src: VEG_SRCS.bushTuft, w: 56, h: 44, layer: 'solid' },
    { src: VEG_SRCS.blueberryBush, w: 66, h: 61, layer: 'solid' },
    { src: VEG_SRCS.tallGrassA, w: 54, h: 96, layer: 'solid' },
    { src: VEG_SRCS.tallGrassB, w: 52, h: 88, layer: 'solid' },
  ];

  const VEG_MUSHROOMS: VegTemplate[] = [
    { src: VEG_SRCS.mushRedPair, w: 46, h: 41, layer: 'ground' },
    { src: VEG_SRCS.mushBrownOne, w: 34, h: 39, layer: 'ground' },
    { src: VEG_SRCS.mushTanPair, w: 42, h: 41, layer: 'ground' },
    { src: VEG_SRCS.mushCluster, w: 46, h: 39, layer: 'ground' },
    { src: VEG_SRCS.mushGreyPair, w: 42, h: 34, layer: 'ground' },
    { src: VEG_SRCS.mushWhitePair, w: 40, h: 35, layer: 'ground' },
  ];

  const VEG_STONES_WOOD: VegTemplate[] = [
    { src: VEG_SRCS.stonesTri, w: 54, h: 46, layer: 'ground' },
    { src: VEG_SRCS.stonesMossTri, w: 52, h: 45, layer: 'ground' },
    { src: VEG_SRCS.twigs, w: 48, h: 31, layer: 'ground' },
    { src: VEG_SRCS.rockMoss, w: 60, h: 54, layer: 'solid', hasCollision: true },
    { src: VEG_SRCS.boulderCracked, w: 78, h: 56, layer: 'solid', hasCollision: true },
    { src: VEG_SRCS.stumpBig, w: 78, h: 61, layer: 'solid', hasCollision: true },
  ];

  // Gerador determinístico (mulberry32) para manter o mapa sempre igual e equilibrado
  let seed = 20261218;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  const halfW = (cols * ts) * 0.5;
  const halfH = (rows * ts) * 0.5;
  const placedVeg: { x: number; y: number; r: number; solid: boolean }[] = [];

  const isReservedGrassZone = (wx: number, wy: number): boolean => {
    // Limites do gramado (mantém a praia totalmente limpa)
    const maxGrassX = (SAND_START_COL - cols * 0.5) * ts - 44;
    if (wx < -halfW + 64 || wx > maxGrassX || wy < -halfH + 64 || wy > halfH - 56) {
      return true;
    }
    // Casa de Marcos, quintal frontal, varanda, pedras de entrada, árvore e spawn (-292, 120)
    if (wx > -590 && wx < 590 && wy > -620 && wy < 175) {
      return true;
    }
    // Cercado dos porquinhos e entrada livre em frente à porteira
    if (
      wx > PIGPEN_META.left - 70 &&
      wx < PIGPEN_META.right + 70 &&
      wy > PIGPEN_META.top - 55 &&
      wy < PIGPEN_META.bottom + 115
    ) {
      return true;
    }
    // Galinheiro e terreiro das galinhas totalmente limpos (sem pedras, cogumelos, flores ou arbustos)
    if (wx > -2260 && wx < -1360 && wy > -1310 && wy < -470) {
      return true;
    }
    // Área da horta pixel art, espantalho e caixa de armazenamento (sempre limpa e acessível)
    if (
      wx > Math.min(SCARECROW_META.solidRect.left, CRATE_META.solidRect.left) - 48 &&
      wx < GARDEN_META.bedRight + 48 &&
      wy > GARDEN_META.bedTop - 44 &&
      wy < Math.max(GARDEN_META.bedBottom, CRATE_META.bottomY) + 44
    ) {
      return true;
    }
    // Base e montinho de terra dos coqueiros (evita pedras/tocos atravessando o tronco)
    for (let i = 0; i < palmTrees.length; i += 1) {
      const palm = palmTrees[i];
      if (Math.hypot(wx - palm.x, (wy - palm.y) * 1.25) < 92) {
        return true;
      }
    }
    // Arbustos frutíferos, floridos e da borda sul (evita vegetação procedural por cima)
    for (let i = 0; i < bushes.length; i += 1) {
      const bush = bushes[i];
      if (Math.hypot(wx - bush.x, (wy - bush.y) * 1.2) < 98) {
        return true;
      }
    }
    return false;
  };

  let vegId = 0;
  const tryPlaceVeg = (wx: number, wy: number, tpl: VegTemplate, minGap = 42): boolean => {
    if (isReservedGrassZone(wx, wy)) return false;
    const radius = tpl.hasCollision ? 44 : tpl.layer === 'solid' ? 28 : 20;
    for (const p of placedVeg) {
      const gap = Math.max(minGap, radius + p.r * 0.65);
      if (Math.hypot(wx - p.x, wy - p.y) < gap) return false;
    }
    placedVeg.push({ x: wx, y: wy, r: radius, solid: Boolean(tpl.hasCollision) });
    props.push({
      id: `veg_${vegId++}`,
      src: tpl.src,
      x: Math.round(wx),
      y: Math.round(wy),
      width: tpl.w,
      height: tpl.h,
      layer: tpl.layer,
    });
    if (tpl.hasCollision) {
      solidRects.push({
        left: wx - tpl.w * 0.34,
        right: wx + tpl.w * 0.34,
        top: wy - tpl.h * 0.42,
        bottom: wy - 4,
      });
    }
    return true;
  };

  // 7a. Núcleos temáticos de mata / arbustos / pedras / cogumelos distribuídos por todo o gramado
  const forestCenters: { col: number; row: number; kind: 'meadow' | 'bush' | 'woodland' }[] = [
    // Quadrante noroeste (futura floresta)
    { col: 4, row: 4, kind: 'woodland' },
    { col: 10, row: 5, kind: 'bush' },
    { col: 6, row: 10, kind: 'woodland' },
    { col: 14, row: 9, kind: 'meadow' },
    { col: 4, row: 17, kind: 'bush' },
    { col: 10, row: 16, kind: 'meadow' },
    { col: 18, row: 5, kind: 'bush' },
    // Norte atrás da casa de Marcos
    { col: 25, row: 4, kind: 'meadow' },
    { col: 32, row: 5, kind: 'woodland' },
    { col: 39, row: 5, kind: 'bush' },
    { col: 42, row: 10, kind: 'meadow' },
    // Leste entre a casa e a praia
    { col: 39, row: 15, kind: 'meadow' },
    { col: 42, row: 21, kind: 'bush' },
    { col: 38, row: 24, kind: 'meadow' },
    { col: 41, row: 29, kind: 'woodland' },
    { col: 43, row: 35, kind: 'bush' },
    // Oeste ao lado da horta
    { col: 5, row: 24, kind: 'woodland' },
    { col: 8, row: 30, kind: 'bush' },
    { col: 4, row: 35, kind: 'woodland' },
    { col: 11, row: 36, kind: 'meadow' },
    // Sul abaixo da casa e da horta
    { col: 18, row: 36, kind: 'meadow' },
    { col: 25, row: 26, kind: 'meadow' },
    { col: 30, row: 29, kind: 'bush' },
    { col: 26, row: 34, kind: 'woodland' },
    { col: 34, row: 34, kind: 'meadow' },
    // Borda suave perto da área da casa (sem bloquear caminhos!)
    { col: 19, row: 16, kind: 'meadow' },
    { col: 21, row: 20, kind: 'meadow' },
    { col: 36, row: 19, kind: 'meadow' },
  ];

  // Garante que cada um dos 34 sprites apareça pelo menos em um ponto bonito do mapa
  const allTemplates: VegTemplate[] = [
    ...VEG_GROUND_TUFTS,
    ...VEG_FLOWERS,
    ...VEG_FOLIAGE,
    ...VEG_MUSHROOMS,
    ...VEG_STONES_WOOD,
  ];
  let guaranteedIdx = 0;

  for (const cluster of forestCenters) {
    const center = tileCenterWorld(cluster.col, cluster.row, cols, rows, ts);
    const count = cluster.kind === 'meadow' ? 8 : 7;
    for (let i = 0; i < count; i += 1) {
      const ang = rand() * Math.PI * 2;
      const dist = 34 + rand() * 195;
      const wx = center.x + Math.cos(ang) * dist;
      const wy = center.y + Math.sin(ang) * dist;

      let tpl: VegTemplate;
      if (guaranteedIdx < allTemplates.length && i === 0) {
        tpl = allTemplates[guaranteedIdx++];
      } else if (cluster.kind === 'meadow') {
        const roll = rand();
        tpl =
          roll < 0.56
            ? pick(VEG_FLOWERS)
            : roll < 0.85
              ? pick(VEG_GROUND_TUFTS)
              : pick(VEG_FOLIAGE);
      } else if (cluster.kind === 'bush') {
        const roll = rand();
        tpl =
          roll < 0.48
            ? pick(VEG_FOLIAGE)
            : roll < 0.78
              ? pick(VEG_GROUND_TUFTS)
              : roll < 0.92
                ? pick(VEG_FLOWERS)
                : pick(VEG_STONES_WOOD);
      } else {
        const roll = rand();
        tpl =
          roll < 0.34
            ? pick(VEG_MUSHROOMS)
            : roll < 0.62
              ? pick(VEG_STONES_WOOD)
              : roll < 0.84
                ? pick(VEG_FOLIAGE)
                : pick(VEG_GROUND_TUFTS);
      }
      tryPlaceVeg(wx, wy, tpl, tpl.hasCollision ? 68 : 42);
    }
  }

  // Completa qualquer sprite restante que não coube no primeiro passe
  while (guaranteedIdx < allTemplates.length) {
    const tpl = allTemplates[guaranteedIdx];
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const col = 2 + Math.floor(rand() * 42);
      const row = 2 + Math.floor(rand() * 36);
      const pos = tileCenterWorld(col, row, cols, rows, ts);
      if (tryPlaceVeg(pos.x, pos.y, tpl, 48)) {
        break;
      }
    }
    guaranteedIdx += 1;
  }

  // 7b. Toque leve e natural de tufos de grama e florzinhas espalhados pelos espaços abertos
  for (let i = 0; i < 110; i += 1) {
    const col = 1.5 + rand() * 42.2;
    const row = 1.5 + rand() * 36.2;
    const wx = (col - cols * 0.5) * ts;
    const wy = (row - rows * 0.5) * ts;
    const roll = rand();
    const tpl =
      roll < 0.52
        ? pick(VEG_GROUND_TUFTS)
        : roll < 0.78
          ? pick(VEG_FLOWERS)
          : roll < 0.9
            ? pick(VEG_FOLIAGE)
            : roll < 0.96
              ? pick(VEG_MUSHROOMS)
              : pick([VEG_SRCS.stonesTri, VEG_SRCS.stonesMossTri, VEG_SRCS.twigs].map((src, k) => ({
                  src,
                  w: k === 2 ? 46 : 50,
                  h: k === 2 ? 30 : 42,
                  layer: 'ground' as const,
                })));
    tryPlaceVeg(wx, wy, tpl, 62);
  }

  // Remove apenas os tufos que ficavam exatamente embaixo do tronco e da mesa (preserva todo o resto do mapa)
  for (let i = props.length - 1; i >= 0; i -= 1) {
    const p = props[i];
    if (!p.id.startsWith('veg_')) continue;
    const nearTrunk = Math.hypot(p.x - GRAND_OAK_TREE_META.x, p.y - GRAND_OAK_TREE_META.y) < 92;
    const nearTable =
      p.x >= BREAKFAST_TABLE_META.solidRect.left - 22 &&
      p.x <= BREAKFAST_TABLE_META.solidRect.right + 22 &&
      p.y >= BREAKFAST_TABLE_META.solidRect.top - 22 &&
      p.y <= BREAKFAST_TABLE_META.solidRect.bottom + 36;
    if (nearTrunk || nearTable) {
      props.splice(i, 1);
    }
  }

  // 7b. Barraca de acampamento e toalha de piquenique movidas um pouco mais para baixo
  const CAMP_TENT_X = CAMP_TENT_META.x;
  const CAMP_TENT_Y = CAMP_TENT_META.y;
  const PICNIC_X = CAMP_TENT_META.picnicX;
  const PICNIC_Y = CAMP_TENT_META.picnicY;
  const PICNIC_W = CAMP_TENT_META.picnicWidth;
  const PICNIC_H = CAMP_TENT_META.picnicHeight;

  // Remove tufos/plantas pequenas que ficariam sob a barraca, a toalha ou o tronco da árvore
  for (let i = props.length - 1; i >= 0; i -= 1) {
    const p = props[i];
    if (!p.id.startsWith('veg_')) continue;
    const nearCampTree = Math.hypot(p.x - CAMP_OAK_TREE_META.x, p.y - CAMP_OAK_TREE_META.y) < 74;
    const nearTent =
      p.x >= CAMP_TENT_X - 135 &&
      p.x <= CAMP_TENT_X + 135 &&
      p.y >= CAMP_TENT_Y - 140 &&
      p.y <= CAMP_TENT_Y + 12;
    const nearPicnic =
      p.x >= PICNIC_X - PICNIC_W * 0.56 &&
      p.x <= PICNIC_X + PICNIC_W * 0.56 &&
      p.y >= PICNIC_Y - PICNIC_H - 12 &&
      p.y <= PICNIC_Y + 18;
    if (nearCampTree || nearTent || nearPicnic) {
      props.splice(i, 1);
    }
  }

  props.push({
    id: 'camp_picnic_blanket',
    src: '/assets/aistudio/world/picnic_blanket.png',
    x: PICNIC_X,
    y: PICNIC_Y,
    width: PICNIC_W,
    height: PICNIC_H,
    layer: 'ground',
  });
  props.push({
    id: 'camp_tent',
    src: '/assets/aistudio/world/camping_tent.png',
    x: CAMP_TENT_X,
    y: CAMP_TENT_Y,
    width: CAMP_TENT_META.width,
    height: CAMP_TENT_META.height,
    layer: 'solid',
  });
  // Colisão escalonada acompanhando o contorno isométrico da barraca (evita atravessar a porta ou paredes laterais)
  solidRects.push(
    // 1. Corpo principal e base traseira do telhado
    {
      left: CAMP_TENT_X - 78,
      right: CAMP_TENT_X + 78,
      top: CAMP_TENT_Y - 106,
      bottom: CAMP_TENT_Y - 62,
    },
    // 2. Parede esquerda baixa e cortina direita da entrada
    {
      left: CAMP_TENT_X - 58,
      right: CAMP_TENT_X + 64,
      top: CAMP_TENT_Y - 84,
      bottom: CAMP_TENT_Y - 50,
    },
    // 3. Abertura frontal da porta e parede inferior esquerda
    {
      left: CAMP_TENT_X - 30,
      right: CAMP_TENT_X + 46,
      top: CAMP_TENT_Y - 72,
      bottom: CAMP_TENT_Y - 38,
    },
    // 4. Bico frontal em V e soleira da barraca
    {
      left: CAMP_TENT_X - 12,
      right: CAMP_TENT_X + 18,
      top: CAMP_TENT_Y - 56,
      bottom: CAMP_TENT_Y - 26,
    },
  );

  // 8. Decorações e rochas costeiras da praia (lado direito)
  const beachProps: { col: number; row: number; src: string; w: number; h: number; solid?: boolean }[] = [
    { col: 49, row: 5, src: PROP_SRCS.boulderBig, w: 128, h: 116, solid: true },
    { col: 50, row: 10, src: PROP_SRCS.driftwood, w: 68, h: 40, solid: true },
    { col: 48, row: 13, src: PROP_SRCS.shells, w: 62, h: 52 },
    { col: 51, row: 16, src: PROP_SRCS.starfish, w: 58, h: 30 },
    { col: 47, row: 18, src: PROP_SRCS.seaGrass1, w: 64, h: 58 },
    { col: 49, row: 25, src: PROP_SRCS.branch, w: 60, h: 36 },
    { col: 51, row: 27, src: PROP_SRCS.shells, w: 60, h: 50 },
    { col: 48, row: 31, src: PROP_SRCS.boulderMoss, w: 72, h: 64, solid: true },
    { col: 50, row: 34, src: PROP_SRCS.boulderSmall, w: 62, h: 56, solid: true },
    { col: 47, row: 29, src: PROP_SRCS.seaBush1, w: 64, h: 58 },
    { col: 51, row: 36, src: PROP_SRCS.coralGroup, w: 64, h: 58 },
    { col: 48, row: 8, src: PROP_SRCS.palmBush, w: 62, h: 56 },
  ];

  for (const bp of beachProps) {
    const pos = tileCenterWorld(bp.col, bp.row, cols, rows, ts);
    props.push({
      id: `beach_${bp.col}_${bp.row}`,
      src: bp.src,
      x: pos.x,
      y: pos.y + bp.h * 0.42,
      width: bp.w,
      height: bp.h,
      layer: bp.solid ? 'solid' : 'ground',
    });
    if (bp.solid) {
      solidRects.push({
        left: pos.x - bp.w * 0.36,
        right: pos.x + bp.w * 0.36,
        top: pos.y - bp.h * 0.14,
        bottom: pos.y + bp.h * 0.34,
      });
    }
  }

  // 9. Pequenos caranguejos vermelhos animados passeando na praia!
  const crabRows = [12, 18, 26, 32];
  const crabs: WorldCrab[] = crabRows.map((row, idx) => {
    const pos = tileCenterWorld(50, row, cols, rows, ts);
    return {
      id: `crab_${idx}`,
      homeX: pos.x,
      y: pos.y,
      patrolSpan: 95 + (idx % 2) * 35,
      x: pos.x + (idx % 2 === 0 ? -24 : 28),
      vx: idx % 2 === 0 ? 34 : -34,
      state: idx % 3 === 0 ? 'idle' : 'walk',
      stateTimer: 1.8 + idx * 0.7,
      animTime: idx * 0.4,
    };
  });

  return {
    cols,
    rows,
    tileSize: ts,
    baseTiles,
    overlays,
    shoreWaveRows,
    oceanTiles,
    props,
    crabs,
    solidRects,
    pigpen: createInitialPigpenState(),
    chickens: createInitialChickens(),
    swing: createInitialSwingState(),
    dog: createInitialDogState(),
    garden: createInitialGardenState(),
    palmTrees,
    bushes,
    fishing: createInitialFishingState(),
    breakfastChair: createInitialBreakfastChairState(),
    seagull: createInitialSeagullState(),
    flowers: createInitialFlowerState(),
    spawnX: -292,
    spawnY: 120,
  };
}

export function updateWorldCrabs(world: GeneratedWorld, dt: number): void {
  for (const crab of world.crabs) {
    crab.animTime += dt;
    crab.stateTimer -= dt;
    if (crab.stateTimer <= 0) {
      if (crab.state === 'walk') {
        crab.state = 'idle';
        crab.stateTimer = 1.6 + Math.random() * 2.2;
      } else {
        crab.state = 'walk';
        crab.stateTimer = 2.2 + Math.random() * 2.6;
        if (Math.abs(crab.x - crab.homeX) > crab.patrolSpan * 0.6) {
          crab.vx = crab.x > crab.homeX ? -34 : 34;
        } else {
          crab.vx = Math.random() < 0.5 ? -34 : 34;
        }
      }
    }

    if (crab.state === 'walk') {
      crab.x += crab.vx * dt;
      if (crab.x < crab.homeX - crab.patrolSpan) {
        crab.x = crab.homeX - crab.patrolSpan;
        crab.vx = Math.abs(crab.vx);
      } else if (crab.x > crab.homeX + crab.patrolSpan) {
        crab.x = crab.homeX + crab.patrolSpan;
        crab.vx = -Math.abs(crab.vx);
      }
    }
  }
}

/** Verifica se a posição do pé colide com água (mar/lago) ou obstáculos sólidos */
export function isWorldBlocked(
  world: GeneratedWorld,
  x: number,
  y: number,
  footRadiusX: number,
  footRadiusY: number,
): boolean {
  const halfW = (world.cols * world.tileSize) * 0.5;
  const halfH = (world.rows * world.tileSize) * 0.5;

  // Verifica limites do mapa usando os 4 cantos dos pés
  const colMin = Math.floor((x - footRadiusX * 0.7 + halfW) / world.tileSize);
  const colMax = Math.floor((x + footRadiusX * 0.7 + halfW) / world.tileSize);
  const rowMin = Math.floor((y - footRadiusY * 0.5 + halfH) / world.tileSize);
  const rowMax = Math.floor((y + footRadiusY * 0.7 + halfH) / world.tileSize);
  if (colMin < 0 || colMax >= world.cols || rowMin < 0 || rowMax >= world.rows) {
    return true;
  }

  // Verifica retângulos sólidos (casa, árvore, cerca, pedras grandes, cercado dos porquinhos)
  for (const rect of world.solidRects) {
    if (
      x + footRadiusX > rect.left &&
      x - footRadiusX < rect.right &&
      y + footRadiusY > rect.top &&
      y - footRadiusY < rect.bottom
    ) {
      return true;
    }
  }

  // Verifica porteira do cercado dos porquinhos enquanto estiver fechada
  if (!world.pigpen.gateOpen) {
    const gate = PIGPEN_GATE_RECT;
    if (
      x + footRadiusX > gate.left &&
      x - footRadiusX < gate.right &&
      y + footRadiusY > gate.top &&
      y - footRadiusY < gate.bottom
    ) {
      return true;
    }
  }

  return false;
}

/** Profundidade mínima para iniciar / sair do modo nado automático (com histerese anti-oscilação) */
export const SWIM_ENTER_DEPTH = 0.98;
export const SWIM_EXIT_DEPTH = 0.88;

/** Verifica se o ponto dos pés está sobre o píer de madeira (seco, sem afundar) */
export function isOnPier(_world: GeneratedWorld, x: number, y: number): boolean {
  return (
    x >= PIER_META.walkLeft &&
    x <= PIER_META.walkRight &&
    y >= PIER_META.walkTop &&
    y <= PIER_META.walkBottom
  );
}

/** Coordenada X onde começa a espuma da beira do mar */
export function getWaterStartX(world: GeneratedWorld): number {
  const ts = world.tileSize;
  const shoreTileLeft = (SHORE_COL - world.cols * 0.5) * ts;
  return shoreTileLeft + 34;
}

/**
 * Calcula a profundidade da água do mar em (x, y), retornando 0 (seco na areia/píer)
 * até 1 (mar fundo onde a animação de nadar ativa automaticamente).
 */
export function getWaterDepthAt(world: GeneratedWorld, x: number, y: number): number {
  if (isOnPier(world, x, y)) {
    return 0;
  }

  // A espuma da água começa em ~34px dentro do tile shore_edge_seamless.png
  const waterStartX = getWaterStartX(world);
  // Transição progressiva pelo raso (~126px) até ficar fundo o suficiente para nadar
  const swimStartX = waterStartX + 126;

  if (x <= waterStartX) return 0;
  if (x >= swimStartX) return 1;
  return (x - waterStartX) / (swimStartX - waterStartX);
}

