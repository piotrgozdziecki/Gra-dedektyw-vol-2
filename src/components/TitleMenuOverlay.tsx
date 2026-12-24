'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronRight,
  Dice5,
  Eye,
  EyeOff,
  Film,
  Fingerprint,
  History,
  KeyRound,
  Play,
  QrCode,
  RotateCcw,
  Search,
  Settings,
  Smartphone,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  CUSTOM_MOOD_CHIPS,
  GAME_MODES,
  QUICK_SCENARIOS,
  THEMES,
  getIntensityMeta,
  getThemeMeta,
} from '@/src/lib/constants';
import { audioEngine } from '@/src/lib/audio';
import {
  emitNoirPropClick,
  emitPropAction,
  getRenderEngineQuality,
  setRenderEngineQuality,
  subscribeNoirPropClick,
  subscribeRenderEngineQuality,
  type NoirPropId,
  type PropActionKind,
  type RenderEngineQuality,
} from '@/src/engine/noir-engine-bus';
import { PROP_LABELS_PL } from '@/src/lib/secrets';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import type { SettingsTab } from './SettingsDrawer';
import { ThemeArtwork } from './ThemeArtwork';
import type {
  GameMode,
  GameSettings,
  PassPlayActiveState,
  SoloActiveState,
  SoloStats,
  ThemeCategory,
  ThemeSlug,
} from '@/src/types/game';

type ActiveDrawer = 'none' | 'modes' | 'themes';

const FILTER_CATS: Array<{ id: 'all' | ThemeCategory; label: string }> = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'crime', label: 'Kryminał' },
  { id: 'unhinged', label: 'Ostre' },
  { id: 'horror', label: 'Groza' },
  { id: 'scifi', label: 'Sci-Fi' },
];

const ENGINE_OPTIONS: Array<{ id: RenderEngineQuality; label: string }> = [
  { id: 'cinematic', label: 'Kinowy' },
  { id: 'balanced', label: 'Zbalansowany' },
  { id: 'performance', label: 'Szybki' },
];

const QUICK_PROP_CHIPS: readonly NoirPropId[] = [
  'phone',
  'clock',
  'lamp',
  'tape',
  'tumbler',
  'magnifier',
  'gavel',
  'board',
  'dossier',
];

interface TitleMenuOverlayProps {
  settings: GameSettings;
  previewTheme: ThemeSlug | null;
  mounted: boolean;
  savedSolo: SoloActiveState | null;
  savedPassPlay: PassPlayActiveState | null;
  soloStats: SoloStats;
  nick: string;
  displayAvatar: string;
  joinCode: string;
  errorMsg: string;
  inspectMode: boolean;
  onToggleInspect: () => void;
  onJoinCodeChange: (val: string) => void;
  onSettingsChange: (next: GameSettings) => void;
  onPreviewTheme: (slug: ThemeSlug | null) => void;
  onPreviewStage: (stage: NoirCameraStage | null) => void;
  onStartSolo: (override?: GameSettings) => void;
  onResumeSolo: () => void;
  onOpenPassPlay: () => void;
  onCreateMulti: () => void;
  onJoinMulti: () => void;
  onRollHell: () => void;
  onOpenHistory: () => void;
  onOpenProfile: () => void;
  onOpenSettingsTab: (tab: SettingsTab) => void;
  onToggleMute: () => void;
  secretUnlockedCount: number;
  secretToast?: string;
  onOpenIntro: () => void;
  onOpenSecrets: () => void;
  onPropInteract?: (prop: NoirPropId) => void;
}

function ModeIcon({ id }: { id: GameMode }) {
  if (id === 'solo_action') return <Zap className="h-4 w-4 shrink-0" />;
  if (id === 'solo_interrogate') return <Fingerprint className="h-4 w-4 shrink-0" />;
  return <Search className="h-4 w-4 shrink-0" />;
}

export function TitleMenuOverlay({
  settings,
  previewTheme,
  mounted,
  savedSolo,
  savedPassPlay,
  soloStats,
  nick,
  displayAvatar,
  joinCode,
  errorMsg,
  inspectMode,
  onToggleInspect,
  onJoinCodeChange,
  onSettingsChange,
  onPreviewTheme,
  onPreviewStage,
  onStartSolo,
  onResumeSolo,
  onOpenPassPlay,
  onCreateMulti,
  onJoinMulti,
  onRollHell,
  onOpenHistory,
  onOpenProfile,
  onOpenSettingsTab,
  onToggleMute,
  secretUnlockedCount,
  secretToast,
  onOpenIntro,
  onOpenSecrets,
  onPropInteract,
}: TitleMenuOverlayProps) {
  const [drawer, setDrawer] = useState<ActiveDrawer>('none');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ThemeCategory>('all');
  const engineQuality = useSyncExternalStore(
    subscribeRenderEngineQuality,
    getRenderEngineQuality,
    (): RenderEngineQuality => 'cinematic'
  );

  const effectiveTheme = previewTheme ?? settings.theme;
  const themeMeta = getThemeMeta(effectiveTheme);
  const intensityMeta = getIntensityMeta(settings.intensity);
  const activeModeMeta = GAME_MODES.find((m) => m.id === settings.mode) ?? GAME_MODES[0];
  const soloModes = GAME_MODES.filter((m) => m.group === 'solo');
  const filteredThemes =
    categoryFilter === 'all'
      ? THEMES
      : THEMES.filter((t) => t.category === categoryFilter || t.slug === 'custom');

  // Keyboard shortcuts on title screen: Enter/Space to start when no drawer/input focused, H to inspect 3D, Esc to close drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (drawer !== 'none') {
          e.preventDefault();
          setDrawer('none');
          onPreviewStage(null);
          onPreviewTheme(null);
        } else if (inspectMode) {
          e.preventDefault();
          onToggleInspect();
        }
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        if (drawer === 'none') {
          e.preventDefault();
          onToggleInspect();
        }
        return;
      }

      if (drawer === 'none' && !inspectMode && (e.key === 'Enter' || e.key === ' ')) {
        // Only trigger if focus isn't already on another button (let buttons handle their own Enter/Space)
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        onStartSolo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawer, inspectMode, onPreviewStage, onPreviewTheme, onStartSolo, onToggleInspect]);

  useEffect(() => {
    return subscribeNoirPropClick((prop) => {
      if (drawer !== 'none') return;
      let action: PropActionKind = 'inspect';
      if (prop === 'lamp') {
        audioEngine.playSfx('lampClick', settings.sfxEnabled);
        action = 'lamp_toggle';
      } else if (prop === 'dossier') {
        audioEngine.playSfx('stampSlam', settings.sfxEnabled);
        action = 'sign';
      } else if (prop === 'board') {
        audioEngine.playSfx('threadPull', settings.sfxEnabled);
        action = 'inspect';
      } else if (prop === 'tape') {
        audioEngine.playSfx('leakRadio', settings.sfxEnabled);
        action = 'tape_burst';
      } else if (prop === 'gavel') {
        audioEngine.playSfx('gavel', settings.sfxEnabled);
        action = 'strike';
      } else if (prop === 'phone') {
        audioEngine.playSfx('alarm', settings.sfxEnabled);
        action = 'dial';
      } else if (prop === 'clock') {
        audioEngine.playSfx('coinClink', settings.sfxEnabled);
        action = 'time_spin';
      } else if (prop === 'tumbler') {
        audioEngine.playSfx('coinClink', settings.sfxEnabled);
        action = 'swirl';
      } else if (prop === 'magnifier') {
        audioEngine.playSfx('click', settings.sfxEnabled);
        action = 'sweep';
      } else {
        audioEngine.playSfx('click', settings.sfxEnabled);
      }
      emitPropAction({ propId: prop, action });
      onPropInteract?.(prop);
    });
  }, [drawer, onPropInteract, settings.sfxEnabled]);

  const handleEngineChange = (q: RenderEngineQuality) => {
    setRenderEngineQuality(q);
  };

  const openDrawer = (next: ActiveDrawer) => {
    if (drawer === next) {
      setDrawer('none');
      onPreviewStage(null);
      return;
    }
    setDrawer(next);
    if (next === 'modes') onPreviewStage('solo_podejrzani');
    else if (next === 'themes') onPreviewStage('solo_akta');
    else onPreviewStage(null);
  };

  const hasSavedGame = mounted && Boolean(savedSolo || (savedPassPlay && !savedPassPlay.finale));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between gap-4 overflow-y-auto px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-8 lg:p-10">
      {/* Top quiet utility strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="menu-open-intro"
            onClick={onOpenIntro}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 px-2.5 text-xs font-medium text-zinc-200 transition hover:border-[var(--accent)] hover:text-white"
          >
            <Film className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Intro</span>
          </button>
          <button
            type="button"
            data-testid="menu-open-secrets"
            onClick={onOpenSecrets}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 px-2.5 text-xs font-medium text-zinc-200 transition hover:border-[var(--accent)] hover:text-white"
          >
            <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="tabular-nums">Sekrety {secretUnlockedCount}/4</span>
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleInspect}
            aria-label={inspectMode ? 'Pokaż menu' : 'Ukryj menu i obejrzyj scenę 3D'}
            title="Widok 3D (H)"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 text-zinc-300 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {inspectMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.subtitlesOnly ? 'Włącz dźwięk' : 'Wycisz lektora'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 text-zinc-300 transition hover:border-[var(--accent)]"
          >
            {settings.subtitlesOnly ? (
              <VolumeX className="h-4 w-4 text-zinc-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-[var(--accent)]" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label="Archiwum spraw"
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 px-2.5 text-xs font-medium text-zinc-200 transition hover:border-[var(--accent)]"
          >
            <History className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="hidden tabular-nums sm:inline">
              Archiwum{soloStats.played > 0 ? ` · ${soloStats.played}` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Profil gracza"
            className="inline-flex h-10 items-center gap-2 rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 pl-1.5 pr-2.5 text-xs font-medium text-zinc-200 transition hover:border-[var(--accent)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={displayAvatar} alt="" className="h-7 w-7 rounded-sm object-cover" />
            <span className="hidden max-w-[96px] truncate sm:inline">{nick || 'Śledczy'}</span>
            {!nick && <User className="hidden h-3 w-3 text-zinc-500 sm:hidden" />}
          </button>
          <button
            type="button"
            onClick={() => onOpenSettingsTab('intensity')}
            aria-label="Ustawienia"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-800/90 bg-[#0a0a0e]/88 text-zinc-300 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live secret sequence discovery toast */}
      {secretToast && (
        <div
          role="status"
          className="pointer-events-auto mx-auto flex max-w-md items-center gap-2.5 rounded-lg border border-[var(--accent)]/70 bg-[#0d0c10]/95 px-3.5 py-2 text-xs text-amber-100 shadow-lg"
        >
          <KeyRound className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">{secretToast}</span>
          <button
            type="button"
            onClick={onOpenSecrets}
            className="shrink-0 font-mono-dossier text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] hover:underline"
          >
            Otwórz
          </button>
        </div>
      )}

      {/* Main left-anchored Game Title & Minimalist Menu Rail — ALWAYS visible immediately (no opacity-0 gate!) */}
      {!inspectMode && (
        <div
          data-testid="title-menu-rail"
          className="pointer-events-auto my-auto w-full max-w-[400px] rounded-xl border border-zinc-800/65 bg-[#09090d]/72 p-4 shadow-2xl sm:border-transparent sm:bg-transparent sm:p-0 sm:shadow-none"
        >
          {/* Custom inline SVG title lockup */}
          <div className="mb-4 sm:mb-5">
              <svg
                viewBox="0 0 360 94"
                role="img"
                aria-label="LOBO"
                className="h-auto w-[240px] drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] sm:w-[310px]"
              >
                <g transform="translate(2, 12)">
                  <circle
                    cx="32"
                    cy="34"
                    r="27"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="32"
                    cy="34"
                    r="11"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="2.2"
                  />
                  <circle cx="32" cy="34" r="3.5" fill="#dc2626" />
                  <line x1="32" y1="2" x2="32" y2="18" stroke="var(--accent)" strokeWidth="2.2" />
                  <line x1="32" y1="50" x2="32" y2="66" stroke="var(--accent)" strokeWidth="2.2" />
                  <line x1="0" y1="34" x2="16" y2="34" stroke="var(--accent)" strokeWidth="2.2" />
                  <line x1="48" y1="34" x2="64" y2="34" stroke="var(--accent)" strokeWidth="2.2" />
                </g>
                <text
                  x="84"
                  y="72"
                  fill="var(--ink)"
                  style={{
                    fontFamily: 'var(--font-oswald), Oswald, sans-serif',
                    fontSize: '74px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                  }}
                >
                  LOBO
                </text>
                <line
                  x1="84"
                  y1="86"
                  x2="338"
                  y2="86"
                  stroke="#dc2626"
                  strokeWidth="2.5"
                  opacity="0.85"
                />
              </svg>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-zinc-100 [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
                <span className="font-semibold text-[var(--accent)]">{activeModeMeta.label}</span>
                <span aria-hidden="true" className="text-zinc-500">·</span>
                <span>{themeMeta.label}</span>
                <span aria-hidden="true" className="text-zinc-500">·</span>
                <span
                  className={`tabular-nums font-semibold ${
                    settings.intensity >= 4 ? 'text-red-400' : ''
                  }`}
                  style={settings.intensity >= 4 ? undefined : { color: intensityMeta.color }}
                >
                  Ostrość {settings.intensity}/4
                </span>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-3 rounded-md border border-red-800/80 bg-red-950/85 px-3 py-2 text-xs text-red-100"
              >
                {errorMsg}
              </div>
            )}

            {/* Vertical film-menu rail (<= 4 concise actions, crisp focus rings) */}
            <nav aria-label="Menu główne gry" className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                data-testid="hero-start-solo"
                onClick={() => onStartSolo()}
                className="group flex min-h-[56px] w-full items-center justify-between rounded-md bg-[var(--accent)] px-5 text-left font-display text-xl font-bold uppercase tracking-[0.12em] text-[var(--accent-ink)] shadow-[0_14px_34px_-12px_var(--glow)] transition hover:brightness-110 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Play className="h-4 w-4 fill-current" />
                  Rozpocznij śledztwo
                </span>
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </button>

              {hasSavedGame && savedSolo && (
                <button
                  type="button"
                  onClick={onResumeSolo}
                  className="group flex min-h-[46px] w-full items-center justify-between rounded-md border border-[var(--accent)]/60 bg-[#0d0d12]/90 px-4 text-left text-sm font-semibold text-amber-200 transition hover:bg-amber-950/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span className="truncate">Kontynuuj: {savedSolo.caseData.title}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-70" />
                </button>
              )}

              {hasSavedGame && !savedSolo && savedPassPlay && !savedPassPlay.finale && (
                <button
                  type="button"
                  onClick={onOpenPassPlay}
                  className="group flex min-h-[46px] w-full items-center justify-between rounded-md border border-[var(--accent)]/60 bg-[#0d0d12]/90 px-4 text-left text-sm font-semibold text-amber-200 transition hover:bg-amber-950/45"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span className="truncate">Wznów Pass &amp; Play</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-70" />
                </button>
              )}

              <button
                type="button"
                data-testid="menu-open-modes"
                onClick={() => openDrawer('modes')}
                className={`group flex min-h-[48px] w-full items-center justify-between rounded-md border px-4 text-left font-display text-base font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  drawer === 'modes'
                    ? 'border-[var(--accent)] bg-[#14141b]/95 text-[var(--accent)]'
                    : 'border-zinc-800/90 bg-[#0a0a0e]/85 text-zinc-100 hover:border-zinc-600'
                }`}
              >
                <span className="whitespace-nowrap">Tryb gry</span>
                <span className="flex items-center gap-1.5 font-sans text-xs font-normal tracking-normal text-zinc-400">
                  {activeModeMeta.label}
                  <ChevronRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>

              <button
                type="button"
                data-testid="menu-open-themes"
                onClick={() => openDrawer('themes')}
                className={`group flex min-h-[48px] w-full items-center justify-between rounded-md border px-4 text-left font-display text-base font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  drawer === 'themes'
                    ? 'border-[var(--accent)] bg-[#14141b]/95 text-[var(--accent)]'
                    : 'border-zinc-800/90 bg-[#0a0a0e]/85 text-zinc-100 hover:border-zinc-600'
                }`}
              >
                <span className="whitespace-nowrap">Klimat i sprawa</span>
                <span className="flex items-center gap-1.5 font-sans text-xs font-normal tracking-normal text-zinc-400">
                  {themeMeta.label}
                  <ChevronRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            </nav>

            {/* Quick action inline row */}
            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-300">
              <button
                type="button"
                onClick={onRollHell}
                className="inline-flex items-center gap-1.5 font-medium text-red-300 transition hover:text-red-200"
              >
                <Dice5 className="h-3.5 w-3.5" />
                Losuj piekło
              </button>
              <span aria-hidden="true" className="text-zinc-700">·</span>
              <button
                type="button"
                onClick={onOpenPassPlay}
                className="inline-flex items-center gap-1.5 text-zinc-300 transition hover:text-[var(--accent)]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Pass &amp; Play
              </button>
              <span aria-hidden="true" className="text-zinc-700">·</span>
              <button
                type="button"
                onClick={onCreateMulti}
                className="inline-flex items-center gap-1.5 text-zinc-300 transition hover:text-[var(--accent)]"
              >
                <QrCode className="h-3.5 w-3.5" />
                Pokój QR
              </button>
            </div>

            {/* Interactive 3D desk prop chips — quick access for mobile & secret cipher hunts */}
            <div className="mt-4 border-t border-zinc-800/75 pt-3">
              <div className="mb-2 flex items-center justify-between gap-2 font-mono-dossier text-[10px] uppercase tracking-widest text-zinc-400">
                <span>Rekwizyty biurka 3D</span>
                <button
                  type="button"
                  onClick={onOpenSecrets}
                  className="text-[var(--accent)] hover:underline"
                >
                  Szyfr {secretUnlockedCount}/4
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROP_CHIPS.map((propId) => (
                  <button
                    key={propId}
                    type="button"
                    onClick={() => emitNoirPropClick(propId)}
                    className="rounded border border-zinc-800/90 bg-[#0b0b10]/85 px-2 py-1 font-mono-dossier text-[10px] text-zinc-300 transition hover:border-[var(--accent)] hover:text-amber-200 active:scale-95"
                  >
                    {PROP_LABELS_PL[propId]}
                  </button>
                ))}
              </div>
            </div>
        </div>
      )}

      {inspectMode && (
        <div className="pointer-events-auto my-auto flex flex-col items-center justify-center gap-3 self-center">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onToggleInspect}
              className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] shadow-lg transition hover:brightness-110 active:scale-95"
            >
              <EyeOff className="h-4 w-4" />
              <span>Pokaż menu główne</span>
            </button>
            <button
              type="button"
              onClick={() => onStartSolo()}
              className="flex min-h-[44px] items-center gap-2 rounded-lg border border-amber-500/55 bg-[#0b0b10]/90 px-5 font-display text-sm font-bold uppercase tracking-widest text-amber-300 shadow-lg transition hover:bg-zinc-900 active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Rozpocznij śledztwo</span>
            </button>
          </div>
          <p className="font-mono-dossier text-[11px] text-zinc-300 [text-shadow:0_2px_8px_rgba(0,0,0,0.9)]">
            Dotknij telefon, budzik, lampę lub młotek — biurko skrywa szyfr
          </p>
        </div>
      )}

      {/* Bottom borderless hint + compact rendering engine switcher */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-between">
        <p className="hidden font-mono-dossier text-[11px] tracking-wide text-zinc-400 sm:block">
          Enter Start · H Widok 3D · Esc Zamknij panel
        </p>

        <div
          role="radiogroup"
          aria-label="Tryb silnika grafiki"
          className="pointer-events-auto flex items-center gap-1 rounded-md border border-zinc-800/90 bg-[#0a0a0e]/85 p-1"
        >
          {ENGINE_OPTIONS.map((opt) => {
            const active = engineQuality === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleEngineChange(opt.id)}
                className={`min-h-[30px] whitespace-nowrap rounded px-2.5 text-[11px] font-semibold transition-colors duration-75 ${
                  active
                    ? 'bg-[var(--accent)] text-zinc-950 shadow-sm'
                    : 'text-zinc-300 hover:bg-zinc-800/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Slide-Over Drawer: Mode Picker */}
      <AnimatePresence>
        {drawer === 'modes' && (
          <motion.aside
            key="drawer-modes"
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 28 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Wybór trybu gry"
            className="pointer-events-auto fixed inset-y-4 right-4 z-30 flex w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-zinc-700/80 bg-[#0a0a0f]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-wider text-zinc-100">
                  Wybierz tryb
                </h2>
                <p className="text-xs text-zinc-400">Dla 1 gracza lub całej grupy przy stole</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawer('none');
                  onPreviewStage(null);
                }}
                aria-label="Zamknij panel trybów"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-zinc-800 text-zinc-300 hover:border-[var(--accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Solo · 1 gracz
                </div>
                {soloModes.map((m) => {
                  const active = settings.mode === m.id;
                  const desc =
                    m.id === 'solo_action'
                      ? 'Szybkie wybory ryzyko/zysk z nerwami, konsekwencjami i finałem.'
                      : m.id === 'solo_interrogate'
                        ? 'Wykryj kłamstwo pod presją czasu. Wachlarz 5 kart taktycznych.'
                        : 'Polaroidy podejrzanych, macierz sprzeczności, nici i werdykt.';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onSettingsChange({ ...settings, mode: m.id });
                        onPreviewStage(
                          m.id === 'solo_interrogate'
                            ? 'solo_podejrzani'
                            : m.id === 'solo_action'
                              ? 'solo_werdykt'
                              : 'solo_akta'
                        );
                      }}
                      className={`flex w-full items-start gap-3 rounded-md border p-3.5 text-left transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <span className={`mt-0.5 ${active ? 'text-[var(--accent)]' : 'text-zinc-500'}`}>
                        <ModeIcon id={m.id} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-sm font-bold uppercase tracking-wide text-zinc-100">
                          {m.label}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-zinc-400">
                          {desc}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-zinc-800 pt-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Grupa · przy jednym stole lub sieciowo
                </div>
                <button
                  type="button"
                  onClick={onOpenPassPlay}
                  className="flex w-full items-center justify-between rounded-md border border-zinc-800 bg-zinc-950/70 p-3.5 text-left transition hover:border-[var(--accent)]"
                >
                  <span className="flex items-center gap-3">
                    <Smartphone className="h-4 w-4 text-[var(--accent)]" />
                    <span>
                      <span className="block font-display text-sm font-bold uppercase tracking-wide text-zinc-100">
                        Pass &amp; Play
                      </span>
                      <span className="block text-xs text-zinc-400">1 telefon · 2–8 osób · tajne role</span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-zinc-500" />
                </button>

                <button
                  type="button"
                  onClick={onCreateMulti}
                  className="flex w-full items-center justify-between rounded-md border border-zinc-800 bg-zinc-950/70 p-3.5 text-left transition hover:border-[var(--accent)]"
                >
                  <span className="flex items-center gap-3">
                    <QrCode className="h-4 w-4 text-[var(--accent)]" />
                    <span>
                      <span className="block font-display text-sm font-bold uppercase tracking-wide text-zinc-100">
                        Utwórz pokój QR
                      </span>
                      <span className="block text-xs text-zinc-400">2–12 graczy · na własnych telefonach</span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-zinc-500" />
                </button>

                <div className="flex gap-2 pt-1">
                  <input
                    value={joinCode}
                    onChange={(e) => onJoinCodeChange(e.target.value.toUpperCase().slice(0, 5))}
                    onKeyDown={(e) => e.key === 'Enter' && onJoinMulti()}
                    placeholder="Kod pokoju (np. K7M4P)"
                    aria-label="Kod pokoju"
                    className="min-h-[42px] min-w-0 flex-1 rounded-md border border-zinc-800 bg-zinc-950 px-3 font-mono-dossier text-xs uppercase tracking-[0.18em] text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={onJoinMulti}
                    className="min-h-[42px] shrink-0 rounded-md border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-100 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    Dołącz
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-zinc-800 p-4">
              <button
                type="button"
                onClick={() => {
                  setDrawer('none');
                  onStartSolo();
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                Start: {activeModeMeta.label}
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Right Slide-Over Drawer: Themes & Quick Scenarios (hover re-lights the live 3D room!) */}
      <AnimatePresence>
        {drawer === 'themes' && (
          <motion.aside
            key="drawer-themes"
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 28 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Klimat i gotowe scenariusze"
            className="pointer-events-auto fixed inset-y-4 right-4 z-30 flex w-[min(540px,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-zinc-700/80 bg-[#0a0a0f]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-wider text-zinc-100">
                  Klimat i sprawa
                </h2>
                <p className="text-xs text-zinc-400">
                  Najedź na scenerię, aby przestroić oświetlenie pokoju 3D
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawer('none');
                  onPreviewStage(null);
                  onPreviewTheme(null);
                }}
                aria-label="Zamknij panel klimatów"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-zinc-800 text-zinc-300 hover:border-[var(--accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Quick Scenarios */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Szybki start
                  </span>
                  <button
                    type="button"
                    onClick={onRollHell}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-300 hover:text-red-200"
                  >
                    <Dice5 className="h-3.5 w-3.5" />
                    Losuj piekło
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onMouseEnter={() => onPreviewTheme(sc.theme)}
                      onMouseLeave={() => onPreviewTheme(null)}
                      onClick={() =>
                        onStartSolo({
                          ...settings,
                          theme: sc.theme,
                          mode: sc.mode,
                          intensity: sc.intensity,
                          ambushEnabled: sc.intensity >= 3,
                        })
                      }
                      className="rounded-md border border-zinc-800 bg-zinc-950/75 px-3 py-2.5 text-left transition hover:border-[var(--accent)]"
                    >
                      <span className="block font-display text-xs font-bold uppercase tracking-wide text-zinc-100">
                        {sc.label}
                      </span>
                      <span className="mt-0.5 block font-mono-dossier text-[10px] tabular-nums text-zinc-400">
                        Ostrość {sc.intensity}/4
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter tabs */}
              <div className="flex gap-1 overflow-x-auto border-b border-zinc-800 pb-2">
                {FILTER_CATS.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Theme artwork grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {filteredThemes.map((t) => {
                  const active = settings.theme === t.slug;
                  return (
                    <button
                      key={t.slug}
                      type="button"
                      data-testid={`theme-card-${t.slug}`}
                      aria-pressed={active}
                      onMouseEnter={() => onPreviewTheme(t.slug)}
                      onMouseLeave={() => onPreviewTheme(null)}
                      onClick={() =>
                        onSettingsChange({
                          ...settings,
                          theme: t.slug,
                          intensity: t.intensityDefault,
                        })
                      }
                      style={{ borderColor: active ? t.accentHex : undefined }}
                      className="group relative aspect-[16/10] overflow-hidden rounded-md border border-zinc-800 text-left transition hover:border-zinc-500"
                    >
                      <ThemeArtwork slug={t.slug} className="h-full w-full" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent p-2.5 flex flex-col justify-end">
                        <span className="font-display text-sm font-bold uppercase tracking-wide text-zinc-100">
                          {t.label}
                        </span>
                        <span
                          className="text-[10px] font-medium"
                          style={{ color: active ? t.accentHex : '#a1a1aa' }}
                        >
                          {active ? 'Wybrany klimat · ' : ''}
                          {t.intensityBadge}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {settings.theme === 'custom' && (
                <div className="space-y-2 border-t border-zinc-800 pt-3">
                  <input
                    value={settings.customTheme}
                    onChange={(e) =>
                      onSettingsChange({ ...settings, customTheme: e.target.value.slice(0, 80) })
                    }
                    placeholder="Własne miejsce akcji (np. Nocny pociąg do Zakopanego)..."
                    className="min-h-[42px] w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent)] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_MOOD_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => onSettingsChange({ ...settings, customTheme: chip })}
                        className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-[var(--accent)] hover:border-[var(--accent)]"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
