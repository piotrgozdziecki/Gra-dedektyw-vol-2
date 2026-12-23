'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { ArrowRight, Brain, Clock, FileText, FlaskConical, FolderSearch, Gavel, Network, PhoneCall, Sparkles, Users } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { subscribeNoirPropClick, triggerNoirPulse } from '@/src/engine/noir-engine-bus';
import {
  computeTwistEscalationCue,
  toggleLeadMark,
  type LeadReliability,
} from '@/src/lib/red-herrings';
import {
  computeDirectorCue,
  getPulseForAction,
  tabForShortcutKey,
} from '@/src/lib/action-director';
import { normalizePinnedIds, pinEvidenceAt, unpinEvidence } from '@/src/lib/evidence-board';
import {
  computeNoirStages,
  type InterrogationEval,
} from '@/src/lib/game-stages';
import { generateCaseEvent, getCaseEventRevealIds } from '@/src/lib/case-events';
import { useSoloActions } from '@/src/lib/use-solo-actions';
import { useSoloTimers } from '@/src/lib/use-solo-timers';
import {
  SoloErrorBanner,
  type SoloTabId,
} from './SoloCaseChrome';
import {
  DirectorActionDock,
  DirectorBeatStrip,
  DirectorTopBar,
} from './DirectorHud';
import { SoloDossierBoard } from './SoloDossierBoard';
import { SoloNotesPanel, SoloSuspectsPanel, type SuspectMark } from './SoloNoirPanels';
import { SoloVerdictPanel } from './SoloVerdictPanel';
import { SoloRedThreadsPanel } from './SoloRedThreadsPanel';
import { InvestigatorCardFan } from './InvestigatorCardFan';
import { SoloTimelineGame } from './SoloTimelineGame';
import { SoloForensicsPanel } from './SoloForensicsPanel';
import { SoloProfilingPanel } from './SoloProfilingPanel';
import { SoloActionView } from './SoloSubModes';
import { SoloInterrogateView } from './SoloInterrogateView';
import { StingerOverlay } from './StingerOverlay';
import { NoirInterludeModal } from './NoirInterludeModal';
import { CaseEventPanel } from './CaseEventPanel';
import { SoloRoomSearchOverlay } from './SoloRoomSearchOverlay';
import {
  generateRoomClues,
  inspectRoomSpot,
  type RoomClueItem,
  type RoomHotspotId,
} from '@/src/lib/room-search';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import {
  applyInterrogationModifiers,
  getDeckForMode,
  normalizeUsedAceIds,
  type AceOutcomeEntry,
  type TacticalAceId,
} from '@/src/lib/solo-new-mechanics';
import type { FinaleResponse, InterrogationApproach, SoloActiveState } from '@/src/types/game';

interface SoloGameViewProps {
  active: SoloActiveState;
  onSceneStageChange?: (stage: NoirCameraStage) => void;
  onRoomSearchChange?: (open: boolean) => void;
  onUpdate: (next: SoloActiveState) => void;
  onFinished: (finale: FinaleResponse) => void;
  onExit: () => void;
}

export function SoloGameView({
  active,
  onSceneStageChange,
  onRoomSearchChange,
  onUpdate,
  onFinished,
  onExit,
}: SoloGameViewProps) {
  const { caseData, settings } = active;
  const [tab, setTab] = useState<SoloTabId>('akta');
  const [analysisTab, setAnalysisTab] = useState<'lab' | 'threads' | 'timeline' | 'profiling' | 'notes'>('lab');
  const [leadMarks, setLeadMarks] = useState<Record<string, LeadReliability>>({});
  const [aceFeedback, setAceFeedback] = useState('');
  const [aceTone, setAceTone] = useState<'hit' | 'backfire' | 'safe' | null>(null);
  const [aceBusy, setAceBusy] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(false);
  const [roomSearchOpen, setRoomSearchOpen] = useState(false);
  const [activeRoomFinding, setActiveRoomFinding] = useState<RoomClueItem | null>(null);
  const roomClues = useMemo(() => generateRoomClues(caseData), [caseData]);
  const inspectedRoomSpots = useMemo(
    () => (active.inspectedRoomSpots ?? []) as RoomHotspotId[],
    [active.inspectedRoomSpots]
  );

  useEffect(() => {
    onRoomSearchChange?.(roomSearchOpen);
    return () => onRoomSearchChange?.(false);
  }, [roomSearchOpen, onRoomSearchChange]);

  const hasPendingEvent = Boolean(active.activeEvent);
  useEffect(() => {
    if (!onSceneStageChange) return;
    if (settings.mode === 'solo_interrogate' || tab === 'podejrzani') {
      onSceneStageChange('solo_podejrzani');
    } else if (hasPendingEvent && settings.mode === 'solo_noir') {
      onSceneStageChange('court');
    } else if (tab === 'werdykt') {
      onSceneStageChange('solo_werdykt');
    } else {
      onSceneStageChange('solo_akta');
    }
  }, [tab, settings.mode, hasPendingEvent, onSceneStageChange]);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [dismissedTwistCount, setDismissedTwistCount] = useState(active.twistHistory.length);
  const [culpritId, setCulpritId] = useState('');
  const [motive, setMotive] = useState('');
  const [method, setMethod] = useState('');
  const [askNpcId, setAskNpcId] = useState(caseData.suspects[0]?.id ?? '');
  const [askText, setAskText] = useState('');
  const [askApproach, setAskApproach] = useState<InterrogationApproach>('calm');
  const [confrontEvId, setConfrontEvId] = useState(caseData.evidence.find((item) => item.isRevealed)?.id ?? '');
  const [suspectMarks, setSuspectMarks] = useState<Record<string, SuspectMark>>({});

  // Wyłap kłamstwo (solo_interrogate) interactive round feedback + 50/50 hint
  const [pendingInterroEval, setPendingInterroEval] = useState<InterrogationEval | null>(null);
  const [interroHintUsed, setInterroHintUsed] = useState(false);
  const [interroEliminatedMap, setInterroEliminatedMap] = useState<Record<number, number>>({});
  const [interroChecking, setInterroChecking] = useState(false);
  const [interroScore, setInterroScore] = useState(0);

  const handleSetSuspectMark = (npcId: string, mark: SuspectMark) => {
    setSuspectMarks((prev) => ({
      ...prev,
      [npcId]: prev[npcId] === mark ? 'none' : mark,
    }));
  };

  const tension = active.tension ?? settings.intensity * 8;
  const isInterroTimerFrozen =
    settings.mode === 'solo_interrogate' &&
    active.interroFrozenRound === active.interrogationIndex;
  const {
    autoplayBlocked,
    setAutoplayBlocked,
    interroTimer,
    extendInterroTimer,
    hotSeatLeft,
    setHotSeatLeft,
    roundSecondsLeft,
  } = useSoloTimers(active, tension, {
    pauseTimers: eventModalOpen || Boolean(pendingInterroEval) || interroChecking,
    freezeInterroTimer: isInterroTimerFrozen,
    onInterroExpired: () => {
      if (pendingInterroEval || interroChecking) return;
      void verifyInterrogationChoice(-1, 0);
    },
  });

  const {
    busy,
    portraitBusyId,
    portraitError,
    setPortraitError,
    errorMsg,
    setErrorMsg,
    stinger,
    setStinger,
    shaking,
    confrontNote,
    confrontTone,
    submitFinale,
    triggerTwist,
    confrontNpc,
    scanNpc,
    askDynamicNpc,
    upgradeSuspectPortrait,
    upgradeAllPortraits,
  } = useSoloActions({
    active,
    culpritId,
    motive,
    method,
    askNpcId,
    confrontEvId,
    askText,
    askApproach,
    onUpdate,
    onFinished,
    setAskText,
    setAutoplayBlocked,
    setHotSeatLeft,
  });

  const errorAlert = <SoloErrorBanner errorMsg={errorMsg} onDismiss={() => setErrorMsg('')} />;

  const activeRef = useRef(active);
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    activeRef.current = active;
    onUpdateRef.current = onUpdate;
  }, [active, onUpdate]);

  useEffect(() => {
    if (settings.mode !== 'solo_noir') return;
    return subscribeNoirPropClick((prop) => {
      if (roomSearchOpen) {
        const current = activeRef.current;
        const currentSpots = (current.inspectedRoomSpots ?? []) as RoomHotspotId[];
        const outcome = inspectRoomSpot(prop, currentSpots, roomClues);
        if (outcome.clue) {
          setActiveRoomFinding(outcome.clue);
        }
        if (outcome.newlyFound && outcome.clue) {
          audioEngine.playSfx(
            outcome.shouldUnlockExtraClue ? 'stampSlam' : 'coinClink',
            settings.sfxEnabled
          );
          audioEngine.vibrate(25);
          triggerNoirPulse({ trauma: 0.08, flashStrength: 0.45, focusBoost: 0.7 });
          if (outcome.shouldUnlockExtraClue) {
            setStinger({
              label: 'DODATKOWA LUPA!',
              sub: 'Znaleziono 3 tropy w pokoju 3D (+1 lupa)',
            });
            setTimeout(() => setStinger(null), 1500);
          }
          onUpdateRef.current({
            ...current,
            inspectedRoomSpots: outcome.nextInspected,
            lupyLeft: outcome.shouldUnlockExtraClue ? Math.min(6, current.lupyLeft + 1) : current.lupyLeft,
            confrontBonus: (current.confrontBonus ?? 0) + outcome.bonusPoints,
            actionLog: [
              `[Pokój 3D] ${outcome.clue.spotTitle}: ${outcome.clue.finding} (+${outcome.bonusPoints} pkt)`,
              ...current.actionLog,
            ].slice(0, 12),
          });
        } else {
          audioEngine.playSfx('click', settings.sfxEnabled);
        }
        return;
      }

      if (prop === 'lamp') {
        audioEngine.playSfx('lampClick', settings.sfxEnabled);
        triggerNoirPulse({ trauma: 0.08, flashStrength: 0.45, focusBoost: 0.8 });
      } else if (prop === 'board') {
        audioEngine.playSfx('threadPull', settings.sfxEnabled);
        setTab('notatka');
        setAnalysisTab('threads');
      } else if (prop === 'dossier') {
        audioEngine.playSfx('click', settings.sfxEnabled);
        setTab('akta');
      } else if (prop === 'tape') {
        audioEngine.playSfx('leakRadio', settings.sfxEnabled);
        setTab('podejrzani');
      } else if (prop === 'magnifier') {
        audioEngine.playSfx('click', settings.sfxEnabled);
        setTab('notatka');
        setAnalysisTab('lab');
      } else if (prop === 'gavel') {
        audioEngine.playSfx('gavel', settings.sfxEnabled);
        setTab('werdykt');
      } else if (prop === 'phone') {
        audioEngine.playSfx('alarm', settings.sfxEnabled);
        if (hasPendingEvent) {
          setEventModalOpen(true);
        } else {
          setTab('akta');
        }
      } else if (prop === 'clock') {
        audioEngine.playSfx('click', settings.sfxEnabled);
        setTab('notatka');
        setAnalysisTab('timeline');
      } else if (prop === 'tumbler') {
        audioEngine.playSfx('coinClink', settings.sfxEnabled);
        triggerNoirPulse({ trauma: 0.04, flashStrength: 0.25, focusBoost: 0.4 });
      }
    });
  }, [settings.mode, settings.sfxEnabled, hasPendingEvent, roomSearchOpen, roomClues, setStinger]);

  // Keyboard bindings for Solo Noir director flow (1–4 Acts, T Twist, K Cards, R Pokój 3D, Esc)
  const canTriggerTwistKey =
    settings.mode === 'solo_noir' &&
    !busy &&
    (Boolean(active.activeEvent) || active.twistHistory.length < settings.rounds);

  useEffect(() => {
    if (settings.mode !== 'solo_noir') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const nextTab = tabForShortcutKey(e.key);
      if (nextTab) {
        e.preventDefault();
        setTab(nextTab);
        return;
      }
      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        setCardsOpen((prev) => !prev);
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setEventModalOpen(false);
        setCardsOpen(false);
        setRoomSearchOpen((prev) => !prev);
        return;
      }
      if ((e.key === 't' || e.key === 'T') && canTriggerTwistKey) {
        e.preventDefault();
        if (hasPendingEvent) setEventModalOpen(true);
        else void triggerTwist(false);
        return;
      }
      if (e.key === 'Escape') {
        if (roomSearchOpen) {
          setRoomSearchOpen(false);
        } else if (eventModalOpen) {
          setEventModalOpen(false);
        } else if (cardsOpen) {
          setCardsOpen(false);
        } else {
          onExit();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.mode, canTriggerTwistKey, hasPendingEvent, roomSearchOpen, eventModalOpen, cardsOpen, triggerTwist, onExit]);

  const resolveSoloEvent = (choiceId: string) => {
    const event = active.activeEvent;
    const option = event?.options.find((candidate) => candidate.id === choiceId);
    if (!event || !option || busy) return;
    const effects = option.effects;
    const newlyRevealed = getCaseEventRevealIds(
      caseData.evidence,
      option,
      event.round,
      active.revealedEvidenceIds,
      active.burnedEvidenceIds
    );
    const revealedSet = new Set([...active.revealedEvidenceIds, ...newlyRevealed]);
    const nextEvidence = caseData.evidence.map((item) =>
      revealedSet.has(item.id) ? { ...item, isRevealed: true } : item
    );
    const clamp = (value: number) => Math.max(0, Math.min(100, value));
    audioEngine.playSfx('stampSlam', settings.sfxEnabled);
    audioEngine.vibrate(45);
    triggerNoirPulse(getPulseForAction('event'));
    setEventModalOpen(false);
    const revealedTitles = caseData.evidence
      .filter((item) => newlyRevealed.includes(item.id))
      .map((item) => item.title);
    const outcome =
      event.title +
      ': ' +
      option.consequence +
      (revealedTitles.length ? ' Odtajniono: ' + revealedTitles.join(', ') + '.' : '');
    onUpdate({
      ...active,
      caseData: { ...caseData, evidence: nextEvidence },
      activeEvent: null,
      caseEventIndex: event.round,
      caseEventLog: [outcome, ...(active.caseEventLog ?? [])].slice(0, 8),
      revealedEvidenceIds: Array.from(revealedSet),
      tension: clamp(tension + effects.tensionDelta),
      nerves: clamp(active.nerves + effects.nervesDelta),
      suspicion: clamp(active.suspicion + effects.suspicionDelta),
      actionScore: Math.max(0, active.actionScore + effects.scoreDelta),
      startedAt: active.startedAt + effects.timeDeltaSeconds * 1000,
      actionLog: [outcome, ...active.actionLog].slice(0, 12),
    });
  };

  const eventBanner = active.activeEvent ? (
    <button
      type="button"
      onClick={() => setEventModalOpen(true)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--accent)]/60 bg-amber-950/20 px-3.5 py-2.5 text-left transition hover:border-[var(--accent)] hover:bg-amber-950/35"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <div className="min-w-0">
          <div className="font-mono-dossier text-[10px] uppercase tracking-wider text-[var(--accent)]">
            Opcjonalne zdarzenie · Runda {active.activeEvent.round}
          </div>
          <div className="truncate text-sm font-semibold text-zinc-100">
            {active.activeEvent.title}
          </div>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 font-mono-dossier text-[11px] font-bold text-[var(--accent)]">
        Rozstrzygnij <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </button>
  ) : active.caseEventLog?.[0] ? (
    <CaseEventPanel lastOutcome={active.caseEventLog[0]} />
  ) : null;

  const eventModal =
    eventModalOpen && active.activeEvent ? (
      <CaseEventPanel
        event={active.activeEvent}
        onChoose={resolveSoloEvent}
        onDismiss={() => setEventModalOpen(false)}
      />
    ) : null;

  const verifyInterrogationChoice = async (idx: number, secondsLeft: number) => {
    if (busy || interroChecking || pendingInterroEval) return;
    const currentRound = caseData.interrogationRounds[active.interrogationIndex];
    if (!currentRound) return;
    setInterroChecking(true);
    try {
      const res = await fetch('/api/gm/interrogate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'check',
          gameId: active.gameId,
          solutionBlob: caseData.solutionBlob,
          round: currentRound.round,
          pickedIndex: idx,
          currentStreak: active.interrogationStreak ?? 0,
          secondsLeft,
          statementCount: currentRound.statements.length,
        }),
      });
      const payload = (await res.json()) as { evalResult?: InterrogationEval; error?: string };
      if (!res.ok || !payload.evalResult) {
        setErrorMsg(payload.error || 'Nie udało się sprawdzić odpowiedzi.');
        return;
      }
      const modded = applyInterrogationModifiers(
        payload.evalResult,
        active.interrogationStreak ?? 0,
        {
          doubleStakes: Boolean(active.interroDoubleStakes),
          shieldActive: Boolean(active.interroShieldActive),
        }
      );
      const mergedEval: InterrogationEval = {
        ...payload.evalResult,
        pointsAwarded: modded.pointsAwarded,
        nextStreak: modded.nextStreak,
        headline: modded.headline,
      };
      audioEngine.playSfx(
        mergedEval.correct ? 'stampSlam' : 'sabotageGlitch',
        settings.sfxEnabled
      );
      triggerNoirPulse(getPulseForAction(mergedEval.correct ? 'hit' : 'backfire'));
      setInterroScore((prev) => prev + mergedEval.pointsAwarded);
      setPendingInterroEval(mergedEval);
      if (modded.consumedDoubleStakes || modded.consumedShield || modded.outcome) {
        const nextOutcomes = modded.outcome
          ? [...(active.aceOutcomes ?? []), modded.outcome]
          : active.aceOutcomes ?? [];
        onUpdate({
          ...active,
          interroDoubleStakes: modded.consumedDoubleStakes ? false : active.interroDoubleStakes,
          interroShieldActive: modded.consumedShield ? false : active.interroShieldActive,
          tension: Math.max(0, Math.min(100, tension + modded.tensionDelta)),
          aceOutcomes: nextOutcomes,
        });
      }
    } catch {
      setErrorMsg('Błąd połączenia podczas sprawdzania odpowiedzi.');
    } finally {
      setInterroChecking(false);
    }
  };

  const requestInterrogationHint = async (): Promise<boolean> => {
    if (busy || interroChecking || interroHintUsed || pendingInterroEval) return false;
    const currentRound = caseData.interrogationRounds[active.interrogationIndex];
    if (!currentRound) return false;
    setInterroChecking(true);
    try {
      const res = await fetch('/api/gm/interrogate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'hint',
          gameId: active.gameId,
          solutionBlob: caseData.solutionBlob,
          round: currentRound.round,
          statementCount: currentRound.statements.length,
        }),
      });
      const payload = (await res.json()) as { eliminatedIndex?: number | null; error?: string };
      if (!res.ok || typeof payload.eliminatedIndex !== 'number') {
        setErrorMsg(payload.error || 'Nie udało się pobrać podpowiedzi 50/50.');
        return false;
      }
      setInterroEliminatedMap((prev) => ({
        ...prev,
        [active.interrogationIndex]: payload.eliminatedIndex!,
      }));
      setInterroHintUsed(true);
      return true;
    } catch {
      setErrorMsg('Błąd połączenia podczas pobierania podpowiedzi.');
      return false;
    } finally {
      setInterroChecking(false);
    }
  };

  const selectInterrogationChoice = (idx: number) => {
    void verifyInterrogationChoice(idx, interroTimer);
  };

  const advanceInterrogationRound = () => {
    if (!pendingInterroEval || busy) return;
    const nextChoices = [...active.interrogationChoices, pendingInterroEval.pickedIndex];
    const nextHits = (active.interrogationHits ?? 0) + (pendingInterroEval.correct ? 1 : 0);
    const nextStreak = pendingInterroEval.nextStreak;
    const nextMaxStreak = Math.max(active.maxStreak ?? 0, nextStreak);
    const nextIndex = active.interrogationIndex + 1;
    setPendingInterroEval(null);

    if (nextIndex >= caseData.interrogationRounds.length) {
      void submitFinale({ interrogationChoices: nextChoices });
      return;
    }

    const nextEventIndex = (active.caseEventIndex ?? 0) + 1;
    onUpdate({
      ...active,
      interrogationIndex: nextIndex,
      interrogationChoices: nextChoices,
      interrogationHits: nextHits,
      interrogationStreak: nextStreak,
      maxStreak: nextMaxStreak,
      interrogationFeedback: '',
      interroFrozenRound: active.interroFrozenRound === active.interrogationIndex ? null : active.interroFrozenRound,
      tension: Math.max(0, Math.min(100, tension + (pendingInterroEval.correct ? -4 : 10))),
      activeEvent: active.activeEvent ?? generateCaseEvent(active.gameId, nextEventIndex, 'solo', {
        caseTitle: caseData.title,
        theme: settings.theme,
        settingLabel: caseData.settingLabel,
        suspects: caseData.suspects,
        evidence: caseData.evidence,
        revealedEvidenceIds: active.revealedEvidenceIds,
        burnedEvidenceIds: active.burnedEvidenceIds,
      }),
      caseEventIndex: active.activeEvent ? (active.caseEventIndex ?? 1) : nextEventIndex,
    });
  };

  if (settings.mode === 'solo_action') {
    return (
      <div className="noir-investigation-shell mx-auto max-w-5xl space-y-3 rounded-xl px-2 py-3 sm:px-3">
        {errorAlert}
        {eventModal}
        {eventBanner}
        <SoloActionView
          interactionLocked={eventModalOpen}
          active={active}
          tension={tension}
          shaking={shaking}
          busy={busy}
          onUpdate={onUpdate}
          onSubmitFinale={(o) => void submitFinale(o)}
          onExit={onExit}
        />
      </div>
    );
  }

  const normalizedUsedAces = normalizeUsedAceIds(active.usedAces);
  const activeInterroWitness =
    caseData.suspects.length > 0
      ? caseData.suspects[active.interrogationIndex % caseData.suspects.length]
      : null;
  const currentBluffTarget =
    settings.mode === 'solo_interrogate'
      ? activeInterroWitness
      : caseData.suspects.find((s) => s.id === askNpcId) ?? caseData.suspects[0] ?? null;

  const appendOutcome = (entry: AceOutcomeEntry): AceOutcomeEntry[] => [
    ...(active.aceOutcomes ?? []),
    entry,
  ];

  const handlePlayTacticalCard = (cardId: TacticalAceId) => {
    if (normalizedUsedAces.includes(cardId) || busy || aceBusy) return;
    const isInterro = settings.mode === 'solo_interrogate';
    const markUsed: Array<'blef' | TacticalAceId> = [...normalizedUsedAces, cardId];

    if (cardId === 'zimny_pot') {
      audioEngine.playSfx('lampClick', settings.sfxEnabled);
      triggerNoirPulse(getPulseForAction('safe'));
      setStinger({ label: 'ZIMNY POT', sub: isInterro ? 'Zegar zamrożony' : '+30 s na analizę' });
      setTimeout(() => setStinger(null), 900);
      const note = isInterro
        ? 'Zimny pot: zegar bieżącej serii został zamrożony do odpowiedzi, a napięcie spadło o 12%.'
        : 'Zimny pot: napięcie spadło o 12% i zyskujesz 30 sekund spokoju na analizę tropów.';
      setAceTone('safe');
      setAceFeedback(note);
      onUpdate({
        ...active,
        usedAces: markUsed,
        tension: Math.max(0, tension - 12),
        startedAt: isInterro ? active.startedAt : active.startedAt + 30_000,
        interroFrozenRound: isInterro ? active.interrogationIndex : active.interroFrozenRound,
        aceOutcomes: appendOutcome({
          cardId: 'zimny_pot',
          title: 'Zimny pot',
          status: 'safe',
          note: isInterro ? 'Zamrożono zegar serii (-12% napięcia).' : 'Dodano +30 s spokoju (-12% napięcia).',
          pointsDelta: 0,
        }),
      });
      return;
    }

    if (cardId === 'pieczec') {
      audioEngine.playSfx('lampClick', settings.sfxEnabled);
      triggerNoirPulse(getPulseForAction('safe'));
      if (isInterro) {
        setStinger({ label: 'PIECZĘĆ', sub: 'Tarcza serii aktywna' });
        setTimeout(() => setStinger(null), 900);
        setAceTone('safe');
        setAceFeedback('Żelazna pieczęć założona: pierwsza pomyłka nie przerwie Twojej serii trafień.');
        onUpdate({
          ...active,
          usedAces: markUsed,
          interroShieldActive: true,
          tension: Math.max(0, tension - 8),
          aceOutcomes: appendOutcome({
            cardId: 'pieczec',
            title: 'Żelazna pieczęć',
            status: 'safe',
            note: 'Aktywowano tarczę chroniącą serię trafień.',
            pointsDelta: 0,
          }),
        });
        return;
      }
      const pinnedList = normalizePinnedIds(active.pinnedEvidenceIds ?? [], caseData.evidence, active.burnedEvidenceIds);
      const targetEv = pinnedList[0] ?? active.revealedEvidenceIds[0];
      setStinger({ label: 'PIECZĘĆ', sub: 'Dowód zabezpieczony' });
      setTimeout(() => setStinger(null), 900);
      setAceTone('safe');
      setAceFeedback(
        targetEv
          ? 'Żelazna pieczęć założona — dowód zabezpieczony przed spaleniem, a napięcie spada o 14%.'
          : 'Żelazna pieczęć uspokoiła salę — napięcie spada o 14%.'
      );
      onUpdate({
        ...active,
        usedAces: markUsed,
        protectedEvidenceId: targetEv ?? active.protectedEvidenceId,
        tension: Math.max(0, tension - 14),
        aceOutcomes: appendOutcome({
          cardId: 'pieczec',
          title: 'Żelazna pieczęć',
          status: 'safe',
          note: targetEv ? 'Zabezpieczono kluczowy dowód (-14% napięcia).' : 'Obniżono napięcie o 14%.',
          pointsDelta: 0,
        }),
      });
      return;
    }

    if (cardId === 'skan') {
      if (isInterro) {
        if (pendingInterroEval) {
          setAceTone('safe');
          setAceFeedback('Poczekaj na następną serię, aby odrzucić fałszywe zdanie.');
          return;
        }
        setAceBusy(true);
        void requestInterrogationHint().then((ok) => {
          setAceBusy(false);
          if (!ok) return;
          audioEngine.playSfx('leakRadio', settings.sfxEnabled);
          setStinger({ label: 'PRZECIEK', sub: 'Odrzucono fałszywe zdanie' });
          setTimeout(() => setStinger(null), 900);
          setAceTone('safe');
          setAceFeedback('Skan z centrali wykreślił jedno fałszywe zeznanie z bieżącej serii.');
          onUpdate({
            ...active,
            usedAces: markUsed,
            aceOutcomes: appendOutcome({
              cardId: 'skan',
              title: 'Skan z centrali',
              status: 'safe',
              note: 'Odrzucono jedną zmyłkę w przesłuchaniu.',
              pointsDelta: 0,
            }),
          });
        });
        return;
      }

      const hidden = caseData.evidence.find(
        (item) => !active.revealedEvidenceIds.includes(item.id) && !active.burnedEvidenceIds.includes(item.id)
      );
      audioEngine.playSfx('leakRadio', settings.sfxEnabled);
      triggerNoirPulse(getPulseForAction('reveal'));
      setStinger({ label: 'PRZECIEK', sub: hidden ? hidden.title : 'Analiza centrali' });
      setTimeout(() => setStinger(null), 950);
      setAceTone('hit');
      setAceFeedback(
        hidden
          ? `Skan z centrali odsłonił ukryty trop: „${hidden.title}” — ${hidden.description}`
          : 'Centrala potwierdza: wszystkie aktywne tropy są już na stole (+25 pkt bonusu).'
      );
      onUpdate({
        ...active,
        usedAces: markUsed,
        revealedEvidenceIds: hidden ? [...active.revealedEvidenceIds, hidden.id] : active.revealedEvidenceIds,
        tension: Math.min(100, tension + 6),
        confrontBonus: (active.confrontBonus ?? 0) + 25,
        aceOutcomes: appendOutcome({
          cardId: 'skan',
          title: 'Skan z centrali',
          status: 'hit',
          note: hidden ? `Odsłonięto dowód „${hidden.title}”.` : 'Potwierdzono komplet tropów.',
          pointsDelta: 25,
        }),
      });
      return;
    }

    if (cardId === 'zdemaskuj' && isInterro) {
      if (pendingInterroEval) {
        setAceTone('safe');
        setAceFeedback('Zagraj Podwójną stawkę przed wyborem odpowiedzi w nowej serii.');
        return;
      }
      audioEngine.playSfx('stampSlam', settings.sfxEnabled);
      setStinger({ label: 'RYZYKO!', sub: 'Podwójna stawka 2×' });
      setTimeout(() => setStinger(null), 900);
      setAceTone('backfire');
      setAceFeedback('Podwójna stawka uzbrojona: trafienie da 2× punktów, ale błąd zeruje serię i podbije napięcie (+16%).');
      onUpdate({
        ...active,
        usedAces: markUsed,
        interroDoubleStakes: true,
      });
      return;
    }

    if (cardId === 'kontralibi' && isInterro) {
      extendInterroTimer(10);
      audioEngine.playSfx('lampClick', settings.sfxEnabled);
      setStinger({ label: 'KONTRA!', sub: '+10 s zegara · -10% napięcia' });
      setTimeout(() => setStinger(null), 900);
      setAceTone('safe');
      setAceFeedback('Kontr-alibi: zegar serii wydłużony o +10 s, a napięcie w pokoju spada o 10%.');
      onUpdate({
        ...active,
        usedAces: markUsed,
        tension: Math.max(0, tension - 10),
        aceOutcomes: appendOutcome({
          cardId: 'kontralibi',
          title: 'Kontr-alibi',
          status: 'safe',
          note: 'Wydłużono czas na odpowiedź o +10 s (-10% napięcia).',
          pointsDelta: 0,
        }),
      });
      return;
    }

    // Server-verified bluff & logic cards: blef_dowod (both modes), zdemaskuj & kontralibi (solo_noir)
    const targetId = currentBluffTarget?.id ?? '';
    if (!targetId) {
      setErrorMsg('Brak aktywnego świadka do zagrania blefu.');
      return;
    }

    setAceBusy(true);
    void (async () => {
      try {
        if (cardId === 'blef_dowod') {
          const res = await fetch('/api/gm/solo-verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'ace_fake_evidence',
              gameId: active.gameId,
              solutionBlob: caseData.solutionBlob,
              suspectId: targetId,
            }),
          });
          const data = (await res.json()) as {
            cracked?: boolean;
            witnessState?: 'cornered' | 'defensive';
            reaction?: string;
            memoryNote?: string;
            tensionDelta?: number;
            suspicionDelta?: number;
            pointsDelta?: number;
            error?: string;
          };
          if (!res.ok || !data.reaction) {
            setErrorMsg(data.error || 'Blef fikcyjnym dowodem nie zadziałał.');
            return;
          }
          const hit = Boolean(data.cracked);
          audioEngine.playSfx(hit ? 'stampSlam' : 'sabotageGlitch', settings.sfxEnabled);
          triggerNoirPulse(getPulseForAction(hit ? 'hit' : 'backfire'));
          setStinger({ label: 'BLEF!', sub: hit ? 'Świadek się potknął' : 'Blef spalony!' });
          setTimeout(() => setStinger(null), 950);
          setAceTone(hit ? 'hit' : 'backfire');
          setAceFeedback(data.reaction);
          if (isInterro && hit) {
            setInterroScore((prev) => prev + (data.pointsDelta ?? 30));
          }
          const prevMem = active.npcMemory[targetId] ?? [];
          onUpdate({
            ...active,
            usedAces: markUsed,
            tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? 0))),
            suspicion: Math.max(0, Math.min(100, active.suspicion + (data.suspicionDelta ?? 0))),
            confrontBonus: (active.confrontBonus ?? 0) + (data.pointsDelta ?? 0),
            npcStates: {
              ...active.npcStates,
              [targetId]: data.witnessState ?? (hit ? 'cornered' : 'defensive'),
            },
            npcMemory: data.memoryNote
              ? { ...active.npcMemory, [targetId]: [...prevMem, data.memoryNote].slice(-5) }
              : active.npcMemory,
            aceOutcomes: appendOutcome({
              cardId: 'blef_dowod',
              title: 'Fikcyjny dowód',
              status: hit ? 'hit' : 'backfire',
              note: hit
                ? `${currentBluffTarget?.name ?? 'Świadek'} pękł pod naciskiem.`
                : `${currentBluffTarget?.name ?? 'Świadek'} przejrzał blef.`,
              pointsDelta: data.pointsDelta ?? 0,
            }),
          });
          return;
        }

        if (cardId === 'kontralibi') {
          const res = await fetch('/api/gm/solo-verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'ace_counter_alibi',
              gameId: active.gameId,
              solutionBlob: caseData.solutionBlob,
              suspectId: targetId,
            }),
          });
          const data = (await res.json()) as {
            cracked?: boolean;
            witnessState?: 'cornered' | 'calm';
            note?: string;
            memoryNote?: string;
            tensionDelta?: number;
            pointsDelta?: number;
            error?: string;
          };
          if (!res.ok || !data.note) {
            setErrorMsg(data.error || 'Nie udało się zweryfikować kontr-alibi.');
            return;
          }
          const hit = Boolean(data.cracked);
          audioEngine.playSfx('lampClick', settings.sfxEnabled);
          triggerNoirPulse(getPulseForAction(hit ? 'hit' : 'safe'));
          setStinger({ label: 'KONTRA!', sub: hit ? 'Zgrzyt logistyczny!' : 'Alibi sprawdzone' });
          setTimeout(() => setStinger(null), 950);
          setAceTone(hit ? 'hit' : 'safe');
          setAceFeedback(data.note);
          const prevMem = active.npcMemory[targetId] ?? [];
          onUpdate({
            ...active,
            usedAces: markUsed,
            tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? -6))),
            confrontBonus: (active.confrontBonus ?? 0) + (data.pointsDelta ?? 20),
            npcStates: hit ? { ...active.npcStates, [targetId]: 'cornered' } : active.npcStates,
            npcMemory: data.memoryNote
              ? { ...active.npcMemory, [targetId]: [...prevMem, data.memoryNote].slice(-5) }
              : active.npcMemory,
            aceOutcomes: appendOutcome({
              cardId: 'kontralibi',
              title: 'Kontr-alibi',
              status: hit ? 'hit' : 'safe',
              note: hit
                ? `${currentBluffTarget?.name ?? 'Świadek'} — wykryto zgrzyt logistyczny.`
                : `${currentBluffTarget?.name ?? 'Świadek'} — sprawdzone pod kątem fizycznym.`,
              pointsDelta: data.pointsDelta ?? 20,
            }),
          });
          return;
        }

        // cardId === 'zdemaskuj' in solo_noir
        const res = await fetch('/api/gm/solo-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ace_expose_lie',
            gameId: active.gameId,
            solutionBlob: caseData.solutionBlob,
            suspectId: targetId,
          }),
        });
        const data = (await res.json()) as {
          exposed?: boolean;
          verdict?: string;
          contradictionHint?: string;
          tensionDelta?: number;
          suspicionDelta?: number;
          pointsDelta?: number;
          mistakeDelta?: number;
          error?: string;
        };
        if (!res.ok || !data.verdict) {
          setErrorMsg(data.error || 'Nie udało się rozstrzygnąć ryzykownego zarzutu.');
          return;
        }
        const hit = Boolean(data.exposed);
        audioEngine.playSfx(hit ? 'stampSlam' : 'sabotageGlitch', settings.sfxEnabled);
        triggerNoirPulse(getPulseForAction(hit ? 'hit' : 'backfire'));
        setStinger({ label: 'RYZYKO!', sub: hit ? 'Kłamstwo obnażone' : 'Zarzut odbity!' });
        setTimeout(() => setStinger(null), 950);
        setAceTone(hit ? 'hit' : 'backfire');
        setAceFeedback(data.verdict);
        onUpdate({
          ...active,
          usedAces: markUsed,
          tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? 0))),
          suspicion: Math.max(0, Math.min(100, active.suspicion + (data.suspicionDelta ?? 0))),
          confrontBonus: (active.confrontBonus ?? 0) + (data.pointsDelta ?? 0),
          confrontMistakes: active.confrontMistakes + (data.mistakeDelta ?? 0),
          npcStates: hit ? { ...active.npcStates, [targetId]: 'cornered' } : active.npcStates,
          aceOutcomes: appendOutcome({
            cardId: 'zdemaskuj',
            title: 'Zdemaskuj kłamstwo',
            status: hit ? 'hit' : 'backfire',
            note: hit
              ? `Celne uderzenie w ${currentBluffTarget?.name ?? 'świadka'}.`
              : `Chybione oskarżenie wobec ${currentBluffTarget?.name ?? 'świadka'}.`,
            pointsDelta: data.pointsDelta ?? 0,
          }),
        });
      } catch {
        setErrorMsg('Błąd połączenia podczas weryfikacji blefu.');
      } finally {
        setAceBusy(false);
      }
    })();
  };

  if (settings.mode === 'solo_interrogate') {
    return (
      <div className="noir-investigation-shell mx-auto max-w-5xl space-y-3 rounded-xl px-2 py-3 pb-6 sm:px-3">
        <StingerOverlay label={stinger?.label ?? null} subtext={stinger?.sub} onDismiss={() => setStinger(null)} />
        {errorAlert}
        {eventModal}
        {eventBanner}
        <SoloInterrogateView
          interactionLocked={eventModalOpen}
          active={active}
          tension={tension}
          interroTimer={interroTimer}
          busy={busy}
          pendingEval={pendingInterroEval}
          hintUsed={interroHintUsed}
          eliminatedIdx={interroEliminatedMap[active.interrogationIndex] ?? null}
          checking={interroChecking}
          roundScore={interroScore}
          timerFrozen={isInterroTimerFrozen}
          shieldActive={Boolean(active.interroShieldActive)}
          doubleStakesActive={Boolean(active.interroDoubleStakes)}
          portraitBusyId={portraitBusyId}
          portraitError={portraitError}
          onUseHint={() => void requestInterrogationHint()}
          onUpgradePortrait={(id) => void upgradeSuspectPortrait(id)}
          onDismissPortraitError={() => setPortraitError('')}
          onSelectChoice={selectInterrogationChoice}
          onAdvanceRound={advanceInterrogationRound}
          onSubmitFinale={() => void submitFinale()}
          onExit={onExit}
        />
        <InvestigatorCardFan
          mode="solo_interrogate"
          usedAces={normalizedUsedAces}
          targetName={activeInterroWitness?.name}
          busy={busy || aceBusy || interroChecking}
          feedback={aceFeedback}
          feedbackTone={aceTone}
          activeModifiers={{
            timerFrozen: isInterroTimerFrozen,
            shieldActive: Boolean(active.interroShieldActive),
            doubleStakesActive: Boolean(active.interroDoubleStakes),
          }}
          onPlayCard={handlePlayTacticalCard}
          onDismissFeedback={() => setAceFeedback('')}
        />
      </div>
    );
  }

  const revealEvidence = (evId: string) => {
    if (active.lupyLeft <= 0 || active.revealedEvidenceIds.includes(evId)) return;
    audioEngine.playSfx('click', settings.sfxEnabled);
    audioEngine.vibrate(25);
    triggerNoirPulse(getPulseForAction('reveal'));
    setConfrontEvId(evId);
    onUpdate({
      ...active,
      lupyLeft: active.lupyLeft - 1,
      revealedEvidenceIds: [...active.revealedEvidenceIds, evId],
    });
  };

  const pinnedIds = normalizePinnedIds(
    active.pinnedEvidenceIds ?? [],
    caseData.evidence,
    active.burnedEvidenceIds
  );

  const handlePinEvidence = (evId: string) => {
    const nextPinned = pinEvidenceAt(pinnedIds, evId, undefined, active.burnedEvidenceIds);
    onUpdate({ ...active, pinnedEvidenceIds: nextPinned });
  };

  const handleUnpinEvidence = (evId: string) => {
    const nextPinned = unpinEvidence(pinnedIds, evId);
    onUpdate({
      ...active,
      pinnedEvidenceIds: nextPinned,
      protectedEvidenceId: active.protectedEvidenceId === evId ? undefined : active.protectedEvidenceId,
    });
  };

  const handleToggleProtectEvidence = (evId: string) => {
    if (!pinnedIds.includes(evId)) return;
    onUpdate({
      ...active,
      protectedEvidenceId: active.protectedEvidenceId === evId ? undefined : evId,
    });
  };

  const handleReorderPinned = (nextOrder: string[]) => {
    const normalized = normalizePinnedIds(nextOrder, caseData.evidence, active.burnedEvidenceIds);
    onUpdate({ ...active, pinnedEvidenceIds: normalized });
  };

  const handleConfrontWithEvidence = (evId: string) => {
    setConfrontEvId(evId);
    setTab('podejrzani');
  };

  const totalActiveEvidence = caseData.evidence.filter(
    (item) => !active.burnedEvidenceIds.includes(item.id) && !item.burned
  ).length;
  const revealedActiveCount = caseData.evidence.filter(
    (item) =>
      (active.revealedEvidenceIds.includes(item.id) || item.isRevealed) &&
      !active.burnedEvidenceIds.includes(item.id) &&
      !item.burned
  ).length;
  const testedPairs = active.testedPairs ?? [];
  const crackedCount = testedPairs.filter((p) => p.outcome === 'hit').length;

  const stageSummary = computeNoirStages({
    totalEvidence: totalActiveEvidence,
    revealedCount: revealedActiveCount,
    pinnedCount: pinnedIds.length,
    testedCount: testedPairs.length,
    crackedCount,
    notesLength: active.notes.trim().length,
    twistCount: active.twistHistory.length,
    eventsResolved: (active.caseEventLog ?? []).length,
    currentTab: tab,
  });

  const noirDeck = getDeckForMode('solo_noir');
  const remainingAces = Math.max(0, noirDeck.length - normalizedUsedAces.length);
  const currentNarration = active.twistHistory[0]?.narration || caseData.narration;

  const directorCue = computeDirectorCue({
    currentTab: tab,
    round: active.round,
    maxRounds: settings.rounds,
    tension,
    lupyLeft: active.lupyLeft,
    totalEvidence: totalActiveEvidence,
    revealedCount: revealedActiveCount,
    pinnedCount: pinnedIds.length,
    testedCount: testedPairs.length,
    crackedCount,
    twistCount: active.twistHistory.length,
    hasPendingEvent: Boolean(active.activeEvent),
    roundSecondsLeft,
  });

  const handleDirectorPrimaryAction = () => {
    const target = directorCue.primaryActionTarget;
    if (target === 'event') {
      setEventModalOpen(true);
    } else if (target === 'twist') {
      void triggerTwist(false);
    } else if (target === 'verdict_submit') {
      void submitFinale();
    } else {
      setTab(target);
    }
  };

  const boardEase = [0.16, 1, 0.3, 1] as const;

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <StingerOverlay label={stinger?.label ?? null} subtext={stinger?.sub} onDismiss={() => setStinger(null)} />
      {roomSearchOpen && (
        <SoloRoomSearchOverlay
          caseTitle={caseData.title}
          clues={roomClues}
          inspectedSpots={inspectedRoomSpots}
          activeFinding={activeRoomFinding}
          onClose={() => setRoomSearchOpen(false)}
        />
      )}
      <motion.div
        key={active.gameId}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: boardEase }}
        className={`noir-investigation-shell mx-auto max-w-5xl flex-col gap-3 pb-24 md:pb-6 ${roomSearchOpen ? 'hidden' : 'flex'} ${shaking ? 'screen-shake' : ''}`}
      >
        {active.twistHistory.length > dismissedTwistCount && active.twistHistory[0] && (
          <NoirInterludeModal
            isOpen
            subtitle={`Zwrot akcji · Runda ${active.round}/${settings.rounds}`}
            title={active.twistHistory[0].headline}
            description={active.twistHistory[0].narration}
            stingerLabel={
              active.twistHistory[0].burnedEvidenceId
                ? 'Uwaga: jeden z dowodów został zniszczony!'
                : active.twistHistory[0].leakHint
                  ? `Przeciek: ${active.twistHistory[0].leakHint}`
                  : undefined
            }
            sfxEnabled={settings.sfxEnabled}
            onDismiss={() => setDismissedTwistCount(active.twistHistory.length)}
          />
        )}
        {errorAlert}
        {eventModal}

        <DirectorTopBar
          title={caseData.title}
          settingLabel={caseData.settingLabel}
          fallbackUsed={caseData.fallbackUsed}
          tab={tab}
          stages={stageSummary.stages}
          tension={tension}
          round={active.round}
          maxRounds={settings.rounds}
          roundMinutes={settings.roundMinutes}
          roundSecondsLeft={roundSecondsLeft}
          lupyLeft={active.lupyLeft}
          roomSearchFoundCount={inspectedRoomSpots.length}
          onOpenRoomSearch={() => {
            setEventModalOpen(false);
            setCardsOpen(false);
            setRoomSearchOpen(true);
            audioEngine.playSfx('lampClick', settings.sfxEnabled);
          }}
          onSelectTab={setTab}
          onExit={onExit}
        />

        <DirectorBeatStrip
          cue={directorCue}
          narration={currentNarration}
          autoplayBlocked={autoplayBlocked}
          round={active.round}
          maxRounds={settings.rounds}
          lastEventOutcome={active.caseEventLog?.[0]}
          hotSeatLeft={hotSeatLeft}
          hotSeatQuestion={
            caseData.hotSeatQuestions.length > 0
              ? caseData.hotSeatQuestions[active.twistHistory.length % caseData.hotSeatQuestions.length]
              : undefined
          }
          onReplayNarration={() => {
            setAutoplayBlocked(false);
            audioEngine.speak(
              currentNarration,
              settings.subtitlesOnly,
              () => setAutoplayBlocked(true),
              settings.speechRate,
              settings.narrator
            );
          }}
          onPrimaryAction={handleDirectorPrimaryAction}
        />

        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: boardEase }}
        >
          {tab === 'akta' && (
            <SoloDossierBoard
              evidence={caseData.evidence}
              revealedEvidenceIds={active.revealedEvidenceIds}
              burnedEvidenceIds={active.burnedEvidenceIds}
              pinnedEvidenceIds={pinnedIds}
              protectedEvidenceId={active.protectedEvidenceId}
              canProtectEvidence={pinnedIds.length > 0}
              leaksUnlocked={active.leaksUnlocked ?? []}
              testedPairs={active.testedPairs ?? []}
              totalSuspects={caseData.suspects.length}
              leadMarks={leadMarks}
              twistCue={computeTwistEscalationCue({
                tension,
                twistCount: active.twistHistory.length,
                maxRounds: settings.rounds,
                hasPendingEvent,
              })}
              lupyLeft={active.lupyLeft}
              sfxEnabled={settings.sfxEnabled}
              onRevealEvidence={revealEvidence}
              onPinEvidence={handlePinEvidence}
              onUnpinEvidence={handleUnpinEvidence}
              onReorderPinned={handleReorderPinned}
              onToggleProtect={handleToggleProtectEvidence}
              onToggleLeadMark={(evId, next) =>
                setLeadMarks((prev) => toggleLeadMark(prev, evId, next))
              }
              onConfrontWithEvidence={handleConfrontWithEvidence}
            />
          )}
          {tab === 'podejrzani' && (
            <SoloSuspectsPanel
              active={active}
              askNpcId={askNpcId}
              confrontEvId={confrontEvId}
              askText={askText}
              askApproach={askApproach}
              confrontNote={confrontNote}
              confrontTone={confrontTone}
              busy={busy}
              portraitBusyId={portraitBusyId}
              portraitError={portraitError}
              suspectMarks={suspectMarks}
              onSetSuspectMark={handleSetSuspectMark}
              onAskNpcChange={setAskNpcId}
              onConfrontEvChange={setConfrontEvId}
              onAskTextChange={setAskText}
              onAskApproachChange={setAskApproach}
              onConfront={() => void confrontNpc()}
              onScanNpc={() => void scanNpc()}
              onAskDynamic={() => void askDynamicNpc()}
              onUpgradePortrait={(id) => void upgradeSuspectPortrait(id)}
              onUpgradeAllPortraits={() => void upgradeAllPortraits()}
              onDismissPortraitError={() => setPortraitError('')}
            />
          )}
          {tab === 'notatka' && (
            <div className="space-y-3.5">
              <div
                role="tablist"
                aria-label="Narzędzia analizy"
                className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-800/90 bg-zinc-950/95 p-1.5 sm:grid-cols-5"
              >
                {(
                  [
                    { id: 'lab', label: 'Laboratorium', Icon: FlaskConical },
                    { id: 'threads', label: 'Czerwone nici', Icon: Network },
                    { id: 'timeline', label: 'Oś czasu', Icon: Clock },
                    { id: 'profiling', label: 'Profilowanie', Icon: Brain },
                    { id: 'notes', label: 'Notatnik', Icon: FileText },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const isActive = analysisTab === id;
                  const countBadge =
                    id === 'threads'
                      ? (active.evidenceLinks?.length ?? 0)
                      : id === 'profiling'
                        ? (active.profilingBreakthroughs?.length ?? 0)
                        : id === 'notes'
                          ? active.twistHistory.length
                          : id === 'timeline' && active.timelineResult
                            ? `${active.timelineResult.hits}/${active.timelineResult.total}`
                            : null;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-testid={`analysis-tab-${id}`}
                      onClick={() => {
                        setAnalysisTab(id);
                        audioEngine.playSfx(
                          id === 'threads' ? 'threadPull' : id === 'profiling' ? 'stamp' : 'click',
                          settings.sfxEnabled
                        );
                      }}
                      className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-2 font-mono-dossier text-[10px] font-bold uppercase tracking-wider transition ${
                        isActive
                          ? 'border-[var(--accent)]/80 bg-[var(--surface)] text-[var(--accent)]'
                          : 'border-transparent bg-transparent text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                      {countBadge !== null && countBadge !== 0 && (
                        <span className="ml-0.5 text-[9px] text-zinc-500">({countBadge})</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {analysisTab === 'lab' && (
                <SoloForensicsPanel
                  active={active}
                  sfxEnabled={settings.sfxEnabled}
                  onUpdate={onUpdate}
                />
              )}
              {analysisTab === 'threads' && (
                <SoloRedThreadsPanel
                  evidence={caseData.evidence.filter((e) => !active.burnedEvidenceIds.includes(e.id))}
                  suspects={caseData.suspects}
                  links={active.evidenceLinks ?? []}
                  sfxEnabled={settings.sfxEnabled}
                  onChange={(nextLinks) => onUpdate({ ...active, evidenceLinks: nextLinks })}
                />
              )}
              {analysisTab === 'timeline' && (
                <SoloTimelineGame
                  gameId={active.gameId}
                  solutionBlob={caseData.solutionBlob}
                  sfxEnabled={settings.sfxEnabled}
                  existingResult={active.timelineResult ?? null}
                  onResult={(result) => {
                    onUpdate({
                      ...active,
                      timelineResult: result,
                      timelineBonus: result.bonusPoints,
                      confrontBonus: (active.confrontBonus ?? 0) + result.bonusPoints,
                      actionLog: [`Rekonstrukcja osi czasu: ${result.hits}/${result.total} (+${result.bonusPoints} pkt)`, ...active.actionLog].slice(0, 12),
                    });
                  }}
                />
              )}
              {analysisTab === 'profiling' && (
                <SoloProfilingPanel
                  active={active}
                  sfxEnabled={settings.sfxEnabled}
                  onUpdate={onUpdate}
                />
              )}
              {analysisTab === 'notes' && (
                <SoloNotesPanel active={active} onUpdateNotes={(notes) => onUpdate({ ...active, notes })} />
              )}
            </div>
          )}
          {tab === 'werdykt' && (
            <SoloVerdictPanel
              active={active}
              pinnedIds={pinnedIds}
              suspectMarks={suspectMarks}
              culpritId={culpritId}
              motive={motive}
              method={method}
              busy={busy}
              onCulpritChange={setCulpritId}
              onMotiveChange={setMotive}
              onMethodChange={setMethod}
              onSubmit={() => void submitFinale()}
            />
          )}
        </motion.div>

        <div className="relative z-20 mt-2 space-y-2 md:sticky md:bottom-2 md:z-30">
          {cardsOpen && (
            <InvestigatorCardFan
              mode="solo_noir"
              usedAces={normalizedUsedAces}
              targetName={currentBluffTarget?.name}
              busy={busy || aceBusy}
              feedback={aceFeedback}
              feedbackTone={aceTone}
              onPlayCard={(cardId) => {
                handlePlayTacticalCard(cardId);
                setCardsOpen(false);
              }}
              onDismissFeedback={() => setAceFeedback('')}
            />
          )}

          <DirectorActionDock
            busy={busy}
            twistCount={active.twistHistory.length}
            maxRounds={settings.rounds}
            hasPendingEvent={Boolean(active.activeEvent)}
            pendingEventTitle={active.activeEvent?.title}
            showHotSeat={settings.mechanics.hotSeat && caseData.hotSeatQuestions.length > 0}
            hotSeatLeft={hotSeatLeft}
            remainingAces={remainingAces}
            totalAces={noirDeck.length}
            cardsOpen={cardsOpen}
            aceFeedback={aceFeedback}
            aceTone={aceTone}
            onTriggerTwist={() => void triggerTwist(false)}
            onOpenEvent={() => setEventModalOpen(true)}
            onTriggerHotSeat={() => {
              setHotSeatLeft(20);
              audioEngine.playSfx('gong', settings.sfxEnabled);
            }}
            onToggleCards={() => setCardsOpen((prev) => !prev)}
          />
        </div>

        {/* Mobile Bottom Thumb Navigation Bar */}
        <nav
          aria-label="Szybka nawigacja kciukiem"
          data-testid="mobile-thumb-bar"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-800/95 bg-[#09090d]/96 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_rgba(0,0,0,0.65)] md:hidden"
        >
          {(
            [
              { id: 'akta' as const, label: 'Akta', Icon: FolderSearch },
              { id: 'podejrzani' as const, label: 'Świadk.', Icon: Users },
              { id: 'notatka' as const, label: 'Analiza', Icon: FlaskConical },
              { id: 'werdykt' as const, label: 'Werdykt', Icon: Gavel },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  audioEngine.playSfx('click', settings.sfxEnabled);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 font-mono-dossier text-[9px] font-bold uppercase tracking-wider transition ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-zinc-400 active:bg-zinc-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (hasPendingEvent) {
                audioEngine.playSfx('alarm', settings.sfxEnabled);
                setEventModalOpen(true);
              } else {
                void triggerTwist(false);
              }
            }}
            className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 font-mono-dossier text-[9px] font-bold uppercase tracking-wider transition disabled:opacity-45 ${
              hasPendingEvent
                ? 'bg-red-950/60 text-red-300'
                : 'text-amber-300 active:bg-zinc-900'
            }`}
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{hasPendingEvent ? 'Telefon!' : 'Zwrot'}</span>
          </button>
        </nav>
      </motion.div>
    </MotionConfig>
  );
}
