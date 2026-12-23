'use client';

import { useEffect } from 'react';
import { motion } from 'motion/react';
import { AlertOctagon, ArrowRight, Flame } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';

interface NoirInterludeModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  description: string;
  stingerLabel?: string;
  sfxEnabled?: boolean;
  onDismiss: () => void;
}

export function NoirInterludeModal({
  isOpen,
  title,
  subtitle,
  description,
  stingerLabel,
  sfxEnabled = true,
  onDismiss,
}: NoirInterludeModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        audioEngine.playSfx('click', sfxEnabled);
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onDismiss, sfxEnabled]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          audioEngine.playSfx('click', sfxEnabled);
          onDismiss();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0.9, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-lg overflow-hidden rounded-xl border border-amber-500/45 bg-[#0b0b10] p-6 text-zinc-100 shadow-2xl"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-600 via-amber-500 to-red-600" />

        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
            <AlertOctagon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-widest text-amber-400">
              {subtitle}
            </span>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
              {title}
            </h3>
          </div>
        </div>

        <div className="my-5 rounded-lg border border-zinc-800 bg-zinc-950/85 p-4 text-xs leading-relaxed text-zinc-300">
          {description}
        </div>

        {stingerLabel && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-500/35 bg-red-950/45 px-3 py-2 font-mono-dossier text-xs text-red-200">
            <Flame className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{stingerLabel}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx('click', sfxEnabled);
              onDismiss();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-6 font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110 active:scale-[0.98]"
          >
            <span>Kontynuuj śledztwo</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </motion.div>
    </div>
  );
}
