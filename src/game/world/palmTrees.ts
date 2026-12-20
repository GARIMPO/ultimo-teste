import type { SpriteFrameMeta } from '../types';
import type { SolidRect } from './worldMap';

export type PalmVariant = 'curved' | 'twin' | 'straight';

export interface PalmVariantMeta {
  variant: PalmVariant;
  src: string;
  rawWidth: number;
  rawHeight: number;
  /** Tamanho final desenhado no mundo (alta e imponente em relação a Marcos ~108px) */
  drawWidth: number;
  drawHeight: number;
  /** Fração horizontal/vertical da base do tronco no sprite original */
  trunkAnchorXNorm: number;
  trunkAnchorYNorm: number;
  /** Largura/altura da colisão apenas na base do tronco (a copa e a terra são caminháveis) */
  colliderHalfW: number;
  colliderTopOffset: number;
  colliderBottomOffset: number;
  /** Se true, remove pequenos pixels soltos no topo/bordas ao gerar os frames animados */
  stripTopSpeckles: boolean;
  /** Intensidade suave do vento lateral (px no canvas de destino) */
  swayAmpX: number;
  /** Queda/levantamento leve das pontas das folhas na brisa (px) */
  swayAmpY: number;
  /** Parâmetros da copa (e segunda copa para o coqueiro duplo) em coords normalizadas */
  crowns: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    phaseOffset: number;
    strength: number;
  }[];
  /** Limite Y (normalizado) a partir do qual o chão/raiz fica 100% travado no gramado */
  rootLockY: number;
  /** Altura onde começa o tronco acima da raiz */
  trunkStartY: number;
}

export interface PalmTreeInstance {
  id: string;
  variant: PalmVariant;
  /** Posição no mundo exatamente na base central do tronco (usada para Y-sort e colisão) */
  x: number;
  y: number;
  flipX: boolean;
  /** Escala individual sutil para variar a altura do coqueiral naturalmente */
  scale: number;
  /** Fase inicial e velocidade própria para a brisa passar como onda entre os coqueiros */
  windPhase: number;
  windSpeed: number;
}

export const PALM_FRAME_COUNT = 8;
/** Margem transparente extra em cada lado dos frames para as pontas das folhas nunca cortarem */
const FRAME_PAD_X = 18;
const FRAME_PAD_TOP = 12;

export const PALM_VARIANTS: Record<PalmVariant, PalmVariantMeta> = {
  curved: {
    variant: 'curved',
    src: '/assets/aistudio/6bd4658b-3a93-4ee5-94f8-c978976ef83d_846119f1.webp',
    rawWidth: 864,
    rawHeight: 1152,
    drawWidth: 344,
    drawHeight: 458,
    trunkAnchorXNorm: 434 / 864,
    trunkAnchorYNorm: 958 / 1152,
    colliderHalfW: 22,
    colliderTopOffset: 24,
    colliderBottomOffset: 8,
    stripTopSpeckles: true,
    swayAmpX: 7.5,
    swayAmpY: 2.2,
    rootLockY: 0.785,
    trunkStartY: 0.48,
    crowns: [
      { cx: 0.50, cy: 0.30, rx: 0.46, ry: 0.30, phaseOffset: 0, strength: 1.0 },
    ],
  },
  twin: {
    variant: 'twin',
    src: '/assets/aistudio/d46f729f-59b7-4d53-a696-1fe9f076a785_972e614c.webp',
    rawWidth: 864,
    rawHeight: 1152,
    drawWidth: 374,
    drawHeight: 498,
    trunkAnchorXNorm: 428 / 864,
    trunkAnchorYNorm: 958 / 1152,
    colliderHalfW: 30,
    colliderTopOffset: 26,
    colliderBottomOffset: 8,
    stripTopSpeckles: false,
    swayAmpX: 7.0,
    swayAmpY: 2.1,
    rootLockY: 0.785,
    trunkStartY: 0.50,
    crowns: [
      { cx: 0.37, cy: 0.28, rx: 0.40, ry: 0.27, phaseOffset: 0, strength: 1.05 },
      { cx: 0.67, cy: 0.44, rx: 0.33, ry: 0.24, phaseOffset: 1.15, strength: 0.9 },
    ],
  },
  straight: {
    variant: 'straight',
    src: '/assets/aistudio/87b7e071-a046-4d36-abbf-0028398bea10_ec60882f.webp',
    rawWidth: 864,
    rawHeight: 1152,
    drawWidth: 320,
    drawHeight: 426,
    trunkAnchorXNorm: 438 / 864,
    trunkAnchorYNorm: 958 / 1152,
    colliderHalfW: 25,
    colliderTopOffset: 24,
    colliderBottomOffset: 8,
    stripTopSpeckles: false,
    swayAmpX: 6.6,
    swayAmpY: 2.0,
    rootLockY: 0.745,
    trunkStartY: 0.53,
    crowns: [
      { cx: 0.51, cy: 0.34, rx: 0.49, ry: 0.32, phaseOffset: 0.4, strength: 1.0 },
    ],
  },
};

export function getPalmSpriteFrames(): SpriteFrameMeta[] {
  return Object.values(PALM_VARIANTS).map((meta) => ({
    id: `palm_${meta.variant}`,
    src: meta.src,
    width: meta.rawWidth,
    height: meta.rawHeight,
  }));
}

/**
 * Coqueiral natural posicionado na grama logo após a divisa da areia (x = 1280).
 * Mantém um corredor amplo e livre em frente ao píer de madeira (y ≈ -100..260).
 */
export function createPalmTrees(): PalmTreeInstance[] {
  return [
    { id: 'palm_n1', variant: 'twin', x: 1138, y: -1230, flipX: false, scale: 1.04, windPhase: 0.1, windSpeed: 0.92 },
    { id: 'palm_n2', variant: 'curved', x: 1002, y: -960, flipX: false, scale: 0.98, windPhase: 1.4, windSpeed: 1.04 },
    { id: 'palm_n3', variant: 'straight', x: 1158, y: -680, flipX: false, scale: 1.06, windPhase: 2.6, windSpeed: 0.96 },
    { id: 'palm_n4', variant: 'curved', x: 1018, y: -395, flipX: true, scale: 1.02, windPhase: 3.9, windSpeed: 1.0 },
    // Moldura tropical da entrada do píer (caminho central y=0..220 totalmente aberto)
    { id: 'palm_pier_n', variant: 'twin', x: 1150, y: -115, flipX: true, scale: 1.0, windPhase: 5.0, windSpeed: 0.95 },
    { id: 'palm_pier_s', variant: 'curved', x: 1146, y: 315, flipX: false, scale: 1.05, windPhase: 0.8, windSpeed: 1.06 },
    { id: 'palm_s1', variant: 'straight', x: 1008, y: 565, flipX: true, scale: 1.0, windPhase: 2.1, windSpeed: 0.9 },
    { id: 'palm_s2', variant: 'twin', x: 1155, y: 865, flipX: false, scale: 1.06, windPhase: 3.4, windSpeed: 1.02 },
    { id: 'palm_s3', variant: 'curved', x: 1016, y: 1145, flipX: true, scale: 0.97, windPhase: 4.7, windSpeed: 0.94 },
    { id: 'palm_s4', variant: 'straight', x: 1148, y: 1425, flipX: false, scale: 1.03, windPhase: 5.8, windSpeed: 1.05 },
  ];
}

export function getPalmSolidRects(palms: PalmTreeInstance[]): SolidRect[] {
  return palms.map((palm) => {
    const meta = PALM_VARIANTS[palm.variant];
    const hw = meta.colliderHalfW * palm.scale;
    return {
      left: palm.x - hw,
      right: palm.x + hw,
      top: palm.y - meta.colliderTopOffset * palm.scale,
      bottom: palm.y + meta.colliderBottomOffset * palm.scale,
    };
  });
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface BakedPalmSpriteSet {
  frames: HTMLCanvasElement[];
  frameWidth: number;
  frameHeight: number;
  padX: number;
  padTop: number;
}

/**
 * Gera e armazena em cache 8 sprites animados de vento suave por variante de coqueiro.
 * Usa mapeamento inverso pixel-a-pixel (vizinho mais próximo, zero borrão e zero frestas)
 * mantendo a terra e a base do tronco 100% firmes no chão enquanto a copa e as pontas
 * das folhas balançam e ondulam levemente com a brisa do mar.
 */
export class PalmWindSpriteCache {
  private cache = new Map<PalmVariant, BakedPalmSpriteSet>();

  public getFrames(variant: PalmVariant, img: HTMLImageElement | null): BakedPalmSpriteSet | null {
    const existing = this.cache.get(variant);
    if (existing) return existing;
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;

    const built = this.bakeVariant(PALM_VARIANTS[variant], img);
    if (built) {
      this.cache.set(variant, built);
    }
    return built;
  }

  private bakeVariant(meta: PalmVariantMeta, img: HTMLImageElement): BakedPalmSpriteSet | null {
    if (typeof document === 'undefined') return null;

    const baseW = meta.drawWidth;
    const baseH = meta.drawHeight;
    const outW = baseW + FRAME_PAD_X * 2;
    const outH = baseH + FRAME_PAD_TOP;

    // 1. Prepara o sprite base em resolução nítida de destino e limpa eventuais pontinhos soltos
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = baseW;
    srcCanvas.height = baseH;
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    if (!srcCtx) return null;

    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = 'high';
    srcCtx.drawImage(img, 0, 0, baseW, baseH);

    const srcData = srcCtx.getImageData(0, 0, baseW, baseH);
    const srcPx = srcData.data;

    if (meta.stripTopSpeckles) {
      const cutY = Math.floor(baseH * 0.068);
      for (let y = 0; y < cutY; y += 1) {
        const row = y * baseW * 4;
        for (let x = 0; x < baseW; x += 1) {
          srcPx[row + x * 4 + 3] = 0;
        }
      }
      // Remove pixels bem isolados no canto superior esquerdo (ruído residual da imagem original)
      const clearX = Math.floor(baseW * 0.14);
      const clearY = Math.floor(baseH * 0.22);
      for (let y = 0; y < clearY; y += 1) {
        const row = y * baseW * 4;
        for (let x = 0; x < clearX; x += 1) {
          srcPx[row + x * 4 + 3] = 0;
        }
      }
    }

    // 2. Pré-calcula o frame animado via mapeamento inverso contínuo
    const frames: HTMLCanvasElement[] = [];

    for (let f = 0; f < PALM_FRAME_COUNT; f += 1) {
      const phase = (f / PALM_FRAME_COUNT) * Math.PI * 2;
      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = outW;
      frameCanvas.height = outH;
      const frameCtx = frameCanvas.getContext('2d');
      if (!frameCtx) continue;

      const outImg = frameCtx.createImageData(outW, outH);
      const outPx = outImg.data;

      for (let oy = 0; oy < outH; oy += 1) {
        const syBase = oy - FRAME_PAD_TOP;
        const v = syBase / baseH;

        // Travamento total da terra e da base do tronco (0 movimento abaixo de rootLockY)
        const flexMask = 1 - smoothstep(meta.trunkStartY, meta.rootLockY, v);
        // Flexão suave do tronco e da base da copa
        const trunkBend =
          flexMask *
          (Math.sin(phase) * 0.72 + Math.sin(phase * 2 + 0.6) * 0.16) *
          meta.swayAmpX *
          0.34;

        for (let ox = 0; ox < outW; ox += 1) {
          const sxBase = ox - FRAME_PAD_X;
          const u = sxBase / baseW;

          let dx = trunkBend;
          let dy = 0;

          if (flexMask > 0.002) {
            // Calcula deslocamento orgânico por copa (folhas distais ondulam mais que os cocos/miolo)
            for (let c = 0; c < meta.crowns.length; c += 1) {
              const crown = meta.crowns[c];
              const rxNorm = (u - crown.cx) / crown.rx;
              const ryNorm = (v - crown.cy) / crown.ry;
              const dist = Math.hypot(rxNorm, ryNorm);
              if (dist >= 1.25) continue;

              // Influência suave da copa: fraca perto do miolo, forte nas pontas externas das folhas
              const inside = 1 - smoothstep(0.82, 1.25, dist);
              const tipWeight = 0.22 + 0.78 * smoothstep(0.14, 0.92, dist);
              const localW = flexMask * inside * tipWeight * crown.strength;

              // Onda de brisa suave varrendo a copa das folhas
              const wavePhase = phase + crown.phaseOffset + (1 - u) * 1.45 + Math.abs(v - crown.cy) * 1.9;
              const primaryGust = Math.sin(wavePhase);
              const flutter = Math.sin(wavePhase * 2.0 + u * 4.5 + v * 3.1) * 0.24;

              const pushX = (primaryGust * 0.8 + flutter) * meta.swayAmpX;
              // Pontas das folhas descem/sobem sutilmente quando vergam com o vento
              const sideSign = u < crown.cx ? -1 : 1;
              const pushY =
                (Math.sin(wavePhase + 0.85) * 0.65 * sideSign * -0.45 +
                  Math.abs(primaryGust) * 0.35) *
                meta.swayAmpY;

              dx += pushX * localW;
              dy += pushY * localW;
            }
          }

          // Amostragem inversa vizinho-mais-próximo (preserva nitidez do pixel art sem borrar)
          const rx = Math.round(sxBase - dx);
          const ry = Math.round(syBase - dy);
          if (rx < 0 || rx >= baseW || ry < 0 || ry >= baseH) continue;

          const sIdx = (ry * baseW + rx) * 4;
          const a = srcPx[sIdx + 3];
          if (a === 0) continue;

          const dIdx = (oy * outW + ox) * 4;
          outPx[dIdx] = srcPx[sIdx];
          outPx[dIdx + 1] = srcPx[sIdx + 1];
          outPx[dIdx + 2] = srcPx[sIdx + 2];
          outPx[dIdx + 3] = a;
        }
      }

      frameCtx.putImageData(outImg, 0, 0);
      frames.push(frameCanvas);
    }

    if (frames.length === 0) return null;
    return {
      frames,
      frameWidth: outW,
      frameHeight: outH,
      padX: FRAME_PAD_X,
      padTop: FRAME_PAD_TOP,
    };
  }
}
