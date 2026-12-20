import type { SpriteFrameMeta } from '../types';

export type VeggieType = 'carrot' | 'tomato' | 'lettuce' | 'strawberry';
export type CrateItemType = VeggieType | 'fish';

export const VEGGIE_ORDER: VeggieType[] = ['carrot', 'tomato', 'lettuce', 'strawberry'];

export const FISH_META = {
  id: 'fish' as const,
  label: 'Peixe',
  labelPlural: 'Peixes',
  iconSrc: '/assets/aistudio/world/garden/fish_icon.png',
  softBg: 'rgba(14,165,233,0.16)',
};

export interface VeggieMeta {
  id: VeggieType;
  label: string;
  labelPlural: string;
  /** Segundos por estágio quando regado (rápido o bastante para ver crescer jogando!) */
  stageDurationSec: number;
  accentColor: string;
  softBg: string;
  iconSrc: string;
  stages: { src: string; width: number; height: number }[];
}

const G = '/assets/aistudio/world/garden';

export const VEGGIE_CATALOG: Record<VeggieType, VeggieMeta> = {
  carrot: {
    id: 'carrot',
    label: 'Cenoura',
    labelPlural: 'Cenouras',
    stageDurationSec: 8,
    accentColor: '#f97316',
    softBg: 'rgba(249,115,22,0.16)',
    iconSrc: `${G}/carrot_3.png`,
    stages: [
      { src: `${G}/carrot_0.png`, width: 58, height: 25 },
      { src: `${G}/carrot_1.png`, width: 48, height: 43 },
      { src: `${G}/carrot_2.png`, width: 54, height: 63 },
      { src: `${G}/carrot_3.png`, width: 54, height: 82 },
    ],
  },
  tomato: {
    id: 'tomato',
    label: 'Tomate',
    labelPlural: 'Tomates',
    stageDurationSec: 10,
    accentColor: '#ef4444',
    softBg: 'rgba(239,68,68,0.16)',
    iconSrc: `${G}/tomato_3.png`,
    stages: [
      { src: `${G}/tomato_0.png`, width: 58, height: 22 },
      { src: `${G}/tomato_1.png`, width: 41, height: 56 },
      { src: `${G}/tomato_2.png`, width: 65, height: 70 },
      { src: `${G}/tomato_3.png`, width: 80, height: 82 },
    ],
  },
  lettuce: {
    id: 'lettuce',
    label: 'Alface',
    labelPlural: 'Alfaces',
    stageDurationSec: 7,
    accentColor: '#22c55e',
    softBg: 'rgba(34,197,94,0.16)',
    iconSrc: `${G}/lettuce_3.png`,
    stages: [
      { src: `${G}/lettuce_0.png`, width: 55, height: 21 },
      { src: `${G}/lettuce_1.png`, width: 45, height: 37 },
      { src: `${G}/lettuce_2.png`, width: 70, height: 56 },
      { src: `${G}/lettuce_3.png`, width: 86, height: 79 },
    ],
  },
  strawberry: {
    id: 'strawberry',
    label: 'Morango',
    labelPlural: 'Morangos',
    stageDurationSec: 9,
    accentColor: '#e11d48',
    softBg: 'rgba(225,29,72,0.16)',
    iconSrc: `${G}/strawberry_3.png`,
    stages: [
      { src: `${G}/strawberry_0.png`, width: 55, height: 21 },
      { src: `${G}/strawberry_1.png`, width: 53, height: 48 },
      { src: `${G}/strawberry_2.png`, width: 80, height: 65 },
      { src: `${G}/strawberry_3.png`, width: 86, height: 76 },
    ],
  },
};

export const GARDEN_META = {
  cols: 4,
  rows: 3,
  /** Sprite pixel art 3/4 top-down da horta de madeira (sem moldura desenhada por código) */
  bedSrc: `${G}/garden_bed.png`,
  bedWidth: 540,
  bedHeight: 302,
  bedLeft: -804,
  bedTop: 216,
  get bedRight() {
    return this.bedLeft + this.bedWidth;
  },
  get bedBottom() {
    return this.bedTop + this.bedHeight;
  },
  /** Grade 4x3 perfeitamente centralizada na área interna de terra arada */
  plotW: 98,
  plotH: 60,
  gapX: 8,
  gapY: 6,
  left: -739,
  top: 265,
  borderPadX: 65,
  borderPadY: 49,
  get width() {
    return this.cols * this.plotW + (this.cols - 1) * this.gapX;
  },
  get height() {
    return this.rows * this.plotH + (this.rows - 1) * this.gapY;
  },
  get right() {
    return this.left + this.width;
  },
  get bottom() {
    return this.top + this.height;
  },
} as const;

export const SCARECROW_META = {
  src: `${G}/scarecrow_bucket.png`,
  /** Espantalho e regador de madeira logo ao lado esquerdo da horta (Y-sorted real) */
  x: -852,
  bottomY: 368,
  width: 102,
  height: 154,
  naturalWidth: 172,
  naturalHeight: 259,
  solidRect: {
    left: -892,
    right: -818,
    top: 320,
    bottom: 364,
  },
} as const;

export const CRATE_META = {
  src: `${G}/crate.png`,
  /** Caixa de madeira posicionada logo abaixo do espantalho, ao lado esquerdo da horta */
  x: -852,
  bottomY: 474,
  width: 86,
  height: 86,
  solidRect: {
    left: -888,
    right: -816,
    top: 418,
    bottom: 468,
  },
} as const;

export interface GardenPlot {
  id: number;
  col: number;
  row: number;
  /** Centro X/Y do canteiro */
  x: number;
  y: number;
  crop: VeggieType | null;
  /** 0 = semente, 1 = broto, 2 = crescendo, 3 = madura */
  stage: 0 | 1 | 2 | 3;
  watered: boolean;
  /** 0..1 progresso dentro do estágio atual */
  growthProgress: number;
  /** Pequeno pulso visual quando regada, plantada ou avançou de estágio */
  pulseTimer: number;
}

export interface GardenPopup {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type InventoryCounts = Record<VeggieType, number>;

export interface GardenState {
  plots: GardenPlot[];
  bag: InventoryCounts;
  crate: InventoryCounts;
  bagFish: number;
  crateFish: number;
  totalFishCaught: number;
  selectedSeed: VeggieType;
  totalHarvested: number;
  popups: GardenPopup[];
  nextPopupId: number;
  /** Contador incremental para evitar re-renders desnecessários */
  revision: number;
}

export interface GardenPlotSummary {
  id: number;
  crop: VeggieType | null;
  stage: 0 | 1 | 2 | 3;
  watered: boolean;
  growthProgress: number;
  mature: boolean;
}

export interface GardenSnapshot {
  nearGarden: boolean;
  nearCrate: boolean;
  targetPlot: GardenPlotSummary | null;
  selectedSeed: VeggieType;
  bag: InventoryCounts;
  crate: InventoryCounts;
  bagFish: number;
  crateFish: number;
  totalFishCaught: number;
  bagTotal: number;
  crateTotal: number;
  totalHarvested: number;
  matureCount: number;
  needsWaterCount: number;
  revision: number;
}

const STORAGE_KEY = 'marcos_garden_state_v1';

export function emptyInventory(): InventoryCounts {
  return { carrot: 0, tomato: 0, lettuce: 0, strawberry: 0 };
}

export function sumInventory(inv: InventoryCounts): number {
  return inv.carrot + inv.tomato + inv.lettuce + inv.strawberry;
}

function buildPlots(): GardenPlot[] {
  const plots: GardenPlot[] = [];
  let id = 0;
  for (let row = 0; row < GARDEN_META.rows; row += 1) {
    for (let col = 0; col < GARDEN_META.cols; col += 1) {
      const x =
        GARDEN_META.left +
        col * (GARDEN_META.plotW + GARDEN_META.gapX) +
        GARDEN_META.plotW * 0.5;
      const y =
        GARDEN_META.top +
        row * (GARDEN_META.plotH + GARDEN_META.gapY) +
        GARDEN_META.plotH * 0.5;
      plots.push({
        id: id++,
        col,
        row,
        x,
        y,
        crop: null,
        stage: 0,
        watered: false,
        growthProgress: 0,
        pulseTimer: 0,
      });
    }
  }
  return plots;
}

function seedStarterGarden(plots: GardenPlot[]): void {
  const presets: { crop: VeggieType | null; stage: 0 | 1 | 2 | 3; watered: boolean; progress?: number }[] = [
    // Linha 0: Cenoura madura, Cenoura crescendo, Tomate maduro, Alface madura
    { crop: 'carrot', stage: 3, watered: false },
    { crop: 'carrot', stage: 2, watered: true, progress: 0.45 },
    { crop: 'tomato', stage: 3, watered: false },
    { crop: 'lettuce', stage: 3, watered: false },
    // Linha 1: Cenoura broto, Tomate crescendo, Alface broto, Morango maduro
    { crop: 'carrot', stage: 1, watered: false },
    { crop: 'tomato', stage: 2, watered: false },
    { crop: 'lettuce', stage: 1, watered: true, progress: 0.35 },
    { crop: 'strawberry', stage: 3, watered: false },
    // Linha 2: Tomate semente, Morango crescendo, 2 canteiros vazios prontos para plantar
    { crop: 'tomato', stage: 0, watered: false },
    { crop: 'strawberry', stage: 2, watered: true, progress: 0.6 },
    { crop: null, stage: 0, watered: false },
    { crop: null, stage: 0, watered: false },
  ];

  for (let i = 0; i < plots.length && i < presets.length; i += 1) {
    const p = presets[i];
    plots[i].crop = p.crop;
    plots[i].stage = p.stage;
    plots[i].watered = p.watered;
    plots[i].growthProgress = p.progress ?? 0;
  }
}

function sanitizeCount(v: unknown): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
  return Math.max(0, Math.min(999, n));
}

function isVeggieType(v: unknown): v is VeggieType {
  return v === 'carrot' || v === 'tomato' || v === 'lettuce' || v === 'strawberry';
}

export function createInitialGardenState(): GardenState {
  const plots = buildPlots();
  const state: GardenState = {
    plots,
    bag: { carrot: 1, tomato: 0, lettuce: 0, strawberry: 0 },
    crate: { carrot: 2, tomato: 1, lettuce: 1, strawberry: 1 },
    bagFish: 0,
    crateFish: 0,
    totalFishCaught: 0,
    selectedSeed: 'carrot',
    totalHarvested: 0,
    popups: [],
    nextPopupId: 1,
    revision: 1,
  };

  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as {
        plots?: Array<{
          id?: number;
          crop?: unknown;
          stage?: number;
          watered?: boolean;
          growthProgress?: number;
        }>;
        bag?: Partial<InventoryCounts>;
        crate?: Partial<InventoryCounts>;
        bagFish?: unknown;
        crateFish?: unknown;
        totalFishCaught?: unknown;
        selectedSeed?: unknown;
        totalHarvested?: unknown;
      };
      if (Array.isArray(parsed.plots) && parsed.plots.length === plots.length) {
        for (let i = 0; i < plots.length; i += 1) {
          const saved = parsed.plots[i];
          if (!saved) continue;
          const crop = isVeggieType(saved.crop) ? saved.crop : null;
          const rawStage = typeof saved.stage === 'number' ? Math.floor(saved.stage) : 0;
          const stage = (Math.max(0, Math.min(3, rawStage)) as 0 | 1 | 2 | 3);
          plots[i].crop = crop;
          plots[i].stage = crop ? stage : 0;
          plots[i].watered = crop && stage < 3 ? Boolean(saved.watered) : false;
          plots[i].growthProgress =
            crop && stage < 3 && typeof saved.growthProgress === 'number'
              ? Math.max(0, Math.min(0.99, saved.growthProgress))
              : 0;
        }
        if (parsed.bag) {
          for (const k of VEGGIE_ORDER) state.bag[k] = sanitizeCount(parsed.bag[k]);
        }
        if (parsed.crate) {
          for (const k of VEGGIE_ORDER) state.crate[k] = sanitizeCount(parsed.crate[k]);
        }
        state.bagFish = sanitizeCount(parsed.bagFish);
        state.crateFish = sanitizeCount(parsed.crateFish);
        state.totalFishCaught = sanitizeCount(parsed.totalFishCaught);
        if (isVeggieType(parsed.selectedSeed)) state.selectedSeed = parsed.selectedSeed;
        state.totalHarvested = sanitizeCount(parsed.totalHarvested);
        return state;
      }
    }
  } catch {
    // Fallback silencioso para o estado inicial
  }

  seedStarterGarden(plots);
  return state;
}

export function saveGardenState(state: GardenState): void {
  try {
    if (typeof window === 'undefined') return;
    const payload = {
      plots: state.plots.map((p) => ({
        id: p.id,
        crop: p.crop,
        stage: p.stage,
        watered: p.watered,
        growthProgress: p.growthProgress,
      })),
      bag: state.bag,
      crate: state.crate,
      bagFish: state.bagFish,
      crateFish: state.crateFish,
      totalFishCaught: state.totalFishCaught,
      selectedSeed: state.selectedSeed,
      totalHarvested: state.totalHarvested,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Sem bloqueio se o navegador restringir localStorage
  }
}

export function pushGardenPopup(
  state: GardenState,
  x: number,
  y: number,
  text: string,
  color = '#fef3c7',
): void {
  state.popups.push({
    id: state.nextPopupId++,
    x,
    y,
    vy: -40,
    text,
    color,
    life: 0,
    maxLife: 1.4,
  });
}

/**
 * Atualiza crescimento gradual das hortaliças regadas e animações de feedback.
 * Retorna verdadeiro se algum estágio mudou (para salvar no localStorage).
 */
export function updateGarden(state: GardenState, dt: number): boolean {
  let changed = false;

  for (const plot of state.plots) {
    if (plot.pulseTimer > 0) {
      plot.pulseTimer = Math.max(0, plot.pulseTimer - dt * 2.8);
    }

    if (plot.crop && plot.watered && plot.stage < 3) {
      const meta = VEGGIE_CATALOG[plot.crop];
      plot.growthProgress += dt / meta.stageDurationSec;
      if (plot.growthProgress >= 1) {
        plot.growthProgress = 0;
        plot.stage = Math.min(3, plot.stage + 1) as 0 | 1 | 2 | 3;
        plot.watered = false;
        plot.pulseTimer = 1;
        changed = true;
        state.revision += 1;

        if (plot.stage === 3) {
          pushGardenPopup(state, plot.x, plot.y - 36, `${meta.label} pronta!`, '#fde047');
        }
      }
    }
  }

  for (let i = state.popups.length - 1; i >= 0; i -= 1) {
    const pop = state.popups[i];
    pop.life += dt;
    pop.y += pop.vy * dt;
    pop.vy *= Math.pow(0.28, dt);
    if (pop.life >= pop.maxLife) {
      state.popups.splice(i, 1);
    }
  }

  return changed;
}

export function plantCrop(state: GardenState, plotId: number, seed: VeggieType = state.selectedSeed): boolean {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || plot.crop !== null) return false;
  plot.crop = seed;
  plot.stage = 0;
  plot.watered = false;
  plot.growthProgress = 0;
  plot.pulseTimer = 1;
  state.revision += 1;
  pushGardenPopup(state, plot.x, plot.y - 26, `Plantou ${VEGGIE_CATALOG[seed].label}`, '#bbf7d0');
  saveGardenState(state);
  return true;
}

export function waterPlot(state: GardenState, plotId: number): boolean {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || !plot.crop || plot.stage >= 3 || plot.watered) return false;
  plot.watered = true;
  plot.pulseTimer = 1;
  state.revision += 1;
  pushGardenPopup(state, plot.x, plot.y - 30, 'Regado!', '#7dd3fc');
  saveGardenState(state);
  return true;
}

export function harvestPlot(state: GardenState, plotId: number): VeggieType | null {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || !plot.crop || plot.stage < 3) return null;
  const crop = plot.crop;
  const meta = VEGGIE_CATALOG[crop];
  plot.crop = null;
  plot.stage = 0;
  plot.watered = false;
  plot.growthProgress = 0;
  plot.pulseTimer = 1;
  state.bag[crop] += 1;
  state.totalHarvested += 1;
  state.revision += 1;
  pushGardenPopup(state, plot.x, plot.y - 32, `+1 ${meta.label}`, '#fde047');
  saveGardenState(state);
  return crop;
}

export function removeCrop(state: GardenState, plotId: number): VeggieType | null {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || !plot.crop) return null;
  const crop = plot.crop;
  const meta = VEGGIE_CATALOG[crop];
  plot.crop = null;
  plot.stage = 0;
  plot.watered = false;
  plot.growthProgress = 0;
  plot.pulseTimer = 0.8;
  state.revision += 1;
  pushGardenPopup(state, plot.x, plot.y - 28, `${meta.label} removida`, '#fca5a5');
  saveGardenState(state);
  return crop;
}

export function addCaughtFishToCrate(state: GardenState, x: number, y: number): void {
  state.crateFish += 1;
  state.totalFishCaught += 1;
  state.revision += 1;
  pushGardenPopup(state, x, y - 92, '+1 Peixe na caixa!', '#7dd3fc');
  saveGardenState(state);
}

export function showWorldPopup(
  state: GardenState,
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  pushGardenPopup(state, x, y, text, color);
}

export function depositToCrate(state: GardenState, target: CrateItemType | 'all'): number {
  let moved = 0;
  if (target === 'all') {
    for (const k of VEGGIE_ORDER) {
      if (state.bag[k] > 0) {
        moved += state.bag[k];
        state.crate[k] += state.bag[k];
        state.bag[k] = 0;
      }
    }
    if (state.bagFish > 0) {
      moved += state.bagFish;
      state.crateFish += state.bagFish;
      state.bagFish = 0;
    }
  } else if (target === 'fish') {
    if (state.bagFish > 0) {
      state.crateFish += 1;
      state.bagFish -= 1;
      moved = 1;
    }
  } else if (state.bag[target] > 0) {
    state.crate[target] += 1;
    state.bag[target] -= 1;
    moved = 1;
  }
  if (moved > 0) {
    state.revision += 1;
    pushGardenPopup(state, CRATE_META.x, CRATE_META.bottomY - 76, `Guardou ${moved} na caixa`, '#fde68a');
    saveGardenState(state);
  }
  return moved;
}

export function withdrawFromCrate(state: GardenState, target: CrateItemType | 'all'): number {
  let moved = 0;
  if (target === 'all') {
    for (const k of VEGGIE_ORDER) {
      if (state.crate[k] > 0) {
        moved += state.crate[k];
        state.bag[k] += state.crate[k];
        state.crate[k] = 0;
      }
    }
    if (state.crateFish > 0) {
      moved += state.crateFish;
      state.bagFish += state.crateFish;
      state.crateFish = 0;
    }
  } else if (target === 'fish') {
    if (state.crateFish > 0) {
      state.bagFish += 1;
      state.crateFish -= 1;
      moved = 1;
    }
  } else if (state.crate[target] > 0) {
    state.bag[target] += 1;
    state.crate[target] -= 1;
    moved = 1;
  }
  if (moved > 0) {
    state.revision += 1;
    saveGardenState(state);
  }
  return moved;
}

export function findPlotAtWorldPoint(state: GardenState, wx: number, wy: number): GardenPlot | null {
  const halfW = GARDEN_META.plotW * 0.5 + 4;
  const halfH = GARDEN_META.plotH * 0.5 + 6;
  for (const plot of state.plots) {
    if (Math.abs(wx - plot.x) <= halfW && Math.abs(wy - plot.y) <= halfH) {
      return plot;
    }
  }
  return null;
}

export function isPointOnCrate(wx: number, wy: number): boolean {
  const halfW = CRATE_META.width * 0.5 + 8;
  return (
    Math.abs(wx - CRATE_META.x) <= halfW &&
    wy >= CRATE_META.bottomY - CRATE_META.height - 10 &&
    wy <= CRATE_META.bottomY + 12
  );
}

export function getNearestGardenPlot(state: GardenState, px: number, py: number, maxDist = 104): GardenPlot | null {
  let best: GardenPlot | null = null;
  let bestDist = maxDist;
  for (const plot of state.plots) {
    const d = Math.hypot(px - plot.x, py - plot.y);
    if (d <= bestDist) {
      bestDist = d;
      best = plot;
    }
  }
  return best;
}

export function isPlayerNearGarden(px: number, py: number, pad = 95): boolean {
  return (
    px >= GARDEN_META.left - pad &&
    px <= GARDEN_META.right + pad &&
    py >= GARDEN_META.top - pad &&
    py <= GARDEN_META.bottom + pad
  );
}

export function isPlayerNearCrate(px: number, py: number, maxDist = 112): boolean {
  return Math.hypot(px - CRATE_META.x, py - (CRATE_META.bottomY - 26)) <= maxDist;
}

export function getGardenSnapshot(state: GardenState, px: number, py: number): GardenSnapshot {
  const target = getNearestGardenPlot(state, px, py);
  let matureCount = 0;
  let needsWaterCount = 0;
  for (const p of state.plots) {
    if (p.crop && p.stage >= 3) matureCount += 1;
    else if (p.crop && !p.watered) needsWaterCount += 1;
  }
  return {
    nearGarden: isPlayerNearGarden(px, py),
    nearCrate: isPlayerNearCrate(px, py),
    targetPlot: target
      ? {
          id: target.id,
          crop: target.crop,
          stage: target.stage,
          watered: target.watered,
          growthProgress: target.growthProgress,
          mature: target.crop !== null && target.stage >= 3,
        }
      : null,
    selectedSeed: state.selectedSeed,
    bag: { ...state.bag },
    crate: { ...state.crate },
    bagFish: state.bagFish,
    crateFish: state.crateFish,
    totalFishCaught: state.totalFishCaught,
    bagTotal: sumInventory(state.bag) + state.bagFish,
    crateTotal: sumInventory(state.crate) + state.crateFish,
    totalHarvested: state.totalHarvested,
    matureCount,
    needsWaterCount,
    revision: state.revision,
  };
}

export function getGardenSpriteFrames(): SpriteFrameMeta[] {
  const frames: SpriteFrameMeta[] = [
    {
      id: 'garden_bed',
      src: GARDEN_META.bedSrc,
      width: GARDEN_META.bedWidth,
      height: GARDEN_META.bedHeight,
    },
    {
      id: 'garden_scarecrow_bucket',
      src: SCARECROW_META.src,
      width: SCARECROW_META.naturalWidth,
      height: SCARECROW_META.naturalHeight,
    },
    { id: 'garden_crate', src: CRATE_META.src, width: 104, height: 104 },
    { id: 'fish_icon', src: FISH_META.iconSrc, width: 33, height: 49 },
  ];
  for (const key of VEGGIE_ORDER) {
    const meta = VEGGIE_CATALOG[key];
    for (let i = 0; i < meta.stages.length; i += 1) {
      const s = meta.stages[i];
      frames.push({ id: `garden_${key}_${i}`, src: s.src, width: s.width, height: s.height });
    }
  }
  return frames;
}
