import type { RenderPose } from '../animation/MarcosAnimator';
import type { SpriteLoader } from '../animation/SpriteLoader';
import { ARENA_PALETTE } from '../config';
import type { ArenaConfig, CharacterId, PlayerState } from '../types';
import type { ChimneySmoke } from '../world/ChimneySmoke';
import {
  BUSH_SHEET_SRC,
  BUSH_VARIANTS,
  type BushInstance,
} from '../world/bushes';
import {
  CHICKEN_COOP_META,
  getChickenFrame,
  type ChickenNpc,
} from '../world/chickenCoop';
import {
  CRATE_META,
  GARDEN_META,
  SCARECROW_META,
  VEGGIE_CATALOG,
  getNearestGardenPlot,
  isPlayerNearCrate,
  sumInventory,
  type GardenPlot,
  type GardenState,
} from '../world/garden';
import {
  getFlowerSpotMeta,
  getNearestFlowerBush,
  getNearestFlowerSpot,
  isFlowerBush,
  sumFlowerInventory,
  type FlowerType,
} from '../world/flowers';
import { getFlowerSprites } from '../world/flowerSprites';
import {
  BREAKFAST_TABLE_META,
  CAMP_OAK_TREE_META,
  COOP_OAK_TREE_META,
  GRAND_OAK_TREE_META,
  OakCanopyShadowCache,
  SEATED_TEA_SPRITES,
  getChairSeatWorldPos,
} from '../world/oakBreakfastSpot';
import {
  PALM_FRAME_COUNT,
  PALM_VARIANTS,
  PalmWindSpriteCache,
  type PalmTreeInstance,
} from '../world/palmTrees';
import { DOG_META, getDogFrame, type PetDogState } from '../world/petDog';
import {
  SEAGULL_ROCK_META,
  SEAGULL_SCALE,
  getSeagullCurrentFrame,
  type SeagullState,
} from '../world/seagull';
import {
  PIGPEN_META,
  getCowFrame,
  getPigFrame,
  type CowNpc,
  type PigNpc,
} from '../world/pigpen';
import {
  SWING_REST_Y,
  TREE_SWING_META,
  computeSwingGeometry,
  type TreeSwingState,
} from '../world/treeSwing';
import { HOUSE_MARCOS_META, WORLD_TILE_COUNT, tileSrc } from '../world/worldAssets';
import {
  resolveCampTentSortY,
  type GeneratedWorld,
  type WorldCrab,
  type WorldProp,
} from '../world/worldMap';
import type { ParticlePool } from './ParticlePool';

type SwingPoseKey = 'fwd' | 'mid' | 'back';

interface SwingPoseFrameMeta {
  src: string;
  width: number;
  height: number;
  /** Ponto de apoio do quadril/assento no sprite original (ancorado na tábua) */
  seatX: number;
  seatY: number;
  /** Centro exato da mão esquerda (corda frontal esquerda) */
  leftFistX: number;
  leftFistY: number;
  /** Centro exato da mão direita (corda direita) */
  rightFistX: number;
  rightFistY: number;
}

const SWING_SEATED_SPRITE: Record<
  CharacterId,
  {
    scale: number;
    seatScaleX: number;
    seatOffsetX: number;
    seatOffsetY: number;
    poses: Record<SwingPoseKey, SwingPoseFrameMeta>;
  }
> = {
  marcos: {
    scale: 1.14,
    seatScaleX: 1.18,
    seatOffsetX: 2,
    seatOffsetY: 1,
    poses: {
      fwd: {
        src: '/assets/aistudio/swing/marcos_left_fwd.png',
        width: 81,
        height: 88,
        seatX: 48,
        seatY: 76,
        leftFistX: 23,
        leftFistY: 38,
        rightFistX: 76,
        rightFistY: 34,
      },
      mid: {
        src: '/assets/aistudio/swing/marcos_left_mid.png',
        width: 53,
        height: 92,
        seatX: 27,
        seatY: 69,
        leftFistX: 4,
        leftFistY: 42,
        rightFistX: 48,
        rightFistY: 36,
      },
      back: {
        src: '/assets/aistudio/swing/marcos_left_back.png',
        width: 65,
        height: 92,
        seatX: 32,
        seatY: 69,
        leftFistX: 4,
        leftFistY: 40,
        rightFistX: 60,
        rightFistY: 28,
      },
    },
  },
  clara: {
    scale: 1.15,
    seatScaleX: 1.22,
    seatOffsetX: 2,
    seatOffsetY: 1,
    poses: {
      fwd: {
        src: '/assets/aistudio/swing/clara_left_fwd.png',
        width: 90,
        height: 90,
        seatX: 52,
        seatY: 74,
        leftFistX: 20,
        leftFistY: 36,
        rightFistX: 85,
        rightFistY: 34,
      },
      mid: {
        src: '/assets/aistudio/swing/clara_left_mid.png',
        width: 63,
        height: 90,
        seatX: 33,
        seatY: 67,
        leftFistX: 7,
        leftFistY: 36,
        rightFistX: 58,
        rightFistY: 29,
      },
      back: {
        src: '/assets/aistudio/swing/clara_left_back.png',
        width: 56,
        height: 90,
        seatX: 28,
        seatY: 67,
        leftFistX: 4,
        leftFistY: 35,
        rightFistX: 51,
        rightFistY: 34,
      },
    },
  },
};

interface DrawableItem {
  sortY: number;
  draw: () => void;
}

/**
 * Renderizador 2.5D top-down (visão 3/4 estilo Harvest Moon / Zelda).
 * Renderiza o mundo completo com culling de viewport (60fps no celular):
 * - Chão com grama contínua, horta arável, praia leste e oceano.
 * - Ondas animadas no oceano, arrebentação animada na praia e brilhos na água.
 * - Píer de madeira sobre as ondas, conchas, flores, tocos e rochas costeiras.
 * - Y-sorting real entre personagem (Marcos/Clara), Casa de Marcos, cercado, galinheiro, animais e caranguejos.
 * - Fumaça animada subindo da chaminé da casa de Marcos.
 */
export class GameRenderer {
  private cameraX = 0;
  private cameraY = 0;
  private initializedCamera = false;
  private palmSpriteCache = new PalmWindSpriteCache();
  private oakShadowCache = new OakCanopyShadowCache();

  public resetCamera(
    playerX: number,
    playerY: number,
    viewportWidth: number,
    viewportHeight: number,
    arena: ArenaConfig,
  ): void {
    const clamped = this.clampCamera(playerX, playerY, viewportWidth, viewportHeight, arena);
    this.cameraX = clamped.x;
    this.cameraY = clamped.y;
    this.initializedCamera = true;
  }

  public updateCamera(
    dt: number,
    player: PlayerState,
    viewportWidth: number,
    viewportHeight: number,
    arena: ArenaConfig,
  ): void {
    const facingRight =
      player.facing === 'right' ||
      player.facing === 'down_right' ||
      player.facing === 'up_right';
    const facingLeft =
      player.facing === 'left' ||
      player.facing === 'down_left' ||
      player.facing === 'up_left';
    const facingDown =
      player.facing === 'down' ||
      player.facing === 'down_right' ||
      player.facing === 'down_left';
    const facingUp =
      player.facing === 'up' ||
      player.facing === 'up_right' ||
      player.facing === 'up_left';
    const lookX = facingRight ? 26 : facingLeft ? -26 : 0;
    const lookY = facingDown ? 18 : facingUp ? -18 : 0;

    const target = this.clampCamera(
      player.x + lookX,
      player.y + lookY,
      viewportWidth,
      viewportHeight,
      arena,
    );

    if (!this.initializedCamera) {
      this.cameraX = target.x;
      this.cameraY = target.y;
      this.initializedCamera = true;
    } else {
      const followRate = 1 - Math.exp(-7.5 * dt);
      this.cameraX += (target.x - this.cameraX) * followRate;
      this.cameraY += (target.y - this.cameraY) * followRate;
    }
  }

  public screenToWorld(
    screenX: number,
    screenY: number,
    viewportWidth: number,
    viewportHeight: number,
  ): { x: number; y: number } {
    const screenCenterX = viewportWidth * 0.5;
    const screenCenterY = viewportHeight * 0.48;
    return {
      x: screenX - screenCenterX + this.cameraX,
      y: screenY - screenCenterY + this.cameraY,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    arena: ArenaConfig,
    player: PlayerState,
    pose: RenderPose,
    sprites: SpriteLoader,
    particles: ParticlePool,
    world: GeneratedWorld,
    smoke: ChimneySmoke,
    worldTime: number,
    activeCharacterId: CharacterId,
  ): void {
    const screenCenterX = viewportWidth * 0.5;
    const screenCenterY = viewportHeight * 0.48;
    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);

    // 1. Fundo oceânico/costeiro natural fora dos limites do mapa
    const bgGrad = ctx.createLinearGradient(0, 0, viewportWidth, 0);
    bgGrad.addColorStop(0, '#275E7A');
    bgGrad.addColorStop(0.55, '#2E7293');
    bgGrad.addColorStop(1, '#347EA0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    const originLeft = Math.round(screenCenterX - arena.width * 0.5 - camX);
    const originTop = Math.round(screenCenterY - arena.height * 0.5 - camY);
    const ts = world.tileSize;
    const cols = world.cols;
    const rows = world.rows;

    // 2. Borda natural elevada (falésia/bevel) nos lados oeste, norte e sul
    this.drawIslandBorder(ctx, originLeft, originTop, arena, viewportWidth, viewportHeight);

    ctx.imageSmoothingEnabled = false;

    // Faixa visível de tiles (culling estrito por viewport)
    const cStart = Math.max(0, Math.floor((0 - originLeft) / ts) - 1);
    const cEnd = Math.min(cols, Math.ceil((viewportWidth - originLeft) / ts) + 1);
    const rStart = Math.max(0, Math.floor((0 - originTop) / ts) - 1);
    const rEnd = Math.min(rows, Math.ceil((viewportHeight - originTop) / ts) + 1);

    // 3. Camada base opaca + transições (caminhos, horta, transição grama->areia)
    for (let r = rStart; r < rEnd; r += 1) {
      const ty = originTop + r * ts;
      const rowOffset = r * cols;
      for (let c = cStart; c < cEnd; c += 1) {
        const idx = rowOffset + c;
        const tx = originLeft + c * ts;

        const baseImg = sprites.getImage(world.baseTiles[idx]);
        if (baseImg) {
          ctx.drawImage(baseImg, tx, ty, ts, ts);
        } else {
          ctx.fillStyle = c >= 46 ? '#D9BA7C' : '#6F9F4A';
          ctx.fillRect(tx, ty, ts, ts);
        }

        const ov = world.overlays[idx];
        if (ov) {
          const ovImg = sprites.getImage(ov.src);
          if (ovImg) {
            if (ov.alpha !== undefined && ov.alpha < 1) {
              ctx.save();
              ctx.globalAlpha = ov.alpha;
              ctx.drawImage(ovImg, tx, ty, ts, ts);
              ctx.restore();
            } else {
              ctx.drawImage(ovImg, tx, ty, ts, ts);
            }
          }
        }
      }
    }

    // 4. Ondas animadas no oceano aberto (leste)
    this.drawAnimatedOceanWaves(
      ctx,
      world,
      sprites,
      originLeft,
      originTop,
      cStart,
      cEnd,
      rStart,
      rEnd,
      ts,
      worldTime,
    );

    // 5. Arrebentação animada na praia (leste) + brilho sutil da maré
    this.drawAnimatedShoreWaves(
      ctx,
      world,
      sprites,
      originLeft,
      originTop,
      cStart,
      cEnd,
      rStart,
      rEnd,
      ts,
      worldTime,
    );

    // 7. Props de chão (incluindo o píer de madeira sobre as ondas, flores, conchas e pedras)
    for (let i = 0; i < world.props.length; i += 1) {
      const prop = world.props[i];
      if (prop.layer !== 'ground') continue;
      if (prop.id === 'pier_wooden') {
        const px = Math.round(screenCenterX + (prop.x - prop.width * 0.5) - camX);
        const py = Math.round(screenCenterY + (prop.y - prop.height) - camY);
        if (px + prop.width >= -60 && px <= viewportWidth + 60 && py + prop.height >= -60 && py <= viewportHeight + 60) {
          ctx.save();
          // Sombra suave da estrutura sobre a areia e a água
          ctx.fillStyle = 'rgba(14, 48, 68, 0.24)';
          ctx.beginPath();
          ctx.roundRect(px + 8, py + 126, prop.width - 14, 46, 10);
          ctx.fill();
          // Marolinhas animadas sutis nas bases submersas das estacas no mar (meio e ponta)
          const ripplePulse = Math.sin(worldTime * 3.1) * 2.5;
          const postX = [px + Math.round(prop.width * 0.50), px + prop.width - 24];
          const postY = py + prop.height - 6;
          ctx.strokeStyle = 'rgba(235, 250, 255, 0.55)';
          ctx.lineWidth = 2;
          for (let j = 0; j < postX.length; j += 1) {
            const p = Math.sin(worldTime * 3.1 + j * 1.4) * 2.2;
            ctx.beginPath();
            ctx.ellipse(postX[j], postY, 20 + p, 6 + p * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(235, 250, 255, 0.28)';
            ctx.beginPath();
            ctx.ellipse(postX[j], postY + 1, 28 + ripplePulse, 8 + ripplePulse * 0.25, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(235, 250, 255, 0.55)';
          }
          ctx.restore();
        }
      }
      this.drawPropIfVisible(ctx, prop, sprites, screenCenterX, screenCenterY, camX, camY, viewportWidth, viewportHeight);
    }

    // 7a. Sombra suave dos coqueiros na grama (no chão, abaixo de Marcos/Clara e dos animais)
    ctx.save();
    ctx.fillStyle = 'rgba(28, 42, 18, 0.19)';
    for (let i = 0; i < world.palmTrees.length; i += 1) {
      const palm = world.palmTrees[i];
      const baseSx = Math.round(screenCenterX + palm.x - camX);
      const baseSy = Math.round(screenCenterY + palm.y - camY);
      const rx = (palm.variant === 'twin' ? 98 : 84) * palm.scale;
      if (baseSx + rx < -40 || baseSx - rx > viewportWidth + 40 || baseSy + 40 < -40 || baseSy - 40 > viewportHeight + 40) {
        continue;
      }
      const breeze = Math.sin(worldTime * 2.1 * palm.windSpeed + palm.windPhase);
      ctx.beginPath();
      ctx.ellipse(baseSx - 10 + breeze * 4, baseSy + 6, rx, 20 * palm.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 7a2. Sombra de árvore em vista top-down (sem caule nem sombra sob a mesa!)
    const shadowCanvas = this.oakShadowCache.getShadowCanvas();
    if (shadowCanvas) {
      const oakBaseSx = Math.round(screenCenterX + GRAND_OAK_TREE_META.x - camX);
      const oakBaseSy = Math.round(screenCenterY + GRAND_OAK_TREE_META.y - camY);
      const sw = 580;
      const sh = 352;
      const shadowX = Math.round(oakBaseSx - sw * 0.5 + Math.sin(worldTime * 0.85) * 2.5);
      const shadowY = Math.round(oakBaseSy - 86);
      if (
        shadowX + sw >= -40 &&
        shadowX <= viewportWidth + 40 &&
        shadowY + sh >= -40 &&
        shadowY <= viewportHeight + 40
      ) {
        ctx.save();
        ctx.drawImage(shadowCanvas, shadowX, shadowY, sw, sh);
        ctx.restore();
      }

      // Sombra top-down suave da árvore ao lado do galinheiro (também sem caule!)
      const coopTreeSx = Math.round(screenCenterX + COOP_OAK_TREE_META.x - camX);
      const coopTreeSy = Math.round(screenCenterY + COOP_OAK_TREE_META.y - camY);
      const csw = 344;
      const csh = 212;
      const cShadowX = Math.round(coopTreeSx - csw * 0.5 + Math.sin(worldTime * 0.8 + 1.4) * 2.0);
      const cShadowY = Math.round(coopTreeSy - 102);
      if (
        cShadowX + csw >= -40 &&
        cShadowX <= viewportWidth + 40 &&
        cShadowY + csh >= -40 &&
        cShadowY <= viewportHeight + 40
      ) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.drawImage(shadowCanvas, cShadowX, cShadowY, csw, csh);
        ctx.restore();
      }

      // Sombra top-down da árvore atrás da barraca com clareiras de raios solares atravessando as folhas
      const campTreeSx = Math.round(screenCenterX + CAMP_OAK_TREE_META.x - camX);
      const campTreeSy = Math.round(screenCenterY + CAMP_OAK_TREE_META.y - camY);
      const tsw = 376;
      const tsh = 232;
      const swayX = Math.sin(worldTime * 0.85 + 0.7) * 2.4;
      const swayY = Math.cos(worldTime * 0.65 + 0.5) * 1.1;
      const tShadowX = Math.round(campTreeSx - tsw * 0.5 + swayX + 18);
      const tShadowY = Math.round(campTreeSy - 108 + swayY);
      if (
        tShadowX + tsw >= -60 &&
        tShadowX <= viewportWidth + 60 &&
        tShadowY + tsh >= -60 &&
        tShadowY <= viewportHeight + 60
      ) {
        ctx.save();
        ctx.drawImage(shadowCanvas, tShadowX, tShadowY, tsw, tsh);

        // Raios solares filtrados pela copa (manchas douradas suaves oscilando com a brisa)
        const dappleCenterX = tShadowX + tsw * 0.5;
        const dappleCenterY = tShadowY + tsh * 0.5;
        const sunSpots: [number, number, number, number, number][] = [
          [-92, -32, 22, 12, 0.2],
          [-34, -46, 17, 10, 1.3],
          [26, -34, 24, 13, 2.1],
          [88, -14, 19, 11, 3.0],
          [-104, 24, 18, 10, 0.9],
          [-36, 36, 25, 13, 1.9],
          [38, 42, 20, 11, 2.8],
          [94, 28, 16, 9, 3.7],
        ];
        ctx.globalCompositeOperation = 'screen';
        for (const [ox, oy, rx, ry, phase] of sunSpots) {
          const pulse = 0.78 + Math.sin(worldTime * 1.45 + phase) * 0.22;
          const dx = Math.sin(worldTime * 0.9 + phase) * 3.5;
          const dy = Math.cos(worldTime * 0.7 + phase) * 1.8;
          const sx = dappleCenterX + ox + dx;
          const sy = dappleCenterY + oy + dy;
          const grad = ctx.createRadialGradient(sx, sy, 1, sx, sy, rx * 1.25);
          grad.addColorStop(0, `rgba(255, 244, 176, ${(0.28 * pulse).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(246, 232, 148, ${(0.14 * pulse).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(246, 232, 148, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(sx, sy, rx * 1.25, ry * 1.25, -0.22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 7b. Chão e laterais do cercado dos porquinhos (sob personagens e porquinhos)
    const penSx = Math.round(screenCenterX + PIGPEN_META.left - camX);
    const penTopSy = Math.round(screenCenterY + PIGPEN_META.top - camY);
    const penFloorVisible =
      penSx + PIGPEN_META.width >= -40 &&
      penSx <= viewportWidth + 40 &&
      penTopSy + PIGPEN_META.height >= -40 &&
      penTopSy <= viewportHeight + 40;
    if (penFloorVisible) {
      const floorSrc = world.pigpen.gateOpen
        ? PIGPEN_META.srcs.floorOpen
        : PIGPEN_META.srcs.floorClosed;
      const floorImg = sprites.getImage(floorSrc);
      if (floorImg) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          floorImg,
          penSx,
          penTopSy + PIGPEN_META.northFenceBottomOffset,
          PIGPEN_META.width,
          PIGPEN_META.height - PIGPEN_META.northFenceBottomOffset,
        );
      }
    }

    // 7c. Horta 3/4 pixel art com moldura de madeira e leiras aradas (sob personagens e hortaliças)
    const targetPlot = getNearestGardenPlot(world.garden, player.x, player.y);
    this.drawGardenBeds(
      ctx,
      world.garden,
      targetPlot?.id ?? null,
      sprites,
      screenCenterX,
      screenCenterY,
      camX,
      camY,
      viewportWidth,
      viewportHeight,
      worldTime,
    );

    // 8. Poeira de passos / pulo / pouso e sombra de contato (ou ondas na água)
    const isSeated = world.swing.occupied || world.breakfastChair.occupied !== null;
    particles.render(ctx, screenCenterX, screenCenterY, camX, camY);
    const hideContactShadow =
      isSeated || pose.frame.id === 'm_sleep_01' || pose.frame.id === 'c_sleep_01';
    if (!hideContactShadow) {
      this.drawContactShadow(ctx, screenCenterX, screenCenterY, camX, camY, player, worldTime);
    }

    // 9. Camada intermediária com Y-sorting real (Casa de Marcos, balanço, personagem, cercas, rochas, caranguejos)
    const drawList: DrawableItem[] = [];

    // Personagem ativo (Marcos ou Clara) — ocultado enquanto estiver sentado no balanço ou na cadeira
    if (!isSeated) {
      drawList.push({
        sortY: resolveCampTentSortY(player.x, player.y),
        draw: () =>
          this.drawCharacter(
            ctx,
            screenCenterX,
            screenCenterY,
            camX,
            camY,
            player,
            pose,
            sprites,
            worldTime,
            world.flowers.heldBouquet,
          ),
      });
    }

    // Casa de Marcos centralizada
    const houseDrawW = Math.round(HOUSE_MARCOS_META.width * HOUSE_MARCOS_META.scale);
    const houseDrawH = Math.round(HOUSE_MARCOS_META.height * HOUSE_MARCOS_META.scale);
    const houseSx = Math.round(screenCenterX + HOUSE_MARCOS_META.worldX - camX - houseDrawW * 0.5);
    const houseSy = Math.round(screenCenterY + HOUSE_MARCOS_META.worldBaseY - camY - houseDrawH);
    if (
      houseSx + houseDrawW >= -40 &&
      houseSx <= viewportWidth + 40 &&
      houseSy + houseDrawH >= -40 &&
      houseSy <= viewportHeight + 40
    ) {
      drawList.push({
        sortY: HOUSE_MARCOS_META.sortY,
        draw: () => {
          const houseImg = sprites.getImage(HOUSE_MARCOS_META.src);
          if (houseImg) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(houseImg, houseSx, houseSy, houseDrawW, houseDrawH);
          }
        },
      });

      // Balanço animado da árvore ao lado direito da casa (somente o balanço se move; casa intacta!)
      drawList.push({
        sortY: TREE_SWING_META.sortY,
        draw: () =>
          this.drawTreeSwing(
            ctx,
            screenCenterX,
            screenCenterY,
            camX,
            camY,
            world.swing,
            activeCharacterId,
            sprites,
            worldTime,
          ),
      });
    }

    // Galinheiro de madeira no lado esquerdo (Y-sort estilo casa principal: dá para passar por trás do telhado!)
    const coopDrawW = CHICKEN_COOP_META.drawWidth;
    const coopDrawH = CHICKEN_COOP_META.drawHeight;
    const coopSx = Math.round(screenCenterX + CHICKEN_COOP_META.worldX - camX - coopDrawW * 0.5);
    const coopSy = Math.round(screenCenterY + CHICKEN_COOP_META.worldBaseY - camY - coopDrawH);
    if (
      coopSx + coopDrawW >= -40 &&
      coopSx <= viewportWidth + 40 &&
      coopSy + coopDrawH >= -40 &&
      coopSy <= viewportHeight + 40
    ) {
      drawList.push({
        sortY: CHICKEN_COOP_META.sortY,
        draw: () => {
          const coopImg = sprites.getImage(CHICKEN_COOP_META.src);
          if (coopImg) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(coopImg, coopSx, coopSy, coopDrawW, coopDrawH);
          }
        },
      });
    }

    // Props sólidos (cercas, tocos, rochas, troncos)
    for (let i = 0; i < world.props.length; i += 1) {
      const prop = world.props[i];
      if (prop.layer !== 'solid') continue;
      const sx = Math.round(screenCenterX + prop.x - camX - prop.width * 0.5);
      const sy = Math.round(screenCenterY + prop.y - camY - prop.height);
      if (
        sx + prop.width < -24 ||
        sx > viewportWidth + 24 ||
        sy + prop.height < -24 ||
        sy > viewportHeight + 24
      ) {
        continue;
      }
      drawList.push({
        sortY: prop.y,
        draw: () => {
          const img = sprites.getImage(prop.src);
          if (img) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, sx, sy, prop.width, prop.height);
          }
        },
      });
    }

    // Caranguejos animados passeando na praia
    for (let i = 0; i < world.crabs.length; i += 1) {
      const crab = world.crabs[i];
      const cx = Math.round(screenCenterX + crab.x - camX);
      const cy = Math.round(screenCenterY + crab.y - camY);
      if (cx < -48 || cx > viewportWidth + 48 || cy < -48 || cy > viewportHeight + 48) {
        continue;
      }
      drawList.push({
        sortY: crab.y,
        draw: () => this.drawCrab(ctx, crab, cx, cy, sprites),
      });
    }

    // Cerca norte e cerca frontal (com porteira aberta/fechada) no Y-sort real
    if (penFloorVisible) {
      drawList.push({
        sortY: PIGPEN_META.top + PIGPEN_META.northFenceBottomOffset - 2,
        draw: () => {
          const northImg = sprites.getImage(PIGPEN_META.srcs.north);
          if (northImg) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(
              northImg,
              penSx,
              penTopSy,
              PIGPEN_META.width,
              PIGPEN_META.northFenceBottomOffset,
            );
          }
        },
      });
      drawList.push({
        sortY: PIGPEN_META.bottom - 6,
        draw: () => {
          const frontSrc = world.pigpen.gateOpen
            ? PIGPEN_META.srcs.frontOpen
            : PIGPEN_META.srcs.frontClosed;
          const frontImg = sprites.getImage(frontSrc);
          if (frontImg) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(
              frontImg,
              penSx,
              penTopSy + PIGPEN_META.frontFenceTopOffset,
              PIGPEN_META.width,
              PIGPEN_META.frontFenceHeight,
            );
          }
        },
      });

      // Porquinhos NPC dentro do cercado
      for (let i = 0; i < world.pigpen.pigs.length; i += 1) {
        const pig = world.pigpen.pigs[i];
        const px = Math.round(screenCenterX + pig.x - camX);
        const py = Math.round(screenCenterY + pig.y - camY);
        drawList.push({
          sortY: pig.y,
          draw: () => this.drawPig(ctx, pig, px, py, sprites),
        });
      }

      // Vaquinha calma dentro do cercado junto com os porquinhos
      const cow = world.pigpen.cow;
      const cowSx = Math.round(screenCenterX + cow.x - camX);
      const cowSy = Math.round(screenCenterY + cow.y - camY);
      drawList.push({
        sortY: cow.y,
        draw: () => this.drawCow(ctx, cow, cowSx, cowSy, sprites),
      });
    }

    // Galinhas e pintinhos perto do galinheiro
    for (let i = 0; i < world.chickens.length; i += 1) {
      const chicken = world.chickens[i];
      const cx = Math.round(screenCenterX + chicken.x - camX);
      const cy = Math.round(screenCenterY + chicken.y - camY);
      if (cx < -72 || cx > viewportWidth + 72 || cy < -72 || cy > viewportHeight + 72) {
        continue;
      }
      drawList.push({
        sortY: chicken.y,
        draw: () => this.drawChicken(ctx, chicken, cx, cy, sprites),
      });
    }

    // Cachorrinho companheiro (começa dormindo na casinha ao lado da casa principal)
    const dog = world.dog;
    const dogSx = Math.round(screenCenterX + dog.x - camX);
    const dogSy = Math.round(screenCenterY + dog.y - camY);
    if (dogSx >= -80 && dogSx <= viewportWidth + 80 && dogSy >= -80 && dogSy <= viewportHeight + 80) {
      drawList.push({
        sortY:
          dog.behavior === 'sleeping_home'
            ? HOUSE_MARCOS_META.sortY + 26
            : resolveCampTentSortY(dog.x, dog.y),
        draw: () => this.drawDog(ctx, dog, dogSx, dogSy, sprites, worldTime),
      });
    }

    // Hortaliças da nova horta compacta no Y-sort real
    for (let i = 0; i < world.garden.plots.length; i += 1) {
      const plot = world.garden.plots[i];
      if (!plot.crop) continue;
      const psx = Math.round(screenCenterX + plot.x - camX);
      const psy = Math.round(screenCenterY + plot.y - camY);
      if (psx < -80 || psx > viewportWidth + 80 || psy < -100 || psy > viewportHeight + 80) {
        continue;
      }
      drawList.push({
        sortY: plot.y + 8,
        draw: () => this.drawGardenCrop(ctx, plot, psx, psy, sprites, worldTime),
      });
    }

    // Espantalho e regador de madeira ao lado esquerdo da horta (Y-sorted real)
    const scareSx = Math.round(screenCenterX + SCARECROW_META.x - camX);
    const scareSy = Math.round(screenCenterY + SCARECROW_META.bottomY - camY);
    if (scareSx >= -90 && scareSx <= viewportWidth + 90 && scareSy >= -180 && scareSy <= viewportHeight + 90) {
      drawList.push({
        sortY: SCARECROW_META.bottomY - 6,
        draw: () => this.drawGardenScarecrow(ctx, scareSx, scareSy, sprites),
      });
    }

    // Caixa de madeira ao lado direito da horta para guardar as hortaliças
    const crateSx = Math.round(screenCenterX + CRATE_META.x - camX);
    const crateSy = Math.round(screenCenterY + CRATE_META.bottomY - camY);
    if (crateSx >= -90 && crateSx <= viewportWidth + 90 && crateSy >= -110 && crateSy <= viewportHeight + 90) {
      const nearCrate = isPlayerNearCrate(player.x, player.y);
      drawList.push({
        sortY: CRATE_META.bottomY - 6,
        draw: () =>
          this.drawGardenCrate(
            ctx,
            world.garden,
            sumFlowerInventory(world.flowers.crate),
            crateSx,
            crateSy,
            sprites,
            nearCrate,
            worldTime,
          ),
      });
    }

    // Coqueiros altos na grama com movimento suave de vento nas folhas (Y-sort real pela base do tronco)
    for (let i = 0; i < world.palmTrees.length; i += 1) {
      const palm = world.palmTrees[i];
      const meta = PALM_VARIANTS[palm.variant];
      const drawW = meta.drawWidth * palm.scale;
      const drawH = meta.drawHeight * palm.scale;
      const baseSx = Math.round(screenCenterX + palm.x - camX);
      const baseSy = Math.round(screenCenterY + palm.y - camY);
      if (
        baseSx + drawW < -60 ||
        baseSx - drawW > viewportWidth + 60 ||
        baseSy + 90 < -60 ||
        baseSy - drawH > viewportHeight + 60
      ) {
        continue;
      }
      drawList.push({
        sortY: palm.y,
        draw: () => this.drawPalmTree(ctx, palm, baseSx, baseSy, sprites, worldTime),
      });
    }

    // Arbustos frutíferos (galinheiro), floridos (casa principal) e verdes (borda sul) no Y-sort real
    const nearestFlowerBush = getNearestFlowerBush(world.bushes, player.x, player.y);
    for (let i = 0; i < world.bushes.length; i += 1) {
      const bush = world.bushes[i];
      const meta = BUSH_VARIANTS[bush.variant];
      const drawW = meta.drawWidth * bush.scale;
      const drawH = meta.drawHeight * bush.scale;
      const baseSx = Math.round(screenCenterX + bush.x - camX);
      const baseSy = Math.round(screenCenterY + bush.y - camY);
      if (
        baseSx + drawW * 0.65 < -32 ||
        baseSx - drawW * 0.65 > viewportWidth + 32 ||
        baseSy + 28 < -32 ||
        baseSy - drawH > viewportHeight + 32
      ) {
        continue;
      }
      const cooldownSec = isFlowerBush(bush) ? world.flowers.bushCooldowns[bush.id] ?? 0 : 0;
      const isTargetBush = nearestFlowerBush?.id === bush.id;
      drawList.push({
        sortY: bush.y,
        draw: () =>
          this.drawBush(
            ctx,
            bush,
            baseSx,
            baseSy,
            sprites,
            worldTime,
            cooldownSec,
            isTargetBush,
          ),
      });
    }

    // Árvore frondosa grande na posição de referência (Y-sort real pela base do tronco)
    {
      const drawW = GRAND_OAK_TREE_META.drawWidth;
      const drawH = GRAND_OAK_TREE_META.drawHeight;
      const baseSx = Math.round(screenCenterX + GRAND_OAK_TREE_META.x - camX);
      const baseSy = Math.round(screenCenterY + GRAND_OAK_TREE_META.y - camY);
      const sx = Math.round(baseSx - drawW * 0.5);
      const sy = Math.round(baseSy - drawH * GRAND_OAK_TREE_META.anchorYRatio);
      if (
        sx + drawW >= -60 &&
        sx <= viewportWidth + 60 &&
        sy + drawH >= -60 &&
        sy <= viewportHeight + 60
      ) {
        drawList.push({
          sortY: GRAND_OAK_TREE_META.y,
          draw: () => {
            const img = sprites.getImage(GRAND_OAK_TREE_META.src);
            if (img) {
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, sx, sy, drawW, drawH);
              ctx.restore();
            }
          },
        });
      }
    }

    // Árvore frondosa ao lado esquerdo do galinheiro (posição exata de referência da Clara)
    {
      const drawW = COOP_OAK_TREE_META.drawWidth;
      const drawH = COOP_OAK_TREE_META.drawHeight;
      const baseSx = Math.round(screenCenterX + COOP_OAK_TREE_META.x - camX);
      const baseSy = Math.round(screenCenterY + COOP_OAK_TREE_META.y - camY);
      const sx = Math.round(baseSx - drawW * 0.5);
      const sy = Math.round(baseSy - drawH * COOP_OAK_TREE_META.anchorYRatio);
      if (
        sx + drawW >= -60 &&
        sx <= viewportWidth + 60 &&
        sy + drawH >= -60 &&
        sy <= viewportHeight + 60
      ) {
        drawList.push({
          sortY: COOP_OAK_TREE_META.y,
          draw: () => {
            const img = sprites.getImage(COOP_OAK_TREE_META.src);
            if (img) {
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, sx, sy, drawW, drawH);
              ctx.restore();
            }
          },
        });
      }
    }

    // Árvore frondosa atrás da barraca de acampamento (sortY sempre atrás do bloco da barraca)
    {
      const drawW = CAMP_OAK_TREE_META.drawWidth;
      const drawH = CAMP_OAK_TREE_META.drawHeight;
      const baseSx = Math.round(screenCenterX + CAMP_OAK_TREE_META.x - camX);
      const baseSy = Math.round(screenCenterY + CAMP_OAK_TREE_META.y - camY);
      const sx = Math.round(baseSx - drawW * 0.5);
      const sy = Math.round(baseSy - drawH * CAMP_OAK_TREE_META.anchorYRatio);
      if (
        sx + drawW >= -60 &&
        sx <= viewportWidth + 60 &&
        sy + drawH >= -60 &&
        sy <= viewportHeight + 60
      ) {
        drawList.push({
          sortY: CAMP_OAK_TREE_META.y,
          draw: () => {
            const img = sprites.getImage(CAMP_OAK_TREE_META.src);
            if (img) {
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, sx, sy, drawW, drawH);
              ctx.restore();
            }
          },
        });
      }
    }

    // Mesa de café da manhã com duas cadeiras abaixo da árvore frondosa (Y-sort real)
    {
      const drawW = BREAKFAST_TABLE_META.drawWidth;
      const drawH = BREAKFAST_TABLE_META.drawHeight;
      const baseSx = Math.round(screenCenterX + BREAKFAST_TABLE_META.x - camX);
      const baseSy = Math.round(screenCenterY + BREAKFAST_TABLE_META.y - camY);
      const sx = Math.round(baseSx - drawW * 0.5);
      const sy = Math.round(baseSy - drawH);
      if (
        sx + drawW >= -40 &&
        sx <= viewportWidth + 40 &&
        sy + drawH >= -40 &&
        sy <= viewportHeight + 40
      ) {
        drawList.push({
          sortY: BREAKFAST_TABLE_META.y,
          draw: () => {
            const img = sprites.getImage(BREAKFAST_TABLE_META.src);
            if (img) {
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, sx, sy, drawW, drawH);
              ctx.restore();
            }

            // Vaso de flores colocado em cima da mesa de café da manhã
            const tableMeta = getFlowerSpotMeta('breakfast_table');
            const tableFlower = world.flowers.placed.breakfast_table;
            const tableVaseSx = Math.round(screenCenterX + tableMeta.worldX - camX);
            const tableVaseSy = Math.round(screenCenterY + tableMeta.worldY - camY);
            const nearSpot = getNearestFlowerSpot(player.x, player.y);
            const isNearTable = nearSpot?.id === 'breakfast_table';

            if (tableFlower) {
              const sprite = getFlowerSprites(tableFlower).vase;
              const sway = Math.sin(worldTime * 2.0 + 0.5) * 0.025;
              ctx.save();
              ctx.fillStyle = 'rgba(42, 24, 10, 0.28)';
              ctx.beginPath();
              ctx.ellipse(tableVaseSx, tableVaseSy + 1, 9, 3.2, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.translate(tableVaseSx, tableVaseSy + 1);
              ctx.rotate(sway);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(
                sprite,
                Math.round(-tableMeta.drawWidth * 0.5),
                -tableMeta.drawHeight,
                tableMeta.drawWidth,
                tableMeta.drawHeight,
              );
              ctx.restore();
            } else if (isNearTable && world.flowers.heldBouquet) {
              const pulse = 0.5 + Math.sin(worldTime * 5.2) * 0.3;
              ctx.save();
              ctx.strokeStyle = `rgba(253, 224, 71, ${pulse.toFixed(3)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(tableVaseSx, tableVaseSy - 2, 13, 6, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          },
        });
      }

      // Personagem sentado na diagonal sobre a cadeira esquerda ou direita segurando a caneca (tamanho 1:1!)
      const occupiedSide = world.breakfastChair.occupied;
      if (occupiedSide) {
        drawList.push({
          sortY: BREAKFAST_TABLE_META.y + 2,
          draw: () => {
            const meta = SEATED_TEA_SPRITES[activeCharacterId];
            const sitImg = sprites.getImage(meta.src);
            if (!sitImg) return;
            const seatWorld = getChairSeatWorldPos(occupiedSide);
            const seatSx = Math.round(screenCenterX + seatWorld.x - camX);
            const seatSy = Math.round(screenCenterY + seatWorld.y - camY);
            const breathY = Math.sin(worldTime * 2.1) * 0.9;
            const flipX = occupiedSide === 'right';

            ctx.save();
            ctx.translate(seatSx, seatSy + breathY);
            if (flipX) ctx.scale(-1, 1);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(
              sitImg,
              -meta.drawWidth * meta.hipAnchorX,
              -meta.drawHeight * meta.hipAnchorY,
              meta.drawWidth,
              meta.drawHeight,
            );

            // Vaporzinho suave subindo acima da caneca
            const steamX = meta.drawWidth * (0.59 - meta.hipAnchorX);
            const steamBaseY = meta.drawHeight * (0.43 - meta.hipAnchorY);
            for (let i = 0; i < 2; i += 1) {
              const p = (worldTime * 0.85 + i * 0.5) % 1;
              const wy = steamBaseY - p * 16;
              const wx = steamX + Math.sin(p * Math.PI * 2 + i) * 2.4;
              ctx.fillStyle = `rgba(255, 252, 245, ${((1 - p) * 0.55).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(wx, wy, 1.8 + p * 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            // Redesenha apenas o tampo/toalha frontal da mesa por cima das pernas para efeito 3D real embaixo da mesa
            const tableImg = sprites.getImage(BREAKFAST_TABLE_META.src);
            if (tableImg) {
              const clipPoly =
                occupiedSide === 'left'
                  ? BREAKFAST_TABLE_META.tabletopClipLeft
                  : BREAKFAST_TABLE_META.tabletopClipRight;
              ctx.save();
              ctx.beginPath();
              for (let i = 0; i < clipPoly.length; i += 1) {
                const [rx, ry] = clipPoly[i];
                const px = sx + drawW * rx;
                const py = sy + drawH * ry;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.clip();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(tableImg, sx, sy, drawW, drawH);
              ctx.restore();
            }
          },
        });
      }
    }

    // Gaivota empoleirada no topo da pedra grande da praia (sempre por cima da pedra!)
    if (world.seagull.phase === 'idle') {
      const sgSx = Math.round(screenCenterX + world.seagull.x - camX);
      const sgSy = Math.round(screenCenterY + world.seagull.y - camY);
      if (sgSx >= -80 && sgSx <= viewportWidth + 80 && sgSy >= -80 && sgSy <= viewportHeight + 80) {
        drawList.push({
          sortY: SEAGULL_ROCK_META.rockY + 1,
          draw: () => this.drawSeagull(ctx, world.seagull, sgSx, sgSy, sgSx, sgSy, sprites),
        });
      }
    }

    // Vaso de flores ao lado da toalha de piquenique (com Y-sort real no gramado!)
    {
      const picnicMeta = getFlowerSpotMeta('picnic_blanket');
      const picnicFlower = world.flowers.placed.picnic_blanket;
      const pvSx = Math.round(screenCenterX + picnicMeta.worldX - camX);
      const pvSy = Math.round(screenCenterY + picnicMeta.worldY - camY);
      const nearSpot = getNearestFlowerSpot(player.x, player.y);
      const isNearPicnic = nearSpot?.id === 'picnic_blanket';
      if (pvSx >= -60 && pvSx <= viewportWidth + 60 && pvSy >= -80 && pvSy <= viewportHeight + 60) {
        if (picnicFlower) {
          drawList.push({
            sortY: picnicMeta.worldY,
            draw: () => {
              const sprite = getFlowerSprites(picnicFlower).vase;
              const sway = Math.sin(worldTime * 2.1 + 1.8) * 0.028;
              ctx.save();
              ctx.fillStyle = 'rgba(24, 38, 16, 0.28)';
              ctx.beginPath();
              ctx.ellipse(pvSx, pvSy + 2, 12, 4.5, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.translate(pvSx, pvSy + 2);
              ctx.rotate(sway);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(
                sprite,
                Math.round(-picnicMeta.drawWidth * 0.5),
                -picnicMeta.drawHeight,
                picnicMeta.drawWidth,
                picnicMeta.drawHeight,
              );
              ctx.restore();
            },
          });
        } else if (isNearPicnic && world.flowers.heldBouquet) {
          drawList.push({
            sortY: picnicMeta.worldY - 2,
            draw: () => {
              const pulse = 0.55 + Math.sin(worldTime * 5.2) * 0.3;
              ctx.save();
              ctx.strokeStyle = `rgba(253, 224, 71, ${pulse.toFixed(3)})`;
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.ellipse(pvSx, pvSy, 16, 7, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            },
          });
        }
      }
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < drawList.length; i += 1) {
      drawList[i].draw();
    }

    // Gaivota levantando voo / indo embora (voa por cima das árvores, pedras e do mar)
    if (world.seagull.phase === 'takeoff' || world.seagull.phase === 'flying') {
      const sgSx = Math.round(screenCenterX + world.seagull.x - camX);
      const sgSy = Math.round(screenCenterY + world.seagull.y - camY);
      const perchSx = Math.round(screenCenterX + SEAGULL_ROCK_META.perchX - camX);
      const perchSy = Math.round(screenCenterY + SEAGULL_ROCK_META.perchY - camY);
      if (sgSx >= -120 && sgSx <= viewportWidth + 120 && sgSy >= -120 && sgSy <= viewportHeight + 120) {
        this.drawSeagull(ctx, world.seagull, sgSx, sgSy, perchSx, perchSy, sprites);
      }
    }

    // Notinha musical flutuando sobre Marcos/Clara ao assoviar para o cachorrinho
    if (dog.whistleNoteTimer > 0) {
      const progress = 1 - dog.whistleNoteTimer / 1.35;
      const nx = Math.round(screenCenterX + player.x - camX + 18);
      const ny = Math.round(screenCenterY + player.y - camY - 106 - progress * 24);
      const alpha = dog.whistleNoteTimer < 0.35 ? dog.whistleNoteTimer / 0.35 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', nx + 1, ny + 1);
      ctx.fillStyle = '#FDE047';
      ctx.fillText('♪', nx, ny);
      ctx.restore();
    }

    // Indicadores visuais da pescaria (marolinhas na água e alerta "!" quando o peixe fisga)
    if (world.fishing.phase === 'waiting' || world.fishing.phase === 'bite') {
      const fishing = world.fishing;
      const bx = Math.round(screenCenterX + fishing.bobberX - camX);
      const by = Math.round(screenCenterY + fishing.bobberY - camY);
      const isBite = fishing.phase === 'bite';
      const ringSpeed = isBite ? 2.6 : 1.0;

      ctx.save();
      const ringCount = isBite ? 2 : 1;
      for (let i = 0; i < ringCount; i += 1) {
        const phase = (worldTime * ringSpeed + i * 0.5) % 1;
        const rx = (isBite ? 12 : 8) + phase * (isBite ? 26 : 16);
        const ry = rx * 0.36;
        const alpha = (1 - phase) * (isBite ? 0.85 : 0.45);
        ctx.strokeStyle = isBite
          ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
          : `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
        ctx.lineWidth = isBite ? 2.5 : 1.6;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (isBite) {
        // Selo "!" pulsante sobre a cabeça do personagem para fisgar com a tecla 3
        const pulse = 1 + Math.sin(worldTime * 18) * 0.14;
        const alertX = Math.round(screenCenterX + player.x - camX + 6);
        const alertY = Math.round(screenCenterY + player.y - camY - 122 + Math.sin(worldTime * 14) * 3);

        ctx.translate(alertX, alertY);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7c2d12';
        ctx.font = '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 1);
      }
      ctx.restore();
    }

    // 10. Fumaça animada subindo da chaminé da casa de Marcos
    smoke.render(ctx, screenCenterX, screenCenterY, camX, camY);

    // 11. Textos flutuantes de feedback da horta (+1 Cenoura, Regado!, etc.)
    this.drawGardenPopups(ctx, world.garden, screenCenterX, screenCenterY, camX, camY);
  }

  private drawGardenBeds(
    ctx: CanvasRenderingContext2D,
    garden: GardenState,
    targetPlotId: number | null,
    sprites: SpriteLoader,
    screenCenterX: number,
    screenCenterY: number,
    camX: number,
    camY: number,
    viewportWidth: number,
    viewportHeight: number,
    worldTime: number,
  ): void {
    const outerLeft = Math.round(screenCenterX + GARDEN_META.bedLeft - camX);
    const outerTop = Math.round(screenCenterY + GARDEN_META.bedTop - camY);
    const outerW = GARDEN_META.bedWidth;
    const outerH = GARDEN_META.bedHeight;

    if (
      outerLeft + outerW < -40 ||
      outerLeft > viewportWidth + 40 ||
      outerTop + outerH < -40 ||
      outerTop > viewportHeight + 40
    ) {
      return;
    }

    ctx.save();

    // Desenha a horta 3/4 pixel art (madeira rústica, postes, pedrinhas, grama e terra arada)
    const bedImg = sprites.getImage(GARDEN_META.bedSrc);
    if (bedImg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bedImg, outerLeft, outerTop, outerW, outerH);
    }

    // Sobreposições sutis por canteiro (umidade ao regar, realce do alvo e barra de crescimento)
    for (let i = 0; i < garden.plots.length; i += 1) {
      const plot = garden.plots[i];
      const px = Math.round(screenCenterX + plot.x - GARDEN_META.plotW * 0.5 - camX);
      const py = Math.round(screenCenterY + plot.y - GARDEN_META.plotH * 0.5 - camY);
      const pw = GARDEN_META.plotW;
      const ph = GARDEN_META.plotH;

      // Terra escurecida e leve brilho úmido quando regada
      if (plot.watered) {
        ctx.fillStyle = 'rgba(26, 13, 5, 0.34)';
        ctx.beginPath();
        ctx.roundRect(px + 2, py + 2, pw - 4, ph - 4, 6);
        ctx.fill();

        const sheen = 0.08 + Math.sin(worldTime * 3.4 + plot.id) * 0.035;
        ctx.fillStyle = `rgba(125, 211, 252, ${sheen.toFixed(3)})`;
        ctx.beginPath();
        ctx.roundRect(px + 6, py + 5, pw - 12, 8, 4);
        ctx.fill();
      }

      // Realce suave no canteiro mais próximo ao personagem
      if (plot.id === targetPlotId) {
        const pulse = 0.7 + Math.sin(worldTime * 6.0) * 0.25;
        ctx.strokeStyle =
          plot.crop && plot.stage >= 3
            ? `rgba(253, 224, 71, ${pulse.toFixed(3)})`
            : `rgba(255, 255, 255, ${(pulse * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(px + 1, py + 1, pw - 2, ph - 2, 7);
        ctx.stroke();
      }

      // Pequena barra de progresso quando regada e crescendo
      if (plot.crop && plot.watered && plot.stage < 3) {
        const barW = pw - 24;
        const barX = px + 12;
        const barY = py + ph - 7;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, 4, 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(4, barW * plot.growthProgress), 4, 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawGardenScarecrow(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
  ): void {
    const img = sprites.getImage(SCARECROW_META.src);
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const w = SCARECROW_META.width;
    const h = SCARECROW_META.height;

    ctx.save();
    // Sombra suave no gramado sob o espantalho e o regador
    ctx.fillStyle = 'rgba(24, 34, 14, 0.30)';
    ctx.beginPath();
    ctx.ellipse(screenX - 18, screenY - 3, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(screenX + 12, screenY - 5, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(screenX - w * 0.5), Math.round(screenY - h), w, h);
    ctx.restore();
  }

  private drawGardenCrop(
    ctx: CanvasRenderingContext2D,
    plot: GardenPlot,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
    worldTime: number,
  ): void {
    if (!plot.crop) return;
    const meta = VEGGIE_CATALOG[plot.crop];
    const stageMeta = meta.stages[plot.stage];
    const img = sprites.getImage(stageMeta.src);
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const scaleBoost = 0.84;
    const drawW = Math.round(stageMeta.width * scaleBoost);
    const drawH = Math.round(stageMeta.height * scaleBoost);

    // Pulso elástico suave ao plantar/regar/crescer + respiração quando madura
    const pop = plot.pulseTimer > 0 ? Math.sin(plot.pulseTimer * Math.PI) * 0.14 : 0;
    const matureBounce = plot.stage >= 3 ? Math.sin(worldTime * 3.8 + plot.id * 0.9) * 0.035 : 0;
    const sx = 1 + pop * 0.7 - matureBounce * 0.6;
    const sy = 1 + pop + matureBounce;

    // Leve balanço de brisa nas folhas maiores
    const sway = plot.stage >= 1 ? Math.sin(worldTime * 2.4 + plot.id * 1.1) * 0.022 : 0;

    ctx.save();
    ctx.translate(screenX, screenY + 14);
    ctx.rotate(sway);
    ctx.scale(sx, sy);

    // Sombra suave da planta na terra
    ctx.fillStyle = 'rgba(20, 12, 6, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 1, Math.max(12, drawW * 0.34), 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();

    // Brilhinhos dourados discretos quando a hortaliça está madura e pronta para colher!
    if (plot.stage >= 3) {
      const sparkPhase = worldTime * 3.2 + plot.id * 1.7;
      const alpha = 0.55 + 0.45 * Math.sin(sparkPhase);
      const sx1 = screenX + Math.cos(sparkPhase * 0.7) * 18;
      const sy1 = screenY - drawH * 0.65 + Math.sin(sparkPhase) * 5;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(sx1, sy1, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx1, sy1, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (!plot.watered && plot.crop) {
      // Gotinha discreta acima da planta seca avisando que precisa regar
      const bob = Math.sin(worldTime * 4.0 + plot.id) * 2.2;
      const dy = screenY - drawH + 2 + bob;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(screenX, dy - 7);
      ctx.quadraticCurveTo(screenX + 5.5, dy - 1, screenX + 4.5, dy + 2.5);
      ctx.arc(screenX, dy + 2.5, 4.5, 0, Math.PI, false);
      ctx.quadraticCurveTo(screenX - 5.5, dy - 1, screenX, dy - 7);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(screenX - 1.5, dy + 1.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawGardenCrate(
    ctx: CanvasRenderingContext2D,
    garden: GardenState,
    crateFlowerCount: number,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
    nearCrate: boolean,
    worldTime: number,
  ): void {
    const img = sprites.getImage(CRATE_META.src);
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const w = CRATE_META.width;
    const h = CRATE_META.height;

    ctx.save();
    // Brilho sutil de interação quando o jogador se aproxima da caixa
    if (nearCrate) {
      const glow = 0.35 + Math.sin(worldTime * 5.0) * 0.15;
      ctx.strokeStyle = `rgba(253, 224, 71, ${glow.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(screenX, screenY - 4, w * 0.5, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(screenX - w * 0.5), Math.round(screenY - h), w, h);

    // Pequena plaquinha numérica no canto da caixa mostrando quantos itens estão guardados
    const crateTotal = sumInventory(garden.crate) + garden.crateFish + crateFlowerCount;
    if (crateTotal > 0 || nearCrate) {
      const bx = screenX + 24;
      const by = screenY - h + 8;
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 13, by - 10, 26, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(crateTotal), bx, by + 0.5);
    }

    ctx.restore();
  }

  private drawGardenPopups(
    ctx: CanvasRenderingContext2D,
    garden: GardenState,
    screenCenterX: number,
    screenCenterY: number,
    camX: number,
    camY: number,
  ): void {
    if (garden.popups.length === 0) return;
    ctx.save();
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < garden.popups.length; i += 1) {
      const pop = garden.popups[i];
      const t = pop.life / pop.maxLife;
      const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
      const sx = Math.round(screenCenterX + pop.x - camX);
      const sy = Math.round(screenCenterY + pop.y - camY);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20, 14, 8, 0.88)';
      ctx.strokeText(pop.text, sx, sy);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sx, sy);
    }
    ctx.restore();
  }

  private drawPalmTree(
    ctx: CanvasRenderingContext2D,
    palm: PalmTreeInstance,
    baseSx: number,
    baseSy: number,
    sprites: SpriteLoader,
    worldTime: number,
  ): void {
    const meta = PALM_VARIANTS[palm.variant];
    const rawImg = sprites.getImage(meta.src);
    if (!rawImg || !rawImg.naturalWidth || !rawImg.naturalHeight) return;

    const baked = this.palmSpriteCache.getFrames(palm.variant, rawImg);
    const scale = palm.scale;

    ctx.save();
    ctx.translate(baseSx, baseSy);
    if (palm.flipX) {
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = false;

    if (baked && baked.frames.length > 0) {
      const cycle = ((worldTime * 0.34 * palm.windSpeed + palm.windPhase / (Math.PI * 2)) % 1 + 1) % 1;
      const frameIdx = Math.floor(cycle * PALM_FRAME_COUNT) % baked.frames.length;
      const frame = baked.frames[frameIdx];

      const anchorX = (baked.padX + meta.drawWidth * meta.trunkAnchorXNorm) * scale;
      const anchorY = (baked.padTop + meta.drawHeight * meta.trunkAnchorYNorm) * scale;
      const drawW = baked.frameWidth * scale;
      const drawH = baked.frameHeight * scale;

      ctx.drawImage(
        frame,
        Math.round(-anchorX),
        Math.round(-anchorY),
        Math.round(drawW),
        Math.round(drawH),
      );
    } else {
      const anchorX = meta.drawWidth * meta.trunkAnchorXNorm * scale;
      const anchorY = meta.drawHeight * meta.trunkAnchorYNorm * scale;
      ctx.drawImage(
        rawImg,
        Math.round(-anchorX),
        Math.round(-anchorY),
        Math.round(meta.drawWidth * scale),
        Math.round(meta.drawHeight * scale),
      );
    }
    ctx.restore();
  }

  private drawBush(
    ctx: CanvasRenderingContext2D,
    bush: BushInstance,
    baseSx: number,
    baseSy: number,
    sprites: SpriteLoader,
    worldTime: number,
    cooldownSec = 0,
    isTargetBush = false,
  ): void {
    const img = sprites.getImage(BUSH_SHEET_SRC);
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const meta = BUSH_VARIANTS[bush.variant];
    const scale = bush.scale;
    const drawW = Math.round(meta.drawWidth * scale);
    const drawH = Math.round(meta.drawHeight * scale);
    const sway = Math.sin(worldTime * 1.9 + bush.swayPhase) * 0.016;
    const isFlower = isFlowerBush(bush);
    const isCooling = isFlower && cooldownSec > 0;

    ctx.save();
    // Sombra suave no chão sob o arbusto
    ctx.fillStyle = 'rgba(24, 38, 16, 0.24)';
    ctx.beginPath();
    ctx.ellipse(
      baseSx,
      baseSy + 2,
      meta.shadowRadiusX * scale,
      meta.shadowRadiusY * scale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Brilho suave na base quando o jogador se aproxima de um arbusto de flores pronto
    if (isTargetBush && isFlower && !isCooling) {
      const glow = 0.4 + Math.sin(worldTime * 5.0) * 0.22;
      ctx.strokeStyle =
        bush.variant === 'pinkFlower'
          ? `rgba(249, 168, 212, ${glow.toFixed(3)})`
          : `rgba(254, 240, 138, ${glow.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(
        baseSx,
        baseSy + 1,
        (meta.shadowRadiusX + 5) * scale,
        (meta.shadowRadiusY + 4) * scale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(baseSx, baseSy + Math.round(6 * scale));
    ctx.rotate(sway);
    if (bush.flipX) {
      ctx.scale(-1, 1);
    }
    if (isCooling) {
      ctx.filter = 'saturate(0.45) brightness(0.92)';
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      img,
      meta.sx,
      meta.sy,
      meta.sw,
      meta.sh,
      Math.round(-drawW * 0.5),
      -drawH,
      drawW,
      drawH,
    );
    ctx.restore();

    // Brilhozinho discreto em cima de arbustos de flores prontos quando o jogador está perto
    if (isTargetBush && isFlower && !isCooling) {
      const bob = Math.sin(worldTime * 4.6) * 2.5;
      const bx = Math.round(baseSx);
      const by = Math.round(baseSy - drawH + 2 + bob);
      ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
      ctx.strokeStyle = bush.variant === 'pinkFlower' ? '#be185d' : '#a16207';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 12, 24, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', bx, by - 0.5);
    } else if (isTargetBush && isCooling) {
      const bx = Math.round(baseSx);
      const by = Math.round(baseSy - drawH + 6);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
      ctx.beginPath();
      ctx.roundRect(bx - 18, by - 10, 36, 20, 8);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.ceil(cooldownSec)}s`, bx, by + 0.5);
    }
    ctx.restore();
  }

  private drawDog(
    ctx: CanvasRenderingContext2D,
    dog: PetDogState,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
    worldTime: number,
  ): void {
    const isSleeping = dog.behavior === 'sleeping_home';
    const isMoving = dog.behavior === 'follow' || dog.behavior === 'returning_home';
    const isVerticalWalk = isMoving && (dog.facing === 'up' || dog.facing === 'down');

    // Sombra discreta sob o cachorrinho
    ctx.fillStyle = isSleeping ? 'rgba(20, 14, 8, 0.35)' : 'rgba(42, 32, 18, 0.24)';
    ctx.beginPath();
    ctx.ellipse(
      screenX,
      screenY + 2,
      isSleeping ? 21 : isVerticalWalk ? 16 : isMoving ? 22 : 18,
      isSleeping ? 5 : 6,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    const frame = getDogFrame(dog);
    const img = sprites.getImage(frame.src);
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    // Escala ÚNICA em todas as animações para manter a proporção exata do cachorrinho
    const s = DOG_META.scale;
    const drawW = Math.round(img.naturalWidth * s);
    const drawH = Math.round(img.naturalHeight * s);

    const breathe = isSleeping ? 1 + Math.sin(worldTime * 2.2) * 0.035 : 1;
    // Sem bob artificial durante o movimento: os próprios frames já trazem o balanço natural
    const bob = dog.behavior === 'waking_bark' ? Math.abs(Math.sin(dog.animTime * 10)) * -3.5 : 0;

    ctx.save();
    ctx.translate(screenX, Math.round(screenY + bob));
    if (isSleeping) {
      ctx.scale(1, breathe);
    } else if (frame.flipX) {
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(-drawW * 0.5), Math.round(-drawH + 4), drawW, drawH);
    ctx.restore();

    // "Zzz" claro e legível subindo da portinha escura da casinha enquanto dorme
    if (isSleeping) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 3; i += 1) {
        const phase = (worldTime * 0.55 + i * 0.33) % 1;
        const zx = Math.round(screenX + 4 + Math.sin(phase * Math.PI * 2) * 3 + phase * 10);
        const zy = Math.round(screenY - 22 - phase * 24);
        const alpha = phase < 0.2 ? phase / 0.2 : phase > 0.78 ? (1 - phase) / 0.22 : 1;
        ctx.globalAlpha = Math.max(0, alpha * 0.92);
        ctx.font = `bold ${9 + Math.round(phase * 4)}px monospace`;
        ctx.fillStyle = '#1E1610';
        ctx.fillText('z', zx + 1, zy + 1);
        ctx.fillStyle = '#FFF7D6';
        ctx.fillText('z', zx, zy);
      }
      ctx.restore();
    }
  }

  private drawRope(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;

    const angle = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(angle);

    // Contorno escuro fiel ao pixel art original
    ctx.fillStyle = '#2E2216';
    ctx.fillRect(0, -3, len, 6);

    // Corpo marrom médio da corda
    ctx.fillStyle = '#6E5239';
    ctx.fillRect(0, -2, len, 4);

    // Lado iluminado sutil
    ctx.fillStyle = '#94724B';
    ctx.fillRect(0, -2, len, 2);

    // Trançado em segmentos diagonais fiéis ao sprite original
    ctx.fillStyle = '#B0935F';
    for (let t = 2; t < len - 3; t += 6) {
      ctx.fillRect(t, -1, 3, 2);
    }
    ctx.fillStyle = '#4A3523';
    for (let t = 5; t < len - 2; t += 6) {
      ctx.fillRect(t, 0, 2, 2);
    }

    ctx.restore();
  }

  private drawTreeSwing(
    ctx: CanvasRenderingContext2D,
    screenCenterX: number,
    screenCenterY: number,
    camX: number,
    camY: number,
    swing: TreeSwingState,
    activeCharacterId: CharacterId,
    sprites: SpriteLoader,
    worldTime: number,
  ): void {
    const geom = computeSwingGeometry(swing);

    const backPivotSx = screenCenterX + TREE_SWING_META.backPivotX - camX;
    const backPivotSy = screenCenterY + TREE_SWING_META.backPivotY - camY;
    const frontPivotSx = screenCenterX + TREE_SWING_META.frontPivotX - camX;
    const frontPivotSy = screenCenterY + TREE_SWING_META.frontPivotY - camY;

    const backStubSx = screenCenterX + geom.backStubWorld.x - camX;
    const backStubSy = screenCenterY + geom.backStubWorld.y - camY;
    const frontStubSx = screenCenterX + geom.frontStubWorld.x - camX;
    const frontStubSy = screenCenterY + geom.frontStubWorld.y - camY;

    const seatTopSx = screenCenterX + geom.seatTopCenterX - camX;
    const seatTopSy = screenCenterY + geom.seatTopCenterY - camY;

    // 1. Sombra suave na grama acompanhando o movimento lateral e altura do balanço
    const liftNorm = Math.min(1, geom.heightLift / 16);
    const shadowSx = screenCenterX + geom.sitWorld.x - camX;
    const shadowSy = screenCenterY + SWING_REST_Y + 28 - camY;
    const shadowAlpha = (swing.occupied ? 0.3 : 0.16) * (1 - liftNorm * 0.45);
    ctx.fillStyle = `rgba(38, 48, 22, ${shadowAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(
      shadowSx,
      shadowSy,
      (swing.occupied ? 35 : 24) * (1 - liftNorm * 0.18),
      (swing.occupied ? 9.5 : 6.5) * (1 - liftNorm * 0.18),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    const seated = SWING_SEATED_SPRITE[activeCharacterId];
    // Pose lateral olhando para a esquerda conforme o movimento do balanço:
    // ângulo negativo (para frente/esquerda) -> pés para frente;
    // centro -> pés neutros; ângulo positivo (voltando/direita) -> pés para trás
    const poseKey: SwingPoseKey =
      swing.angle < -0.12 ? 'fwd' : swing.angle > 0.12 ? 'back' : 'mid';
    const pose = seated.poses[poseKey];

    const seatScaleX = swing.occupied ? seated.seatScaleX : 1;
    const seatDrawW = Math.round(TREE_SWING_META.seatWidth * seatScaleX);
    const seatDrawH = TREE_SWING_META.seatHeight;

    // Converte pontos locais (em relação ao topo central do assento já inclinado) para tela
    const cosT = Math.cos(geom.seatTilt);
    const sinT = Math.sin(geom.seatTilt);
    const toScreenFromSeat = (lx: number, ly: number) => ({
      x: seatTopSx + lx * cosT - ly * sinT,
      y: seatTopSy + lx * sinT + ly * cosT,
    });

    const scaledBackStubLocalX = (TREE_SWING_META.seatBackStubX - geom.localTopMidX) * seatScaleX;
    const scaledFrontStubLocalX = (TREE_SWING_META.seatFrontStubX - geom.localTopMidX) * seatScaleX;
    const scaledBackStubSx = toScreenFromSeat(scaledBackStubLocalX, 0);
    const scaledFrontStubSx = toScreenFromSeat(scaledFrontStubLocalX, 0);

    const drawW = Math.round(pose.width * seated.scale);
    const drawH = Math.round(pose.height * seated.scale);
    // Ancora exatamente o ponto de apoio do quadril no centro da tábua
    // mantendo a proporção 1:1 do personagem em pé
    const localCharX = Math.round(
      TREE_SWING_META.seatSitLocalX +
        seated.seatOffsetX -
        geom.localTopMidX -
        pose.seatX * seated.scale,
    );
    const localCharY = Math.round(
      TREE_SWING_META.seatSitLocalY +
        seated.seatOffsetY -
        geom.localTopMidY -
        pose.seatY * seated.scale,
    );

    if (swing.occupied) {
      // 2. Duas cordas independentes: mão esquerda segura a corda esquerda,
      // mão direita segura a corda direita, desenhadas atrás dos dedos fechados
      const leftGrip = toScreenFromSeat(
        localCharX + pose.leftFistX * seated.scale,
        localCharY + pose.leftFistY * seated.scale,
      );
      const rightGrip = toScreenFromSeat(
        localCharX + pose.rightFistX * seated.scale,
        localCharY + pose.rightFistY * seated.scale,
      );

      this.drawRope(ctx, backPivotSx, backPivotSy, leftGrip.x, leftGrip.y);
      this.drawRope(ctx, leftGrip.x, leftGrip.y, scaledBackStubSx.x, scaledBackStubSx.y);
      this.drawRope(ctx, frontPivotSx, frontPivotSy, rightGrip.x, rightGrip.y);
      this.drawRope(ctx, rightGrip.x, rightGrip.y, scaledFrontStubSx.x, scaledFrontStubSx.y);
    } else {
      // Corda traseira (atrás da tábua quando vazio)
      this.drawRope(ctx, backPivotSx, backPivotSy, backStubSx, backStubSy);
    }

    // 3. Tábua original do balanço acompanhando a distância natural entre as duas mãos
    const seatImg = sprites.getImage(TREE_SWING_META.seatSrc);
    if (seatImg) {
      ctx.save();
      ctx.translate(seatTopSx, seatTopSy);
      ctx.rotate(geom.seatTilt);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        seatImg,
        Math.round(-geom.localTopMidX * seatScaleX),
        Math.round(-geom.localTopMidY),
        seatDrawW,
        seatDrawH,
      );
      ctx.restore();
    }

    // 4. Marcos ou Clara sentado(a) de lado olhando para a esquerda, uma mão em cada corda
    if (swing.occupied) {
      const charImg = sprites.getImage(pose.src);
      if (charImg) {
        ctx.save();
        ctx.translate(seatTopSx, seatTopSy);
        ctx.rotate(geom.seatTilt);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(charImg, localCharX, localCharY, drawW, drawH);
        ctx.restore();
      }
    } else {
      // 5. Quando vazio, corda frontal fica sobre a borda próxima para profundidade 3D
      this.drawRope(ctx, frontPivotSx, frontPivotSy, frontStubSx, frontStubSy);
    }

    // 6. Indicador discreto [B] quando o jogador se aproxima do balanço vazio
    if (swing.playerNear && !swing.occupied) {
      const bob = Math.sin(worldTime * 4.5) * 3;
      const bx = Math.round(seatTopSx);
      const by = Math.round(seatTopSy - 26 + bob);

      ctx.save();
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx - 13, by - 13, 26, 24, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('B', bx, by - 1);
      ctx.restore();
    }
  }

  private drawIslandBorder(
    ctx: CanvasRenderingContext2D,
    originLeft: number,
    originTop: number,
    arena: ArenaConfig,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    const w = arena.width;
    const h = arena.height;
    const bevel = arena.frontBevelHeight;

    // Sombra suave da ilha na borda sul/oeste
    ctx.fillStyle = 'rgba(12, 34, 48, 0.34)';
    ctx.fillRect(originLeft - 14, originTop + h + bevel - 6, w + 14, 18);

    // Penhasco frontal ao sul (exceto trecho extremo leste do mar)
    const cliffW = Math.max(0, w - 640);
    const sideGrad = ctx.createLinearGradient(0, originTop + h - 4, 0, originTop + h + bevel);
    sideGrad.addColorStop(0, '#78573B');
    sideGrad.addColorStop(0.55, '#5E422C');
    sideGrad.addColorStop(1, '#3E2A1D');
    ctx.fillStyle = sideGrad;
    ctx.fillRect(originLeft - 8, originTop + h - 2, cliffW + 8, bevel + 2);

    // Borda de terra/grama contornando oeste e norte quando visível
    if (originLeft > -24 && originLeft < viewportWidth + 24) {
      ctx.fillStyle = '#4B6E34';
      ctx.fillRect(originLeft - 8, originTop - 8, 10, h + 10);
      ctx.fillStyle = '#5E422C';
      ctx.fillRect(originLeft - 14, originTop - 2, 6, h + bevel);
    }
    if (originTop > -24 && originTop < viewportHeight + 24) {
      ctx.fillStyle = '#4B6E34';
      ctx.fillRect(originLeft - 8, originTop - 8, cliffW + 8, 10);
    }

    // Extensão suave da água no leste para além do limite direito do mapa
    const eastEdge = originLeft + w;
    if (eastEdge < viewportWidth) {
      ctx.fillStyle = '#337C9C';
      ctx.fillRect(eastEdge, originTop, viewportWidth - eastEdge, h);
    }
  }

  private drawAnimatedOceanWaves(
    ctx: CanvasRenderingContext2D,
    world: GeneratedWorld,
    sprites: SpriteLoader,
    originLeft: number,
    originTop: number,
    cStart: number,
    cEnd: number,
    rStart: number,
    rEnd: number,
    ts: number,
    worldTime: number,
  ): void {
    const waveFrames = WORLD_TILE_COUNT.seaWave;
    for (let i = 0; i < world.oceanTiles.length; i += 1) {
      const tile = world.oceanTiles[i];
      if (tile.col < cStart || tile.col >= cEnd || tile.row < rStart || tile.row >= rEnd) {
        continue;
      }
      const tx = originLeft + tile.col * ts;
      const ty = originTop + tile.row * ts;

      // Ondas suaves contínuas (sem linhas duras entre tiles)
      const phase = worldTime * 3.2;
      const frameIdx = Math.floor(phase) % waveFrames;
      const waveImg = sprites.getImage(tileSrc('sea_wave', frameIdx));
      if (waveImg) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.drawImage(waveImg, 0, 0, 80, 80, tx, ty, ts, ts);
        ctx.restore();
      }

      // Pequenos reflexos pixel-art cintilando no oceano
      const sparkle = Math.sin(worldTime * 2.6 + tile.col * 2.13 + tile.row * 3.71);
      if (sparkle > 0.84) {
        const a = (sparkle - 0.84) / 0.16;
        ctx.fillStyle = `rgba(235, 252, 255, ${(a * 0.68).toFixed(2)})`;
        const sx = tx + 16 + ((tile.col * 29 + tile.row * 17) % 44);
        const sy = ty + 14 + ((tile.col * 13 + tile.row * 31) % 46);
        ctx.fillRect(sx, sy, 6, 3);
        ctx.fillRect(sx + 2, sy - 2, 2, 7);
      }
    }
  }

  private drawAnimatedShoreWaves(
    ctx: CanvasRenderingContext2D,
    world: GeneratedWorld,
    sprites: SpriteLoader,
    originLeft: number,
    originTop: number,
    cStart: number,
    cEnd: number,
    rStart: number,
    rEnd: number,
    ts: number,
    worldTime: number,
  ): void {
    const shoreFrames = WORLD_TILE_COUNT.shoreWave;
    const shimmerFrames = WORLD_TILE_COUNT.shimmer;
    // Fase sincronizada para que todos os trechos da água se movam como uma linha contínua sem quebras
    const shoreIdx = Math.floor(worldTime * 3.6) % shoreFrames;
    const shimIdx = Math.floor(worldTime * 3.2) % shimmerFrames;
    const shoreImg = sprites.getImage(tileSrc('shore_wave', shoreIdx));
    const shimImg = sprites.getImage(tileSrc('shimmer', shimIdx));

    for (let i = 0; i < world.shoreWaveRows.length; i += 1) {
      const tile = world.shoreWaveRows[i];
      if (tile.col < cStart || tile.col >= cEnd || tile.row < rStart || tile.row >= rEnd) {
        continue;
      }
      const cx = originLeft + tile.col * ts + ts * 0.5;
      const cy = originTop + tile.row * ts + ts * 0.5;

      // Rotacionado +90°: areia à esquerda e água/espuma contínua à direita
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI * 0.5);

      if (shoreImg) {
        ctx.globalAlpha = 0.38;
        ctx.drawImage(shoreImg, -ts * 0.5, -ts * 0.5, ts, ts);
      }

      if (shimImg) {
        ctx.globalAlpha = 0.24;
        ctx.drawImage(shimImg, -ts * 0.5, -ts * 0.5, ts, ts);
      }

      ctx.restore();
    }
  }

  private drawPropIfVisible(
    ctx: CanvasRenderingContext2D,
    prop: WorldProp,
    sprites: SpriteLoader,
    screenCenterX: number,
    screenCenterY: number,
    camX: number,
    camY: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    const sx = Math.round(screenCenterX + prop.x - camX - prop.width * 0.5);
    const sy = Math.round(screenCenterY + prop.y - camY - prop.height);
    if (
      sx + prop.width < -16 ||
      sx > viewportWidth + 16 ||
      sy + prop.height < -16 ||
      sy > viewportHeight + 16
    ) {
      return;
    }
    const img = sprites.getImage(prop.src);
    if (img) {
      ctx.drawImage(img, sx, sy, prop.width, prop.height);
    }
  }

  private drawCrab(
    ctx: CanvasRenderingContext2D,
    crab: WorldCrab,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
  ): void {
    // Sombra mínima sob o caranguejo
    ctx.fillStyle = 'rgba(72, 48, 22, 0.25)';
    ctx.beginPath();
    ctx.ellipse(screenX, screenY + 2, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const frameSrc =
      crab.state === 'walk'
        ? tileSrc('crab_walk', Math.floor(crab.animTime * 9) % WORLD_TILE_COUNT.crabWalk)
        : tileSrc('crab_idle', Math.floor(crab.animTime * 3.8) % WORLD_TILE_COUNT.crabIdle);
    const img = sprites.getImage(frameSrc);
    if (!img) return;

    const drawW = 36;
    const drawH = 30;
    ctx.save();
    ctx.translate(screenX, screenY);
    if (crab.vx < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -drawW * 0.5, -drawH + 4, drawW, drawH);
    ctx.restore();
  }

  private drawPig(
    ctx: CanvasRenderingContext2D,
    pig: PigNpc,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
  ): void {
    // Sombra suave sob o porquinho
    const isSleeping = pig.state === 'sleep';
    ctx.fillStyle = 'rgba(42, 32, 18, 0.24)';
    ctx.beginPath();
    ctx.ellipse(screenX, screenY + 2, isSleeping ? 38 : 30, isSleeping ? 9 : 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = sprites.getImage(getPigFrame(pig));
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const drawW = Math.round(img.naturalWidth * pig.scale);
    const drawH = Math.round(img.naturalHeight * pig.scale);
    const bob =
      pig.state === 'walk_right' || pig.state === 'walk_left'
        ? Math.abs(Math.sin(pig.animTime * 10.5)) * -2.2
        : 0;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(screenX - drawW * 0.5), Math.round(screenY - drawH + 4 + bob), drawW, drawH);
  }

  private drawCow(
    ctx: CanvasRenderingContext2D,
    cow: CowNpc,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
  ): void {
    const isSleeping = cow.state === 'sleep';
    ctx.fillStyle = 'rgba(42, 32, 18, 0.25)';
    ctx.beginPath();
    ctx.ellipse(screenX, screenY + 2, isSleeping ? 46 : 40, isSleeping ? 11 : 9, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = sprites.getImage(getCowFrame(cow));
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const drawW = Math.round(img.naturalWidth * cow.scale);
    const drawH = Math.round(img.naturalHeight * cow.scale);
    const bob =
      cow.state === 'walk_right' || cow.state === 'walk_left'
        ? Math.abs(Math.sin(cow.animTime * 6.5)) * -1.2
        : 0;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      img,
      Math.round(screenX - drawW * 0.5),
      Math.round(screenY - drawH + 4 + bob),
      drawW,
      drawH,
    );
  }

  private drawChicken(
    ctx: CanvasRenderingContext2D,
    chicken: ChickenNpc,
    screenX: number,
    screenY: number,
    sprites: SpriteLoader,
  ): void {
    const isChick = chicken.kind === 'chick';
    const isRooster = chicken.kind === 'rooster';
    const isHopping = chicken.state === 'hop';
    // Sombra suave (discreta quando o pintinho pula pois o sprite hop já traz sua sombrinha)
    ctx.fillStyle = isHopping ? 'rgba(42, 32, 18, 0.10)' : 'rgba(42, 32, 18, 0.22)';
    ctx.beginPath();
    ctx.ellipse(
      screenX,
      screenY + 2,
      isChick ? 11 : isRooster ? 22 : 18,
      isChick ? 3.8 : isRooster ? 6.5 : 5.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    const img = sprites.getImage(getChickenFrame(chicken));
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const drawW = Math.round(img.naturalWidth * chicken.scale);
    const drawH = Math.round(img.naturalHeight * chicken.scale);
    const isWalking = chicken.state === 'walk_right' || chicken.state === 'walk_left';
    const bob = isWalking ? Math.abs(Math.sin(chicken.animTime * (isChick ? 13 : 11))) * -2.2 : 0;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      img,
      Math.round(screenX - drawW * 0.5),
      Math.round(screenY - drawH + 4 + bob),
      drawW,
      drawH,
    );
  }

  private drawContactShadow(
    ctx: CanvasRenderingContext2D,
    screenCenterX: number,
    screenCenterY: number,
    camX: number,
    camY: number,
    player: PlayerState,
    worldTime: number,
  ): void {
    const sx = screenCenterX + player.x - camX;
    const sy = screenCenterY + player.y - camY + 2;

    if (player.waterDepth > 0.03 || player.isSwimming) {
      const depth = player.isSwimming ? 1 : player.waterDepth;
      const moving = Math.hypot(player.vx, player.vy) > 15;
      const ringCenterY = player.isSwimming ? sy - 8 : sy;
      // Sombra subaquática suave
      ctx.fillStyle = `rgba(14, 58, 78, ${(0.22 + depth * 0.1).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(sx, ringCenterY, 20 + depth * 5, 7 + depth * 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Anéis de água animados expandindo ao redor dos pés/corpo
      const speed = moving ? 2.4 : 1.15;
      const ringCount = player.isSwimming ? 2 : 1;
      for (let i = 0; i < ringCount; i += 1) {
        const phase = (worldTime * speed * 0.55 + i * 0.5) % 1;
        const rx = 14 + depth * 10 + phase * (moving ? 20 : 12);
        const ry = 5 + depth * 3 + phase * (moving ? 8 : 4);
        const alpha = (1 - phase) * (0.45 + depth * 0.25);
        ctx.strokeStyle = `rgba(232, 251, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = player.isSwimming ? 2 : 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, ringCenterY, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }

    const normalized = Math.min(1, player.z / 110);

    const rx = 20 - normalized * 7;
    const ry = 7 - normalized * 2.5;
    const alpha = 0.28 * (1 - normalized * 0.65);

    ctx.fillStyle = `rgba(${ARENA_PALETTE.shadowColor}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCharacter(
    ctx: CanvasRenderingContext2D,
    screenCenterX: number,
    screenCenterY: number,
    camX: number,
    camY: number,
    player: PlayerState,
    pose: RenderPose,
    sprites: SpriteLoader,
    worldTime: number,
    heldBouquet: FlowerType | null = null,
  ): void {
    const drawX = Math.round(screenCenterX + player.x - camX);
    const drawY = Math.round(screenCenterY + player.y - camY - player.z + pose.bobOffsetY);

    const img = sprites.getImage(pose.frame.src);
    const isWading = player.waterDepth > 0.02 && !player.isSwimming && player.z < 2;
    const fid = pose.frame.id;
    const hideBouquet =
      !heldBouquet ||
      player.isSwimming ||
      fid.includes('sleep') ||
      fid.includes('faint') ||
      fid.includes('fish') ||
      fid.includes('swim') ||
      fid.includes('knock') ||
      fid.includes('change');

    const drawHeldBouquet = () => {
      if (hideBouquet || !heldBouquet) return;
      const bCanvas = getFlowerSprites(heldBouquet).bouquet;
      const moving = Math.hypot(player.vx, player.vy) > 12;
      const walkSway = moving ? Math.sin(worldTime * 11) * 0.08 : Math.sin(worldTime * 2.2) * 0.025;
      const walkBob = moving ? Math.abs(Math.sin(worldTime * 11)) * -2.2 : 0;

      const facingLeft =
        player.facing === 'left' ||
        player.facing === 'down_left' ||
        player.facing === 'up_left';
      const facingRight =
        player.facing === 'right' ||
        player.facing === 'down_right' ||
        player.facing === 'up_right';
      const facingUp =
        player.facing === 'up' ||
        player.facing === 'up_left' ||
        player.facing === 'up_right';

      let ox = 11;
      let oy = -28 + walkBob;
      let rot = 0.16 + walkSway;

      if (facingLeft) {
        ox = -15;
        oy = facingUp ? -35 + walkBob : -30 + walkBob;
        rot = -0.22 + walkSway;
      } else if (facingRight) {
        ox = 15;
        oy = facingUp ? -35 + walkBob : -30 + walkBob;
        rot = 0.22 + walkSway;
      } else if (facingUp) {
        ox = 14;
        oy = -36 + walkBob;
        rot = 0.18 + walkSway;
      }

      const bw = 32;
      const bh = 38;
      ctx.save();
      ctx.translate(drawX + ox, drawY + oy);
      ctx.rotate(rot);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bCanvas, Math.round(-bw * 0.5), Math.round(-bh * 0.72), bw, bh);
      ctx.restore();
    };

    if (img) {
      const drawW = Math.round(pose.frame.width * pose.spriteScale);
      const drawH = Math.round(pose.frame.height * pose.spriteScale);

      if (isWading) {
        // Afunda progressivamente (tornozelos -> joelhos -> cintura -> peito) até ativar o nado
        const depth = Math.min(1, Math.max(0, player.waterDepth));
        const sinkPx = Math.round(drawH * 0.44 * depth);
        const waterlineY = 2;
        const spriteX = Math.round(-drawW * 0.5);
        const spriteY = -drawH + 2 + sinkPx;

        // 1. Parte submersa translúcida (efeito de pernas sob a água)
        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.beginPath();
        ctx.rect(-drawW * 0.85, waterlineY, drawW * 1.7, sinkPx + 24);
        ctx.clip();
        ctx.scale(pose.flipX ? -pose.scaleX : pose.scaleX, pose.scaleY);
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.24;
        ctx.drawImage(img, spriteX, spriteY, drawW, drawH);
        ctx.restore();

        // 2. Corpo acima da linha d'água (recortado exatamente na superfície)
        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.beginPath();
        ctx.rect(-drawW * 0.9, -drawH - 24, drawW * 1.8, drawH + 24 + waterlineY);
        ctx.clip();
        ctx.scale(pose.flipX ? -pose.scaleX : pose.scaleX, pose.scaleY);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, spriteX, spriteY, drawW, drawH);
        ctx.restore();

        // 3. Linha de espuma e marola suave bem na altura onde o corpo toca a água
        const shimmer = Math.sin(worldTime * 5.2) * 1.8;
        const rx = 14 + depth * 11 + shimmer;
        const ry = 4.2 + depth * 2.2;
        ctx.save();
        ctx.strokeStyle = `rgba(232, 251, 255, ${(0.58 + depth * 0.28).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(drawX, drawY + waterlineY, rx, ry, 0, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.stroke();
        ctx.restore();
        if (depth < 0.72) {
          drawHeldBouquet();
        }
        return;
      }

      // Quando estiver olhando para cima, desenha o buquê antes do corpo (na mão à frente)
      if (player.facing === 'up') {
        drawHeldBouquet();
      }

      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.scale(pose.flipX ? -pose.scaleX : pose.scaleX, pose.scaleY);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(-drawW * 0.5), -drawH + 2, drawW, drawH);
      ctx.restore();

      if (player.facing !== 'up') {
        drawHeldBouquet();
      }

      // Marola frontal discreta enquanto nada no mar fundo
      if (player.isSwimming) {
        const wave = Math.sin(worldTime * 6.0) * 1.5;
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 251, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(drawX, drawY - 2, 26 + wave, 6.5, 0, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(pose.flipX ? -pose.scaleX : pose.scaleX, pose.scaleY);
    ctx.fillStyle = pose.fallbackBodyColor;
    ctx.fillRect(-16, -86, 32, 86);
    ctx.fillStyle = '#E5B28A';
    ctx.fillRect(-14, -86, 28, 28);
    ctx.restore();
  }

  private drawSeagull(
    ctx: CanvasRenderingContext2D,
    seagull: SeagullState,
    sx: number,
    sy: number,
    shadowSx: number,
    shadowSy: number,
    sprites: SpriteLoader,
  ): void {
    if (seagull.alpha <= 0.01) return;
    const frame = getSeagullCurrentFrame(seagull);
    const img = sprites.getImage(frame.src);
    if (!img) return;

    const drawW = Math.round(frame.width * SEAGULL_SCALE);
    const drawH = Math.round(frame.height * SEAGULL_SCALE);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, seagull.alpha));

    // Sombra suave fixa no topo da pedra enquanto está empoleirada ou logo ao levantar voo
    if (seagull.phase === 'idle' || seagull.altitude < 48) {
      const liftRatio = Math.min(1, seagull.altitude / 48);
      const shadowRx = 12 - liftRatio * 5;
      const shadowRy = 4.2 - liftRatio * 1.8;
      const shadowAlpha = (0.28 * (1 - liftRatio)).toFixed(3);
      ctx.fillStyle = `rgba(28, 25, 22, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(shadowSx, shadowSy - 2, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      img,
      Math.round(sx - drawW * 0.5),
      Math.round(sy - drawH),
      drawW,
      drawH,
    );
    ctx.restore();
  }

  private clampCamera(
    desiredX: number,
    desiredY: number,
    viewportWidth: number,
    viewportHeight: number,
    arena: ArenaConfig,
  ): { x: number; y: number } {
    const marginX = 48;
    const marginTop = 48;
    const marginBottom = arena.frontBevelHeight + 48;

    const maxOffsetX = Math.max(0, arena.width * 0.5 + marginX - viewportWidth * 0.5);
    const maxOffsetYTop = Math.max(0, arena.height * 0.5 + marginTop - viewportHeight * 0.48);
    const maxOffsetYBottom = Math.max(0, arena.height * 0.5 + marginBottom - viewportHeight * 0.52);

    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, desiredX)),
      y: Math.max(-maxOffsetYTop, Math.min(maxOffsetYBottom, desiredY)),
    };
  }
}
