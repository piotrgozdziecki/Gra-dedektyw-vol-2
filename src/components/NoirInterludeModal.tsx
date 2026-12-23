'use client';

import { motion, AnimatePresence } from 'motion/react';
import { AlertOctagon, Flame, ArrowRight } from 'lucide-react';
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
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-amber-500/40 bg-zinc-950 p-6 text-zinc-100 shadow-[0_0_50px_rgba(0,0,0,0.9)]"
        >
          {/* Top Red Glow Accent */}
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-red-600 via-amber-500 to-red-600" />

          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <AlertOctagon className="h-6 w-6 animate-pulse" />
            </div>
            <div className="space-y-1.5">
              <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-widest text-amber-400">
                {subtitle}
              </span>
              <h3 className="font-mono-dossier text-xl font-bold uppercase tracking-wider text-zinc-100">
                {title}
              </h3>
            </div>
          </div>

          <div className="my-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 font-mono-dossier text-xs leading-relaxed text-zinc-300">
            {description}
          </div>

          {stingerLabel && (
            <div className="mb-6 flex items-center gap-2 rounded-lg bg-red-950/40 border border-red-500/30 px-3 py-2 font-mono-dossier text-xs text-red-300">
              <Flame className="h-4 w-4 shrink-0 text-red-400" />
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
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 font-mono-dossier text-xs font-bold uppercase tracking-widest text-zinc-950 shadow-[0_0_20px_rgba(212,168,83,0.3)] transition hover:bg-amber-400 active:scale-95"
            >
              <span>Kontynuuj śledztwo</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
