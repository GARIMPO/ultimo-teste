import { Backpack, Flower2, Hand } from 'lucide-react';
import { useMemo } from 'react';
import {
  FLOWER_CATALOG,
  type FlowerSnapshot,
  type FlowerSpotId,
} from '../game/world/flowers';
import { getFlowerSprites } from '../game/world/flowerSprites';

interface FlowerHudProps {
  flowers: FlowerSnapshot;
  hideBottomPrompt?: boolean;
  onPickBush: () => void;
  onInteractSpot: (spotId: FlowerSpotId) => void;
  onStowHeld: () => void;
}

export function FlowerHud({
  flowers,
  hideBottomPrompt = false,
  onPickBush,
  onInteractSpot,
  onStowHeld,
}: FlowerHudProps) {
  const pinkIcon = useMemo(() => getFlowerSprites('pinkFlower').bouquetDataUrl, []);
  const whiteIcon = useMemo(() => getFlowerSprites('whiteFlower').bouquetDataUrl, []);
  const iconFor = (type: 'pinkFlower' | 'whiteFlower') =>
    type === 'pinkFlower' ? pinkIcon : whiteIcon;

  const held = flowers.heldBouquet;
  const heldMeta = held ? FLOWER_CATALOG[held] : null;
  const nearBush = flowers.nearBush;
  const nearSpot = flowers.nearSpot;

  const showSpotPrompt =
    !hideBottomPrompt && nearSpot && (held !== null || nearSpot.placedFlower !== null);
  const showBushPrompt = !hideBottomPrompt && !showSpotPrompt && nearBush !== null;

  return (
    <>
      {/* Chip discreto no canto superior esquerdo quando está segurando um buquê */}
      {held && heldMeta && (
        <div className="safe-area-hud pointer-events-none fixed left-0 top-[4.5rem] z-20 flex sm:top-[4.75rem]">
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border-2 border-[#78350f]/45 bg-[#fff8ea]/94 px-2.5 py-1.5 text-[#3a1f0d] shadow-md backdrop-blur-md">
            <img
              src={iconFor(held)}
              alt={heldMeta.label}
              className="h-8 w-8 shrink-0 object-contain [image-rendering:pixelated]"
            />
            <div className="leading-tight">
              <div className="text-[11px] font-extrabold text-[#451a03]">{heldMeta.label}</div>
              <div className="text-[10px] font-medium text-[#78350f]/85">Na mão</div>
            </div>
            <button
              type="button"
              onClick={onStowHeld}
              title="Guardar buquê na mochila"
              className="ml-1 flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#b45309]/35 bg-[#fef3c7] px-2 text-[10px] font-bold text-[#92400e] transition-colors hover:bg-[#fde68a] active:scale-95"
            >
              <Backpack className="h-3 w-3" />
              <span>Guardar</span>
            </button>
          </div>
        </div>
      )}

      {/* Ação contextual perto da mesa de café ou toalha de piquenique */}
      {showSpotPrompt && nearSpot && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-3 sm:bottom-8">
          <button
            type="button"
            onClick={() => onInteractSpot(nearSpot.id)}
            className="pointer-events-auto flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 border-[#92400e]/45 bg-[#fff8ea]/95 px-4 py-2 text-sm font-bold text-[#3a1f0d] shadow-lg backdrop-blur-md transition-transform hover:bg-white active:scale-95"
          >
            <span className="font-mono-tabular rounded-md bg-[#b45309] px-1.5 py-0.5 text-xs font-bold text-white">
              F
            </span>
            <img
              src={iconFor(held ?? nearSpot.placedFlower!)}
              alt="Buquê"
              className="h-7 w-7 object-contain [image-rendering:pixelated]"
            />
            <span className="flex items-center gap-1.5">
              {held && !nearSpot.placedFlower ? (
                <>
                  <Flower2 className="h-4 w-4 text-[#be185d]" />
                  <span>{nearSpot.actionPlaceLabel}</span>
                </>
              ) : held && nearSpot.placedFlower ? (
                <>
                  <Flower2 className="h-4 w-4 text-[#be185d]" />
                  <span>Trocar buquê ({nearSpot.id === 'breakfast_table' ? 'mesa' : 'toalha'})</span>
                </>
              ) : (
                <>
                  <Hand className="h-4 w-4 text-[#92400e]" />
                  <span>
                    Pegar {FLOWER_CATALOG[nearSpot.placedFlower!].shortLabel}
                  </span>
                </>
              )}
            </span>
          </button>
        </div>
      )}

      {/* Ação contextual perto de um arbusto de flores */}
      {showBushPrompt && nearBush && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-3 sm:bottom-8">
          {nearBush.ready ? (
            <button
              type="button"
              onClick={onPickBush}
              className={`pointer-events-auto flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 px-4 py-2 text-sm font-bold shadow-lg backdrop-blur-md transition-transform active:scale-95 ${
                nearBush.type === 'pinkFlower'
                  ? 'border-[#be185d]/45 bg-[#fdf2f8]/95 text-[#831843] hover:bg-white'
                  : 'border-[#ca8a04]/45 bg-[#fefce8]/95 text-[#713f12] hover:bg-white'
              }`}
            >
              <span
                className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-xs font-bold text-white ${
                  nearBush.type === 'pinkFlower' ? 'bg-[#db2777]' : 'bg-[#ca8a04]'
                }`}
              >
                F
              </span>
              <img
                src={iconFor(nearBush.type)}
                alt={FLOWER_CATALOG[nearBush.type].label}
                className="h-7 w-7 object-contain [image-rendering:pixelated]"
              />
              <span>Colher {FLOWER_CATALOG[nearBush.type].label}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl border border-[#1E293B]/15 bg-[#1E293B]/80 px-3.5 py-2 text-xs font-semibold text-[#fef3c7] shadow-md backdrop-blur-md">
              <Flower2 className="h-4 w-4 text-[#fde68a]" />
              <span>Florescendo novamente em {nearBush.cooldownSec}s</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
