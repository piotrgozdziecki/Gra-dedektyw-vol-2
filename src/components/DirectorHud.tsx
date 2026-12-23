'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Flame,
  Layers,
  LogOut,
  Search,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { DirectorCue } from '@/src/lib/action-director';
import type { NoirStageMeta } from '@/src/lib/game-stages';
import type { SoloTabId } from './SoloCaseChrome';

const HUD_EASE = [0.16, 1, 0.3, 1] as const;

const ACT_ROMAN: Record<SoloTabId, 'I' | 'II' | 'III' | 'IV'> = {
  akta: 'I',
  podejrzani: 'II',
  notatka: 'III',
  werdykt: 'IV',
};

const ACT_SHORT: Record<SoloTabId, string> = {
  akta: 'Oględziny',
  podejrzani: 'Świadkowie',
  notatka: 'Analiza',
  werdykt: 'Werdykt',
};

interface DirectorTopBarProps {
  title: string;
  settingLabel: string;
  fallbackUsed?: boolean;
  tab: SoloTabId;
  stages: NoirStageMeta[];
  tension: number;
  round: number;
  maxRounds: number;
  roundMinutes: number;
  roundSecondsLeft: number;
  lupyLeft: number;
  roomSearchFoundCount?: number;
  onOpenRoomSearch?: () => void;
  onSelectTab: (id: SoloTabId) => void;
  onExit: () => void;
}

export function DirectorTopBar({
  title,
  settingLabel,
  fallbackUsed,
  tab,
  stages,
  tension,
  round,
  maxRounds,
  roundMinutes,
  roundSecondsLeft,
  lupyLeft,
  roomSearchFoundCount = 0,
  onOpenRoomSearch,
  onSelectTab,
  onExit,
}: DirectorTopBarProps) {
  const timerText = `${Math.floor(roundSecondsLeft / 60)}:${String(roundSecondsLeft % 60).padStart(2, '0')}`;
  const isCriticalTension = tension >= 75;
  const isAmberTension = tension >= 48 && tension < 75;
  const isLowTime = roundMinutes > 0 && roundSecondsLeft <= 30;

  return (
    <header className="rounded-xl border border-zinc-800/90 bg-[#0a0a0f]/94 shadow-[0_14px_38px_rgba(0,0,0,0.58)]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        {/* Case identity */}
        <div className="min-w-0 flex-1 basis-[170px] sm:max-w-[260px]">
          <div className="flex min-w-0 items-center gap-1.5 font-mono-dossier text-[9px] uppercase tracking-[0.18em] text-[var(--accent)]">
            <span className="truncate">{settingLabel}</span>
            {fallbackUsed && (
              <span className="shrink-0 rounded border border-zinc-600/80 bg-zinc-900 px-1.5 py-[1px] text-[8px] font-bold tracking-[0.14em] text-zinc-300">
                OFFLINE
              </span>
            )}
          </div>
          <h1 className="truncate font-display text-base font-bold uppercase tracking-wide text-zinc-100 sm:text-lg">
            {title}
          </h1>
        </div>

        {/* 4-Act Roman Stepper */}
        <nav
          role="tablist"
          aria-label="Akty śledztwa"
          className="order-3 flex w-full items-center gap-1 border-t border-zinc-800/80 pt-2 lg:order-2 lg:w-auto lg:border-t-0 lg:pt-0"
        >
          {stages.map((stage, idx) => {
            const active = tab === stage.id;
            const roman = ACT_ROMAN[stage.id];
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={`Akt ${roman}: ${stage.label} (klawisz ${idx + 1})`}
                onClick={() => onSelectTab(stage.id)}
                className={`relative flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 font-mono-dossier text-[10px] font-bold uppercase tracking-wider transition lg:flex-none lg:px-2.5 ${
                  active
                    ? 'border-[var(--accent)] text-[var(--accent-ink)]'
                    : stage.done
                      ? 'border-emerald-700/55 bg-emerald-950/20 text-emerald-200 hover:border-emerald-500/80'
                      : 'border-zinc-800 bg-zinc-950/90 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="director-act-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="pointer-events-none absolute inset-0 rounded-[7px] bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  <span>{roman}</span>
                  <span className="hidden sm:inline">{ACT_SHORT[stage.id]}</span>
                  {stage.done && (
                    <Check
                      className={`h-3 w-3 shrink-0 ${active ? 'text-[var(--accent-ink)]' : 'text-emerald-400'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`hidden text-[9px] lg:inline ${
                      active ? 'text-[var(--accent-ink)]/70' : 'text-zinc-600'
                    }`}
                    aria-hidden="true"
                  >
                    {idx + 1}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Compact Telemetry + Menu */}
        <div className="order-2 flex shrink-0 items-center gap-1.5 font-mono-dossier text-[11px] font-bold tabular-nums lg:order-3">
          <span
            title={`Napięcie w pokoju: ${Math.round(tension)}% (Runda ${round}/${maxRounds})`}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
              isCriticalTension
                ? 'border-red-600/85 bg-red-950/70 text-red-200 tension-pulse'
                : isAmberTension
                  ? 'border-[var(--accent)]/65 bg-amber-950/40 text-[var(--accent)]'
                  : 'border-zinc-800 bg-zinc-950/90 text-zinc-300'
            }`}
          >
            <span className="text-[9px] font-normal uppercase opacity-75">Nap.</span>
            <span>{Math.round(tension)}%</span>
          </span>

          {roundMinutes > 0 && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
                isLowTime
                  ? 'border-red-600 bg-red-950/80 text-red-200 tension-pulse'
                  : 'border-zinc-800 bg-zinc-950/90 text-zinc-200'
              }`}
            >
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{timerText}</span>
            </span>
          )}

          <span
            title={`Dostępne lupy: ${lupyLeft}`}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/55 bg-zinc-950/90 px-2 py-1 text-[var(--accent)]"
          >
            <Search className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{lupyLeft > 3 ? lupyLeft : `${lupyLeft}/3`}</span>
          </span>

          {onOpenRoomSearch && (
            <button
              type="button"
              data-testid="open-room-search"
              onClick={onOpenRoomSearch}
              title={`Przeszukaj Pokój 3D (${roomSearchFoundCount}/4 tropów)`}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-amber-500/55 bg-amber-950/35 px-2 text-[10px] uppercase tracking-wider text-amber-200 transition hover:border-[var(--accent)] hover:bg-amber-950/60 hover:text-white"
            >
              <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">Pokój 3D</span>
              <span className="text-[9px] text-[var(--accent)]">{roomSearchFoundCount}/4</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            title="Powrót do menu głównego (Esc)"
            aria-label="Powrót do menu głównego"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/90 px-2.5 text-[10px] uppercase tracking-wider text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-100"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </div>

      {/* Subtle top tension hairline */}
      <div className="h-[2px] w-full overflow-hidden rounded-b-xl bg-zinc-900">
        <div
          className={`h-full transition-[width,background-color] duration-500 ${
            isCriticalTension
              ? 'bg-red-500'
              : isAmberTension
                ? 'bg-[var(--accent)]'
                : 'bg-zinc-500'
          }`}
          style={{ width: `${Math.max(4, Math.min(100, Math.round(tension)))}%` }}
        />
      </div>
    </header>
  );
}

interface DirectorBeatStripProps {
  cue: DirectorCue;
  narration: string;
  autoplayBlocked: boolean;
  round: number;
  maxRounds: number;
  lastEventOutcome?: string;
  hotSeatLeft: number;
  hotSeatQuestion?: string;
  onReplayNarration: () => void;
  onPrimaryAction: () => void;
}

export function DirectorBeatStrip({
  cue,
  narration,
  autoplayBlocked,
  round,
  maxRounds,
  lastEventOutcome,
  hotSeatLeft,
  hotSeatQuestion,
  onReplayNarration,
  onPrimaryAction,
}: DirectorBeatStripProps) {
  const [expanded, setExpanded] = useState(false);

  const toneBorder =
    cue.pressureTone === 'crimson'
      ? 'border-l-red-500'
      : cue.pressureTone === 'amber'
        ? 'border-l-[var(--accent)]'
        : 'border-l-zinc-500';

  const toneText =
    cue.pressureTone === 'crimson'
      ? 'text-red-300'
      : cue.pressureTone === 'amber'
        ? 'text-[var(--accent)]'
        : 'text-zinc-300';

  return (
    <section
      aria-label="Reżyseria akcji"
      className={`rounded-xl border border-zinc-800/85 border-l-2 bg-[#0c0c12]/90 px-3.5 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:px-4 ${toneBorder}`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-dossier text-[10px] uppercase tracking-[0.16em]">
            <span className={`font-bold ${toneText}`}>
              Akt {cue.actRoman} · {cue.moodLabel}
            </span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="text-zinc-400 tabular-nums">
              Runda {round}/{maxRounds}
            </span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 text-zinc-400 tabular-nums">
              Impet {cue.momentumPct}%
              <span className="inline-block h-1 w-12 overflow-hidden rounded-full bg-zinc-800">
                <span
                  className={`block h-full transition-[width] duration-500 ${
                    cue.pressureTone === 'crimson'
                      ? 'bg-red-500'
                      : cue.pressureTone === 'amber'
                        ? 'bg-[var(--accent)]'
                        : 'bg-zinc-400'
                  }`}
                  style={{ width: `${cue.momentumPct}%` }}
                />
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-zinc-100 sm:text-base">
              {cue.headline}
            </h2>
            <p className="text-xs text-zinc-400">{cue.directive}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onReplayNarration}
            title={autoplayBlocked ? 'Odtwórz narrację lektora' : 'Powtórz narrację'}
            aria-label="Odtwórz narrację lektora"
            className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border px-2 font-mono-dossier text-[10px] transition ${
              autoplayBlocked
                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {autoplayBlocked && <span className="ml-1 hidden sm:inline">Głos</span>}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-100"
          >
            <span>Stenogram</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onPrimaryAction}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 font-display text-xs font-bold uppercase tracking-wider transition hover:brightness-110 ${
              cue.primaryActionTarget === 'event' || cue.primaryActionTarget === 'verdict_submit'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border border-[var(--accent)]/75 bg-[var(--accent)]/14 text-[var(--accent)] hover:bg-[var(--accent)]/24'
            }`}
          >
            <span>{cue.primaryActionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable full narration + last outcome */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: HUD_EASE }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 border-t border-zinc-800/80 pt-2.5 text-sm leading-relaxed text-zinc-200">
              <p className="font-serif italic text-zinc-200/95">„{narration}”</p>
              {lastEventOutcome && (
                <p className="mt-2 font-mono-dossier text-[11px] text-zinc-400">
                  Ostatni incydent: <span className="text-zinc-200">{lastEventOutcome}</span>
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Hot Seat Spotlight */}
      {hotSeatLeft > 0 && hotSeatQuestion && (
        <div className="mt-2.5 flex items-start gap-2.5 rounded-lg border border-[var(--accent)]/70 bg-amber-950/25 px-3 py-2">
          <Flame className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <div className="min-w-0">
            <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Gorące krzesło · {hotSeatLeft}s
            </span>
            <p className="text-sm font-medium text-zinc-100">{hotSeatQuestion}</p>
          </div>
        </div>
      )}
    </section>
  );
}

interface DirectorActionDockProps {
  busy: boolean;
  twistCount: number;
  maxRounds: number;
  hasPendingEvent: boolean;
  pendingEventTitle?: string;
  showHotSeat: boolean;
  hotSeatLeft: number;
  remainingAces: number;
  totalAces: number;
  cardsOpen: boolean;
  aceFeedback?: string;
  aceTone?: 'hit' | 'backfire' | 'safe' | null;
  onTriggerTwist: () => void;
  onOpenEvent: () => void;
  onTriggerHotSeat: () => void;
  onToggleCards: () => void;
}

export function DirectorActionDock({
  busy,
  twistCount,
  maxRounds,
  hasPendingEvent,
  pendingEventTitle,
  showHotSeat,
  hotSeatLeft,
  remainingAces,
  totalAces,
  cardsOpen,
  aceFeedback,
  aceTone,
  onTriggerTwist,
  onOpenEvent,
  onTriggerHotSeat,
  onToggleCards,
}: DirectorActionDockProps) {
  const feedbackBorder =
    aceTone === 'hit'
      ? 'border-emerald-600/70 bg-emerald-950/40 text-emerald-100'
      : aceTone === 'backfire'
        ? 'border-red-600/75 bg-red-950/45 text-red-100'
        : 'border-[var(--accent)]/60 bg-zinc-950 text-zinc-100';

  return (
    <div className="space-y-2">
      {!cardsOpen && aceFeedback && (
        <div
          role="status"
          className={`rounded-lg border px-3 py-2 text-xs leading-snug ${feedbackBorder}`}
        >
          {aceFeedback}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-[#0a0a0f]/94 px-3 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.62)]">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={busy || (!hasPendingEvent && twistCount >= maxRounds)}
            onClick={hasPendingEvent ? onOpenEvent : onTriggerTwist}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider transition disabled:opacity-45 ${
              hasPendingEvent
                ? 'border-[var(--accent)] bg-amber-950/45 text-[var(--accent)] hover:bg-amber-950/70'
                : 'border-red-700/70 bg-red-950/35 text-red-300 hover:bg-red-950/65'
            }`}
          >
            {hasPendingEvent ? (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[165px] truncate sm:max-w-[260px]">{pendingEventTitle || 'Zdarzenie'}</span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Zwrot ({twistCount}/{maxRounds})</span>
                <span className="hidden text-[9px] text-red-300/70 lg:inline">[T]</span>
              </>
            )}
          </button>

          {showHotSeat && (
            <button
              type="button"
              onClick={onTriggerHotSeat}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-900 px-3 font-mono-dossier text-[11px] text-[var(--accent)] transition hover:border-[var(--accent)]"
            >
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{hotSeatLeft > 0 ? `${hotSeatLeft}s` : 'Krzesło'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCards}
            aria-expanded={cardsOpen}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider transition ${
              cardsOpen
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-zinc-700 bg-zinc-950 text-zinc-100 hover:border-[var(--accent)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Asy i blefy</span>
            <span className="tabular-nums opacity-80">
              {remainingAces}/{totalAces}
            </span>
          </button>
        </div>

        <span className="hidden font-mono-dossier text-[10px] tracking-wider text-zinc-500 lg:inline">
          1–4 Akty · T Zwrot · K Karty · Esc Menu
        </span>
      </div>
    </div>
  );
}
