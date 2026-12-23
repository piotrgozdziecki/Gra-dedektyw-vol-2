'use client';

import { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Check, Compass, Search, Sparkles } from 'lucide-react';
import { emitNoirPropClick } from '@/src/engine/noir-engine-bus';
import type { RoomClueItem, RoomHotspotId } from '@/src/lib/room-search';

interface SoloRoomSearchOverlayProps {
  caseTitle: string;
  clues: readonly RoomClueItem[];
  inspectedSpots: readonly RoomHotspotId[];
  activeFinding: RoomClueItem | null;
  onClose: () => void;
}

export function SoloRoomSearchOverlay({
  caseTitle,
  clues,
  inspectedSpots,
  activeFinding,
  onClose,
}: SoloRoomSearchOverlayProps) {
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

  const foundCount = inspectedSpots.length;

  return (
    <div
      role="region"
      aria-label="Tryb przeszukiwania pokoju 3D"
      className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6"
    >
      {/* Top Exploration Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-zinc-700/90 bg-[#09090d]/92 px-3.5 py-2 shadow-xl">
          <Compass className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <div className="min-w-0">
            <div className="font-mono-dossier text-[10px] font-bold uppercase tracking-widest text-[var(--accent)]">
              Przeszukaj Pokój 3D · {foundCount}/4
            </div>
            <div className="truncate text-xs font-medium text-zinc-200">{caseTitle}</div>
          </div>
        </div>

        <button
          type="button"
          data-testid="exit-room-search"
          onClick={onClose}
          className="pointer-events-auto inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] shadow-lg transition hover:brightness-110 active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Wróć do akt [Esc]</span>
        </button>
      </div>

      {/* Active Finding Toast Card (leaves center 3D desk wide open for pointer/touch!) */}
      <div className="pointer-events-none mx-auto flex w-full max-w-2xl flex-col gap-2.5">
        {activeFinding && (
          <motion.div
            key={activeFinding.propId}
            initial={{ opacity: 0.9, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto rounded-xl border border-[var(--accent)]/65 bg-[#0a0a0f]/95 p-4 text-zinc-100 shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span className="font-display text-base font-bold uppercase tracking-wide text-amber-200">
                  {activeFinding.spotTitle}
                </span>
              </div>
              <span className="font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-400">
                {activeFinding.locationLabel}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-200">{activeFinding.finding}</p>
          </motion.div>
        )}

        {/* Bottom Interactive Hotspot Radar Dock */}
        <div className="pointer-events-auto rounded-xl border border-zinc-800/95 bg-[#09090d]/92 p-3 shadow-2xl">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              Przeciągnij, aby rozejrzeć się w 3D · kółko myszy przybliża · kliknij podświetlony obiekt
            </span>
            <span className="text-[var(--accent)]">3 tropy = +1 Lupa</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {clues.map((spot) => {
              const inspected = inspectedSpots.includes(spot.propId);
              const isSelected = activeFinding?.propId === spot.propId;
              return (
                <button
                  key={spot.propId}
                  type="button"
                  data-testid={`room-spot-${spot.propId}`}
                  onClick={() => emitNoirPropClick(spot.propId)}
                  className={`flex min-h-[42px] items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-amber-100'
                      : inspected
                        ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-[var(--accent)] hover:text-white'
                  }`}
                >
                  <span className="min-w-0 truncate font-medium">{spot.spotTitle}</span>
                  {inspected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400/80" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
