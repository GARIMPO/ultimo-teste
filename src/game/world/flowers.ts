import type { BushInstance } from './bushes';
import { CRATE_META, type GardenState, pushGardenPopup } from './garden';
import { BREAKFAST_TABLE_META } from './oakBreakfastSpot';

export type FlowerType = 'pinkFlower' | 'whiteFlower';
export type FlowerSpotId = 'breakfast_table' | 'picnic_blanket';

export const FLOWER_ORDER: FlowerType[] = ['pinkFlower', 'whiteFlower'];
export const FLOWER_REGROW_SEC = 18;
export const BUSH_INTERACT_RADIUS = 104;
export const SPOT_INTERACT_RADIUS = 128;

export interface FlowerMeta {
  id: FlowerType;
  label: string;
  labelPlural: string;
  shortLabel: string;
  bushLabel: string;
  accentColor: string;
  softBg: string;
  petalColors: string[];
}

export const FLOWER_CATALOG: Record<FlowerType, FlowerMeta> = {
  pinkFlower: {
    id: 'pinkFlower',
    label: 'Buquê Rosa',
    labelPlural: 'Buquês Rosas',
    shortLabel: 'Rosa',
    bushLabel: 'Arbusto de Flores Rosas',
    accentColor: '#ec4899',
    softBg: 'rgba(236,72,153,0.16)',
    petalColors: ['#ec6ea1', '#f9a8c9', '#f7c948', '#629438'],
  },
  whiteFlower: {
    id: 'whiteFlower',
    label: 'Buquê Branco e Amarelo',
    labelPlural: 'Buquês Brancos e Amarelos',
    shortLabel: 'Branco/Amarelo',
    bushLabel: 'Arbusto de Flores Brancas e Amarelas',
    accentColor: '#eab308',
    softBg: 'rgba(234,179,8,0.18)',
    petalColors: ['#ffffff', '#f2c144', '#ffe47a', '#629438'],
  },
};

export type FlowerInventoryCounts = Record<FlowerType, number>;

export interface FlowerSpotMeta {
  id: FlowerSpotId;
  label: string;
  shortLabel: string;
  actionPlaceLabel: string;
  worldX: number;
  worldY: number;
  interactX: number;
  interactY: number;
  interactRadius: number;
  drawWidth: number;
  drawHeight: number;
}

const CAMP_SCALE = 0.42;
const PICNIC_X = 615 - Math.round(188 * CAMP_SCALE); // 536
const PICNIC_Y = -1245 + Math.round(168 * CAMP_SCALE); // -1174

/**
 * Pontos exatos onde os buquês podem ser colocados:
 * - Mesa de café da manhã: no centro livre da toalha xadrez, entre o prato de croissant,
 *   a panqueca, a cafeteira e a geleia.
 * - Ao lado da toalha de piquenique: no gramado limpo à direita da quina frontal da toalha,
 *   sem conflitar com a barraca nem com a árvore.
 */
export function getFlowerSpotMeta(spotId: FlowerSpotId): FlowerSpotMeta {
  if (spotId === 'breakfast_table') {
    const tableLeft = BREAKFAST_TABLE_META.x - BREAKFAST_TABLE_META.drawWidth * 0.5;
    const tableTop = BREAKFAST_TABLE_META.y - BREAKFAST_TABLE_META.drawHeight;
    return {
      id: 'breakfast_table',
      label: 'Mesa de café',
      shortLabel: 'Mesa',
      actionPlaceLabel: 'Colocar na mesa',
      worldX: tableLeft + BREAKFAST_TABLE_META.drawWidth * 0.518,
      worldY: tableTop + BREAKFAST_TABLE_META.drawHeight * 0.465,
      interactX: BREAKFAST_TABLE_META.x,
      interactY: BREAKFAST_TABLE_META.y - 44,
      interactRadius: 152,
      drawWidth: 32,
      drawHeight: 38,
    };
  }
  return {
    id: 'picnic_blanket',
    label: 'Toalha de piquenique',
    shortLabel: 'Piquenique',
    actionPlaceLabel: 'Colocar ao lado da toalha',
    worldX: PICNIC_X + 76,
    worldY: PICNIC_Y - 12,
    interactX: PICNIC_X,
    interactY: PICNIC_Y - 40,
    interactRadius: 138,
    drawWidth: 38,
    drawHeight: 46,
  };
}

export const FLOWER_SPOTS: FlowerSpotId[] = ['breakfast_table', 'picnic_blanket'];

export interface FlowerWorldState {
  heldBouquet: FlowerType | null;
  bag: FlowerInventoryCounts;
  crate: FlowerInventoryCounts;
  placed: Record<FlowerSpotId, FlowerType | null>;
  /** Segundos restantes para cada arbusto florido regenerar */
  bushCooldowns: Record<string, number>;
  totalPicked: number;
  revision: number;
}

export interface NearbyBushInfo {
  id: string;
  type: FlowerType;
  cooldownSec: number;
  ready: boolean;
}

export interface NearbySpotInfo {
  id: FlowerSpotId;
  label: string;
  actionPlaceLabel: string;
  placedFlower: FlowerType | null;
}

export interface FlowerSnapshot {
  heldBouquet: FlowerType | null;
  bag: FlowerInventoryCounts;
  crate: FlowerInventoryCounts;
  bagTotal: number;
  crateTotal: number;
  placed: Record<FlowerSpotId, FlowerType | null>;
  nearBush: NearbyBushInfo | null;
  nearSpot: NearbySpotInfo | null;
  totalPicked: number;
  revision: number;
}

const STORAGE_KEY = 'marcos_flowers_state_v1';

export function emptyFlowerInventory(): FlowerInventoryCounts {
  return { pinkFlower: 0, whiteFlower: 0 };
}

export function sumFlowerInventory(inv: FlowerInventoryCounts): number {
  return inv.pinkFlower + inv.whiteFlower;
}

export function isFlowerType(v: unknown): v is FlowerType {
  return v === 'pinkFlower' || v === 'whiteFlower';
}

function sanitizeCount(v: unknown): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
  return Math.max(0, Math.min(999, n));
}

export function createInitialFlowerState(): FlowerWorldState {
  const state: FlowerWorldState = {
    heldBouquet: null,
    bag: emptyFlowerInventory(),
    crate: emptyFlowerInventory(),
    placed: {
      breakfast_table: null,
      picnic_blanket: null,
    },
    bushCooldowns: {},
    totalPicked: 0,
    revision: 1,
  };

  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as {
        heldBouquet?: unknown;
        bag?: Partial<FlowerInventoryCounts>;
        crate?: Partial<FlowerInventoryCounts>;
        placed?: Partial<Record<FlowerSpotId, unknown>>;
        totalPicked?: unknown;
      };
      state.heldBouquet = isFlowerType(parsed.heldBouquet) ? parsed.heldBouquet : null;
      if (parsed.bag) {
        for (const k of FLOWER_ORDER) state.bag[k] = sanitizeCount(parsed.bag[k]);
      }
      if (parsed.crate) {
        for (const k of FLOWER_ORDER) state.crate[k] = sanitizeCount(parsed.crate[k]);
      }
      if (parsed.placed) {
        state.placed.breakfast_table = isFlowerType(parsed.placed.breakfast_table)
          ? parsed.placed.breakfast_table
          : null;
        state.placed.picnic_blanket = isFlowerType(parsed.placed.picnic_blanket)
          ? parsed.placed.picnic_blanket
          : null;
      }
      state.totalPicked = sanitizeCount(parsed.totalPicked);
    }
  } catch {
    // Fallback silencioso para o estado inicial
  }

  return state;
}

export function saveFlowerState(state: FlowerWorldState): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heldBouquet: state.heldBouquet,
        bag: state.bag,
        crate: state.crate,
        placed: state.placed,
        totalPicked: state.totalPicked,
      }),
    );
  } catch {
    // Sem bloqueio se localStorage não estiver disponível
  }
}

export function updateFlowerState(state: FlowerWorldState, dt: number): void {
  let anyChanged = false;
  for (const id of Object.keys(state.bushCooldowns)) {
    const prev = state.bushCooldowns[id];
    if (prev <= 0) {
      delete state.bushCooldowns[id];
      anyChanged = true;
      continue;
    }
    const next = prev - dt;
    if (next <= 0) {
      delete state.bushCooldowns[id];
      anyChanged = true;
    } else {
      state.bushCooldowns[id] = next;
    }
  }
  if (anyChanged) {
    state.revision += 1;
  }
}

export function isFlowerBush(bush: BushInstance): bush is BushInstance & { variant: FlowerType } {
  return bush.variant === 'pinkFlower' || bush.variant === 'whiteFlower';
}

export function getNearestFlowerBush(
  bushes: BushInstance[],
  px: number,
  py: number,
  maxDist = BUSH_INTERACT_RADIUS,
): (BushInstance & { variant: FlowerType }) | null {
  let best: (BushInstance & { variant: FlowerType }) | null = null;
  let bestDist = maxDist;
  for (const bush of bushes) {
    if (!isFlowerBush(bush)) continue;
    const d = Math.hypot(px - bush.x, py - (bush.y - 28));
    if (d <= bestDist) {
      bestDist = d;
      best = bush;
    }
  }
  return best;
}

export function findFlowerBushAtWorldPoint(
  bushes: BushInstance[],
  wx: number,
  wy: number,
): (BushInstance & { variant: FlowerType }) | null {
  for (const bush of bushes) {
    if (!isFlowerBush(bush)) continue;
    const hw = 60 * bush.scale;
    const h = 104 * bush.scale;
    if (Math.abs(wx - bush.x) <= hw && wy >= bush.y - h && wy <= bush.y + 12) {
      return bush;
    }
  }
  return null;
}

export function getNearestFlowerSpot(px: number, py: number): FlowerSpotMeta | null {
  let best: FlowerSpotMeta | null = null;
  let bestDist = Infinity;
  for (const id of FLOWER_SPOTS) {
    const meta = getFlowerSpotMeta(id);
    const d = Math.hypot(px - meta.interactX, py - meta.interactY);
    if (d <= meta.interactRadius && d < bestDist) {
      bestDist = d;
      best = meta;
    }
  }
  return best;
}

export function findFlowerSpotAtWorldPoint(wx: number, wy: number): FlowerSpotMeta | null {
  for (const id of FLOWER_SPOTS) {
    const meta = getFlowerSpotMeta(id);
    // Clique direto no vaso ou próximo à mesa / toalha
    if (Math.hypot(wx - meta.worldX, wy - (meta.worldY - 18)) <= 42) {
      return meta;
    }
  }
  // Área mais ampla da toalha de piquenique
  const picnic = getFlowerSpotMeta('picnic_blanket');
  if (Math.abs(wx - PICNIC_X) <= 95 && wy >= PICNIC_Y - 105 && wy <= PICNIC_Y + 12) {
    return picnic;
  }
  // Área central do tampo da mesa de café
  const table = getFlowerSpotMeta('breakfast_table');
  if (
    Math.abs(wx - BREAKFAST_TABLE_META.x) <= 72 &&
    wy >= BREAKFAST_TABLE_META.y - 120 &&
    wy <= BREAKFAST_TABLE_META.y - 36
  ) {
    return table;
  }
  return null;
}

export function pickFlowerFromBush(
  state: FlowerWorldState,
  garden: GardenState,
  bush: BushInstance & { variant: FlowerType },
): { type: FlowerType; heldNow: boolean } | null {
  if ((state.bushCooldowns[bush.id] ?? 0) > 0) return null;

  const type = bush.variant;
  const meta = FLOWER_CATALOG[type];
  state.bushCooldowns[bush.id] = FLOWER_REGROW_SEC;
  state.totalPicked += 1;
  state.revision += 1;

  let heldNow = false;
  if (state.heldBouquet === null) {
    state.heldBouquet = type;
    heldNow = true;
    pushGardenPopup(garden, bush.x, bush.y - 98, `Colheu ${meta.label}!`, type === 'pinkFlower' ? '#f9a8d4' : '#fef08a');
  } else {
    state.bag[type] += 1;
    pushGardenPopup(garden, bush.x, bush.y - 98, `+1 ${meta.label} na mochila`, type === 'pinkFlower' ? '#f9a8d4' : '#fef08a');
  }

  saveFlowerState(state);
  return { type, heldNow };
}

export function stowHeldBouquetToBag(
  state: FlowerWorldState,
  garden: GardenState,
  px: number,
  py: number,
): boolean {
  if (!state.heldBouquet) return false;
  const type = state.heldBouquet;
  state.bag[type] += 1;
  state.heldBouquet = null;
  state.revision += 1;
  pushGardenPopup(garden, px, py - 96, `${FLOWER_CATALOG[type].label} guardado na mochila`, '#fde68a');
  saveFlowerState(state);
  return true;
}

export function holdBouquetFromBag(state: FlowerWorldState, type: FlowerType): boolean {
  if (state.bag[type] <= 0) return false;
  if (state.heldBouquet === type) return false;
  if (state.heldBouquet !== null) {
    state.bag[state.heldBouquet] += 1;
  }
  state.bag[type] -= 1;
  state.heldBouquet = type;
  state.revision += 1;
  saveFlowerState(state);
  return true;
}

export function interactFlowerSpot(
  state: FlowerWorldState,
  garden: GardenState,
  spotId: FlowerSpotId,
): 'placed' | 'swapped' | 'taken' | 'none' {
  const meta = getFlowerSpotMeta(spotId);
  const current = state.placed[spotId];
  const held = state.heldBouquet;

  // Caso 1: está segurando um buquê e o lugar está vazio -> coloca no vaso
  if (held && !current) {
    state.placed[spotId] = held;
    state.heldBouquet = null;
    state.revision += 1;
    pushGardenPopup(
      garden,
      meta.worldX,
      meta.worldY - 46,
      `${FLOWER_CATALOG[held].label} ${spotId === 'breakfast_table' ? 'na mesa!' : 'no piquenique!'}`,
      held === 'pinkFlower' ? '#f9a8d4' : '#fef08a',
    );
    saveFlowerState(state);
    return 'placed';
  }

  // Caso 2: está segurando um buquê e já há outro no local -> troca
  if (held && current) {
    state.placed[spotId] = held;
    state.heldBouquet = current;
    state.revision += 1;
    pushGardenPopup(
      garden,
      meta.worldX,
      meta.worldY - 46,
      `Trocou para ${FLOWER_CATALOG[held].label}`,
      held === 'pinkFlower' ? '#f9a8d4' : '#fef08a',
    );
    saveFlowerState(state);
    return 'swapped';
  }

  // Caso 3: mãos vazias e já há um buquê no local -> pega de volta para caminhar
  if (!held && current) {
    state.heldBouquet = current;
    state.placed[spotId] = null;
    state.revision += 1;
    pushGardenPopup(
      garden,
      meta.worldX,
      meta.worldY - 46,
      `Pegou ${FLOWER_CATALOG[current].label}`,
      current === 'pinkFlower' ? '#f9a8d4' : '#fef08a',
    );
    saveFlowerState(state);
    return 'taken';
  }

  return 'none';
}

export function depositFlowersToCrate(
  state: FlowerWorldState,
  garden: GardenState,
  target: FlowerType | 'held' | 'all',
): number {
  let moved = 0;
  if (target === 'held') {
    if (state.heldBouquet) {
      state.crate[state.heldBouquet] += 1;
      state.heldBouquet = null;
      moved = 1;
    }
  } else if (target === 'all') {
    for (const k of FLOWER_ORDER) {
      if (state.bag[k] > 0) {
        moved += state.bag[k];
        state.crate[k] += state.bag[k];
        state.bag[k] = 0;
      }
    }
    if (state.heldBouquet) {
      state.crate[state.heldBouquet] += 1;
      state.heldBouquet = null;
      moved += 1;
    }
  } else if (state.bag[target] > 0) {
    state.crate[target] += 1;
    state.bag[target] -= 1;
    moved = 1;
  }

  if (moved > 0) {
    state.revision += 1;
    pushGardenPopup(
      garden,
      CRATE_META.x,
      CRATE_META.bottomY - 82,
      moved === 1 ? 'Guardou buquê na caixa' : `Guardou ${moved} buquês na caixa`,
      '#f9a8d4',
    );
    saveFlowerState(state);
  }
  return moved;
}

export function withdrawFlowersFromCrate(
  state: FlowerWorldState,
  target: FlowerType | 'all',
): number {
  let moved = 0;
  if (target === 'all') {
    for (const k of FLOWER_ORDER) {
      if (state.crate[k] > 0) {
        moved += state.crate[k];
        state.bag[k] += state.crate[k];
        state.crate[k] = 0;
      }
    }
  } else if (state.crate[target] > 0) {
    state.bag[target] += 1;
    state.crate[target] -= 1;
    moved = 1;
  }

  if (moved > 0) {
    state.revision += 1;
    saveFlowerState(state);
  }
  return moved;
}

export function getFlowerSnapshot(
  state: FlowerWorldState,
  bushes: BushInstance[],
  px: number,
  py: number,
): FlowerSnapshot {
  const bush = getNearestFlowerBush(bushes, px, py);
  const spot = getNearestFlowerSpot(px, py);
  const cd = bush ? Math.max(0, state.bushCooldowns[bush.id] ?? 0) : 0;

  return {
    heldBouquet: state.heldBouquet,
    bag: { ...state.bag },
    crate: { ...state.crate },
    bagTotal: sumFlowerInventory(state.bag),
    crateTotal: sumFlowerInventory(state.crate),
    placed: { ...state.placed },
    nearBush: bush
      ? {
          id: bush.id,
          type: bush.variant,
          cooldownSec: Math.ceil(cd),
          ready: cd <= 0,
        }
      : null,
    nearSpot: spot
      ? {
          id: spot.id,
          label: spot.label,
          actionPlaceLabel: spot.actionPlaceLabel,
          placedFlower: state.placed[spot.id],
        }
      : null,
    totalPicked: state.totalPicked,
    revision: state.revision,
  };
}
