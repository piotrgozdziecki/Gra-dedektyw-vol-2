'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, FileText, Play, ShieldAlert } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';

interface NoirIntroCinematicProps {
  onComplete: () => void;
  sfxEnabled?: boolean;
}

export function NoirIntroCinematic({ onComplete, sfxEnabled = true }: NoirIntroCinematicProps) {
  const [phase, setPhase] = useState<number>(1);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => {
      if (phase === 1) setPhase(2);
    }, 2800);
    const t2 = setTimeout(() => {
      if (phase === 2) setPhase(3);
    }, 5600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [phase]);

  const handleFinish = () => {
    audioEngine.playSfx('click', sfxEnabled);
    audioEngine.startAmbient('crime');
    setSkipped(true);
    onComplete();
  };

  if (skipped) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#040406] px-6 py-12 text-zinc-100 select-none overflow-hidden"
      >
        {/* Background Atmosphere & Searchlight */}
        <div className="absolute inset-0 pointer-events-none opacity-35 bg-[radial-gradient(circle_at_50%_20%,rgba(212,168,83,0.18),transparent_65%)]" />
        <motion.div
          animate={{
            x: ['-20%', '20%', '-10%'],
            opacity: [0.15, 0.3, 0.2],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-40 left-1/2 h-[120vh] w-[90vw] -translate-x-1/2 rotate-12 bg-gradient-to-b from-amber-200/10 via-amber-500/5 to-transparent blur-3xl pointer-events-none"
        />

        {/* Top Header */}
        <div className="z-10 flex w-full max-w-4xl items-center justify-between font-mono-dossier text-xs uppercase tracking-widest text-amber-500/80">
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 animate-pulse text-amber-400" />
            Tajne Akta · Warszawa 1954
          </span>
          <button
            type="button"
            onClick={handleFinish}
            className="rounded border border-zinc-700/80 bg-zinc-900/85 px-3 py-1.5 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
          >
            Pomiń Intro [Esc]
          </button>
        </div>

        {/* Center Cinematic Textbox */}
        <div className="z-10 my-auto flex max-w-2xl flex-col items-center text-center">
          <AnimatePresence mode="wait">
            {phase === 1 && (
              <motion.div
                key="p1"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="space-y-4"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400">
                  <FileText className="h-8 w-8 animate-pulse" />
                </div>
                <h2 className="font-mono-dossier text-xl font-bold uppercase tracking-wider text-zinc-300 sm:text-2xl">
                  Miasto spowite deszczem i dymem...
                </h2>
                <p className="font-mono-dossier text-sm text-zinc-400">
                  Portiernia na Pradze. Ciało portiera na betonowej podłodze. Każdy zegarek kłamie.
                </p>
              </motion.div>
            )}

            {phase === 2 && (
              <motion.div
                key="p2"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="space-y-4"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-950/40 border border-red-500/30 text-red-400">
                  <Eye className="h-8 w-8" />
                </div>
                <h2 className="font-mono-dossier text-xl font-bold uppercase tracking-wider text-amber-200 sm:text-2xl">
                  Trzy alibi, cztery ukryte dowody
                </h2>
                <p className="font-mono-dossier text-sm text-zinc-400">
                  Masz pięć rund, by połączyć czerwone nici, przesłuchać podejrzanych i uniknąć zasadzki.
                </p>
              </motion.div>
            )}

            {phase >= 3 && (
              <motion.div
                key="p3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <h1 className="font-mono-dossier text-4xl font-extrabold uppercase tracking-widest text-amber-400 sm:text-6xl drop-shadow-[0_0_25px_rgba(212,168,83,0.35)]">
                    LOBO
                  </h1>
                  <p className="font-mono-dossier text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
                    Tajne Akta Neo-Noir · Wersja HD
                  </p>
                </div>
                <p className="mx-auto max-w-md font-mono-dossier text-xs text-zinc-400">
                  Biurko czeka. Kawę nalano. Rozpocznij śledztwo w najwyższej rozdzielczości z pełnym post-processingiem i dźwiękiem środowiskowym.
                </p>
                <div className="pt-4">
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="group inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 px-8 py-4 font-mono-dossier text-sm font-bold uppercase tracking-widest text-zinc-950 shadow-[0_0_35px_rgba(212,168,83,0.45)] transition hover:scale-105 active:scale-95"
                  >
                    <Play className="h-5 w-5 fill-zinc-950" />
                    <span>Ocknij się przy biurku</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Footer Indicators */}
        <div className="z-10 flex items-center gap-2 font-mono-dossier text-[10px] text-zinc-500">
          <span>Fazowanie kinowe aktywne</span>
          <span>·</span>
          <span>Środowisko Web Audio v2</span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
