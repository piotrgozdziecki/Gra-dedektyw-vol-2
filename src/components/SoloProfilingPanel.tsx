'use client';

import { useMemo, useState } from 'react';
import { Brain, CheckCircle2, AlertTriangle, ShieldAlert, Sparkles, UserCheck, HelpCircle } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import {
  ARCHETYPE_CATALOG,
  VULNERABILITY_CATALOG,
  TELLTALE_CATALOG,
  evaluateSuspectProfile,
  generateSuspectProfile,
} from '@/src/lib/profiling';
import { NpcPortrait } from './NpcPortrait';
import type { NpcSuspect, SoloActiveState, SuspectPsychEvaluation } from '@/src/types/game';

interface SoloProfilingPanelProps {
  active: SoloActiveState;
  sfxEnabled: boolean;
  onUpdate: (next: SoloActiveState) => void;
}

export function SoloProfilingPanel({
  active,
  sfxEnabled,
  onUpdate,
}: SoloProfilingPanelProps) {
  const { caseData } = active;
  const suspects = caseData.suspects;
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>(suspects[0]?.id ?? '');

  const selectedSuspect = useMemo(
    () => suspects.find((s) => s.id === selectedSuspectId) ?? suspects[0],
    [suspects, selectedSuspectId]
  );

  const existingEval: SuspectPsychEvaluation | undefined =
    selectedSuspect ? active.suspectProfiles?.[selectedSuspect.id] : undefined;

  const [archetype, setArchetype] = useState<string>(existingEval?.guessedArchetype ?? '');
  const [vulnerability, setVulnerability] = useState<string>(existingEval?.guessedVulnerability ?? '');
  const [telltale, setTelltale] = useState<string>(existingEval?.guessedTelltale ?? '');
  const [evalResult, setEvalResult] = useState<SuspectPsychEvaluation | null>(existingEval ?? null);

  const handleSelectSuspect = (suspect: NpcSuspect) => {
    setSelectedSuspectId(suspect.id);
    const saved = active.suspectProfiles?.[suspect.id];
    setArchetype(saved?.guessedArchetype ?? '');
    setVulnerability(saved?.guessedVulnerability ?? '');
    setTelltale(saved?.guessedTelltale ?? '');
    setEvalResult(saved ?? null);
  };

  const handleDiagnose = () => {
    if (!selectedSuspect) return;
    if (!archetype || !vulnerability || !telltale) return;

    const result = evaluateSuspectProfile(selectedSuspect, archetype, vulnerability, telltale);
    setEvalResult(result);

    const prevProfiles = active.suspectProfiles ?? {};
    const nextProfiles = {
      ...prevProfiles,
      [selectedSuspect.id]: result,
    };

    const prevBreakthroughs = active.profilingBreakthroughs ?? [];
    let nextBreakthroughs = prevBreakthroughs;
    if (result.breakthrough && !prevBreakthroughs.includes(selectedSuspect.id)) {
      nextBreakthroughs = [...prevBreakthroughs, selectedSuspect.id];
      audioEngine.playSfx('stamp', sfxEnabled);
    } else {
      audioEngine.playSfx('typewriter', sfxEnabled);
    }

    const nextLog = [
      result.breakthrough
        ? `Przełom profilowy: ${selectedSuspect.name} — rozszyfrowano profil (+35 pkt)`
        : `Analiza profilowa: ${selectedSuspect.name} — zweryfikowano hipotezę`,
      ...active.actionLog,
    ].slice(0, 16);

    onUpdate({
      ...active,
      suspectProfiles: nextProfiles,
      profilingBreakthroughs: nextBreakthroughs,
      actionLog: nextLog,
    });
  };

  const totalBreakthroughs = active.profilingBreakthroughs?.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Nagłówek i status profilowania */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[var(--ink)] sm:text-xl">
              Profilowanie Psychologiczne Świadków
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Rozpoznaj archetyp, wskaźnik stresu i czuły punkt, by przełamać opór podejrzanego
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-md border border-[var(--border-strong)] bg-[#0c0c10] px-3.5 py-1.5 text-right">
            <div className="font-mono-dossier text-[10px] uppercase text-[var(--ink-muted)]">Przełomy profilowe</div>
            <div className="font-display text-base font-bold tabular-nums text-[var(--accent)]">
              {totalBreakthroughs} / {suspects.length} <span className="text-xs text-[var(--ink-muted)]">(+{totalBreakthroughs * 35} pkt)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Lista podejrzanych do profilowania */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {suspects.map((s) => {
          const isSelected = s.id === selectedSuspectId;
          const isBreakthrough = active.profilingBreakthroughs?.includes(s.id);
          const hasSaved = Boolean(active.suspectProfiles?.[s.id]);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelectSuspect(s)}
              className={`flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--surface-2)] shadow-[0_0_12px_rgba(217,119,6,0.15)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <NpcPortrait suspect={s} state={isBreakthrough ? 'breaking' : 'calm'} size="sm" hideLabel />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <div className="truncate font-semibold text-xs text-[var(--ink)]">{s.name}</div>
                  {isBreakthrough ? (
                    <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-dossier text-[9px] font-bold text-emerald-400">
                      PRZEŁOM
                    </span>
                  ) : hasSaved ? (
                    <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono-dossier text-[9px] text-amber-300">
                      ANALIZOWANY
                    </span>
                  ) : null}
                </div>
                <div className="truncate font-mono-dossier text-[11px] text-[var(--ink-muted)]">{s.role}</div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedSuspect && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Akta i obserwacje wybranego świadka */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <NpcPortrait
                  suspect={selectedSuspect}
                  state={active.profilingBreakthroughs?.includes(selectedSuspect.id) ? 'breaking' : 'calm'}
                  size="md"
                  hideLabel
                />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-[var(--accent)]">{selectedSuspect.name}</div>
                  <div className="font-mono-dossier text-xs text-[var(--ink-muted)]">{selectedSuspect.role}</div>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border)] pt-3 text-xs">
                <div>
                  <span className="font-mono-dossier text-[10px] uppercase text-[var(--ink-muted)]">Rys behawioralny:</span>
                  <p className="mt-0.5 text-[var(--ink)]">{selectedSuspect.trait || 'Brak notatek wstępnych.'}</p>
                </div>
                <div>
                  <span className="font-mono-dossier text-[10px] uppercase text-[var(--ink-muted)]">Oficjalne alibi:</span>
                  <p className="mt-0.5 text-[var(--ink-muted)]">{selectedSuspect.alibi}</p>
                </div>
                <div>
                  <span className="font-mono-dossier text-[10px] uppercase text-[var(--ink-muted)]">Zarejestrowane zeznanie:</span>
                  <p className="mt-0.5 italic text-[var(--ink)]">„{selectedSuspect.testimony}”</p>
                </div>
              </div>
            </div>

            {/* Wynik ewaluacji / Przełom */}
            {evalResult && (
              <div
                className={`rounded-lg border p-4 text-xs space-y-2.5 ${
                  evalResult.breakthrough
                    ? 'border-emerald-500/50 bg-emerald-950/20 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-950/15 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider">
                  {evalResult.breakthrough ? (
                    <>
                      <UserCheck className="h-4 w-4 text-emerald-400" />
                      <span className="text-emerald-400">Przełom Psychologiczny (+35 pkt)</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                      <span className="text-amber-400">Diagnoza Wstępna ({evalResult.matchCount}/3 trafień)</span>
                    </>
                  )}
                </div>
                <p className="leading-relaxed">{evalResult.feedback}</p>
                {evalResult.unlockedInsight && (
                  <div className="rounded border border-emerald-500/30 bg-black/40 p-2.5 font-mono-dossier text-[11px] text-emerald-300">
                    {evalResult.unlockedInsight}
                  </div>
                )}
                {evalResult.recommendedApproach && (
                  <div className="flex items-center gap-2 font-mono-dossier text-[11px]">
                    <span className="text-[var(--ink-muted)]">Zalecana taktyka:</span>
                    <span className="font-bold text-[var(--accent)] uppercase">
                      {evalResult.recommendedApproach === 'pressure'
                        ? 'Dociskanie (Mocna presja)'
                        : evalResult.recommendedApproach === 'bluff'
                          ? 'Zuchwały Blef'
                          : 'Chłodna Logika'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Formularz matrycy profilowej */}
          <div className="space-y-5 lg:col-span-8">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5">
              {/* Krok 1: Archetyp osobowości */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-display text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                    1. Archetyp Osobowości
                  </label>
                  <span className="font-mono-dossier text-[10px] text-[var(--ink-muted)]">Kluczowy mechanizm motywacyjny</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ARCHETYPE_CATALOG.map((item) => {
                    const isSelected = archetype === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setArchetype(item.id)}
                        className={`rounded-md border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--surface-2)] shadow-[inset_0_0_8px_rgba(217,119,6,0.2)]'
                            : 'border-[var(--border)] bg-[#0e0e12] hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`font-semibold text-xs ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                            {item.label}
                          </span>
                          <span className="font-mono-dossier text-[9px] text-[var(--ink-muted)]">{item.tag}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Krok 2: Czuły punkt (Vulnerability) */}
              <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
                <div className="flex items-center justify-between">
                  <label className="font-display text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                    2. Punkt Zapalny (Słaby Punkt)
                  </label>
                  <span className="font-mono-dossier text-[10px] text-[var(--ink-muted)]">Co wywołuje panikę lub błąd</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {VULNERABILITY_CATALOG.map((item) => {
                    const isSelected = vulnerability === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setVulnerability(item.id)}
                        className={`rounded-md border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--surface-2)] shadow-[inset_0_0_8px_rgba(217,119,6,0.2)]'
                            : 'border-[var(--border)] bg-[#0e0e12] hover:border-zinc-700'
                        }`}
                      >
                        <div className={`font-semibold text-xs ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                          {item.label}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">{item.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Krok 3: Wskaźnik stresu i kłamstwa (Telltale) */}
              <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
                <div className="flex items-center justify-between">
                  <label className="font-display text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                    3. Wskaźnik Behawioralny (Tiki i Mowa Ciała)
                  </label>
                  <span className="font-mono-dossier text-[10px] text-[var(--ink-muted)]">Niewerbalny objaw nieszczerości</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TELLTALE_CATALOG.map((item) => {
                    const isSelected = telltale === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTelltale(item.id)}
                        className={`rounded-md border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--surface-2)] shadow-[inset_0_0_8px_rgba(217,119,6,0.2)]'
                            : 'border-[var(--border)] bg-[#0e0e12] hover:border-zinc-700'
                        }`}
                      >
                        <div className={`font-semibold text-xs ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                          {item.label}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">{item.cue}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Przycisk ewaluacji */}
              <div className="border-t border-[var(--border)] pt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[var(--ink-muted)]">
                  Wymagane: wybrany archetyp, punkt zapalny oraz wskaźnik behawioralny.
                </div>
                <button
                  type="button"
                  onClick={handleDiagnose}
                  disabled={!archetype || !vulnerability || !telltale}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4" />
                  Zatwierdź Diagnozę Profilową
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
