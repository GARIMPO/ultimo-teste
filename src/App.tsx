import { Coffee, Dog, Fish, Gamepad2, Pause, RotateCcw, Square, Users, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CommandsPanel } from './components/CommandsPanel';
import { CrateInventoryModal } from './components/CrateInventoryModal';
import { FlowerHud } from './components/FlowerHud';
import { GameCanvas } from './components/GameCanvas';
import { GardenHud } from './components/GardenHud';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { CHARACTER_ACTION_MAP } from './game/animation/actionSprites';
import { CHARACTER_MAP } from './game/animation/characters';
import { ANIM_STATE_LABELS, FACING_LABELS } from './game/config';
import type { GameEngine } from './game/GameEngine';
import type { CharacterActionId, CharacterId, GameMode, TelemetrySnapshot } from './game/types';
import {
  emptyInventory,
  type CrateItemType,
  type GardenSnapshot,
  type VeggieType,
} from './game/world/garden';
import {
  emptyFlowerInventory,
  type FlowerSnapshot,
  type FlowerSpotId,
  type FlowerType,
} from './game/world/flowers';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  xMeters: 0,
  yMeters: 0,
  zMeters: 0,
  speed: 0,
  grounded: true,
  facing: 'down',
  animState: 'idle',
  activeAction: null,
  waterDepth: 0,
  isSwimming: false,
  swingState: 'idle',
  dogState: 'sleeping',
  canFish: false,
  fishingPhase: 'idle',
  chairState: 'idle',
};

const INITIAL_GARDEN: GardenSnapshot = {
  nearGarden: false,
  nearCrate: false,
  targetPlot: null,
  selectedSeed: 'carrot',
  bag: emptyInventory(),
  crate: emptyInventory(),
  bagFish: 0,
  crateFish: 0,
  bagTotal: 0,
  crateTotal: 0,
  totalHarvested: 0,
  totalFishCaught: 0,
  matureCount: 0,
  needsWaterCount: 0,
  revision: 0,
};

const INITIAL_FLOWERS: FlowerSnapshot = {
  heldBouquet: null,
  bag: emptyFlowerInventory(),
  crate: emptyFlowerInventory(),
  bagTotal: 0,
  crateTotal: 0,
  placed: {
    breakfast_table: null,
    picnic_blanket: null,
  },
  nearBush: null,
  nearSpot: null,
  totalPicked: 0,
  revision: 0,
};

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [mode, setMode] = useState<GameMode>('TITLE_MENU');
  const [characterId, setCharacterId] = useState<CharacterId>('marcos');
  const [muted, setMuted] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [crateOpen, setCrateOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [garden, setGarden] = useState<GardenSnapshot>(INITIAL_GARDEN);
  const [flowers, setFlowers] = useState<FlowerSnapshot>(INITIAL_FLOWERS);

  const modeRef = useRef<GameMode>(mode);
  modeRef.current = mode;

  const characterIdRef = useRef<CharacterId>(characterId);
  characterIdRef.current = characterId;

  const commandsOpenRef = useRef<boolean>(commandsOpen);
  commandsOpenRef.current = commandsOpen;

  const crateOpenRef = useRef<boolean>(crateOpen);
  crateOpenRef.current = crateOpen;

  useEffect(() => {
    engineRef.current?.setInputBlocked(commandsOpen || crateOpen);
  }, [commandsOpen, crateOpen]);

  const applyMode = useCallback((nextMode: GameMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
    if (nextMode !== 'PLAYING') {
      commandsOpenRef.current = false;
      crateOpenRef.current = false;
      setCommandsOpen(false);
      setCrateOpen(false);
    }
    engineRef.current?.setMode(nextMode);
  }, []);

  const handleEngineReady = useCallback((engine: GameEngine | null) => {
    engineRef.current = engine;
    if (engine) {
      engine.setMode(modeRef.current);
      engine.setCharacter(characterIdRef.current);
      engine.setInputBlocked(commandsOpenRef.current || crateOpenRef.current);
    }
  }, []);

  const handleSelectCharacter = useCallback((nextId: CharacterId) => {
    characterIdRef.current = nextId;
    setCharacterId(nextId);
    engineRef.current?.setCharacter(nextId);
  }, []);

  const handleCycleCharacter = useCallback(() => {
    engineRef.current?.unlockAudio();
    engineRef.current?.cycleCharacter();
  }, []);

  const handleTriggerAction = useCallback((actionId: CharacterActionId) => {
    engineRef.current?.triggerAction(actionId);
  }, []);

  const handleClearAction = useCallback(() => {
    engineRef.current?.clearAction();
  }, []);

  const handleToggleSwing = useCallback(() => {
    engineRef.current?.unlockAudio();
    engineRef.current?.toggleSwing();
  }, []);

  const handleToggleChair = useCallback(() => {
    engineRef.current?.unlockAudio();
    engineRef.current?.toggleBreakfastChair();
  }, []);

  const handleWhistle = useCallback(() => {
    engineRef.current?.whistleDog();
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.unlockAudio();
    applyMode('PLAYING');
  }, [applyMode]);

  const handleOpenCrate = useCallback(() => {
    if (modeRef.current !== 'PLAYING') return;
    crateOpenRef.current = true;
    setCrateOpen(true);
    setCommandsOpen(false);
    engineRef.current?.playCrateSound(true);
  }, []);

  const handleCloseCrate = useCallback(() => {
    if (!crateOpenRef.current) return;
    crateOpenRef.current = false;
    setCrateOpen(false);
    engineRef.current?.playCrateSound(false);
  }, []);

  const handleSelectSeed = useCallback((seed: VeggieType) => {
    engineRef.current?.setSelectedSeed(seed);
  }, []);

  const handleGardenPlant = useCallback(() => {
    engineRef.current?.plantTargetPlot();
  }, []);

  const handleGardenWater = useCallback(() => {
    engineRef.current?.waterTargetPlot();
  }, []);

  const handleGardenHarvest = useCallback(() => {
    engineRef.current?.harvestTargetPlot();
  }, []);

  const handleGardenRemove = useCallback(() => {
    engineRef.current?.removeTargetPlot();
  }, []);

  const handleDeposit = useCallback((target: CrateItemType | 'all') => {
    engineRef.current?.depositVeggies(target);
  }, []);

  const handleWithdraw = useCallback((target: CrateItemType | 'all') => {
    engineRef.current?.withdrawVeggies(target);
  }, []);

  const handlePickBush = useCallback(() => {
    engineRef.current?.pickFlowerBush();
  }, []);

  const handleInteractSpot = useCallback((spotId: FlowerSpotId) => {
    engineRef.current?.interactFlowerSpotById(spotId);
  }, []);

  const handleStowHeldBouquet = useCallback(() => {
    engineRef.current?.stowHeldBouquet();
  }, []);

  const handleDepositFlowers = useCallback((target: FlowerType | 'held' | 'all') => {
    engineRef.current?.depositFlowers(target);
  }, []);

  const handleWithdrawFlowers = useCallback((target: FlowerType | 'all') => {
    engineRef.current?.withdrawFlowers(target);
  }, []);

  const handleHoldBouquet = useCallback((type: FlowerType) => {
    engineRef.current?.holdBouquet(type);
  }, []);

  const handlePauseToggle = useCallback(() => {
    if (crateOpenRef.current) {
      handleCloseCrate();
      return;
    }
    if (commandsOpenRef.current) {
      commandsOpenRef.current = false;
      setCommandsOpen(false);
      return;
    }
    const current = modeRef.current;
    if (current === 'PLAYING') {
      applyMode('PAUSED');
    } else if (current === 'PAUSED') {
      applyMode('PLAYING');
    }
  }, [applyMode, handleCloseCrate]);

  const handleReset = useCallback(() => {
    engineRef.current?.unlockAudio();
    engineRef.current?.resetPlayer();
    if (modeRef.current === 'PAUSED') {
      applyMode('PLAYING');
    }
  }, [applyMode]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = engineRef.current?.toggleMute();
    if (typeof nextMuted === 'boolean') {
      setMuted(nextMuted);
    }
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.resetPlayer();
    applyMode('TITLE_MENU');
  }, [applyMode]);

  const handleMoveVector = useCallback((x: number, y: number) => {
    engineRef.current?.input.setTouchMoveVector(x, y);
  }, []);

  const handleSprintChange = useCallback((active: boolean) => {
    engineRef.current?.input.setTouchSprint(active);
  }, []);

  const handleJumpChange = useCallback((active: boolean) => {
    engineRef.current?.input.setTouchJump(active);
  }, []);

  const handleFirstInteract = useCallback(() => {
    engineRef.current?.unlockAudio();
  }, []);

  const callbacks = useMemo(
    () => ({
      onTelemetry: (snapshot: TelemetrySnapshot) => setTelemetry(snapshot),
      onModeRequest: (action: 'start' | 'pause-toggle') => {
        if (action === 'start') {
          handleStart();
        } else {
          handlePauseToggle();
        }
      },
      onMuteChange: (nextMuted: boolean) => setMuted(nextMuted),
      onCharacterChange: (nextId: CharacterId) => {
        characterIdRef.current = nextId;
        setCharacterId(nextId);
      },
      onCommandsToggle: () => {
        setCommandsOpen((prev) => !prev);
      },
      onGardenChange: (snapshot: GardenSnapshot) => setGarden(snapshot),
      onFlowerChange: (snapshot: FlowerSnapshot) => setFlowers(snapshot),
      onCrateOpenRequest: () => handleOpenCrate(),
    }),
    [handleStart, handlePauseToggle, handleOpenCrate],
  );

  const activeName = CHARACTER_MAP[characterId].name;
  const activeActionMeta = telemetry.activeAction
    ? CHARACTER_ACTION_MAP[telemetry.activeAction]
    : null;
  const isSittingChair =
    telemetry.chairState === 'sitting_left' || telemetry.chairState === 'sitting_right';
  const stateLabel =
    telemetry.swingState === 'swinging'
      ? 'Balançando'
      : isSittingChair
        ? 'Tomando chá'
        : telemetry.fishingPhase === 'bite'
          ? 'Peixe fisgou!'
          : telemetry.fishingPhase === 'caught'
            ? 'Peixe fisgado!'
            : telemetry.fishingPhase === 'waiting' || telemetry.fishingPhase === 'casting'
              ? 'Pescando'
              : activeActionMeta
                ? activeActionMeta.label
                : ANIM_STATE_LABELS[telemetry.animState];
  const facingMeta = FACING_LABELS[telemetry.facing];
  const fmt = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#2E7293]">
      {/* Canvas isolado a 60fps */}
      <GameCanvas callbacks={callbacks} onEngineReady={handleEngineReady} />

      {/* Cabeçalho compacto com nome de Marcos/Clara, estado atual e acesso aos comandos */}
      {mode !== 'TITLE_MENU' && (
        <header className="safe-area-hud pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[#1E293B]/12 bg-[#F8FAFC]/88 px-3.5 py-2 shadow-sm backdrop-blur-md">
            <div className="flex flex-col leading-tight">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold text-[#0F172A] sm:text-lg">
                  {activeName}
                </h1>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                    activeActionMeta
                      ? 'bg-[#E07A5F] text-white'
                      : 'bg-[#1E293B]/8 text-[#334155]'
                  }`}
                >
                  {stateLabel}
                </span>
                {activeActionMeta && !telemetry.isSwimming && (
                  <button
                    type="button"
                    onClick={handleClearAction}
                    aria-label="Parar ação"
                    title="Parar ação"
                    className="flex h-6 cursor-pointer items-center gap-1 rounded-md bg-[#1E293B] px-2 text-[10px] font-semibold text-white transition-colors hover:bg-[#334155]"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                    Parar
                  </button>
                )}
              </div>
              <div className="font-mono-tabular mt-0.5 hidden items-center gap-x-1.5 text-[10px] text-[#475569] sm:flex">
                <span>X {fmt(telemetry.xMeters)}</span>
                <span aria-hidden="true">·</span>
                <span>Y {fmt(telemetry.yMeters)}</span>
                <span aria-hidden="true">·</span>
                <span aria-label={`Olhando para ${facingMeta.name}`}>{facingMeta.arrow}</span>
                <span aria-hidden="true">·</span>
                <span>{telemetry.speed} px/s</span>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-[#1E293B]/12 bg-[#F8FAFC]/88 p-1 shadow-sm backdrop-blur-md">
            <button
              type="button"
              onClick={() => setCommandsOpen((prev) => !prev)}
              aria-label="Ver comandos"
              aria-expanded={commandsOpen}
              title="Ver comandos (H)"
              className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E07A5F] ${
                commandsOpen
                  ? 'bg-[#E07A5F] text-white'
                  : 'bg-[#1E293B] text-[#F8FAFC] hover:bg-[#334155]'
              }`}
            >
              <Gamepad2 className="h-[16px] w-[16px]" />
              <span>Comandos</span>
            </button>

            <button
              type="button"
              onClick={handleWhistle}
              aria-label={
                telemetry.dogState === 'sleeping' || telemetry.dogState === 'returning'
                  ? 'Assoviar para chamar o cachorrinho'
                  : 'Assoviar para mandar o cachorrinho à casinha'
              }
              title={
                telemetry.dogState === 'sleeping' || telemetry.dogState === 'returning'
                  ? 'Chamar cachorrinho (V)'
                  : 'Voltar para a casinha (V)'
              }
              className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E07A5F] ${
                telemetry.dogState === 'sleeping' || telemetry.dogState === 'returning'
                  ? 'bg-[#E07A5F]/15 text-[#9A3412] hover:bg-[#E07A5F]/25'
                  : 'text-[#1E293B] hover:bg-[#1E293B]/10'
              }`}
            >
              <Dog className="h-[16px] w-[16px]" />
              <span className="hidden md:inline">Assoviar</span>
            </button>

            <button
              type="button"
              onClick={handleCycleCharacter}
              aria-label="Alternar personagem"
              title="Alternar personagem (C)"
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[#1E293B] transition-colors duration-150 hover:bg-[#1E293B]/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E07A5F]"
            >
              <Users className="h-[16px] w-[16px]" />
              <span className="hidden md:inline">Trocar</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              aria-label={`Voltar ${activeName} ao início`}
              title="Reiniciar posição (R)"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#334155] transition-colors duration-150 hover:bg-[#1E293B]/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E07A5F]"
            >
              <RotateCcw className="h-[17px] w-[17px]" />
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Ativar som' : 'Silenciar som'}
              title={muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#334155] transition-colors duration-150 hover:bg-[#1E293B]/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E07A5F]"
            >
              {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
            </button>

            <button
              type="button"
              onClick={handlePauseToggle}
              aria-label="Pausar"
              title="Pausar (Esc)"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#334155] transition-colors duration-150 hover:bg-[#1E293B]/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E07A5F]"
            >
              <Pause className="h-[17px] w-[17px]" />
            </button>
          </div>
        </header>
      )}

      {/* Tela inicial limpa */}
      {mode === 'TITLE_MENU' && (
        <TitleOverlay
          activeCharacterId={characterId}
          onSelectCharacter={handleSelectCharacter}
          onStart={handleStart}
        />
      )}

      {/* Botão compacto de interação com o balanço (desktop e celular) */}
      {mode === 'PLAYING' && !commandsOpen && telemetry.swingState !== 'idle' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center sm:bottom-8">
          <button
            type="button"
            onClick={handleToggleSwing}
            className={`pointer-events-auto flex cursor-pointer items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-lg backdrop-blur-md transition-transform active:scale-95 ${
              telemetry.swingState === 'swinging'
                ? 'border-[#1E293B]/20 bg-[#1E293B]/92 text-white hover:bg-[#334155]'
                : 'border-[#E07A5F]/40 bg-[#F8FAFC]/95 text-[#0F172A] hover:bg-white'
            }`}
          >
            <span
              className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-xs font-bold ${
                telemetry.swingState === 'swinging'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#E07A5F] text-white'
              }`}
            >
              B
            </span>
            <span>{telemetry.swingState === 'swinging' ? 'Descer do balanço' : 'Balançar'}</span>
          </button>
        </div>
      )}

      {/* Botão compacto de interação com as cadeiras da mesa de café da manhã */}
      {mode === 'PLAYING' &&
        !commandsOpen &&
        !crateOpen &&
        telemetry.swingState === 'idle' &&
        telemetry.chairState !== 'idle' && (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center sm:bottom-8">
            <button
              type="button"
              onClick={handleToggleChair}
              className={`pointer-events-auto flex cursor-pointer items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-lg backdrop-blur-md transition-transform active:scale-95 ${
                isSittingChair
                  ? 'border-[#1E293B]/20 bg-[#1E293B]/92 text-white hover:bg-[#334155]'
                  : 'border-[#B45309]/40 bg-[#FFFBEB]/95 text-[#451A03] hover:bg-white'
              }`}
            >
              <span
                className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-xs font-bold ${
                  isSittingChair ? 'bg-white/20 text-white' : 'bg-[#B45309] text-white'
                }`}
              >
                B
              </span>
              <Coffee className="h-4 w-4" />
              <span>{isSittingChair ? 'Levantar da cadeira' : 'Sentar e tomar chá'}</span>
            </button>
          </div>
        )}

      {/* Botão contextual de pescaria na beira do mar ou do cais */}
      {mode === 'PLAYING' &&
        !commandsOpen &&
        !crateOpen &&
        telemetry.swingState === 'idle' &&
        (telemetry.canFish || telemetry.fishingPhase !== 'idle') && (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center sm:bottom-8">
            <button
              type="button"
              disabled={telemetry.fishingPhase === 'caught'}
              onClick={() => {
                engineRef.current?.unlockAudio();
                handleTriggerAction('fishing');
              }}
              className={`pointer-events-auto flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold shadow-lg backdrop-blur-md transition-all active:scale-95 ${
                telemetry.fishingPhase === 'bite'
                  ? 'animate-bounce cursor-pointer border-[#b45309] bg-[#f59e0b] text-[#1c1917] shadow-[0_0_24px_rgba(245,158,11,0.55)] hover:bg-[#fbbf24]'
                  : telemetry.fishingPhase === 'caught'
                    ? 'cursor-default border-[#0284c7]/50 bg-[#e0f2fe]/95 text-[#075985]'
                    : telemetry.fishingPhase === 'waiting' || telemetry.fishingPhase === 'casting'
                      ? 'cursor-pointer border-[#1E293B]/20 bg-[#1E293B]/92 text-white hover:bg-[#334155]'
                      : 'cursor-pointer border-[#0284c7]/40 bg-[#F8FAFC]/95 text-[#0F172A] hover:bg-white'
              }`}
            >
              {telemetry.fishingPhase !== 'caught' && (
                <span
                  className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-xs font-bold ${
                    telemetry.fishingPhase === 'bite'
                      ? 'bg-[#1c1917] text-[#fbbf24]'
                      : telemetry.fishingPhase === 'waiting' || telemetry.fishingPhase === 'casting'
                        ? 'bg-white/20 text-white'
                        : 'bg-[#0284c7] text-white'
                  }`}
                >
                  3
                </span>
              )}
              <Fish className="h-4 w-4" />
              <span>
                {telemetry.fishingPhase === 'bite'
                  ? 'Fisgar peixe!'
                  : telemetry.fishingPhase === 'caught'
                    ? 'Peixe fisgado!'
                    : telemetry.fishingPhase === 'waiting' || telemetry.fishingPhase === 'casting'
                      ? 'Recolher isca'
                      : 'Pescar'}
              </span>
            </button>
          </div>
        )}

      {/* HUD contextual da horta compacta (aparece apenas perto da horta ou da caixa) */}
      {mode === 'PLAYING' && !commandsOpen && !crateOpen && telemetry.swingState === 'idle' && (
        <GardenHud
          garden={garden}
          flowerBagTotal={flowers.bagTotal + (flowers.heldBouquet ? 1 : 0)}
          flowerCrateTotal={flowers.crateTotal}
          onSelectSeed={handleSelectSeed}
          onPlant={handleGardenPlant}
          onWater={handleGardenWater}
          onHarvest={handleGardenHarvest}
          onRemove={handleGardenRemove}
          onOpenCrate={handleOpenCrate}
        />
      )}

      {/* HUD contextual de flores (buquê na mão, colher do arbusto, colocar na mesa ou piquenique) */}
      {mode === 'PLAYING' && !commandsOpen && !crateOpen && (
        <FlowerHud
          flowers={flowers}
          hideBottomPrompt={
            telemetry.swingState !== 'idle' ||
            telemetry.chairState !== 'idle' ||
            telemetry.fishingPhase !== 'idle' ||
            garden.nearGarden ||
            garden.nearCrate
          }
          onPickBush={handlePickBush}
          onInteractSpot={handleInteractSpot}
          onStowHeld={handleStowHeldBouquet}
        />
      )}

      {/* Display touch com joystick 360° + Correr + Pular */}
      <TouchControls
        visible={mode === 'PLAYING' && !commandsOpen && !crateOpen}
        onMoveVectorChange={handleMoveVector}
        onSprintChange={handleSprintChange}
        onJumpChange={handleJumpChange}
        onFirstInteract={handleFirstInteract}
      />

      {/* Inventário bonito da Caixa de Hortaliças e Buquês */}
      {mode === 'PLAYING' && crateOpen && (
        <CrateInventoryModal
          garden={garden}
          flowers={flowers}
          onDeposit={handleDeposit}
          onWithdraw={handleWithdraw}
          onDepositFlowers={handleDepositFlowers}
          onWithdrawFlowers={handleWithdrawFlowers}
          onHoldBouquet={handleHoldBouquet}
          onClose={handleCloseCrate}
        />
      )}

      {/* Painel completo de comandos e sprites extras */}
      {mode === 'PLAYING' && commandsOpen && (
        <CommandsPanel
          characterName={activeName}
          activeAction={telemetry.activeAction}
          isSwimming={telemetry.isSwimming}
          canFish={telemetry.canFish}
          fishingPhase={telemetry.fishingPhase}
          onTriggerAction={handleTriggerAction}
          onClearAction={handleClearAction}
          onClose={() => setCommandsOpen(false)}
        />
      )}

      {/* Pausa */}
      {mode === 'PAUSED' && (
        <PauseModal
          onResume={handlePauseToggle}
          onReset={handleReset}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
