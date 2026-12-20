import { ArrowDownToLine, ArrowUpFromLine, Backpack, Box, Hand, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import {
  CRATE_META,
  FISH_META,
  VEGGIE_CATALOG,
  VEGGIE_ORDER,
  type CrateItemType,
  type GardenSnapshot,
} from '../game/world/garden';
import {
  FLOWER_CATALOG,
  FLOWER_ORDER,
  type FlowerSnapshot,
  type FlowerType,
} from '../game/world/flowers';
import { getFlowerSprites } from '../game/world/flowerSprites';

interface CrateInventoryModalProps {
  garden: GardenSnapshot;
  flowers: FlowerSnapshot;
  onDeposit: (target: CrateItemType | 'all') => void;
  onWithdraw: (target: CrateItemType | 'all') => void;
  onDepositFlowers: (target: FlowerType | 'held' | 'all') => void;
  onWithdrawFlowers: (target: FlowerType | 'all') => void;
  onHoldBouquet: (type: FlowerType) => void;
  onClose: () => void;
}

export function CrateInventoryModal({
  garden,
  flowers,
  onDeposit,
  onWithdraw,
  onDepositFlowers,
  onWithdrawFlowers,
  onHoldBouquet,
  onClose,
}: CrateInventoryModalProps) {
  const flowerIcons = useMemo(
    () => ({
      pinkFlower: getFlowerSprites('pinkFlower').bouquetDataUrl,
      whiteFlower: getFlowerSprites('whiteFlower').bouquetDataUrl,
    }),
    [],
  );
  const bagAllTotal = garden.bagTotal + flowers.bagTotal + (flowers.heldBouquet ? 1 : 0);
  const crateAllTotal = garden.crateTotal + flowers.crateTotal;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inventário da Caixa de Hortaliças"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1c0f06]/65 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-3xl border-[3px] border-[#6b3a17] bg-[#f7ebd2] text-[#3a1f0d] shadow-[0_24px_60px_rgba(12,6,2,0.6)]"
      >
        {/* Cabeçalho estilo madeira rústica */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#6b3a17]/40 bg-gradient-to-r from-[#5a3014] via-[#75401d] to-[#5a3014] px-5 py-3.5 text-[#fef3c7]">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#fbbf24]/45 bg-[#3b1d09]/70 shadow-inner">
              <img
                src={CRATE_META.src}
                alt="Caixa de Hortaliças"
                referrerPolicy="no-referrer"
                className="h-9 w-9 object-contain [image-rendering:pixelated]"
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight text-[#fef3c7] sm:text-xl">
                Caixa da Fazenda
              </h2>
              <p className="text-xs text-[#fde68a]/85">
                Hortaliças, peixes e buquês frescos · {crateAllTotal} na caixa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar caixa"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#fef3c7]/20 bg-[#3b1d09]/60 text-[#fef3c7] transition-colors hover:bg-[#3b1d09]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Corpo com Mochila e Caixa lado a lado */}
        <div className="grid max-h-[70dvh] grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {/* Painel: Mochila */}
          <section className="flex flex-col rounded-2xl border-2 border-[#c8a878] bg-[#fff8ea] p-3.5 shadow-inner">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#d6b98d]/70 pb-2">
              <div className="flex items-center gap-2">
                <Backpack className="h-4 w-4 text-[#9a3412]" />
                <h3 className="text-sm font-extrabold text-[#451a03]">Mochila</h3>
                <span className="rounded-full bg-[#fed7aa] px-2 py-0.5 text-[11px] font-bold text-[#9a3412]">
                  {bagAllTotal}
                </span>
              </div>
              <button
                type="button"
                disabled={bagAllTotal === 0}
                onClick={() => {
                  onDeposit('all');
                  onDepositFlowers('all');
                }}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-[#b45309] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#92400e] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowDownToLine className="h-3 w-3" />
                Guardar tudo
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {VEGGIE_ORDER.map((type) => {
                const meta = VEGGIE_CATALOG[type];
                const count = garden.bag[type];
                return (
                  <div
                    key={type}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                      count > 0
                        ? 'border-[#d6b98d] bg-[#fdf3de]'
                        : 'border-[#e8d6b7] bg-[#f9f1e2]/60 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#c8a878]/60"
                        style={{ backgroundColor: meta.softBg }}
                      >
                        <img
                          src={meta.iconSrc}
                          alt={meta.label}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 object-contain [image-rendering:pixelated]"
                        />
                      </div>
                      <div className="leading-tight">
                        <div className="text-xs font-extrabold text-[#3a1f0d]">{meta.label}</div>
                        <div className="font-mono-tabular text-[11px] font-semibold text-[#78350f]">
                          {count} {count === 1 ? 'item' : 'itens'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={count === 0}
                      onClick={() => onDeposit(type)}
                      className="cursor-pointer rounded-lg border border-[#b45309]/40 bg-[#fef3c7] px-2.5 py-1.5 text-[11px] font-bold text-[#92400e] transition-colors hover:bg-[#fde68a] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Guardar
                    </button>
                  </div>
                );
              })}

              {/* Peixe na mochila */}
              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                  garden.bagFish > 0
                    ? 'border-[#7dd3fc] bg-[#e0f2fe]/70'
                    : 'border-[#e8d6b7] bg-[#f9f1e2]/60 opacity-65'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7dd3fc]/60"
                    style={{ backgroundColor: FISH_META.softBg }}
                  >
                    <img
                      src={FISH_META.iconSrc}
                      alt={FISH_META.label}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 object-contain [image-rendering:pixelated]"
                    />
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-[#3a1f0d]">{FISH_META.label}</div>
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#0369a1]">
                      {garden.bagFish} {garden.bagFish === 1 ? 'item' : 'itens'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={garden.bagFish === 0}
                  onClick={() => onDeposit('fish')}
                  className="cursor-pointer rounded-lg border border-[#0284c7]/40 bg-[#e0f2fe] px-2.5 py-1.5 text-[11px] font-bold text-[#075985] transition-colors hover:bg-[#bae6fd] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Guardar
                </button>
              </div>

              {/* Buquês de flores na mão e na mochila */}
              <div className="mt-1 border-t border-[#d6b98d]/60 pt-2">
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[#9a3412]/80 uppercase">
                  Buquês de Flores
                </div>

                {flowers.heldBouquet && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#f472b6]/60 bg-[#fdf2f8] px-2.5 py-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f472b6]/40"
                        style={{ backgroundColor: FLOWER_CATALOG[flowers.heldBouquet].softBg }}
                      >
                        <img
                          src={flowerIcons[flowers.heldBouquet]}
                          alt={FLOWER_CATALOG[flowers.heldBouquet].label}
                          className="h-8 w-8 object-contain [image-rendering:pixelated]"
                        />
                      </div>
                      <div className="leading-tight">
                        <div className="text-xs font-extrabold text-[#451a03]">
                          {FLOWER_CATALOG[flowers.heldBouquet].shortLabel}
                        </div>
                        <div className="text-[10px] font-bold text-[#be185d]">Na sua mão</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDepositFlowers('held')}
                      className="cursor-pointer rounded-lg border border-[#be185d]/35 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#9d174d] transition-colors hover:bg-[#fce7f3]"
                    >
                      Guardar
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  {FLOWER_ORDER.map((type) => {
                    const meta = FLOWER_CATALOG[type];
                    const count = flowers.bag[type];
                    return (
                      <div
                        key={type}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                          count > 0
                            ? 'border-[#d6b98d] bg-[#fdf3de]'
                            : 'border-[#e8d6b7] bg-[#f9f1e2]/60 opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c8a878]/60"
                            style={{ backgroundColor: meta.softBg }}
                          >
                            <img
                              src={flowerIcons[type]}
                              alt={meta.label}
                              className="h-8 w-8 object-contain [image-rendering:pixelated]"
                            />
                          </div>
                          <div className="leading-tight">
                            <div className="text-xs font-extrabold text-[#3a1f0d]">{meta.shortLabel}</div>
                            <div className="font-mono-tabular text-[11px] font-semibold text-[#78350f]">
                              {count} {count === 1 ? 'buquê' : 'buquês'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={count === 0}
                            onClick={() => onHoldBouquet(type)}
                            title="Segurar buquê na mão"
                            className="flex cursor-pointer items-center gap-1 rounded-lg border border-[#be185d]/35 bg-[#fdf2f8] px-2 py-1.5 text-[11px] font-bold text-[#9d174d] transition-colors hover:bg-[#fce7f3] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Hand className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={count === 0}
                            onClick={() => onDepositFlowers(type)}
                            className="cursor-pointer rounded-lg border border-[#b45309]/40 bg-[#fef3c7] px-2.5 py-1.5 text-[11px] font-bold text-[#92400e] transition-colors hover:bg-[#fde68a] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Guardar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Painel: Dentro da Caixa */}
          <section className="flex flex-col rounded-2xl border-2 border-[#b08952] bg-[#f2e2c2] p-3.5 shadow-inner">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#c4a16f]/70 pb-2">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#713f12]" />
                <h3 className="text-sm font-extrabold text-[#451a03]">Na Caixa</h3>
                <span className="rounded-full bg-[#fde68a] px-2 py-0.5 text-[11px] font-bold text-[#713f12]">
                  {crateAllTotal}
                </span>
              </div>
              <button
                type="button"
                disabled={crateAllTotal === 0}
                onClick={() => {
                  onWithdraw('all');
                  onWithdrawFlowers('all');
                }}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-[#365314] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#3f6212] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUpFromLine className="h-3 w-3" />
                Retirar tudo
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {VEGGIE_ORDER.map((type) => {
                const meta = VEGGIE_CATALOG[type];
                const count = garden.crate[type];
                return (
                  <div
                    key={type}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                      count > 0
                        ? 'border-[#b08952] bg-[#faf0da]'
                        : 'border-[#d6be96] bg-[#efe1c6]/60 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#b08952]/60"
                        style={{ backgroundColor: meta.softBg }}
                      >
                        <img
                          src={meta.iconSrc}
                          alt={meta.label}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 object-contain [image-rendering:pixelated]"
                        />
                      </div>
                      <div className="leading-tight">
                        <div className="text-xs font-extrabold text-[#3a1f0d]">{meta.label}</div>
                        <div className="font-mono-tabular text-[11px] font-semibold text-[#713f12]">
                          {count} guardada{count === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={count === 0}
                      onClick={() => onWithdraw(type)}
                      className="cursor-pointer rounded-lg border border-[#3f6212]/40 bg-[#ecfccb] px-2.5 py-1.5 text-[11px] font-bold text-[#365314] transition-colors hover:bg-[#d9f99d] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Retirar
                    </button>
                  </div>
                );
              })}

              {/* Peixe na caixa */}
              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                  garden.crateFish > 0
                    ? 'border-[#38bdf8]/70 bg-[#e0f2fe]/75'
                    : 'border-[#d6be96] bg-[#efe1c6]/60 opacity-65'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38bdf8]/60"
                    style={{ backgroundColor: FISH_META.softBg }}
                  >
                    <img
                      src={FISH_META.iconSrc}
                      alt={FISH_META.label}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 object-contain [image-rendering:pixelated]"
                    />
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-[#3a1f0d]">{FISH_META.label}</div>
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#0369a1]">
                      {garden.crateFish} guardado{garden.crateFish === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={garden.crateFish === 0}
                  onClick={() => onWithdraw('fish')}
                  className="cursor-pointer rounded-lg border border-[#3f6212]/40 bg-[#ecfccb] px-2.5 py-1.5 text-[11px] font-bold text-[#365314] transition-colors hover:bg-[#d9f99d] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Retirar
                </button>
              </div>

              {/* Buquês de flores guardados na caixa */}
              <div className="mt-1 border-t border-[#c4a16f]/60 pt-2">
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[#713f12]/80 uppercase">
                  Buquês de Flores
                </div>
                <div className="flex flex-col gap-2">
                  {FLOWER_ORDER.map((type) => {
                    const meta = FLOWER_CATALOG[type];
                    const count = flowers.crate[type];
                    return (
                      <div
                        key={type}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                          count > 0
                            ? 'border-[#b08952] bg-[#faf0da]'
                            : 'border-[#d6be96] bg-[#efe1c6]/60 opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#b08952]/60"
                            style={{ backgroundColor: meta.softBg }}
                          >
                            <img
                              src={flowerIcons[type]}
                              alt={meta.label}
                              className="h-8 w-8 object-contain [image-rendering:pixelated]"
                            />
                          </div>
                          <div className="leading-tight">
                            <div className="text-xs font-extrabold text-[#3a1f0d]">{meta.shortLabel}</div>
                            <div className="font-mono-tabular text-[11px] font-semibold text-[#713f12]">
                              {count} {count === 1 ? 'guardado' : 'guardados'}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={count === 0}
                          onClick={() => onWithdrawFlowers(type)}
                          className="cursor-pointer rounded-lg border border-[#3f6212]/40 bg-[#ecfccb] px-2.5 py-1.5 text-[11px] font-bold text-[#365314] transition-colors hover:bg-[#d9f99d] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Retirar
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Rodapé discreto */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#c8a878]/60 bg-[#edd9b2] px-5 py-2.5 text-[11px] font-medium text-[#6b3a17]">
          <span>
            Peixes vão direto para a caixa · Buquês podem ficar na mão, na caixa, na mesa ou no piquenique.
          </span>
          <span className="font-bold text-[#451a03]">
            Colhido: {garden.totalHarvested} · Pescado: {garden.totalFishCaught} · Flores: {flowers.totalPicked}
          </span>
        </div>
      </div>
    </div>
  );
}
