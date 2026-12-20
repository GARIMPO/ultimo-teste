import { Droplets, Package, Sprout, Trash2, Wheat } from 'lucide-react';
import {
  VEGGIE_CATALOG,
  VEGGIE_ORDER,
  type GardenSnapshot,
  type VeggieType,
} from '../game/world/garden';

interface GardenHudProps {
  garden: GardenSnapshot;
  flowerBagTotal?: number;
  flowerCrateTotal?: number;
  onSelectSeed: (seed: VeggieType) => void;
  onPlant: () => void;
  onWater: () => void;
  onHarvest: () => void;
  onRemove: () => void;
  onOpenCrate: () => void;
}

const STAGE_LABELS = ['Semente', 'Broto', 'Crescendo', 'Madura'] as const;

export function GardenHud({
  garden,
  flowerBagTotal = 0,
  flowerCrateTotal = 0,
  onSelectSeed,
  onPlant,
  onWater,
  onHarvest,
  onRemove,
  onOpenCrate,
}: GardenHudProps) {
  const show = garden.nearGarden || garden.nearCrate;
  if (!show) return null;

  const target = garden.targetPlot;
  const targetMeta = target?.crop ? VEGGIE_CATALOG[target.crop] : null;
  const selectedSeedMeta = VEGGIE_CATALOG[garden.selectedSeed];
  const totalCrateItems = garden.crateTotal + flowerCrateTotal;
  const totalBagItems = garden.bagTotal + flowerBagTotal;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex flex-col items-center gap-2 px-3 sm:bottom-6">
      {/* Barra compacta contextual da horta (só aparece quando o jogador está perto da horta ou da caixa) */}
      <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-[#78350f]/55 bg-[#29170b]/90 px-3 py-2 text-[#fef3c7] shadow-xl backdrop-blur-md">
        {/* Status compacto do canteiro selecionado */}
        {garden.nearGarden && target && (
          <div className="flex items-center gap-2 border-r border-[#fef3c7]/15 pr-2.5">
            {targetMeta ? (
              <>
                <img
                  src={targetMeta.stages[target.stage].src}
                  alt={targetMeta.label}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 object-contain [image-rendering:pixelated]"
                />
                <div className="leading-tight">
                  <div className="text-xs font-bold text-[#fde68a]">{targetMeta.label}</div>
                  <div className="text-[10px] font-medium text-[#fef3c7]/75">
                    {target.mature
                      ? 'Pronta para colher!'
                      : target.watered
                        ? `${STAGE_LABELS[target.stage]} · ${Math.round(target.growthProgress * 100)}%`
                        : `${STAGE_LABELS[target.stage]} · Seca`}
                  </div>
                </div>
              </>
            ) : (
              <div className="leading-tight">
                <div className="text-xs font-bold text-[#fde68a]">Canteiro vazio</div>
                <div className="text-[10px] font-medium text-[#fef3c7]/70">
                  Escolha uma semente
                </div>
              </div>
            )}
          </div>
        )}

        {/* Seletor rápido de sementes quando está no canteiro vazio ou na horta */}
        {garden.nearGarden && (!target || !target.crop) && (
          <div className="flex items-center gap-1">
            {VEGGIE_ORDER.map((type) => {
              const meta = VEGGIE_CATALOG[type];
              const active = garden.selectedSeed === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onSelectSeed(type)}
                  title={`Selecionar ${meta.label}`}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-all active:scale-95 ${
                    active
                      ? 'border-[#fde047] bg-[#fde047]/20 shadow-sm'
                      : 'border-[#fef3c7]/15 bg-[#fef3c7]/5 hover:bg-[#fef3c7]/15'
                  }`}
                >
                  <img
                    src={meta.iconSrc}
                    alt={meta.label}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 object-contain [image-rendering:pixelated]"
                  />
                </button>
              );
            })}
            {target && !target.crop && (
              <button
                type="button"
                onClick={onPlant}
                className="ml-1 flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#16a34a] px-3 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#15803d] active:scale-95"
              >
                <Sprout className="h-4 w-4" />
                <span>Plantar {selectedSeedMeta.label}</span>
                <kbd className="rounded bg-white/20 px-1 py-0.5 font-mono text-[10px]">Z</kbd>
              </button>
            )}
          </div>
        )}

        {/* Ações para canteiro plantado */}
        {garden.nearGarden && target && target.crop && (
          <div className="flex items-center gap-1.5">
            {target.mature ? (
              <button
                type="button"
                onClick={onHarvest}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#eab308] px-3 text-xs font-bold text-[#29170b] shadow-sm transition-colors hover:bg-[#facc15] active:scale-95"
              >
                <Wheat className="h-4 w-4" />
                <span>Colher</span>
                <kbd className="rounded bg-[#29170b]/15 px-1 py-0.5 font-mono text-[10px]">X</kbd>
              </button>
            ) : !target.watered ? (
              <button
                type="button"
                onClick={onWater}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0284c7] px-3 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#0369a1] active:scale-95"
              >
                <Droplets className="h-4 w-4" />
                <span>Regar</span>
                <kbd className="rounded bg-white/20 px-1 py-0.5 font-mono text-[10px]">G</kbd>
              </button>
            ) : (
              <span className="flex h-9 items-center gap-1.5 rounded-xl bg-[#0c4a6e]/70 px-3 text-xs font-semibold text-[#bae6fd]">
                <Droplets className="h-3.5 w-3.5" />
                Crescendo…
              </span>
            )}

            <button
              type="button"
              onClick={onRemove}
              title={`Remover ${targetMeta?.label ?? 'planta'} deste canteiro`}
              className="flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#f87171]/40 bg-[#7f1d1d]/75 px-2.5 text-xs font-semibold text-[#fecaca] transition-colors hover:bg-[#991b1b] active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remover</span>
            </button>
          </div>
        )}

        {/* Botão para abrir o inventário da caixa ao lado da horta */}
        <button
          type="button"
          onClick={onOpenCrate}
          className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#fbbf24]/50 bg-[#92400e] px-3 text-xs font-bold text-[#fef3c7] shadow-sm transition-colors hover:bg-[#b45309] active:scale-95"
        >
          <Package className="h-4 w-4 text-[#fde68a]" />
          <span>Caixa ({totalCrateItems})</span>
          {totalBagItems > 0 && (
            <span className="rounded-full bg-[#fde047] px-1.5 py-0.5 text-[10px] font-extrabold text-[#29170b]">
              +{totalBagItems}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
