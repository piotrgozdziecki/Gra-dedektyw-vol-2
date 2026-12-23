'use client';

import { useState } from 'react';
import { ArrowRight, GitBranch, Trash2 } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import {
  addEvidenceLink,
  HYPOTHESIS_OPTIONS,
  removeEvidenceLink,
  type EvidenceLink,
  type HypothesisLabel,
} from '@/src/lib/solo-new-mechanics';
import type { EvidenceCard, NpcSuspect } from '@/src/types/game';

interface SoloRedThreadsPanelProps {
  evidence: EvidenceCard[];
  suspects: NpcSuspect[];
  links: EvidenceLink[];
  sfxEnabled: boolean;
  onChange: (next: EvidenceLink[]) => void;
}

function truncateLabel(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export function SoloRedThreadsPanel({
  evidence,
  suspects,
  links,
  sfxEnabled,
  onChange,
}: SoloRedThreadsPanelProps) {
  const [selectedEvId, setSelectedEvId] = useState(evidence[0]?.id ?? '');
  const [selectedSuspectId, setSelectedSuspectId] = useState(suspects[0]?.id ?? '');
  const [label, setLabel] = useState<HypothesisLabel>('Kłamie o godzinie');

  const handleConnect = () => {
    if (!selectedEvId || !selectedSuspectId) return;
    audioEngine.playSfx('threadPull', sfxEnabled);
    audioEngine.vibrate(20);
    onChange(addEvidenceLink(links, selectedEvId, selectedSuspectId, label));
  };

  const evIndexMap = new Map(evidence.map((e, i) => [e.id, i]));
  const susIndexMap = new Map(suspects.map((s, i) => [s.id, i]));
  const rowCount = Math.max(evidence.length, suspects.length, 2);
  const svgHeight = Math.max(176, rowCount * 44);

  const linkCountForEv = (evId: string) => links.filter((l) => l.evidenceId === evId).length;
  const linkCountForSus = (susId: string) => links.filter((l) => l.suspectId === susId).length;

  return (
    <section
      aria-label="Czerwone nici powiązań"
      className="space-y-3 rounded-xl border border-zinc-800 bg-[var(--surface)]/95 p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-red-500" aria-hidden="true" />
          <h3 className="font-display text-base font-bold uppercase tracking-wider text-zinc-100">
            Czerwone nici powiązań
          </h3>
        </div>
        <span className="font-mono-dossier text-[11px] tabular-nums text-zinc-400">
          {links.length}/8 połączeń
        </span>
      </div>

      <p className="text-xs leading-relaxed text-zinc-400">
        Kliknij dowód i podejrzanego na tablicy (lub wybierz z list), wskaż hipotezę i napnij nić. Celne nici dają premię punktową w finale.
      </p>

      {/* Mobile Tactile Board (clean 2-column tap cards — zero squished SVG text on phones) */}
      <div className="grid grid-cols-2 gap-2 sm:hidden" data-testid="red-threads-mobile-board">
        <div className="space-y-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/95 p-2">
          <div className="font-mono-dossier text-[9px] font-bold uppercase tracking-wider text-[var(--accent)]">
            1. Dowody ({evidence.length})
          </div>
          <div className="space-y-1">
            {evidence.map((ev) => {
              const selected = selectedEvId === ev.id;
              const count = linkCountForEv(ev.id);
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEvId(ev.id)}
                  className={`flex min-h-[36px] w-full items-center justify-between gap-1 rounded border px-2 py-1 text-left text-[11px] leading-tight transition ${
                    selected
                      ? 'border-[var(--accent)] bg-amber-950/40 text-amber-100'
                      : count > 0
                        ? 'border-red-800/70 bg-red-950/20 text-zinc-200'
                        : 'border-zinc-800 bg-zinc-900/60 text-zinc-400'
                  }`}
                >
                  <span className="line-clamp-2 min-w-0 font-medium">{ev.title}</span>
                  {count > 0 && (
                    <span className="shrink-0 font-mono-dossier text-[9px] font-bold text-red-400">
                      {count}×
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/95 p-2">
          <div className="font-mono-dossier text-[9px] font-bold uppercase tracking-wider text-red-400">
            2. Podejrzani ({suspects.length})
          </div>
          <div className="space-y-1">
            {suspects.map((sus) => {
              const selected = selectedSuspectId === sus.id;
              const count = linkCountForSus(sus.id);
              return (
                <button
                  key={sus.id}
                  type="button"
                  onClick={() => setSelectedSuspectId(sus.id)}
                  className={`flex min-h-[36px] w-full items-center justify-between gap-1 rounded border px-2 py-1 text-left text-[11px] leading-tight transition ${
                    selected
                      ? 'border-red-500 bg-red-950/45 text-red-100'
                      : count > 0
                        ? 'border-red-800/70 bg-red-950/20 text-zinc-200'
                        : 'border-zinc-800 bg-zinc-900/60 text-zinc-400'
                  }`}
                >
                  <span className="line-clamp-2 min-w-0 font-medium">{sus.name}</span>
                  {count > 0 && (
                    <span className="shrink-0 font-mono-dossier text-[9px] font-bold text-red-400">
                      {count}×
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick Hypothesis Chips */}
      <div className="space-y-1.5">
        <div className="font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-400 sm:hidden">
          3. Hipoteza połączenia
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {HYPOTHESIS_OPTIONS.map((opt) => {
            const active = label === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setLabel(opt)}
                className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-center font-mono-dossier text-[10px] font-bold tracking-wide transition ${
                  active
                    ? 'border-red-500 bg-red-950/55 text-red-100'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Connector Controls (dropdowns hidden on narrow phones where tactile tap cards handle selection) */}
      <div className="grid gap-2 sm:grid-cols-4">
        <select
          aria-label="Wybierz dowód"
          value={selectedEvId}
          onChange={(e) => setSelectedEvId(e.target.value)}
          className="hidden min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-red-500 focus:outline-none sm:block"
        >
          {evidence.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Wybierz podejrzanego"
          value={selectedSuspectId}
          onChange={(e) => setSelectedSuspectId(e.target.value)}
          className="hidden min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-red-500 focus:outline-none sm:block"
        >
          {suspects.map((sus) => (
            <option key={sus.id} value={sus.id}>
              {sus.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Wybierz hipotezę"
          value={label}
          onChange={(e) => setLabel(e.target.value as HypothesisLabel)}
          className="hidden min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-red-500 focus:outline-none sm:block"
        >
          {HYPOTHESIS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <button
          type="button"
          data-testid="connect-red-thread"
          onClick={handleConnect}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-red-700 px-3 font-display text-sm font-bold uppercase tracking-wider text-zinc-100 transition hover:bg-red-600 active:scale-[0.99]"
        >
          <span>Napnij nić</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Desktop / Tablet Proportional Corkboard SVG */}
      <div className="relative hidden overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 p-3 sm:block">
        <svg
          aria-hidden="true"
          viewBox={`0 0 640 ${svgHeight}`}
          className="pointer-events-none h-auto max-h-[240px] w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          {evidence.map((ev, idx) => {
            const y = 28 + idx * 40;
            const active = selectedEvId === ev.id;
            return (
              <g key={ev.id}>
                <rect
                  x="10"
                  y={y - 14}
                  width="196"
                  height="28"
                  rx="6"
                  fill={active ? '#271a0a' : '#111116'}
                  stroke={active ? '#d97706' : '#27272a'}
                  strokeWidth="1.2"
                />
                <circle cx="24" cy={y} r="4.5" fill="#d97706" />
                <text x="36" y={y + 4} fill="#e4e4e7" fontSize="11.5" fontFamily="monospace">
                  {truncateLabel(ev.title, 22)}
                </text>
              </g>
            );
          })}

          {suspects.map((sus, idx) => {
            const y = 28 + idx * 40;
            const active = selectedSuspectId === sus.id;
            return (
              <g key={sus.id}>
                <rect
                  x="434"
                  y={y - 14}
                  width="196"
                  height="28"
                  rx="6"
                  fill={active ? '#2a0f12' : '#111116'}
                  stroke={active ? '#ef4444' : '#27272a'}
                  strokeWidth="1.2"
                />
                <circle cx="616" cy={y} r="4.5" fill="#ef4444" />
                <text
                  x="604"
                  y={y + 4}
                  fill="#e4e4e7"
                  fontSize="11.5"
                  textAnchor="end"
                  fontFamily="monospace"
                >
                  {truncateLabel(sus.name, 20)}
                </text>
              </g>
            );
          })}

          {links.map((link) => {
            const eIdx = evIndexMap.get(link.evidenceId) ?? 0;
            const sIdx = susIndexMap.get(link.suspectId) ?? 0;
            const y1 = 28 + eIdx * 40;
            const y2 = 28 + sIdx * 40;
            const midY = (y1 + y2) * 0.5 + 14;
            return (
              <g key={link.id}>
                <path
                  d={`M 206 ${y1} Q 320 ${midY} 434 ${y2}`}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="2.4"
                  strokeOpacity="0.9"
                />
              </g>
            );
          })}
        </svg>
      </div>

      {links.length > 0 && (
        <ul className="space-y-1.5">
          {links.map((link) => {
            const evTitle = evidence.find((e) => e.id === link.evidenceId)?.title ?? link.evidenceId;
            const susName = suspects.find((s) => s.id === link.suspectId)?.name ?? link.suspectId;
            return (
              <li
                key={link.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-red-900/50 bg-zinc-950 px-3 py-2 text-xs sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5 sm:space-y-0">
                  <div className="flex flex-wrap items-center gap-1 text-zinc-200">
                    <span className="font-semibold text-[var(--accent)]">{evTitle}</span>
                    <span className="text-red-500" aria-hidden="true">→</span>
                    <span className="font-semibold text-zinc-100">{susName}</span>
                  </div>
                  <span className="inline-block rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono-dossier text-[10px] text-zinc-300">
                    {link.label}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Usuń nić ${evTitle} - ${susName}`}
                  onClick={() => onChange(removeEvidenceLink(links, link.id))}
                  className="min-h-[32px] min-w-[32px] shrink-0 p-1.5 text-zinc-500 transition hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
