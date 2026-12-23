'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, FileText, Play, ShieldAlert } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';

interface NoirIntroCinematicProps {
  themeLabel?: string;
  reducedMotion?: boolean;
  onComplete: () => void;
  sfxEnabled?: boolean;
}

export function NoirIntroCinematic({
  themeLabel = 'Neo-Noir',
  reducedMotion = false,
  onComplete,
  sfxEnabled = true,
}: NoirIntroCinematicProps) {
  const [phase, setPhase] = useState<number>(reducedMotion ? 3 : 1);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        audioEngine.playSfx('click', sfxEnabled);
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete, sfxEnabled]);

  useEffect(() => {
    if (reducedMotion || phase >= 3) return;
    const t = window.setTimeout(() => {
      setPhase((prev) => Math.min(3, prev + 1));
    }, 2400);
    return () => window.clearTimeout(t);
  }, [phase, reducedMotion]);

  const handleFinish = () => {
    audioEngine.playSfx('click', sfxEnabled);
    audioEngine.startAmbient('crime');
    onComplete();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Intro gry LOBO"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto bg-[#050508] px-5 py-8 text-zinc-100 select-none sm:px-8 sm:py-12"
    >
      {/* Pure radial gradient spotlight (no expensive blur-3xl over WebGL) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 24%, rgba(217,119,6,0.20), transparent 58%), radial-gradient(ellipse at 80% 80%, rgba(185,28,28,0.12), transparent 52%)',
        }}
      />

      {/* Top Header */}
      <div className="relative z-10 flex w-full max-w-4xl items-center justify-between gap-3 font-mono-dossier text-[11px] uppercase tracking-widest text-amber-400/90">
        <span className="flex min-w-0 items-center gap-2 truncate">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span className="truncate">Tajne Akta · {themeLabel}</span>
        </span>
        <button
          type="button"
          onClick={handleFinish}
          className="shrink-0 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-200 transition hover:border-[var(--accent)] hover:text-white"
        >
          Pomiń [Esc]
        </button>
      </div>

      {/* Center Cinematic Textbox */}
      <div className="relative z-10 my-auto flex max-w-2xl flex-col items-center py-8 text-center">
        <AnimatePresence mode="wait">
          {phase === 1 && (
            <motion.div
              key="p1"
              initial={{ opacity: 0.85, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className="space-y-4"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-amber-500/35 bg-amber-500/10 text-amber-400">
                <FileText className="h-8 w-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-zinc-100 sm:text-3xl">
                Miasto spowite deszczem i dymem…
              </h2>
              <p className="font-mono-dossier text-sm text-zinc-400">
                Klimat: {themeLabel}. Jedna noc, fałszywe alibi i ukryty szyfr na Twoim biurku.
              </p>
            </motion.div>
          )}

          {phase === 2 && (
            <motion.div
              key="p2"
              initial={{ opacity: 0.85, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className="space-y-4"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-red-500/35 bg-red-950/40 text-red-400">
                <Eye className="h-8 w-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-amber-200 sm:text-3xl">
                Każdy rekwizyt kryje wskazówkę
              </h2>
              <p className="font-mono-dossier text-sm text-zinc-400">
                Przesłuchuj świadków, łącz czerwone nici i sprawdzaj kolejność kliknięć w przedmioty 3D.
              </p>
            </motion.div>
          )}

          {phase >= 3 && (
            <motion.div
              key="p3"
              initial={{ opacity: 0.9, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
              className="space-y-6"
            >
              <div className="space-y-2">
                <h1 className="font-display text-5xl font-bold uppercase tracking-[0.18em] text-amber-400 sm:text-7xl">
                  LOBO
                </h1>
                <p className="font-mono-dossier text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
                  Tajne Akta Neo-Noir · {themeLabel}
                </p>
              </div>
              <p className="mx-auto max-w-md font-mono-dossier text-xs leading-relaxed text-zinc-400">
                Lampa płonie, telefon milczy tylko na chwilę. Wróć do biurka i otwórz sprawę.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex min-h-[50px] items-center gap-3 rounded-xl bg-[var(--accent)] px-8 py-3 font-display text-base font-bold uppercase tracking-widest text-[var(--accent-ink)] shadow-lg transition hover:brightness-110 active:scale-[0.98]"
                >
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  <span>Wróć do biurka</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Step Indicator */}
      <div className="relative z-10 flex items-center gap-2">
        {[1, 2, 3].map((step) => (
          <button
            key={step}
            type="button"
            aria-label={`Krok intro ${step}`}
            onClick={() => setPhase(step)}
            className={`h-1.5 rounded-full transition-all ${
              phase === step ? 'w-7 bg-[var(--accent)]' : 'w-2 bg-zinc-700 hover:bg-zinc-500'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
