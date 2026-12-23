'use client';

import { useEffect, useRef, useState } from 'react';
import { AtmosphereCanvas } from './AtmosphereCanvas';
import { StampBadge } from './DossierSvg';
import { FinaleView } from './FinaleView';
import { FirebaseSetupModal } from './FirebaseSetupModal';
import { MultiRoomView } from './MultiRoomView';
import { PassPlayView } from './PassPlayView';
import { HistoryModal, ProfileModal } from './ProfileHistoryModals';
import { MotionConfig } from 'motion/react';
import { SettingsDrawer, type SettingsTab } from './SettingsDrawer';
import { SoloGameView } from './SoloGameView';
import { TitleMenuOverlay } from './TitleMenuOverlay';
import { NoirIntroCinematic } from './NoirIntroCinematic';
import { SecretVaultModal } from './SecretVaultModal';
import type { NoirPropId } from '@/src/engine/noir-engine-bus';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import { audioEngine } from '@/src/lib/audio';
import { fetchJsonWithRetry } from '@/src/lib/solo-api';
import { createSvgAvatarDataUrl } from '@/src/lib/avatar';
import { DEFAULT_SETTINGS, THEMES, getThemeMeta } from '@/src/lib/constants';
import { generateCaseEvent } from '@/src/lib/case-events';
import {
  advanceSecretSequence,
  createInitialSecretState,
  getSecretBonusLupy,
  getUnlockedCount,
  loadSecretsState,
  saveSecretsState,
  type SecretVaultState,
} from '@/src/lib/secrets';
import {
  authFetch,
  createRoomInFirestore,
  ensureAnonymousUid,
  isAuthConfigured,
  isFirebaseConfigured,
  joinRoomInFirestore,
  signInWithGoogle,
  signOutAccount,
  subscribeAuthState,
} from '@/src/lib/firebase';
import type { CloudLeaderboardItem, CloudPassPlayEntry } from './ProfileHistoryModals';
import { isValidRoomCode } from '@/src/lib/rules';
import {
  loadPassPlay,
  loadPastThemes,
  loadProfile,
  loadSoloActive,
  loadSoloHistory,
  loadSoloStats,
  pushPastTheme,
  pushSoloHistory,
  saveProfile,
  saveSoloActive,
  updateSoloStats,
} from '@/src/lib/storage';
import {
  SCHEMA_VERSION,
  type FinaleResponse,
  type GameSettings,
  type IntroResponse,
  type PassPlayActiveState,
  type SoloActiveState,
  type SoloHistoryEntry,
  type SoloStats,
  type ThemeSlug,
} from '@/src/types/game';

export function LoboApp() {
  const [mounted, setMounted] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [secretsOpen, setSecretsOpen] = useState(false);
  const [secretsState, setSecretsState] = useState<SecretVaultState>(createInitialSecretState);
  const [secretToast, setSecretToast] = useState('');
  const secretBufferRef = useRef<NoirPropId[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [nick, setNick] = useState('');
  const [trait, setTrait] = useState('Trzyma pokerową twarz');
  const [color, setColor] = useState('#d97706');
  const [avatar, setAvatar] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('intensity');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false);
  const [passPlayOpen, setPassPlayOpen] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [soloRoomSearch, setSoloRoomSearch] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<ThemeSlug | null>(null);
  const [previewStage, setPreviewStage] = useState<NoirCameraStage | null>(null);
  const [savedSolo, setSavedSolo] = useState<SoloActiveState | null>(null);
  const [savedPassPlay, setSavedPassPlay] = useState<PassPlayActiveState | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [storageWarning, setStorageWarning] = useState('');

  const [soloActive, setSoloActive] = useState<SoloActiveState | null>(null);
  const [soloHistory, setSoloHistory] = useState<SoloHistoryEntry[]>([]);
  const [soloStats, setSoloStats] = useState<SoloStats>({
    schemaVersion: SCHEMA_VERSION,
    played: 0,
    won: 0,
    bestScore: 0,
    totalScore: 0,
    currentStreak: 0,
    bestStreak: 0,
  });
  const [multiSession, setMultiSession] = useState<{ roomCode: string; uid: string } | null>(null);
  const [authUser, setAuthUser] = useState<{ uid: string; displayName: string | null; email: string | null } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [cloudLeaderboard, setCloudLeaderboard] = useState<CloudLeaderboardItem[]>([]);
  const [cloudPassPlayHistory, setCloudPassPlayHistory] = useState<CloudPassPlayEntry[]>([]);
  const [sceneStage, setSceneStage] = useState<NoirCameraStage | null>(null);

  const fetchCloudArchive = async (signedIn: boolean) => {
    try {
      const url = signedIn ? '/api/archive' : '/api/archive?scope=leaderboard';
      const res = signedIn ? await authFetch(url) : await fetch(url);
      if (!res.ok) return;
      const data = (await res.json()) as {
        stats?: Partial<SoloStats>;
        soloHistory?: SoloHistoryEntry[];
        passPlayHistory?: CloudPassPlayEntry[];
        leaderboard?: CloudLeaderboardItem[];
      };
      if (Array.isArray(data.leaderboard)) setCloudLeaderboard(data.leaderboard);
      if (signedIn) {
        if (Array.isArray(data.passPlayHistory)) setCloudPassPlayHistory(data.passPlayHistory);
        if (Array.isArray(data.soloHistory) && data.soloHistory.length > 0) {
          setSoloHistory((local) => {
            const seen = new Set(local.map((entry) => entry.id));
            const merged = [...local];
            for (const row of data.soloHistory ?? []) {
              if (!seen.has(row.id)) merged.push(row);
            }
            merged.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
            return merged.slice(0, 50);
          });
        }
        if (data.stats && typeof data.stats.played === 'number') {
          const remoteStats = data.stats;
          setSoloStats((local) => ({
            schemaVersion: SCHEMA_VERSION,
            played: Math.max(local.played, remoteStats.played ?? 0),
            won: Math.max(local.won, remoteStats.won ?? 0),
            bestScore: Math.max(local.bestScore, remoteStats.bestScore ?? 0),
            totalScore: Math.max(local.totalScore, remoteStats.totalScore ?? 0),
            currentStreak: Math.max(local.currentStreak, remoteStats.currentStreak ?? 0),
            bestStreak: Math.max(local.bestStreak, remoteStats.bestStreak ?? 0),
          }));
        }
      }
    } catch {
      // Cloud sync stays silent so offline play is never interrupted.
    }
  };

  const syncArchive = () => {
    setSoloHistory(loadSoloHistory());
    setSoloStats(loadSoloStats());
    setSavedSolo(loadSoloActive());
    setSavedPassPlay(loadPassPlay());
  };

  const startSoloCase = async (overrideSettings?: GameSettings) => {
    if (loading) return;
    const cfg = overrideSettings ?? settings;
    setSoloRoomSearch(false);
    setLoading(true);
    setErrorMsg('');
    try {
      const payload = await fetchJsonWithRetry<IntroResponse>(
        '/api/gm/intro',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settings: cfg, players: [], pastThemes: loadPastThemes() }),
        },
        { timeoutMs: 28000, retries: 1 }
      );
      if (!payload || typeof payload !== 'object' || !('gameId' in payload)) {
        throw new Error('Serwer zwrócił niekompletne dane sprawy. Spróbuj ponownie.');
      }
      const intro = payload;
      pushPastTheme(intro.themeKey);
      if (intro.caseId && intro.caseId !== intro.themeKey) {
        pushPastTheme(intro.caseId);
      }
      const nextState: SoloActiveState = {
        schemaVersion: SCHEMA_VERSION,
        gameId: intro.gameId,
        caseData: intro,
        settings: cfg,
        phase: 'round',
        startedAt: Date.now(),
        round: 1,
        lupyLeft: 3 + getSecretBonusLupy(secretsState),
        revealedEvidenceIds: [],
        revealedNpcIds: [],
        notes: '',
        dossierOpened: false,
        dynamicAnswers: [],
        twistHistory: [],
        activeEvent: generateCaseEvent(intro.gameId, 1, 'solo', {
          caseTitle: intro.title,
          theme: cfg.theme,
          settingLabel: intro.settingLabel,
          suspects: intro.suspects,
          evidence: intro.evidence,
        }),
        caseEventIndex: 1,
        caseEventLog: [],
        sceneIndex: 0,
        nerves: 20,
        suspicion: 15,
        actionScore: 0,
        actionLog: [],
        interrogationIndex: 0,
        interrogationChoices: [],
        interrogationHits: 0,
        interrogationStreak: 0,
        maxStreak: 0,
        interrogationFeedback: '',
        tension: cfg.intensity * 8,
        npcStates: {},
        npcMemory: {},
        burnedEvidenceIds: [],
        pinnedEvidenceIds: [],
        protectedEvidenceId: undefined,
        abilityUsed: false,
        testedPairs: [],
        leaksUnlocked: [],
        confrontMistakes: 0,
        confrontBonus: 0,
        customQuestionsUsed: 0,
        ambushFired: false,
        finale: null,
      };
      setSoloActive(nextState);
      setSavedSolo(nextState);
      const saved = saveSoloActive(nextState);
      setStorageWarning(
        saved.ok
          ? ''
          : saved.quotaExceeded
            ? 'Pamięć przeglądarki jest pełna — bieżąca sprawa nie została zapisana. Zwolnij miejsce lub eksportuj archiwum.'
            : 'Przeglądarka zablokowała zapis bieżącej sprawy. Nie zamykaj karty, jeśli chcesz kontynuować.'
      );
      void audioEngine.requestWakeLock();
      audioEngine.playSfx('stampSlam', cfg.sfxEnabled);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Błąd ładowania akt.';
      setErrorMsg(
        e instanceof TypeError
          ? 'Nie można połączyć się z serwerem. Sprawdź internet i konfigurację wdrożenia aplikacji.'
          : message
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const savedProfile = loadProfile();
    const persistedSolo = loadSoloActive();
    const persistedPp = loadPassPlay();
    const persistedSecrets = loadSecretsState();
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const shouldAutoStart = params.get('autostart') === '1' && !persistedSolo;

    queueMicrotask(() => {
      setMounted(true);
      setSecretsState(persistedSecrets);
      setNick(savedProfile.nick);
      setTrait(savedProfile.trait);
      setColor(savedProfile.color);
      setAvatar(savedProfile.avatar);
      if (persistedSolo) {
        const restoredSolo = persistedSolo.activeEvent === undefined
          ? {
              ...persistedSolo,
              activeEvent: generateCaseEvent(
                persistedSolo.gameId,
                persistedSolo.caseEventIndex ?? 1,
                'solo',
                {
                  caseTitle: persistedSolo.caseData.title,
                  theme: persistedSolo.settings.theme,
                  settingLabel: persistedSolo.caseData.settingLabel,
                  suspects: persistedSolo.caseData.suspects,
                  evidence: persistedSolo.caseData.evidence.map((item) => ({
                    ...item,
                    isRevealed: item.isRevealed || persistedSolo.revealedEvidenceIds.includes(item.id),
                    burned: Boolean(item.burned) || persistedSolo.burnedEvidenceIds.includes(item.id),
                  })),
                  revealedEvidenceIds: persistedSolo.revealedEvidenceIds,
                  burnedEvidenceIds: persistedSolo.burnedEvidenceIds,
                }
              ),
              caseEventIndex: persistedSolo.caseEventIndex ?? 1,
            }
          : persistedSolo;
        setSavedSolo(restoredSolo);
      }
      if (persistedPp) setSavedPassPlay(persistedPp);
      setSoloHistory(loadSoloHistory());
      setSoloStats(loadSoloStats());
      if (roomParam) setJoinCode(roomParam.toUpperCase().slice(0, 5));
    });

    const unbindVoices = audioEngine.initVoicesListener();
    const unbindWake = audioEngine.bindWakeLockResume();
    const unbindAuth = subscribeAuthState((user) => {
      if (user && !user.isAnonymous) {
        setAuthUser({ uid: user.uid, displayName: user.displayName, email: user.email });
        void fetchCloudArchive(true);
      } else {
        setAuthUser(null);
        setCloudPassPlayHistory([]);
        void fetchCloudArchive(false);
      }
    });
    if (shouldAutoStart) queueMicrotask(() => void startSoloCase(DEFAULT_SETTINGS));
    return () => {
      unbindVoices();
      unbindWake();
      unbindAuth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', previewTheme ?? settings.theme);
    }
  }, [settings.theme, previewTheme]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (loading) document.body.dataset.state = 'loading';
      else if (soloActive?.finale) document.body.dataset.state = 'gameover';
      else if (soloActive || multiSession || passPlayOpen) document.body.dataset.state = 'playing';
      else document.body.dataset.state = 'title';
    }
  }, [loading, soloActive, multiSession, passPlayOpen]);

  const persistProfile = (next: { nick?: string; trait?: string; color?: string; avatar?: string }) => {
    const merged = {
      nick: next.nick ?? nick,
      trait: next.trait ?? trait,
      color: next.color ?? color,
      avatar: next.avatar ?? avatar,
    };
    setNick(merged.nick);
    setTrait(merged.trait);
    setColor(merged.color);
    setAvatar(merged.avatar);
    saveProfile(merged);
  };

  const handleSoloFinished = (finale: FinaleResponse) => {
    if (!soloActive) return;
    setSoloRoomSearch(false);
    setSoloActive({ ...soloActive, phase: 'finale', finale });
    setSavedSolo(null);
    saveSoloActive(null);
    setStorageWarning('');
    setSoloHistory(
      pushSoloHistory({
        schemaVersion: SCHEMA_VERSION,
        id: soloActive.gameId,
        dateIso: new Date().toISOString(),
        title: finale.caseTitle,
        theme: soloActive.settings.theme,
        mode: soloActive.settings.mode,
        won: finale.won,
        score: finale.score,
        rankTitle: finale.rankTitle,
        culpritName: finale.culpritName,
      })
    );
    setSoloStats(updateSoloStats(finale.won, finale.score));
    if (authUser) {
      void authFetch('/api/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'solo',
          gameId: soloActive.gameId,
          title: finale.caseTitle,
          theme: soloActive.settings.theme,
          mode: soloActive.settings.mode,
          won: finale.won,
          score: finale.score,
          maxScore: finale.maxScore,
          rankTitle: finale.rankTitle,
          culpritName: finale.culpritName,
          motive: finale.motive,
          method: finale.method,
        }),
      })
        .then(() => fetchCloudArchive(true))
        .catch(() => {});
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const user = await signInWithGoogle();
      setAuthUser({ uid: user.uid, displayName: user.displayName, email: user.email });
      if (!nick.trim() && user.displayName) {
        persistProfile({ nick: user.displayName.slice(0, 24) });
      }
      await fetchCloudArchive(true);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Nie udało się zalogować.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signOutAccount();
      setAuthUser(null);
      setCloudPassPlayHistory([]);
    } catch {
      setAuthError('Nie udało się wylogować.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateMulti = async () => {
    if (!isFirebaseConfigured()) {
      setFirebaseModalOpen(true);
      return;
    }
    const cleanNick = nick.trim() || 'Śledczy';
    setLoading(true);
    setErrorMsg('');
    try {
      const uid = await ensureAnonymousUid();
      const chosenAvatar = avatar || createSvgAvatarDataUrl(cleanNick, color);
      const code = await createRoomInFirestore(uid, settings, {
        nick: cleanNick, trait, color, avatar: chosenAvatar, isSpectator: false,
        score: 0, itemUsed: false, abilityUsed: false,
      });
      setMultiSession({ roomCode: code, uid });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Błąd tworzenia pokoju.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinMulti = async () => {
    if (!isFirebaseConfigured()) {
      setFirebaseModalOpen(true);
      return;
    }
    const code = joinCode.trim().toUpperCase();
    if (!isValidRoomCode(code)) {
      setErrorMsg('Kod pokoju: 5 znaków bez 0/O/1/I/L.');
      return;
    }
    const cleanNick = nick.trim() || 'Gracz';
    setLoading(true);
    setErrorMsg('');
    try {
      const uid = await ensureAnonymousUid();
      const chosenAvatar = avatar || createSvgAvatarDataUrl(cleanNick, color);
      await joinRoomInFirestore(code, uid, {
        nick: cleanNick, trait, color, avatar: chosenAvatar,
        score: 0, itemUsed: false, abilityUsed: false,
      });
      setMultiSession({ roomCode: code, uid });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Błąd dołączania do pokoju.');
    } finally {
      setLoading(false);
    }
  };

  const rollHell = () => {
    const pool = THEMES.filter((t) => t.slug !== 'custom');
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const nextSettings: GameSettings = {
      ...settings,
      theme: chosen.slug,
      intensity: Math.random() > 0.45 ? 4 : 3,
      ambushEnabled: true,
      mode: settings.mode.startsWith('solo') ? settings.mode : 'solo_noir',
    };
    setSettings(nextSettings);
    void startSoloCase(nextSettings);
  };

  const openSettingsTab = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const displayAvatar = avatar || createSvgAvatarDataUrl(nick || 'Lobo', color);
  const effectiveTheme = previewTheme ?? settings.theme;
  const currentTension = soloActive?.tension ?? settings.intensity * 8;
  const activeStage: NoirCameraStage =
    sceneStage ??
    (multiSession
      ? 'multi'
      : soloActive?.finale
        ? 'finale'
        : soloActive
          ? soloActive.settings.mode === 'solo_interrogate'
            ? 'solo_podejrzani'
            : 'solo_akta'
          : previewStage ?? 'home');

  if (passPlayOpen) {
    return (
      <div className="relative min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
        <AtmosphereCanvas
          theme={settings.theme}
          tension={savedPassPlay?.tension ?? 24}
          stage={sceneStage ?? 'pass_play'}
          reducedMotion={settings.reducedMotion}
        />
        <div className="relative z-10">
          <PassPlayView
            settings={settings}
            initialSession={savedPassPlay}
            onSceneStageChange={setSceneStage}
            onExit={() => {
              setSceneStage(null);
              setPassPlayOpen(false);
              setSavedPassPlay(loadPassPlay());
            }}
          />
        </div>
      </div>
    );
  }

  const isOnTitleScreen = !soloActive && !multiSession && !passPlayOpen;
  const activeInspect = soloRoomSearch || (isOnTitleScreen && inspectMode);
  const activeScrim = activeInspect ? 'inspect' : isOnTitleScreen ? 'title' : 'gameplay';

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
    <div
      data-noir-backdrop="true"
      className={`relative min-h-dvh bg-[var(--bg)] text-[var(--ink)] ${activeInspect ? 'touch-none select-none' : ''}`}
    >
      {showIntro && (
        <NoirIntroCinematic
          themeLabel={getThemeMeta(effectiveTheme).label}
          reducedMotion={settings.reducedMotion}
          onComplete={() => setShowIntro(false)}
          sfxEnabled={settings.sfxEnabled}
        />
      )}
      <AtmosphereCanvas
        theme={effectiveTheme}
        tension={currentTension}
        stage={activeStage}
        reducedMotion={settings.reducedMotion}
        inspectMode={activeInspect}
        scrim={activeScrim}
      />

      <main
        data-noir-backdrop="true"
        className={`relative z-10 mx-auto w-full ${isOnTitleScreen ? 'min-h-dvh' : 'max-w-[1480px] px-3.5 pb-14 pt-2.5 sm:px-6 sm:pt-4 2xl:px-8'}`}
      >
        {storageWarning && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-3 rounded-lg border border-amber-700/70 bg-amber-950/60 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
          >
            {storageWarning}
          </div>
        )}
        {loading && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#09090b] p-6 text-center">
            <StampBadge label="ŚCIŚLE TAJNE" tone="crimson" animate />
            <h2 className="font-display text-3xl font-bold uppercase tracking-widest text-[var(--ink)]">
              Drukowanie akt…
            </h2>
            <p className="max-w-xs text-balance font-mono-dossier text-xs text-[var(--accent)]">
              Szyfrowanie AES-256-GCM · przygotowanie poszlak
            </p>
          </div>
        )}

        {multiSession ? (
          <MultiRoomView
            roomCode={multiSession.roomCode}
            myUid={multiSession.uid}
            onSceneStageChange={setSceneStage}
            onLeave={() => {
              setSceneStage(null);
              setMultiSession(null);
            }}
          />
        ) : soloActive?.finale ? (
          <FinaleView
            finale={soloActive.finale}
            theme={soloActive.settings.theme}
            subtitlesOnly={soloActive.settings.subtitlesOnly}
            narrator={soloActive.settings.narrator}
            sfxEnabled={soloActive.settings.sfxEnabled}
            fallbackBadge={soloActive.caseData.fallbackUsed}
            onNewCase={() => {
              setSoloRoomSearch(false);
              setSceneStage(null);
              void startSoloCase(soloActive.settings);
            }}
            onBackHome={() => {
              setSoloRoomSearch(false);
              setSceneStage(null);
              setSoloActive(null);
            }}
          />
        ) : soloActive ? (
          <SoloGameView
            active={soloActive}
            onSceneStageChange={setSceneStage}
            onRoomSearchChange={setSoloRoomSearch}
            onUpdate={(next) => {
              setSoloActive(next);
              setSavedSolo(next);
              const saved = saveSoloActive(next);
              setStorageWarning(
                saved.ok
                  ? ''
                  : saved.quotaExceeded
                    ? 'Pamięć przeglądarki jest pełna — postęp tej sprawy nie został zapisany. Zwolnij miejsce lub eksportuj archiwum.'
                    : 'Przeglądarka zablokowała zapis postępu tej sprawy.'
              );
            }}
            onFinished={handleSoloFinished}
            onExit={() => {
              setSoloRoomSearch(false);
              setSceneStage(null);
              setSavedSolo(soloActive);
              const saved = saveSoloActive(soloActive);
              setStorageWarning(
                saved.ok
                  ? ''
                  : saved.quotaExceeded
                    ? 'Pamięć przeglądarki jest pełna — postęp tej sprawy nie został zapisany.'
                    : 'Przeglądarka zablokowała zapis postępu tej sprawy.'
              );
              setSoloActive(null);
            }}
          />
        ) : (
          <TitleMenuOverlay
            settings={settings}
            previewTheme={previewTheme}
            mounted={mounted}
            savedSolo={savedSolo}
            savedPassPlay={savedPassPlay}
            soloStats={soloStats}
            nick={nick}
            displayAvatar={displayAvatar}
            joinCode={joinCode}
            errorMsg={errorMsg}
            inspectMode={inspectMode}
            onToggleInspect={() => setInspectMode((v) => !v)}
            onJoinCodeChange={setJoinCode}
            onSettingsChange={setSettings}
            onPreviewTheme={setPreviewTheme}
            onPreviewStage={setPreviewStage}
            onStartSolo={(override) => {
              const base = override ?? settings;
              void startSoloCase({
                ...base,
                mode: base.mode.startsWith('solo') ? base.mode : 'solo_noir',
              });
            }}
            onResumeSolo={() => {
              if (savedSolo) setSoloActive(savedSolo);
            }}
            onOpenPassPlay={() => setPassPlayOpen(true)}
            onCreateMulti={() => void handleCreateMulti()}
            onJoinMulti={() => void handleJoinMulti()}
            onRollHell={rollHell}
            onOpenHistory={() => setHistoryOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
            onOpenSettingsTab={openSettingsTab}
            onToggleMute={() => {
              const nextMuted = !settings.subtitlesOnly;
              setSettings((p) => ({ ...p, subtitlesOnly: nextMuted }));
              if (nextMuted) audioEngine.stopSpeech();
              else audioEngine.unlockAndTest(settings.ambientEnabled, false, 'crime', settings.narrator, settings.speechRate);
            }}
            secretUnlockedCount={getUnlockedCount(secretsState)}
            secretToast={secretToast}
            onOpenIntro={() => setShowIntro(true)}
            onOpenSecrets={() => setSecretsOpen(true)}
            onPropInteract={(prop) => {
              const res = advanceSecretSequence(secretBufferRef.current, prop, secretsState);
              secretBufferRef.current = res.nextBuffer;
              if (res.unlockedDossier) {
                setSecretsState(res.nextState);
                saveSecretsState(res.nextState);
                audioEngine.playSfx('stampSlam', settings.sfxEnabled);
                setSecretToast(
                  `Odblokowano Tajne Akta #${res.unlockedDossier.codeNumber}: ${res.unlockedDossier.title} (szyfr ${res.unlockedDossier.cipherFragment})`
                );
                if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                toastTimerRef.current = window.setTimeout(() => setSecretToast(''), 6500);
              } else if (res.matchedStep) {
                audioEngine.playSfx('coinClink', settings.sfxEnabled);
                setSecretToast('Coś kliknęło pod blatem… kontynuuj sekwencję rekwizytów.');
                if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                toastTimerRef.current = window.setTimeout(() => setSecretToast(''), 2600);
              }
            }}
          />
        )}
      </main>

      <SecretVaultModal
        open={secretsOpen}
        state={secretsState}
        sfxEnabled={settings.sfxEnabled}
        onUnlockVault={() => {
          const next = { ...secretsState, vaultOpened: true };
          setSecretsState(next);
          saveSecretsState(next);
        }}
        onClose={() => setSecretsOpen(false)}
      />

      <SettingsDrawer
        key={settingsOpen ? `open-${settingsTab}` : 'closed'}
        open={settingsOpen}
        initialTab={settingsTab}
        settings={settings}
        isMulti={!settings.mode.startsWith('solo')}
        onChange={setSettings}
        onArchiveChanged={syncArchive}
        onClose={() => setSettingsOpen(false)}
      />

      <FirebaseSetupModal
        open={firebaseModalOpen}
        onClose={() => setFirebaseModalOpen(false)}
        onPlaySolo={() => void startSoloCase({ ...settings, mode: 'solo_noir' })}
      />

      <ProfileModal
        open={profileOpen}
        nick={nick}
        color={color}
        avatar={avatar}
        authUser={authUser}
        authAvailable={isAuthConfigured()}
        authBusy={authBusy}
        authError={authError}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleGoogleSignOut()}
        onChange={(patch) => persistProfile(patch)}
        onClose={() => setProfileOpen(false)}
      />

      <HistoryModal
        open={historyOpen}
        stats={soloStats}
        history={soloHistory}
        passPlayHistory={cloudPassPlayHistory}
        leaderboard={cloudLeaderboard}
        signedIn={Boolean(authUser)}
        onOpenProfile={() => {
          setHistoryOpen(false);
          setProfileOpen(true);
        }}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
    </MotionConfig>
  );
}
