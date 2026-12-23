'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, KeyRound, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { triggerNoirPulse } from '@/src/engine/noir-engine-bus';
import {
  PROP_LABELS_PL,
  SECRET_DOSSIERS,
  getSecretBonusLupy,
  getUnlockedCount,
  verifyVaultMasterCode,
  type SecretVaultState,
} from '@/src/lib/secrets';

interface SecretVaultModalProps {
  open: boolean;
  state: SecretVaultState;
  sfxEnabled: boolean;
  onUnlockVault: () => void;
  onClose: () => void;
}

export function SecretVaultModal({
  open,
  state,
  sfxEnabled,
  onUnlockVault,
  onClose,
}: SecretVaultModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const unlockedCount = getUnlockedCount(state);
  const bonusLupy = getSecretBonusLupy(state);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (state.vaultOpened) return;
    if (verifyVaultMasterCode(codeInput)) {
      audioEngine.playSfx('stampSlam', sfxEnabled);
      triggerNoirPulse({ trauma: 0.35, flashStrength: 1.0, flashHex: 0xd97706, focusBoost: 2.2 });
      setFeedback({ tone: 'ok', text: 'Sejf otwarty! Odblokowano Protokół Lobo (+2 lupy na start Solo).' });
      onUnlockVault();
    } else {
      audioEngine.playSfx('alarm', sfxEnabled);
      triggerNoirPulse({ trauma: 0.22, flashStrength: 0.65, flashHex: 0xb91c1c });
      setFeedback({
        tone: 'error',
        text: 'Niepoprawny szyfr. Zbierz trzy dwucyfrowe człony z Tajnych Akt (#01–#03).',
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Skrytka Tajnych Akt"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0.9, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-700/90 bg-[#0b0b10] text-zinc-100 shadow-2xl"
      >
        <div className="brass-hairline h-[2px] w-full shrink-0" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono-dossier text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Skrytka Tajnych Akt · {unlockedCount}/4</span>
            </div>
            <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-zinc-100">
              Sekrety biurka i szyfr sejfu
            </h2>
            <p className="text-xs text-zinc-400">
              Klikaj rekwizyty 3D na biurku we właściwej kolejności, aby odblokować ukryte akta.
              {bonusLupy > 0 ? ` Aktywny bonus na start Solo: +${bonusLupy} lupa.` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij skrytkę"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 transition hover:border-[var(--accent)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3">
            {SECRET_DOSSIERS.map((dossier) => {
              const unlocked = state.unlockedIds.includes(dossier.id);
              return (
                <article
                  key={dossier.id}
                  className={`rounded-lg border p-4 transition ${
                    unlocked
                      ? 'border-[var(--accent)]/60 bg-zinc-950/90'
                      : 'border-zinc-800/90 bg-zinc-950/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {unlocked ? (
                        <Unlock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      ) : (
                        <Lock className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                      )}
                      <h3 className="font-display text-base font-bold uppercase tracking-wide text-zinc-100">
                        Akta #{dossier.codeNumber} — {unlocked ? dossier.title : 'Zapieczętowane'}
                      </h3>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 font-mono-dossier text-[10px] font-bold uppercase tracking-wider ${
                        unlocked
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-zinc-900 text-zinc-500'
                      }`}
                    >
                      {unlocked ? `Szyfr: ${dossier.cipherFragment}` : 'Zablokowane'}
                    </span>
                  </div>

                  {unlocked ? (
                    <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">{dossier.excerpt}</p>
                  ) : (
                    <div className="mt-2.5 space-y-2">
                      <p className="text-xs leading-relaxed text-zinc-400">
                        Wskazówka: {dossier.riddle}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-dossier text-[10px] text-zinc-500">
                        <span>Sekwencja 3 kroków:</span>
                        {dossier.sequence.map((step, idx) => (
                          <span key={`${dossier.id}-${step}`} className="flex items-center gap-1">
                            <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-zinc-400">
                              {PROP_LABELS_PL[step]}
                            </span>
                            {idx < 2 && <span aria-hidden="true">→</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Final Vault #04 */}
          <div
            className={`rounded-lg border p-4 ${
              state.vaultOpened
                ? 'border-emerald-500/50 bg-emerald-950/25'
                : 'border-red-900/60 bg-zinc-950/85'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {state.vaultOpened ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-4 w-4 text-red-400" aria-hidden="true" />
                )}
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-zinc-100">
                  Akta #04 — Protokół Lobo
                </h3>
              </div>
              <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {state.vaultOpened ? 'ODBLOKOWANE · ARCHIWISTA CIENI' : 'Wymaga 6-cyfrowego kodu'}
              </span>
            </div>

            {state.vaultOpened ? (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-emerald-100/90">
                <p>
                  „Zawsze zostawialiśmy jedno niedomknięte okno w raporcie. Ten, kto złożył trzy
                  szemrane tropy i otworzył sejf, rozumie miasto lepiej niż wydział wewnętrzny.”
                </p>
                <p className="inline-flex items-center gap-1.5 font-mono-dossier text-[11px] font-bold text-emerald-300">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Stała premia aktywna: +2 lupy na start każdego nowego śledztwa Solo.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.slice(0, 12))}
                  placeholder="Wpisz 6-cyfrowy szyfr (np. 000000)"
                  aria-label="Kod sejfu Protokół Lobo"
                  inputMode="numeric"
                  className="min-h-[44px] flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 font-mono-dossier text-sm tracking-[0.22em] text-zinc-100 placeholder:tracking-normal placeholder:text-zinc-500 focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[44px] shrink-0 rounded-md bg-[var(--accent)] px-5 font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110 active:scale-[0.98]"
                >
                  Otwórz sejf
                </button>
              </form>
            )}

            {feedback && (
              <p
                role="status"
                className={`mt-2.5 text-xs font-medium ${
                  feedback.tone === 'ok' ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
