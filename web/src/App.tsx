import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bomb,
  Box,
  Calendar,
  Check,
  Flame,
  Home,
  Lightbulb,
  Lock,
  Music,
  Palette,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
  Star,
  Trophy,
  Undo2,
  Vibrate,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { BlockTile } from './components/BlockTile';
import snapblockEmblemImg from './assets/images/snapblock_emblem.webp';
import bannerVictoryImg from './assets/images/banner_victory.webp';
import { EffectsCanvas, type EffectsHandle } from './components/EffectsCanvas';
import { PiecePreview } from './components/PiecePreview';
import {
  ThreeStage,
  type ThreeCameraPreset,
  type ThreeGhostCell,
  type ThreeStageHandle,
} from './components/ThreeStage';
import { ACHIEVEMENTS, getAchievementById } from './game/achievements';
import {
  cloneBoard,
  applyBombBlast,
  applyPlacement,
  calculateScore,
  canPieceFitAnywhere,
  canPlacePiece,
  createEmptyBoard,
  createStageBoard,
  findMagneticSnap,
  getPreviewClears,
  hasAnyValidMove,
  maybeSpawnClassicStar,
  maybeSpawnLaserBrick,
  rotatePieceCW,
} from './game/engine';
import {
  findBestHintMove,
  generateInitialMissions,
  generateMission,
  getComboHypeWord,
  getRankInfo,
  type HintMove,
} from './game/missions';
import {
  canShowPrivacyOptions,
  initAds,
  isNativeAdsActive,
  maybeShowInterstitialBetweenGames,
  openPrivacyOptionsForm,
  showRewardedAdForRevive,
  syncAdVolume,
} from './game/ads';
import {
  BLOCK_PALETTES,
  buildShowcaseBoard,
  generateSmartTray,
} from './game/shapes';
import {
  setHapticsEnabled,
  setMusicDucked,
  setMusicEnabled,
  setMusicFever,
  setSoundEnabled,
  sfxAchievement,
  sfxAllClear,
  sfxBomb,
  sfxClear,
  sfxFeverIgnite,
  sfxGameOver,
  sfxHint,
  sfxIceCrack,
  sfxInvalid,
  sfxLaserChain,
  sfxLevelUp,
  sfxMissionComplete,
  sfxNewBest,
  sfxPickup,
  sfxPlace,
  sfxRefresh,
  sfxRevive,
  sfxRotate,
  sfxStageClear,
  sfxStarBonus,
  sfxUndo,
  startMusic,
  stopMusic,
  unlockAudio,
  vibrateSoft,
  type HapticLevel,
} from './game/sound';
import { ADVENTURE_STAGES, getDailyStage, getStageConfig } from './game/stages';
import {
  getTodayDateKey,
  getYesterdayDateKey,
  loadPersistedData,
  savePersistedData,
} from './game/storage';
import { GAME_THEMES, THEME_ORDER } from './game/themes';
import {
  BOARD_SIZE,
  BOMB_METER_MAX,
  COMBO_GRACE_MAX,
  FEVER_DURATION_TURNS,
  FEVER_METER_MAX,
  MAX_BOMB_CHARGES,
  REFRESH_MAX_CHARGES,
  ROTATE_MAX_CHARGES,
  UNDO_MAX_CHARGES,
  type AchievementId,
  type BlockColor,
  type Board,
  type DragState,
  type GameMode,
  type GameState,
  type Mission,
  type PersistedData,
  type ThemeId,
  type TrayPiece,
  type UndoSnapshot,
} from './game/types';

type ActiveOverlay = 'none' | 'stages' | 'milestones';
const EMPTY_NUMS: number[] = [];

export default function App() {
  const initialData = useMemo(() => loadPersistedData(), []);
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const [persisted, setPersisted] = useState<PersistedData>(initialData);

  const theme = GAME_THEMES[persisted.theme];
  const isLight = theme.isLight;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [mode, setMode] = useState<GameMode>('classic');
  const [stageNumber, setStageNumber] = useState<number>(initialData.highestStage);
  const [board, setBoard] = useState<Board>(() => {
    const b = buildShowcaseBoard();
    if (b[2]?.[2]) b[2][2] = { ...b[2][2], laser: 'h' };
    if (b[4]?.[5]) b[4][5] = { ...b[4][5], laser: 'v' };
    if (b[1]?.[5]) b[1][5] = { ...b[1][5], star: true };
    if (b[5]?.[2]) b[5][2] = { ...b[5][2], gem: true };
    return b;
  });
  const [tray, setTray] = useState<TrayPiece[]>([]);
  const [dealToken, setDealToken] = useState<number>(0);

  const [score, setScore] = useState<number>(0);
  const scoreTextRef = useRef<HTMLDivElement | null>(null);
  const [combo, setCombo] = useState<number>(0);
  const [comboGrace, setComboGrace] = useState<number>(0);
  const [linesCleared, setLinesCleared] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [gemsCollected, setGemsCollected] = useState<number>(0);
  const [movesPlayed, setMovesPlayed] = useState<number>(0);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [earnedStars, setEarnedStars] = useState<number>(1);
  const [reviveUsed, setReviveUsed] = useState<boolean>(false);
  const [bestAtRunStart, setBestAtRunStart] = useState<number>(initialData.bestScore);
  const [celebratedBest, setCelebratedBest] = useState<boolean>(false);

  const [bombCharges, setBombCharges] = useState<number>(1);
  const [bombMeter, setBombMeter] = useState<number>(0);
  const [rotateCharges, setRotateCharges] = useState<number>(3);
  const [refreshCharges, setRefreshCharges] = useState<number>(1);
  const [undoCharges, setUndoCharges] = useState<number>(1);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [feverMeter, setFeverMeter] = useState<number>(0);
  const [feverTurns, setFeverTurns] = useState<number>(0);
  const [missions, setMissions] = useState<Mission[]>(() => generateInitialMissions(3));
  const [hintMove, setHintMove] = useState<HintMove | null>(null);

  const [bombArmed, setBombArmed] = useState<boolean>(false);
  const [bombHover, setBombHover] = useState<{ r: number; c: number } | null>(null);
  const [toast, setToast] = useState<{ title: string; desc: string } | null>(null);

  const [selectedTrayIndex, setSelectedTrayIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [cameraPreset, setCameraPreset] = useState<ThreeCameraPreset>('top');
  const [shakeClass, setShakeClass] = useState<string>('');
  const [boardCellSize, setBoardCellSize] = useState<number>(42);
  const [trayCellSize, setTrayCellSize] = useState<number>(20);
  const [boardGap, setBoardGap] = useState<number>(4);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const effectsRef = useRef<EffectsHandle | null>(null);
  const threeRef = useRef<ThreeStageHandle | null>(null);
  const stampRef = useRef<number>(2);
  const gameOverTimerRef = useRef<number | null>(null);
  const stageClearTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pointerMovedRef = useRef<boolean>(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastDragPosRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const dragOverlayRef = useRef<HTMLDivElement | null>(null);
  const dragBoardRectRef = useRef<DOMRect | null>(null);
  const dragLayoutRef = useRef<{ cellSize: number; gap: number }>({
    cellSize: boardCellSize,
    gap: boardGap,
  });
  dragLayoutRef.current = { cellSize: boardCellSize, gap: boardGap };
  const isDragging = drag !== null;

  const isFever = feverTurns > 0;
  const dailyDoneToday = persisted.dailyCompletedDates.includes(todayKey);
  const rankInfo = useMemo(() => getRankInfo(persisted.xp), [persisted.xp]);
  const displayScoreRef = useRef<number>(0);
  const lastSnapVibeRef = useRef<number>(0);

  // Smooth rolling score animation directly on DOM textContent (zero React re-renders during explosions)
  useEffect(() => {
    const startVal = displayScoreRef.current;
    if (score === startVal) {
      if (scoreTextRef.current) scoreTextRef.current.textContent = score.toLocaleString();
      return;
    }
    if (score < startVal) {
      displayScoreRef.current = score;
      if (scoreTextRef.current) scoreTextRef.current.textContent = score.toLocaleString();
      return;
    }
    const startTime = performance.now();
    const duration = Math.min(340, 140 + (score - startVal) * 0.25);
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(startVal + (score - startVal) * eased);
      displayScoreRef.current = val;
      if (scoreTextRef.current) scoreTextRef.current.textContent = val.toLocaleString();
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  const activeStage = useMemo(
    () => (mode === 'daily' ? getDailyStage(todayKey) : getStageConfig(stageNumber)),
    [mode, stageNumber, todayKey],
  );

  const gemsRemainingOnBoard = useMemo(() => {
    let count = 0;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (board[r]?.[c]?.gem) count++;
      }
    }
    return count;
  }, [board]);

  const pieceFitsMap = useMemo(
    () => tray.map((p) => (p.used ? false : canPieceFitAnywhere(board, p))),
    [board, tray],
  );

  // Adaptive theme text helpers for full WCAG legibility across dark & Daylight themes
  const tPrimary = isLight ? 'text-slate-900' : 'text-white';
  const tSecondary = isLight ? 'text-slate-600' : 'text-slate-300';
  const tMuted = isLight ? 'text-slate-500' : 'text-slate-400';
  const tDivider = isLight ? 'divide-slate-300/80 border-slate-300/80' : 'divide-slate-700/45 border-slate-700/45';
  const modalBg = isLight ? 'bg-white border-slate-300/80 text-slate-900' : 'bg-[#18233A] border-slate-700/70 text-white';

  const nativeAds = useMemo(() => isNativeAdsActive(), []);
  const [adBusy, setAdBusy] = useState<boolean>(false);

  // Initialize Google AdMob SDK on Android Play Store installs
  useEffect(() => {
    void initAds();
  }, []);

  // Sync audio, music, haptics & AdMob mute settings
  useEffect(() => {
    setSoundEnabled(persisted.soundEnabled);
    setMusicEnabled(persisted.musicEnabled);
    setHapticsEnabled(persisted.hapticsEnabled);
    void syncAdVolume(!persisted.soundEnabled && !persisted.musicEnabled);
  }, [persisted.hapticsEnabled, persisted.musicEnabled, persisted.soundEnabled]);

  useEffect(() => {
    setMusicFever(isFever);
  }, [isFever]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      startMusic();
      setMusicDucked(false);
    } else if (gameState === 'PAUSED') {
      setMusicDucked(true);
    } else {
      stopMusic();
    }
  }, [gameState]);

  useEffect(() => {
    const onFirstGesture = () => unlockAudio();
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      stopMusic();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
      if (stageClearTimerRef.current) window.clearTimeout(stageClearTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Measure board & tray cell dimensions dynamically
  useEffect(() => {
    const measure = () => {
      const el = boardRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const pad = 10;
        const gap = rect.width < 320 ? 3 : 4;
        setBoardGap(gap);
        const inner = rect.width - pad * 2 - gap * (BOARD_SIZE - 1);
        setBoardCellSize(Math.max(24, inner / BOARD_SIZE));
      }
      const w = window.innerWidth;
      if (w < 380) setTrayCellSize(16);
      else if (w < 500) setTrayCellSize(18);
      else if (w < 1024) setTrayCellSize(21);
      else setTrayCellSize(21);
    };
    measure();
    window.addEventListener('resize', measure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && boardRef.current) ro.observe(boardRef.current);
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [gameState]);

  const updatePersisted = useCallback((updater: (prev: PersistedData) => PersistedData) => {
    setPersisted((prev) => {
      const next = updater(prev);
      savePersistedData(next);
      return next;
    });
  }, []);

  const showToast = useCallback((title: string, desc: string) => {
    setToast({ title, desc });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const unlockAchievements = useCallback(
    (ids: AchievementId[]) => {
      if (ids.length === 0) return;
      setPersisted((prev) => {
        const fresh = ids.filter((id) => !prev.achievements.includes(id));
        if (fresh.length === 0) return prev;
        const first = getAchievementById(fresh[0]);
        sfxAchievement();
        showToast(first.title, first.description);
        const next: PersistedData = {
          ...prev,
          achievements: [...prev.achievements, ...fresh],
        };
        savePersistedData(next);
        return next;
      });
    },
    [showToast],
  );

  const triggerShake = useCallback((level: HapticLevel = 'mild') => {
    setShakeClass('');
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    requestAnimationFrame(() => {
      const cls =
        level === 'hard'
          ? 'animate-shake-hard'
          : level === 'mild'
            ? 'animate-shake-mild'
            : 'animate-shake-soft';
      const duration = level === 'hard' ? 360 : level === 'mild' ? 260 : 180;
      setShakeClass(cls);
      shakeTimerRef.current = window.setTimeout(() => setShakeClass(''), duration);
    });
  }, []);

  const clearTimers = () => {
    if (gameOverTimerRef.current) {
      window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    if (stageClearTimerRef.current) {
      window.clearTimeout(stageClearTimerRef.current);
      stageClearTimerRef.current = null;
    }
  };

  const startNewGame = useCallback(
    (targetMode: GameMode, targetStage?: number) => {
      if (gameState === 'GAME_OVER' || gameState === 'STAGE_CLEAR') {
        void maybeShowInterstitialBetweenGames();
      }
      clearTimers();
      setOverlay('none');
      effectsRef.current?.clear();
      const chosenStage =
        targetMode === 'daily'
          ? 0
          : targetStage ?? (targetMode === 'adventure' ? persisted.highestStage : 1);
      const nextBoard =
        targetMode === 'daily'
          ? createStageBoard(getDailyStage(todayKey))
          : targetMode === 'adventure'
            ? createStageBoard(getStageConfig(chosenStage))
            : createEmptyBoard();
      const nextTray = generateSmartTray(nextBoard);

      setMode(targetMode);
      setStageNumber(chosenStage);
      setBoard(nextBoard);
      setTray(nextTray);
      setDealToken((t) => t + 1);
      setScore(0);
      displayScoreRef.current = 0;
      if (scoreTextRef.current) scoreTextRef.current.textContent = '0';
      setCombo(0);
      setComboGrace(0);
      setLinesCleared(0);
      setMaxCombo(0);
      setGemsCollected(0);
      setMovesPlayed(0);
      setIsNewBest(false);
      setReviveUsed(false);
      setBestAtRunStart(persisted.bestScore);
      setCelebratedBest(false);
      setBombCharges(1);
      setBombMeter(0);
      setRotateCharges(3);
      setRefreshCharges(1);
      setUndoCharges(1);
      setUndoSnapshot(null);
      setHintMove(null);
      setFeverMeter(0);
      setFeverTurns(0);
      setMissions(generateInitialMissions(3));
      setBombArmed(false);
      setBombHover(null);
      setSelectedTrayIndex(null);
      dragRef.current = null;
      setDrag(null);
      setGameState('PLAYING');

      if (targetMode === 'classic') {
        updatePersisted((prev) => ({
          ...prev,
          classicSession: {
            mode: 'classic',
            board: nextBoard,
            tray: nextTray,
            score: 0,
            combo: 0,
            comboGrace: 0,
            linesCleared: 0,
            maxCombo: 0,
            bombCharges: 1,
            bombMeter: 0,
            rotateCharges: 3,
            refreshCharges: 1,
            feverMeter: 0,
            feverTurns: 0,
            movesPlayed: 0,
            stage: 1,
            gemsCollected: 0,
          },
        }));
      }
    },
    [gameState, persisted.bestScore, persisted.highestStage, todayKey, updatePersisted],
  );

  const resumeClassic = useCallback(() => {
    const s = persisted.classicSession;
    if (!s) {
      startNewGame('classic');
      return;
    }
    clearTimers();
    setOverlay('none');
    effectsRef.current?.clear();
    setMode('classic');
    setBoard(s.board);
    setTray(s.tray);
    setScore(s.score);
    displayScoreRef.current = s.score;
    if (scoreTextRef.current) scoreTextRef.current.textContent = s.score.toLocaleString();
    setCombo(s.combo);
    setComboGrace(s.comboGrace);
    setLinesCleared(s.linesCleared);
    setMaxCombo(s.maxCombo);
    setBombCharges(s.bombCharges);
    setBombMeter(s.bombMeter);
    setRotateCharges(s.rotateCharges);
    setRefreshCharges(s.refreshCharges);
    setUndoCharges(1);
    setUndoSnapshot(null);
    setHintMove(null);
    setFeverMeter(s.feverMeter);
    setFeverTurns(s.feverTurns);
    setMovesPlayed(s.movesPlayed);
    setGemsCollected(0);
    setIsNewBest(false);
    setReviveUsed(false);
    setBestAtRunStart(persisted.bestScore);
    setCelebratedBest(s.score > persisted.bestScore);
    setMissions(generateInitialMissions(3));
    setBombArmed(false);
    setSelectedTrayIndex(null);
    dragRef.current = null;
    setDrag(null);
    setGameState('PLAYING');
  }, [persisted.bestScore, persisted.classicSession, startNewGame]);

  const goHome = useCallback(() => {
    if (gameState === 'GAME_OVER' || gameState === 'STAGE_CLEAR') {
      void maybeShowInterstitialBetweenGames();
    }
    clearTimers();
    setOverlay('none');
    setBombArmed(false);
    setSelectedTrayIndex(null);
    dragRef.current = null;
    setDrag(null);
    setGameState('TITLE_MENU');
    const sb = buildShowcaseBoard();
    if (sb[2]?.[2]) sb[2][2] = { ...sb[2][2], laser: 'h' };
    if (sb[4]?.[5]) sb[4][5] = { ...sb[4][5], laser: 'v' };
    if (sb[1]?.[5]) sb[1][5] = { ...sb[1][5], star: true };
    if (sb[5]?.[2]) sb[5][2] = { ...sb[5][2], gem: true };
    setBoard(sb);
  }, [gameState]);

  const getCellCenter = useCallback((r: number, c: number) => {
    const el = boardRef.current;
    if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2, cellSize: 40 };
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const gap = rect.width < 320 ? 3 : 4;
    const cellSize = (rect.width - pad * 2 - gap * (BOARD_SIZE - 1)) / BOARD_SIZE;
    return {
      x: rect.left + pad + c * (cellSize + gap) + cellSize / 2,
      y: rect.top + pad + r * (cellSize + gap) + cellSize / 2,
      cellSize,
      boardLeft: rect.left + pad,
      boardTop: rect.top + pad,
      boardInner: rect.width - pad * 2,
      gap,
    };
  }, []);

  const handleRotatePiece = useCallback(() => {
    if (gameState !== 'PLAYING' || rotateCharges <= 0) return;
    const targetIdx =
      selectedTrayIndex !== null && tray[selectedTrayIndex] && !tray[selectedTrayIndex].used
        ? selectedTrayIndex
        : tray.findIndex((p) => !p.used && p.rows !== p.cols);
    const fallbackIdx = targetIdx >= 0 ? targetIdx : tray.findIndex((p) => !p.used);
    if (fallbackIdx < 0) return;

    const current = tray[fallbackIdx];
    const rotated = rotatePieceCW(current);
    const nextTray = tray.map((p, i) => (i === fallbackIdx ? rotated : p));
    const nextCharges = rotateCharges - 1;
    setTray(nextTray);
    setRotateCharges(nextCharges);
    setSelectedTrayIndex(fallbackIdx);
    sfxRotate();

    if (mode === 'classic') {
      updatePersisted((prev) =>
        prev.classicSession
          ? {
              ...prev,
              classicSession: {
                ...prev.classicSession,
                tray: nextTray,
                rotateCharges: nextCharges,
              },
            }
          : prev,
      );
    }
  }, [gameState, mode, rotateCharges, selectedTrayIndex, tray, updatePersisted]);

  const handleRefreshTray = useCallback(() => {
    if (gameState !== 'PLAYING' || refreshCharges <= 0) return;
    const nextTray = generateSmartTray(board);
    const nextCharges = refreshCharges - 1;
    setTray(nextTray);
    setDealToken((t) => t + 1);
    setRefreshCharges(nextCharges);
    setSelectedTrayIndex(null);
    setHintMove(null);
    sfxRefresh();

    if (mode === 'classic') {
      updatePersisted((prev) =>
        prev.classicSession
          ? {
              ...prev,
              classicSession: {
                ...prev.classicSession,
                tray: nextTray,
                refreshCharges: nextCharges,
              },
            }
          : prev,
      );
    }
  }, [board, gameState, mode, refreshCharges, updatePersisted]);

  const handleSmartHint = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    const best = findBestHintMove(board, tray);
    if (!best) return;
    sfxHint();
    setBombArmed(false);
    setHintMove(best);
    setSelectedTrayIndex(best.trayIndex);
  }, [board, gameState, tray]);

  const handleUndo = useCallback(() => {
    if (gameState !== 'PLAYING' || !undoSnapshot || undoCharges <= 0) return;
    sfxUndo();
    setBoard(undoSnapshot.board);
    setTray(undoSnapshot.tray);
    setScore(undoSnapshot.score);
    displayScoreRef.current = undoSnapshot.score;
    if (scoreTextRef.current) {
      scoreTextRef.current.textContent = undoSnapshot.score.toLocaleString();
    }
    setCombo(undoSnapshot.combo);
    setComboGrace(undoSnapshot.comboGrace);
    setLinesCleared(undoSnapshot.linesCleared);
    setMaxCombo(undoSnapshot.maxCombo);
    setGemsCollected(undoSnapshot.gemsCollected);
    setMovesPlayed(undoSnapshot.movesPlayed);
    setFeverMeter(undoSnapshot.feverMeter);
    setFeverTurns(undoSnapshot.feverTurns);
    setBombMeter(undoSnapshot.bombMeter);
    setUndoCharges((c) => Math.max(0, c - 1));
    setUndoSnapshot(null);
    setHintMove(null);
    setSelectedTrayIndex(null);
  }, [gameState, undoCharges, undoSnapshot]);

  const handleRevive = useCallback(async () => {
    if (reviveUsed || adBusy) return;
    if (nativeAds) {
      setAdBusy(true);
      const outcome = await showRewardedAdForRevive();
      setAdBusy(false);
      if (outcome === 'dismissed') {
        showToast('Revive cancelled', 'Watch the full ad to continue.');
        return;
      }
    }
    setReviveUsed(true);
    const nextBoard = cloneBoard(board);
    const centerCells: { r: number; c: number; color: BlockColor }[] = [];
    for (let r = 2; r <= 5; r++) {
      for (let c = 2; c <= 5; c++) {
        const cell = nextBoard[r][c];
        if (cell) {
          centerCells.push({ r, c, color: cell.color });
          nextBoard[r][c] = null;
        }
      }
    }
    const nextTray = generateSmartTray(nextBoard);
    setBoard(nextBoard);
    setTray(nextTray);
    setDealToken((t) => t + 1);
    setHintMove(null);
    setSelectedTrayIndex(null);
    setGameState('PLAYING');
    sfxRevive();
    triggerShake('hard');

    const mid = getCellCenter(3.5, 3.5);
    effectsRef.current?.spawnScreenFlash(0.38, '#FEF08A');
    effectsRef.current?.spawnShockwave(mid.x, mid.y, mid.cellSize * 4.2, '#FBBF24');
    effectsRef.current?.spawnCelebration(mid.x, mid.y);
    threeRef.current?.burstShockwave('#FBBF24', 1.4);
    for (const cell of centerCells) {
      const pos = getCellCenter(cell.r, cell.c);
      const colorHex = BLOCK_PALETTES[cell.color].particle;
      effectsRef.current?.spawnFlashExplosion(pos.x, pos.y, colorHex, pos.cellSize, 1.35);
      effectsRef.current?.spawnCellShatter(pos.x, pos.y, colorHex, pos.cellSize);
      threeRef.current?.burstAtCell(cell.r, cell.c, colorHex, 1.25);
      if ((cell.r + cell.c) % 2 === 0) {
        effectsRef.current?.spawnLightningArc(mid.x, mid.y, pos.x, pos.y, '#FEF08A');
      }
    }
    effectsRef.current?.spawnText(mid.x, mid.y - 12, 'REVIVED!', '#FEF08A', 1.25);
  }, [adBusy, board, getCellCenter, nativeAds, reviveUsed, showToast, triggerShake]);

  const computeStars = (stg: typeof activeStage, finalScore: number): number => {
    const thresholds = stg.starThresholds ?? [0, 500, 1000];
    if (finalScore >= thresholds[2]) return 3;
    if (finalScore >= thresholds[1]) return 2;
    return 1;
  };

  const commitPlacement = useCallback(
    (trayIndex: number, anchorRow: number, anchorCol: number) => {
      const piece = tray[trayIndex];
      if (!piece || piece.used) return false;
      if (!canPlacePiece(board, piece, anchorRow, anchorCol)) return false;

      // Capture single-step Undo snapshot before applying move
      setUndoSnapshot({
        board: cloneBoard(board),
        tray: tray.map((p) => ({ ...p })),
        score,
        combo,
        comboGrace,
        linesCleared,
        maxCombo,
        gemsCollected,
        movesPlayed,
        feverMeter,
        feverTurns,
        bombMeter,
      });
      setHintMove(null);

      stampRef.current += 1;
      const result = applyPlacement(board, piece, anchorRow, anchorCol, stampRef.current);
      const linesCount = result.clearedRows.length + result.clearedCols.length;
      const wasFever = feverTurns > 0;
      const nextMoves = movesPlayed + 1;

      let nextCombo = combo;
      let nextGrace = comboGrace;
      if (linesCount > 0) {
        nextCombo = comboGrace > 0 || combo === 0 ? combo + 1 : 1;
        nextGrace = COMBO_GRACE_MAX;
      } else if (comboGrace > 0) {
        nextGrace = comboGrace - 1;
        if (nextGrace === 0) nextCombo = 0;
      } else {
        nextCombo = 0;
      }

      // Fever charge progression
      let nextFeverTurns = wasFever ? Math.max(0, feverTurns - 1) : 0;
      let nextFeverMeter = feverMeter;
      let ignitedFever = false;

      if (!wasFever && linesCount > 0) {
        nextFeverMeter += linesCount + (nextCombo >= 2 ? 1 : 0) + result.starsCollected * 2;
        if (nextFeverMeter >= FEVER_METER_MAX) {
          nextFeverMeter = 0;
          nextFeverTurns = FEVER_DURATION_TURNS;
          ignitedFever = true;
        }
      } else if (wasFever && result.starsCollected > 0) {
        nextFeverTurns = Math.min(FEVER_DURATION_TURNS + 2, nextFeverTurns + result.starsCollected);
      }

      const pts = calculateScore(
        result.placedCount,
        linesCount,
        nextCombo,
        result.isAllClear,
        result.starsCollected,
        wasFever || ignitedFever,
      );

      const laserBonusPts =
        result.laserChains * 120 * (wasFever || ignitedFever ? 2 : 1);
      const nextScore = score + pts.total + laserBonusPts;
      const nextLines = linesCleared + linesCount;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const nextGems = gemsCollected + result.gemsCollected;

      // Earn boosters through play
      let nextBombCharges = bombCharges;
      let nextBombMeter = bombMeter + linesCount;
      let earnedBomb = false;
      while (nextBombMeter >= BOMB_METER_MAX) {
        nextBombMeter -= BOMB_METER_MAX;
        if (nextBombCharges < MAX_BOMB_CHARGES) {
          nextBombCharges += 1;
          earnedBomb = true;
        } else {
          nextBombMeter = BOMB_METER_MAX;
          break;
        }
      }

      let nextRotateCharges = rotateCharges;
      if (linesCount > 0 && Math.floor(nextLines / 10) > Math.floor(linesCleared / 10)) {
        nextRotateCharges = Math.min(ROTATE_MAX_CHARGES, nextRotateCharges + 1);
      }

      let nextRefreshCharges = refreshCharges;
      if (linesCount > 0 && Math.floor(nextLines / 14) > Math.floor(linesCleared / 14)) {
        nextRefreshCharges = Math.min(REFRESH_MAX_CHARGES, nextRefreshCharges + 1);
      }

      // Periodically sprinkle bonus Star & chain-reaction Laser bricks
      let finalBoard = result.nextBoard;
      if (mode === 'classic' && nextMoves % 14 === 0) {
        finalBoard = maybeSpawnClassicStar(finalBoard, stampRef.current);
      }
      if (linesCount >= 2 || (mode === 'classic' && nextMoves % 9 === 0)) {
        finalBoard = maybeSpawnLaserBrick(finalBoard, stampRef.current);
      }

      let nextTray = tray.map((p, i) => (i === trayIndex ? { ...p, used: true } : p));
      let dealtFresh = false;
      if (nextTray.every((p) => p.used)) {
        nextTray = generateSmartTray(finalBoard);
        dealtFresh = true;
      }

      setBoard(finalBoard);
      setTray(nextTray);
      if (dealtFresh) setDealToken((t) => t + 1);
      setScore(nextScore);
      setCombo(nextCombo);
      setComboGrace(nextGrace);
      setLinesCleared(nextLines);
      setMaxCombo(nextMaxCombo);
      setGemsCollected(nextGems);
      setMovesPlayed(nextMoves);
      setBombCharges(nextBombCharges);
      setBombMeter(nextBombMeter);
      setRotateCharges(nextRotateCharges);
      setRefreshCharges(nextRefreshCharges);
      setFeverMeter(nextFeverMeter);
      setFeverTurns(nextFeverTurns);
      setSelectedTrayIndex(null);

      // FX & Audio
      const fx = effectsRef.current;
      const originCenter = getCellCenter(
        anchorRow + Math.floor(piece.rows / 2),
        anchorCol + Math.floor(piece.cols / 2),
      );

      if (linesCount > 0) {
        sfxClear(linesCount, nextCombo);
        if (result.iceCracked > 0) sfxIceCrack();
        if (result.starsCollected > 0) sfxStarBonus();
        if (result.laserBeams.length > 0) {
          sfxLaserChain();
          for (const beam of result.laserBeams) {
            threeRef.current?.fireLaserBeam(beam.axis, beam.index, '#22D3EE');
            const p1 = beam.axis === 'h' ? getCellCenter(beam.index, 0) : getCellCenter(0, beam.index);
            const p2 = beam.axis === 'h' ? getCellCenter(beam.index, BOARD_SIZE - 1) : getCellCenter(BOARD_SIZE - 1, beam.index);
            fx?.spawnLightningArc(p1.x, p1.y, p2.x, p2.y, '#67E8F9');
          }
          fx?.spawnText(
            originCenter.x,
            originCenter.y - 36,
            result.laserChains > 1 ? `LASER ×${result.laserChains}!` : 'LASER!',
            '#67E8F9',
            1.28,
            `+${laserBonusPts}`,
          );
        }
        if (ignitedFever) {
          sfxFeverIgnite();
          fx?.spawnFeverEmbers();
        }
        if (result.isAllClear) {
          sfxAllClear();
          triggerShake('hard');
          fx?.spawnCelebration(
            (originCenter.boardLeft ?? window.innerWidth / 2 - 140) +
              (originCenter.boardInner ?? 280) / 2,
            (originCenter.boardTop ?? window.innerHeight / 2 - 140) +
              (originCenter.boardInner ?? 280) / 2,
          );
        } else {
          triggerShake(
            linesCount >= 2 || nextCombo >= 3 || ignitedFever || result.laserChains > 0
              ? 'hard'
              : 'mild',
          );
        }

        const paletteColor = BLOCK_PALETTES[piece.color].light;
        const arcColor = wasFever || ignitedFever ? '#FEF08A' : paletteColor;
        for (const r of result.clearedRows) {
          const left = getCellCenter(r, 0);
          const right = getCellCenter(r, BOARD_SIZE - 1);
          fx?.spawnLineBeam(
            left.boardLeft ?? left.x - left.cellSize / 2,
            left.y - left.cellSize / 2,
            left.boardInner ?? left.cellSize * 8,
            left.cellSize,
            wasFever || ignitedFever ? '#FEF08A' : '#FFFFFF',
          );
          fx?.spawnLightningArc(left.x, left.y, right.x, right.y, arcColor);
          threeRef.current?.burstLine(true, r, arcColor);
        }
        for (const c of result.clearedCols) {
          const top = getCellCenter(0, c);
          const bottom = getCellCenter(BOARD_SIZE - 1, c);
          fx?.spawnLineBeam(
            top.x - top.cellSize / 2,
            top.boardTop ?? top.y - top.cellSize / 2,
            top.cellSize,
            top.boardInner ?? top.cellSize * 8,
            wasFever || ignitedFever ? '#FEF08A' : '#FFFFFF',
          );
          fx?.spawnLightningArc(top.x, top.y, bottom.x, bottom.y, arcColor);
          threeRef.current?.burstLine(false, c, arcColor);
        }
        if (linesCount >= 2 || result.isAllClear || ignitedFever) {
          threeRef.current?.burstShockwave(
            wasFever || ignitedFever || result.isAllClear ? '#FDE047' : arcColor,
            result.isAllClear ? 1.5 : 1.0,
          );
        }
        if (linesCount >= 2) {
          for (const r of result.clearedRows) {
            for (const c of result.clearedCols) {
              const cross = getCellCenter(r, c);
              fx?.spawnLightningArc(originCenter.x, originCenter.y, cross.x, cross.y, '#FFFFFF');
            }
          }
        }

        fx?.spawnScreenFlash(
          result.isAllClear || ignitedFever ? 0.34 : linesCount >= 2 ? 0.24 : 0.14,
          wasFever || ignitedFever || result.isAllClear ? '#FEF08A' : paletteColor,
        );

        for (const cell of result.clearedCells) {
          const cc = getCellCenter(cell.r, cell.c);
          if (cell.crackedIce) {
            fx?.spawnCellShatter(cc.x, cc.y, '#BAE6FD', cc.cellSize * 0.9);
            threeRef.current?.burstAtCell(cell.r, cell.c, '#BAE6FD', 0.8);
            continue;
          }
          const colorHex = cell.star
            ? '#FEF08A'
            : cell.gem
              ? '#FFFFFF'
              : BLOCK_PALETTES[cell.color].particle;
          fx?.spawnFlashExplosion(
            cc.x,
            cc.y,
            colorHex,
            cc.cellSize,
            result.isAllClear || cell.star || wasFever ? 1.5 : linesCount >= 2 ? 1.25 : 0.95,
          );
          fx?.spawnCellShatter(cc.x, cc.y, colorHex, cc.cellSize);
          threeRef.current?.burstAtCell(
            cell.r,
            cell.c,
            colorHex,
            result.isAllClear || cell.star || wasFever ? 1.35 : 0.9,
          );
        }

        const hypeWord = getComboHypeWord(linesCount, nextCombo);
        const label = result.isAllClear
          ? 'ALL CLEAR!'
          : ignitedFever
            ? 'FEVER ×2!'
            : hypeWord;
        const subtext =
          ignitedFever
            ? 'FEVER ×2!'
            : nextCombo >= 2
              ? `${hypeWord ?? 'COMBO'} ×${nextCombo}${wasFever ? ' · 2×' : ''}`
              : result.starsCollected > 0
                ? `STAR +${pts.starBonus}`
                : label ?? (earnedBomb ? 'BOMB READY' : undefined);
        const displayColor =
          result.isAllClear || wasFever || ignitedFever || result.starsCollected > 0
            ? '#FCD34D'
            : nextCombo >= 3
              ? '#FBBF24'
              : paletteColor;
        fx?.spawnText(
          originCenter.x,
          originCenter.y - 10,
          `+${pts.total}`,
          displayColor,
          result.isAllClear || ignitedFever ? 1.28 : linesCount >= 2 ? 1.15 : 1.0,
          subtext,
        );
      } else {
        sfxPlace();
        triggerShake('soft');
        fx?.spawnText(
          originCenter.x,
          originCenter.y - 8,
          `+${pts.total}`,
          wasFever ? '#FCD34D' : '#E2E8F0',
          wasFever ? 0.85 : 0.72,
        );
      }

      // Advance active mini-missions & reward completions
      let missionBonusPts = 0;
      let rewardBomb = 0;
      let rewardRotate = 0;
      let rewardSwap = 0;
      let rewardUndo = 0;
      let missionsDoneNow = 0;

      const nextMissions = missions.map((m) => {
        let nextProg = m.progress;
        if (m.type === 'clear_lines') nextProg += linesCount;
        else if (m.type === 'place_pieces') nextProg += 1;
        else if (m.type === 'reach_combo') nextProg = Math.max(nextProg, nextCombo);
        else if (m.type === 'double_clear' && linesCount >= 2) nextProg += 1;
        else if (m.type === 'score_points') nextProg += pts.total;
        else if (m.type === 'ignite_fever' && ignitedFever) nextProg = 1;

        if (nextProg >= m.target) {
          missionsDoneNow += 1;
          missionBonusPts += m.rewardBonus;
          if (m.rewardBooster === 'bomb') rewardBomb += 1;
          else if (m.rewardBooster === 'rotate') rewardRotate += 1;
          else if (m.rewardBooster === 'swap') rewardSwap += 1;
          else if (m.rewardBooster === 'undo') rewardUndo += 1;
          showToast('Mission Complete!', `${m.label} · +${m.rewardBonus} & +1 ${m.rewardBooster}`);
          return null;
        }
        return { ...m, progress: nextProg };
      });

      const remainingMissions = nextMissions.filter((m): m is Mission => m !== null);
      while (remainingMissions.length < 3) {
        remainingMissions.push(generateMission(remainingMissions.map((m) => m.type)));
      }
      setMissions(remainingMissions);
      if (missionsDoneNow > 0) {
        sfxMissionComplete();
        setScore((s) => s + missionBonusPts);
        if (rewardBomb > 0) {
          nextBombCharges = Math.min(MAX_BOMB_CHARGES, nextBombCharges + rewardBomb);
          setBombCharges(nextBombCharges);
        }
        if (rewardRotate > 0) {
          nextRotateCharges = Math.min(ROTATE_MAX_CHARGES, nextRotateCharges + rewardRotate);
          setRotateCharges(nextRotateCharges);
        }
        if (rewardSwap > 0) {
          nextRefreshCharges = Math.min(REFRESH_MAX_CHARGES, nextRefreshCharges + rewardSwap);
          setRefreshCharges(nextRefreshCharges);
        }
        if (rewardUndo > 0) {
          setUndoCharges((u) => Math.min(UNDO_MAX_CHARGES, u + rewardUndo));
        }
      }

      const finalScoreWithMissions = nextScore + missionBonusPts;

      // Grant XP & celebrate Rank-Ups mid-run
      const earnedXp = 6 + linesCount * 22 + (nextCombo >= 2 ? 12 : 0) + missionsDoneNow * 45;
      const prevRank = getRankInfo(persisted.xp).rank;
      const newRankInfo = getRankInfo(persisted.xp + earnedXp);
      if (newRankInfo.rank > prevRank) {
        sfxLevelUp();
        const mid = getCellCenter(3.5, 3.5);
        fx?.spawnCelebration(mid.x, mid.y);
        showToast(
          `Rank ${newRankInfo.rank} · ${newRankInfo.title}`,
          'Bonus +1 Bomb & +1 Rotate!',
        );
        nextBombCharges = Math.min(MAX_BOMB_CHARGES, nextBombCharges + 1);
        nextRotateCharges = Math.min(ROTATE_MAX_CHARGES, nextRotateCharges + 1);
        setBombCharges(nextBombCharges);
        setRotateCharges(nextRotateCharges);
      }

      // Live "NEW BEST!" mid-run burst
      if (
        mode === 'classic' &&
        bestAtRunStart > 0 &&
        !celebratedBest &&
        finalScoreWithMissions > bestAtRunStart
      ) {
        setCelebratedBest(true);
        sfxNewBest();
        const mid = getCellCenter(3.5, 3.5);
        fx?.spawnCelebration(mid.x, mid.y);
        showToast('New Best Score!', `Passed ${bestAtRunStart.toLocaleString()}!`);
      }

      // Check unlockable Milestones
      const earnedIds: AchievementId[] = [];
      if (linesCount > 0) earnedIds.push('first_clear');
      if (linesCount >= 2) earnedIds.push('double_clear');
      if (linesCount >= 3) earnedIds.push('triple_clear');
      if (nextMaxCombo >= 5) earnedIds.push('combo_5');
      if (ignitedFever) earnedIds.push('fever_ignite');
      if (result.isAllClear) earnedIds.push('all_clear');
      if (persisted.totalLinesCleared + linesCount >= 100) earnedIds.push('lines_100');
      if (finalScoreWithMissions >= 3000) earnedIds.push('score_3000');
      if (earnedIds.length > 0) unlockAchievements(earnedIds);

      // Check Adventure / Daily completion
      const stg = activeStage;
      const isStageWon =
        (mode === 'adventure' || mode === 'daily') &&
        ((stg.objectiveType === 'score' && finalScoreWithMissions >= (stg.targetScore ?? 0)) ||
          (stg.objectiveType === 'gems' && nextGems >= (stg.targetGems ?? 0)));

      const starsNow = isStageWon ? computeStars(stg, finalScoreWithMissions) : 0;
      if (isStageWon) setEarnedStars(starsNow);

      const beatBest = mode === 'classic' && finalScoreWithMissions > persisted.bestScore;
      if (beatBest) setIsNewBest(true);

      updatePersisted((prev) => {
        let nextDailyStreak = prev.dailyStreak;
        let nextLastDaily = prev.lastDailyDate;
        let nextDailyDates = prev.dailyCompletedDates;

        if (mode === 'daily' && isStageWon && !prev.dailyCompletedDates.includes(todayKey)) {
          const yKey = getYesterdayDateKey();
          nextDailyStreak = prev.lastDailyDate === yKey ? prev.dailyStreak + 1 : 1;
          nextLastDaily = todayKey;
          nextDailyDates = [...prev.dailyCompletedDates, todayKey];
        }

        const nextStageStars = { ...prev.stageStars };
        if (mode === 'adventure' && isStageWon) {
          nextStageStars[stageNumber] = Math.max(nextStageStars[stageNumber] ?? 0, starsNow);
        }

        return {
          ...prev,
          bestScore:
            mode === 'classic'
              ? Math.max(prev.bestScore, finalScoreWithMissions)
              : prev.bestScore,
          maxComboAllTime: Math.max(prev.maxComboAllTime, nextMaxCombo),
          totalLinesCleared: prev.totalLinesCleared + linesCount,
          xp: prev.xp + earnedXp,
          missionsCompleted: prev.missionsCompleted + missionsDoneNow,
          highestStage:
            mode === 'adventure' && isStageWon
              ? Math.max(prev.highestStage, stageNumber + 1)
              : prev.highestStage,
          stageStars: nextStageStars,
          dailyStreak: nextDailyStreak,
          lastDailyDate: nextLastDaily,
          dailyCompletedDates: nextDailyDates,
          classicSession:
            mode === 'classic'
              ? {
                  mode: 'classic',
                  board: finalBoard,
                  tray: nextTray,
                  score: finalScoreWithMissions,
                  combo: nextCombo,
                  comboGrace: nextGrace,
                  linesCleared: nextLines,
                  maxCombo: nextMaxCombo,
                  bombCharges: nextBombCharges,
                  bombMeter: nextBombMeter,
                  rotateCharges: nextRotateCharges,
                  refreshCharges: nextRefreshCharges,
                  feverMeter: nextFeverMeter,
                  feverTurns: nextFeverTurns,
                  movesPlayed: nextMoves,
                  stage: 1,
                  gemsCollected: 0,
                }
              : prev.classicSession,
        };
      });

      if (isStageWon) {
        sfxStageClear();
        const center = getCellCenter(3.5, 3.5);
        fx?.spawnCelebration(center.x, center.y);
        stageClearTimerRef.current = window.setTimeout(() => {
          setGameState('STAGE_CLEAR');
        }, 560);
        return true;
      }

      if (!hasAnyValidMove(finalBoard, nextTray)) {
        if (mode === 'classic') {
          updatePersisted((prev) => ({ ...prev, classicSession: null }));
        }
        gameOverTimerRef.current = window.setTimeout(() => {
          sfxGameOver();
          setGameState('GAME_OVER');
        }, 540);
      }

      return true;
    },
    [
      activeStage,
      bestAtRunStart,
      board,
      bombCharges,
      bombMeter,
      celebratedBest,
      combo,
      comboGrace,
      feverMeter,
      feverTurns,
      gemsCollected,
      getCellCenter,
      linesCleared,
      maxCombo,
      missions,
      mode,
      movesPlayed,
      persisted.bestScore,
      persisted.totalLinesCleared,
      persisted.xp,
      refreshCharges,
      rotateCharges,
      score,
      showToast,
      stageNumber,
      todayKey,
      tray,
      triggerShake,
      unlockAchievements,
      updatePersisted,
    ],
  );

  const fireBomb = useCallback(
    (centerRow: number, centerCol: number) => {
      if (bombCharges <= 0) return;
      const blast = applyBombBlast(board, centerRow, centerCol);
      const nextCharges = bombCharges - 1;
      setBoard(blast.nextBoard);
      setBombCharges(nextCharges);
      setBombArmed(false);
      setBombHover(null);

      const bonusPts =
        (blast.clearedCells.length * 12 +
          blast.starsCollected * 75 +
          (blast.isAllClear ? 300 : 0)) *
        (isFever ? 2 : 1);
      const nextScore = score + bonusPts;
      const nextGems = gemsCollected + blast.gemsCollected;
      setScore(nextScore);
      setGemsCollected(nextGems);

      sfxBomb();
      if (blast.starsCollected > 0) sfxStarBonus();
      triggerShake('hard');

      const cc = getCellCenter(centerRow, centerCol);
      effectsRef.current?.spawnScreenFlash(0.32, '#FDE68A');
      effectsRef.current?.spawnFlashExplosion(cc.x, cc.y, '#F59E0B', cc.cellSize * 1.9, 1.75);
      effectsRef.current?.spawnShockwave(cc.x, cc.y, cc.cellSize * 2.6, '#FBBF24');
      threeRef.current?.burstShockwave('#F59E0B', 1.35);
      for (const cell of blast.clearedCells) {
        const pos = getCellCenter(cell.r, cell.c);
        const colorHex = cell.star ? '#FEF08A' : BLOCK_PALETTES[cell.color].particle;
        effectsRef.current?.spawnFlashExplosion(pos.x, pos.y, colorHex, pos.cellSize, 1.15);
        effectsRef.current?.spawnCellShatter(pos.x, pos.y, colorHex, pos.cellSize);
        threeRef.current?.burstAtCell(cell.r, cell.c, colorHex, 1.2);
        if (cell.r !== centerRow || cell.c !== centerCol) {
          effectsRef.current?.spawnLightningArc(cc.x, cc.y, pos.x, pos.y, '#FDE047');
        }
      }
      if (bonusPts > 0) {
        effectsRef.current?.spawnText(
          cc.x,
          cc.y - 10,
          `+${bonusPts}`,
          '#FCD34D',
          1.15,
          blast.isAllClear ? 'ALL CLEAR!' : 'BLAST',
        );
      }

      const isStageWon =
        (mode === 'adventure' || mode === 'daily') &&
        ((activeStage.objectiveType === 'score' && nextScore >= (activeStage.targetScore ?? 0)) ||
          (activeStage.objectiveType === 'gems' && nextGems >= (activeStage.targetGems ?? 0)));

      if (isStageWon) setEarnedStars(computeStars(activeStage, nextScore));
      if (mode === 'classic' && nextScore > persisted.bestScore) setIsNewBest(true);

      updatePersisted((prev) => {
        const nextStageStars = { ...prev.stageStars };
        if (mode === 'adventure' && isStageWon) {
          nextStageStars[stageNumber] = Math.max(
            nextStageStars[stageNumber] ?? 0,
            computeStars(activeStage, nextScore),
          );
        }
        let nextDailyStreak = prev.dailyStreak;
        let nextLastDaily = prev.lastDailyDate;
        let nextDailyDates = prev.dailyCompletedDates;
        if (mode === 'daily' && isStageWon && !prev.dailyCompletedDates.includes(todayKey)) {
          const yKey = getYesterdayDateKey();
          nextDailyStreak = prev.lastDailyDate === yKey ? prev.dailyStreak + 1 : 1;
          nextLastDaily = todayKey;
          nextDailyDates = [...prev.dailyCompletedDates, todayKey];
        }
        return {
          ...prev,
          bestScore: mode === 'classic' ? Math.max(prev.bestScore, nextScore) : prev.bestScore,
          highestStage:
            mode === 'adventure' && isStageWon
              ? Math.max(prev.highestStage, stageNumber + 1)
              : prev.highestStage,
          stageStars: nextStageStars,
          dailyStreak: nextDailyStreak,
          lastDailyDate: nextLastDaily,
          dailyCompletedDates: nextDailyDates,
          classicSession:
            mode === 'classic'
              ? {
                  mode: 'classic',
                  board: blast.nextBoard,
                  tray,
                  score: nextScore,
                  combo,
                  comboGrace,
                  linesCleared,
                  maxCombo,
                  bombCharges: nextCharges,
                  bombMeter,
                  rotateCharges,
                  refreshCharges,
                  feverMeter,
                  feverTurns,
                  movesPlayed,
                  stage: 1,
                  gemsCollected: 0,
                }
              : prev.classicSession,
        };
      });

      if (isStageWon) {
        sfxStageClear();
        stageClearTimerRef.current = window.setTimeout(() => setGameState('STAGE_CLEAR'), 520);
      } else if (!hasAnyValidMove(blast.nextBoard, tray)) {
        gameOverTimerRef.current = window.setTimeout(() => {
          sfxGameOver();
          setGameState('GAME_OVER');
        }, 520);
      }
    },
    [
      activeStage,
      board,
      bombCharges,
      bombMeter,
      combo,
      comboGrace,
      feverMeter,
      feverTurns,
      gemsCollected,
      getCellCenter,
      isFever,
      linesCleared,
      maxCombo,
      mode,
      movesPlayed,
      persisted.bestScore,
      refreshCharges,
      rotateCharges,
      score,
      stageNumber,
      todayKey,
      tray,
      triggerShake,
      updatePersisted,
    ],
  );

  const computeDragTarget = useCallback(
    (clientX: number, clientY: number, pointerType: string, piece: TrayPiece) => {
      const el = boardRef.current;
      if (!el) {
        return {
          targetRow: null,
          targetCol: null,
          isValid: false,
          previewClearRows: [],
          previewClearCols: [],
        };
      }
      const rect = dragBoardRectRef.current ?? el.getBoundingClientRect();
      const pad = 10;
      const gap = rect.width < 320 ? 3 : 4;
      const cellSize = (rect.width - pad * 2 - gap * (BOARD_SIZE - 1)) / BOARD_SIZE;
      const step = cellSize + gap;
      const touchLift =
        pointerType === 'touch' ? Math.max(78, cellSize * 1.65 + piece.rows * cellSize * 0.42) : 0;

      const pieceWidth = piece.cols * cellSize + (piece.cols - 1) * gap;
      const pieceHeight = piece.rows * cellSize + (piece.rows - 1) * gap;

      const rawCol = (clientX - pieceWidth / 2 - (rect.left + pad)) / step;
      const rawRow = (clientY - touchLift - pieceHeight / 2 - (rect.top + pad)) / step;

      const snap = findMagneticSnap(board, piece, rawRow, rawCol);
      if (snap.row === -99) {
        return {
          targetRow: null,
          targetCol: null,
          isValid: false,
          previewClearRows: [],
          previewClearCols: [],
        };
      }
      if (snap.valid) {
        const clears = getPreviewClears(board, piece, snap.row, snap.col);
        return {
          targetRow: snap.row,
          targetCol: snap.col,
          isValid: true,
          previewClearRows: clears.rows,
          previewClearCols: clears.cols,
        };
      }
      return {
        targetRow: snap.row,
        targetCol: snap.col,
        isValid: false,
        previewClearRows: [],
        previewClearCols: [],
      };
    },
    [board],
  );

  const handleTrayPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (gameState !== 'PLAYING' || overlay !== 'none') return;
    const piece = tray[index];
    if (!piece || piece.used) return;
    e.preventDefault();
    setBombArmed(false);
    setBombHover(null);
    sfxPickup();

    pointerMovedRef.current = false;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    lastDragPosRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    dragBoardRectRef.current = boardRef.current?.getBoundingClientRect() ?? null;
    setCameraPreset('top');

    const target = computeDragTarget(e.clientX, e.clientY, e.pointerType, piece);
    const nextDrag: DragState = {
      trayIndex: index,
      piece,
      clientX: e.clientX,
      clientY: e.clientY,
      pointerType: e.pointerType,
      ...target,
    };
    dragRef.current = nextDrag;
    setDrag(nextDrag);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const now = performance.now();
      if (lastDragPosRef.current) {
        const dtMs = Math.max(8, now - lastDragPosRef.current.t);
        const vx = ((e.clientX - lastDragPosRef.current.x) / dtMs) * 16;
        const vy = ((e.clientY - lastDragPosRef.current.y) / dtMs) * 16;
        threeRef.current?.setDragVelocity(vx, vy);
      }
      lastDragPosRef.current = { x: e.clientX, y: e.clientY, t: now };
      if (pointerDownPosRef.current) {
        const dist = Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y,
        );
        if (dist > 8) pointerMovedRef.current = true;
      }
      const nextTarget = computeDragTarget(
        e.clientX,
        e.clientY,
        e.pointerType,
        current.piece,
      );
      if (
        nextTarget.isValid &&
        (nextTarget.targetRow !== current.targetRow ||
          nextTarget.targetCol !== current.targetCol) &&
        now - lastSnapVibeRef.current > 45
      ) {
        lastSnapVibeRef.current = now;
        vibrateSoft();
      }
      const updated: DragState = {
        ...current,
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
        ...nextTarget,
      };
      dragRef.current = updated;

      // Move the floating dragged piece directly on the GPU compositor layer (zero layout/React churn)
      const overlayEl = dragOverlayRef.current;
      if (overlayEl) {
        const { cellSize, gap } = dragLayoutRef.current;
        const scaleCell = Math.max(30, cellSize);
        const width = current.piece.cols * scaleCell + (current.piece.cols - 1) * gap;
        const height = current.piece.rows * scaleCell + (current.piece.rows - 1) * gap;
        const touchLift =
          e.pointerType === 'touch'
            ? Math.max(78, scaleCell * 1.65 + current.piece.rows * scaleCell * 0.42)
            : 0;
        const tx = e.clientX - width / 2;
        const ty = e.clientY - touchLift - height / 2;
        overlayEl.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }

      // Only trigger a React state update when the logical snap cell or validity changes
      const snapChanged =
        nextTarget.targetRow !== current.targetRow ||
        nextTarget.targetCol !== current.targetCol ||
        nextTarget.isValid !== current.isValid ||
        nextTarget.previewClearRows.length !== current.previewClearRows.length ||
        nextTarget.previewClearCols.length !== current.previewClearCols.length;
      if (snapChanged) {
        setDrag(updated);
      }
    };

    const handleUp = () => {
      const current = dragRef.current;
      dragRef.current = null;
      dragBoardRectRef.current = null;
      lastDragPosRef.current = null;
      threeRef.current?.setDragVelocity(0, 0);
      setDrag(null);
      pointerDownPosRef.current = null;
      if (!current) return;
      if (pointerMovedRef.current) {
        if (current.isValid && current.targetRow !== null && current.targetCol !== null) {
          commitPlacement(current.trayIndex, current.targetRow, current.targetCol);
        } else if (current.targetRow !== null) {
          sfxInvalid();
        }
      } else {
        setSelectedTrayIndex((prev) =>
          prev === current.trayIndex ? null : current.trayIndex,
        );
      }
    };

    const handleCancel = () => {
      dragRef.current = null;
      dragBoardRectRef.current = null;
      setDrag(null);
      pointerDownPosRef.current = null;
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
    };
  }, [commitPlacement, computeDragTarget, isDragging]);

  const handleBoardCellClick = (r: number, c: number) => {
    if (gameState !== 'PLAYING' || overlay !== 'none') return;
    if (bombArmed) {
      fireBomb(r, c);
      return;
    }
    if (selectedTrayIndex === null) return;
    const piece = tray[selectedTrayIndex];
    if (!piece || piece.used) return;
    const anchorR = r - Math.floor(piece.rows / 2);
    const anchorC = c - Math.floor(piece.cols / 2);
    const snap = findMagneticSnap(board, piece, anchorR, anchorC, 1.35);
    if (snap.valid) {
      commitPlacement(selectedTrayIndex, snap.row, snap.col);
    } else {
      sfxInvalid();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (overlay !== 'none') setOverlay('none');
        else if (bombArmed) setBombArmed(false);
        else if (selectedTrayIndex !== null) setSelectedTrayIndex(null);
        else if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      } else if (gameState === 'PLAYING' && overlay === 'none') {
        if (e.key === 'b' || e.key === 'B') {
          if (bombCharges > 0) setBombArmed((prev) => !prev);
        } else if (e.key === 'r' || e.key === 'R') {
          handleRotatePiece();
        } else if (e.key === 'f' || e.key === 'F') {
          handleRefreshTray();
        } else if (e.key === 'h' || e.key === 'H') {
          handleSmartHint();
        } else if (e.key === 'u' || e.key === 'U') {
          handleUndo();
        } else if (['1', '2', '3'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (tray[idx] && !tray[idx].used) {
            setBombArmed(false);
            setSelectedTrayIndex((prev) => (prev === idx ? null : idx));
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    bombArmed,
    bombCharges,
    gameState,
    handleRefreshTray,
    handleRotatePiece,
    handleSmartHint,
    handleUndo,
    overlay,
    selectedTrayIndex,
    tray,
  ]);

  const ghostMap = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!drag || drag.targetRow === null || drag.targetCol === null) return map;
    for (let r = 0; r < drag.piece.rows; r++) {
      for (let c = 0; c < drag.piece.cols; c++) {
        if (!drag.piece.matrix[r][c]) continue;
        map.set(`${drag.targetRow + r},${drag.targetCol + c}`, drag.isValid);
      }
    }
    return map;
  }, [drag]);

  const hintCellSet = useMemo(() => {
    const set = new Set<string>();
    if (!hintMove || drag) return set;
    const p = tray[hintMove.trayIndex];
    if (!p || p.used) return set;
    for (let r = 0; r < p.rows; r++) {
      for (let c = 0; c < p.cols; c++) {
        if (p.matrix[r][c]) set.add(`${hintMove.row + r},${hintMove.col + c}`);
      }
    }
    return set;
  }, [drag, hintMove, tray]);

  const toBestPct =
    mode === 'classic' && bestAtRunStart > 0
      ? Math.min(100, Math.round((score / bestAtRunStart) * 100))
      : 0;

  const previewClearCount =
    (drag?.previewClearRows.length ?? 0) + (drag?.previewClearCols.length ?? 0);

  const threeGhostCells = useMemo<ThreeGhostCell[]>(() => {
    if (!drag || drag.targetRow === null || drag.targetCol === null) return [];
    const list: ThreeGhostCell[] = [];
    for (let r = 0; r < drag.piece.rows; r++) {
      for (let c = 0; c < drag.piece.cols; c++) {
        if (!drag.piece.matrix[r][c]) continue;
        const tr = drag.targetRow + r;
        const tc = drag.targetCol + c;
        if (tr >= 0 && tr < BOARD_SIZE && tc >= 0 && tc < BOARD_SIZE) {
          list.push({ r: tr, c: tc, color: drag.piece.color, valid: drag.isValid });
        }
      }
    }
    return list;
  }, [drag]);

  const hintCellList = useMemo(() => Array.from(hintCellSet), [hintCellSet]);

  const floatingDragStyle = useMemo(() => {
    if (!drag) return null;
    const scaleCell = Math.max(30, boardCellSize);
    const width = drag.piece.cols * scaleCell + (drag.piece.cols - 1) * boardGap;
    const height = drag.piece.rows * scaleCell + (drag.piece.rows - 1) * boardGap;
    const touchLift =
      drag.pointerType === 'touch'
        ? Math.max(78, scaleCell * 1.65 + drag.piece.rows * scaleCell * 0.42)
        : 0;
    return {
      left: drag.clientX - width / 2,
      top: drag.clientY - touchLift - height / 2,
      scaleCell,
    };
  }, [boardCellSize, boardGap, drag]);

  const stageProgressPct = useMemo(() => {
    if (mode !== 'adventure' && mode !== 'daily') return 0;
    if (activeStage.objectiveType === 'score') {
      return Math.min(100, Math.round((score / (activeStage.targetScore ?? 1)) * 100));
    }
    return Math.min(100, Math.round((gemsCollected / (activeStage.targetGems ?? 1)) * 100));
  }, [activeStage, gemsCollected, mode, score]);

  const toggleSound = () =>
    updatePersisted((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));

  const toggleMusic = () => {
    unlockAudio();
    updatePersisted((prev) => ({ ...prev, musicEnabled: !prev.musicEnabled }));
  };

  const toggleHaptics = () =>
    updatePersisted((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }));

  const selectTheme = (nextTheme: ThemeId) => {
    vibrateSoft();
    updatePersisted((prev) => ({ ...prev, theme: nextTheme }));
  };

  const bombPct = Math.min(100, Math.round((bombMeter / BOMB_METER_MAX) * 100));
  const feverPct = isFever
    ? Math.round((feverTurns / FEVER_DURATION_TURNS) * 100)
    : Math.min(100, Math.round((feverMeter / FEVER_METER_MAX) * 100));

  return (
    <div
      className={`relative h-[100dvh] w-full overflow-hidden select-none flex flex-col transition-colors duration-300 ${
        nativeAds ? 'has-native-banner' : ''
      } ${tPrimary}`}
      style={{ background: theme.backdrop }}
    >
      {/* Full-viewport Three.js WebGL 3D Engine (high-poly instanced PBR, Night HDRI, volumetric light, planar reflections, GPU particles, bloom & motion blur) */}
      <ThreeStage
        ref={threeRef}
        board={board}
        themeId={persisted.theme}
        gameState={gameState}
        isFever={isFever}
        combo={combo}
        cameraPreset={cameraPreset}
        ghostCells={threeGhostCells}
        previewClearRows={drag?.isValid ? drag.previewClearRows : EMPTY_NUMS}
        previewClearCols={drag?.isValid ? drag.previewClearCols : EMPTY_NUMS}
        hintCells={hintCellList}
        bombHover={bombArmed ? bombHover : null}
        boardRectRef={boardRef}
      />

      {/* Full-screen 60fps overlay lightning & floating text canvas */}
      <EffectsCanvas ref={effectsRef} />

      {/* Achievement unlock toast */}
      {toast && (
        <div className="fixed top-safe-toast left-1/2 -translate-x-1/2 z-[60] animate-toast-enter pointer-events-none px-safe">
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-amber-400 text-slate-950 shadow-xl shadow-black/30 whitespace-nowrap">
            <Award className="w-5 h-5 shrink-0" />
            <div className="text-left">
              <div className="text-xs font-extrabold leading-tight">{toast.title}</div>
              <div className="text-[11px] font-medium opacity-80 leading-tight">{toast.desc}</div>
            </div>
          </div>
        </div>
      )}

      {/* TITLE MENU */}
      {gameState === 'TITLE_MENU' && (
        <main className="relative z-10 flex-1 flex flex-col items-center justify-end lg:justify-center px-safe pt-safe pb-safe gap-5 max-w-6xl w-full mx-auto lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 overflow-y-auto">
          {/* Open viewport window framing the live orbiting 3D reflective arena */}
          <div className="w-full flex flex-col items-center justify-end min-h-[210px] sm:min-h-[260px] lg:min-h-[420px] order-1 lg:order-1 pointer-events-none">
            {/* Compact Theme Swatch Bar */}
            <div className="mt-auto pointer-events-auto flex items-center justify-center gap-2 px-3 py-2 rounded-2xl border border-white/10" style={{ backgroundColor: isLight ? 'rgba(255,255,255,0.72)' : 'rgba(9,15,28,0.68)' }}>
              <Palette className={`w-3.5 h-3.5 mr-1 ${tMuted}`} />
              {THEME_ORDER.map((id) => {
                const tm = GAME_THEMES[id];
                const active = persisted.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectTheme(id)}
                    aria-label={`${tm.label} theme`}
                    title={tm.label}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-all cursor-pointer ${
                      active
                        ? isLight
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-900 border-white'
                        : isLight
                          ? 'bg-white/75 text-slate-700 border-slate-300 hover:bg-white'
                          : 'bg-slate-900/55 text-slate-300 border-slate-700/60 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/40"
                      style={{ backgroundColor: tm.swatch }}
                    />
                    {tm.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & primary controls */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left order-1 lg:order-2 w-full max-w-sm mx-auto lg:mx-0">
            <div className="mb-3 animate-emblem-float">
              <div
                className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border shadow-xl ${
                  isLight
                    ? 'border-amber-400/50 shadow-amber-900/15 bg-slate-900'
                    : 'border-amber-300/40 shadow-amber-500/20 bg-slate-900'
                }`}
              >
                <img
                  src={snapblockEmblemImg}
                  alt="SnapBlock emblem"
                  width={256}
                  height={256}
                  decoding="async"
                  loading="eager"
                  className="w-full h-full object-cover scale-105"
                  onError={(e) => {
                    const el = e.currentTarget as HTMLImageElement;
                    el.style.display = 'none';
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -6px 14px rgba(0,0,0,0.35)',
                  }}
                />
              </div>
            </div>
            <div className={`text-xs font-semibold tracking-wider uppercase mb-1.5 ${isLight ? 'text-amber-600' : 'text-amber-300'}`}>
              8×8 Block Puzzle
            </div>
            <h1
              className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-none"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              SnapBlock
            </h1>
            <p className={`mt-2.5 text-sm sm:text-base leading-relaxed max-w-xs ${tSecondary}`}>
              Chain combos into double-score Fever, crack frosted ice bricks, and conquer daily boards.
            </p>

            {/* Clean unboxed stats row */}
            <div className={`mt-4 flex flex-wrap items-center justify-center lg:justify-start gap-2.5 text-sm tabular-nums ${tSecondary}`}>
              <span className={`inline-flex items-center gap-1.5 font-semibold ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>
                <Trophy className="w-4 h-4" />
                Best {persisted.bestScore.toLocaleString()}
              </span>
              <span className={tMuted} aria-hidden="true">·</span>
              <span>Rank {rankInfo.rank} ({rankInfo.title})</span>
              {persisted.dailyStreak > 0 && (
                <>
                  <span className={tMuted} aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {persisted.dailyStreak}d streak
                  </span>
                </>
              )}
            </div>

            {/* Subtle Rank XP Progress Bar */}
            <div className="mt-2.5 w-full max-w-[260px]">
              <div className={`flex items-center justify-between text-[11px] tabular-nums mb-1 ${tMuted}`}>
                <span>Rank {rankInfo.rank} · {rankInfo.title}</span>
                <span>{rankInfo.currentXp}/{rankInfo.neededXp} XP</span>
              </div>
              <div className="h-1.5 rounded-full bg-black/25 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${rankInfo.progressPct}%` }}
                />
              </div>
            </div>

            {/* 3-Way Mode Switch */}
            <div
              className="mt-5 w-full grid grid-cols-3 gap-1 p-1 rounded-xl border"
              style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
            >
              {(['classic', 'adventure', 'daily'] as GameMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`h-10 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1 ${
                    mode === m
                      ? isLight
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-900 shadow-sm'
                      : `${tSecondary} hover:opacity-100`
                  }`}
                >
                  {m === 'classic'
                    ? 'Classic'
                    : m === 'adventure'
                      ? 'Adventure'
                      : 'Daily'}
                  {m === 'daily' && dailyDoneToday && (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                </button>
              ))}
            </div>

            {/* Primary CTA(s) */}
            <div className="mt-3.5 w-full flex flex-col gap-2">
              {mode === 'classic' && persisted.classicSession ? (
                <>
                  <button
                    type="button"
                    onClick={resumeClassic}
                    className="w-full h-13 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-lg shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <Play className="w-5 h-5 fill-current" />
                    Continue ({persisted.classicSession.score.toLocaleString()})
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewGame('classic')}
                    className={`w-full h-10 rounded-xl font-semibold text-sm border transition-colors cursor-pointer whitespace-nowrap ${tSecondary}`}
                    style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                  >
                    New Classic Game
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    startNewGame(
                      mode,
                      mode === 'adventure' ? persisted.highestStage : 1,
                    )
                  }
                  className="w-full h-13 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-lg shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <Play className="w-5 h-5 fill-current" />
                  {mode === 'daily'
                    ? dailyDoneToday
                      ? 'Replay Daily'
                      : 'Play Daily'
                    : mode === 'adventure'
                      ? `Play Stage ${persisted.highestStage}`
                      : 'Play Classic'}
                </button>
              )}

              {/* Secondary quick links: Stages & Milestones */}
              <div className="mt-1 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOverlay('stages')}
                  className={`h-10 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${tSecondary}`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <Star className="w-3.5 h-3.5 text-amber-400" />
                  Stages ({persisted.highestStage})
                </button>
                <button
                  type="button"
                  onClick={() => setOverlay('milestones')}
                  className={`h-10 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${tSecondary}`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  Milestones ({persisted.achievements.length}/{ACHIEVEMENTS.length})
                </button>
              </div>
            </div>

            <a
              href="https://srfrzabbas.github.io/snapblock/privacy.html"
              className="mt-4 text-[11px] font-medium text-slate-400 hover:text-slate-200 underline underline-offset-2 transition-colors"
            >
              Privacy Policy
            </a>
          </div>
        </main>
      )}

      {/* ACTIVE GAME ARENA */}
      {gameState !== 'TITLE_MENU' && (
        <div className="relative z-10 flex-1 w-full max-w-5xl mx-auto flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_292px] lg:gap-8 lg:items-center px-safe pt-safe pb-safe overflow-y-auto overflow-x-hidden">
          {/* LEFT / MAIN COLUMN */}
          <div className="flex-1 flex flex-col items-center justify-between lg:justify-center gap-1.5 sm:gap-2.5 lg:gap-3.5 min-h-0 w-full">
            {/* Compact Top HUD */}
            <header className="w-full max-w-[464px] flex items-center justify-between gap-2 shrink-0 min-h-[48px]">
              <button
                type="button"
                onClick={goHome}
                aria-label="Home"
                className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${tSecondary}`}
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                <Home className="w-[18px] h-[18px]" />
              </button>

              <div className="flex flex-col items-center justify-center min-w-0">
                <div className={`flex items-center gap-1.5 text-xs tabular-nums whitespace-nowrap ${tSecondary}`}>
                  {mode === 'classic' ? (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{Math.max(persisted.bestScore, score).toLocaleString()}</span>
                    </>
                  ) : (
                    <>
                      <span className={`font-semibold ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>
                        {mode === 'daily' ? 'Daily' : `Stage ${stageNumber}`}
                      </span>
                      <span aria-hidden="true" className={tMuted}>·</span>
                      <span>
                        {activeStage.objectiveType === 'score'
                          ? `${score}/${activeStage.targetScore}`
                          : `${gemsCollected}/${activeStage.targetGems} gems`}
                      </span>
                    </>
                  )}
                  {isFever && (
                    <>
                      <span aria-hidden="true" className={tMuted}>·</span>
                      <span className="font-extrabold text-amber-400">2× FEVER</span>
                    </>
                  )}
                </div>
                <div
                  ref={scoreTextRef}
                  className={`text-3xl sm:text-4xl font-extrabold tracking-tight leading-none tabular-nums ${
                    isFever ? 'text-amber-400' : tPrimary
                  }`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {displayScoreRef.current.toLocaleString()}
                </div>
                {mode === 'classic' && bestAtRunStart > 0 && (
                  <div className="mt-1 w-24 h-1 rounded-full bg-black/25 overflow-hidden" title={`${toBestPct}% to best`}>
                    <div
                      className={`h-full transition-all duration-200 ${
                        score > bestAtRunStart ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${toBestPct}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleSmartHint}
                  aria-label="Show hint"
                  title="Hint (H)"
                  className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    hintMove ? 'text-amber-400 border-amber-400' : tSecondary
                  }`}
                  style={{ backgroundColor: theme.surface, borderColor: hintMove ? '#FBBF24' : theme.surfaceBorder }}
                >
                  <Lightbulb className="w-[17px] h-[17px]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    vibrateSoft();
                    setCameraPreset((prev) =>
                      prev === 'top' ? 'tilt' : prev === 'tilt' ? 'cinema' : 'top',
                    );
                  }}
                  aria-label="Cycle 3D camera view"
                  title={
                    cameraPreset === 'top'
                      ? 'Camera: Top'
                      : cameraPreset === 'tilt'
                        ? 'Camera: 3D Tilt'
                        : 'Camera: Cinema Orbit'
                  }
                  className={`min-w-[40px] min-h-[40px] px-2 rounded-xl border flex items-center justify-center gap-1 transition-colors cursor-pointer text-[11px] font-bold ${
                    cameraPreset !== 'top' ? 'text-amber-400 border-amber-400' : tSecondary
                  }`}
                  style={{ backgroundColor: theme.surface, borderColor: cameraPreset !== 'top' ? '#FBBF24' : theme.surfaceBorder }}
                >
                  <Box className="w-[15px] h-[15px] shrink-0" />
                  <span className="hidden sm:inline">
                    {cameraPreset === 'top' ? 'Top' : cameraPreset === 'tilt' ? '3D' : 'Orbit'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleMusic}
                  aria-label={persisted.musicEnabled ? 'Mute music' : 'Unmute music'}
                  className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    persisted.musicEnabled ? 'text-amber-400' : tMuted
                  }`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <Music className="w-[17px] h-[17px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('PAUSED')}
                  aria-label="Pause"
                  className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${tSecondary}`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <Pause className="w-[17px] h-[17px]" />
                </button>
              </div>
            </header>

            {/* Mobile Active Mission Strip + Fever Bar */}
            <div className="lg:hidden w-full max-w-[464px] flex items-center justify-between gap-2.5 px-1 shrink-0 min-h-[20px]">
              {missions[0] && (
                <div className="flex-1 min-w-0 flex items-center gap-1.5 text-[11px] tabular-nums">
                  <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className={`truncate font-medium ${tSecondary}`}>{missions[0].label}</span>
                  <span className="font-bold text-amber-400 shrink-0">
                    {missions[0].progress}/{missions[0].target}
                  </span>
                </div>
              )}

              {/* Fever Bar */}
              <div className="flex items-center gap-1.5 w-[96px] shrink-0">
                <Zap className={`w-3.5 h-3.5 shrink-0 ${isFever ? 'text-amber-400' : tMuted}`} />
                <div className="flex-1 h-2 rounded-full bg-black/25 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      isFever ? 'bg-amber-300' : 'bg-amber-500/80'
                    }`}
                    style={{ width: `${feverPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold tabular-nums text-amber-400 whitespace-nowrap">
                  {isFever ? `${feverTurns}t` : '2×'}
                </span>
              </div>
            </div>

            {/* 8x8 TACTILE BOARD */}
            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center">
              {/* Live Clear Anticipation Indicator */}
              {previewClearCount > 0 && drag?.isValid && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold tracking-wide shadow-md pointer-events-none whitespace-nowrap">
                  {previewClearCount === 1
                    ? 'CLEAR!'
                    : `${previewClearCount}× CLEAR${isFever ? ' · 2× FEVER' : ''}`}
                </div>
              )}

              <div className="relative flex items-center justify-center">
                <div
                  ref={boardRef}
                  className={`board-responsive relative rounded-2xl border p-[10px] aspect-square touch-none transition-opacity duration-300 ${
                    cameraPreset !== 'top' ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${
                    isFever
                      ? 'border-amber-400/55'
                      : bombArmed
                        ? 'border-amber-400 ring-2 ring-amber-400/45'
                        : 'border-transparent'
                  } ${shakeClass}`}
                  style={{
                    backgroundColor: 'transparent',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
                    gridTemplateRows: 'repeat(8, minmax(0, 1fr))',
                    gap: `${boardGap}px`,
                  }}
                  onPointerLeave={() => {
                    if (bombArmed) setBombHover(null);
                  }}
                >
                {board.map((row, r) =>
                  row.map((cell, c) => {
                    const key = `${r},${c}`;
                    const ghostValid = ghostMap.get(key);
                    const isGhost = ghostValid !== undefined;
                    const inBombBlast =
                      bombArmed &&
                      bombHover !== null &&
                      Math.abs(r - bombHover.r) <= 1 &&
                      Math.abs(c - bombHover.c) <= 1;
                    const isHintCell = hintCellSet.has(key);

                    return (
                      <div
                        key={key}
                        onClick={() => handleBoardCellClick(r, c)}
                        onPointerEnter={() => {
                          if (bombArmed) setBombHover({ r, c });
                        }}
                        className={`relative rounded-[20%] overflow-hidden transition-colors duration-75 ${
                          bombArmed || selectedTrayIndex !== null ? 'cursor-pointer' : ''
                        } ${inBombBlast ? 'ring-2 ring-amber-400 bg-amber-400/20 z-10' : ''} ${
                          isHintCell ? 'ring-2 ring-amber-300 bg-amber-300/15 animate-clear-preview z-10' : ''
                        } ${
                          isGhost && !ghostValid ? 'ring-2 ring-red-400/80 bg-red-500/20' : ''
                        }`}
                        aria-label={cell ? `${cell.color} block` : `row ${r + 1} col ${c + 1}`}
                      >
                        {cell && cell.ice === 2 && (
                          <div className="pointer-events-none absolute top-0.5 right-0.5 px-1 rounded bg-sky-950/75 text-[9px] font-extrabold text-sky-200 leading-tight">
                            2
                          </div>
                        )}
                      </div>
                    );
                  }),
                )}
                </div>
              </div>
            </div>

            {/* Mobile 4-Booster Action Row (Rotate · Swap · Bomb · Undo) */}
            <div className="lg:hidden w-full max-w-[464px] grid grid-cols-4 gap-1.5 shrink-0 px-0.5">
              <button
                type="button"
                onClick={handleRotatePiece}
                disabled={rotateCharges === 0}
                className={`h-9 px-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${tSecondary}`}
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {rotateCharges}
              </button>
              <button
                type="button"
                onClick={handleRefreshTray}
                disabled={refreshCharges === 0}
                className={`h-9 px-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${tSecondary}`}
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {refreshCharges}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (bombCharges > 0) {
                    setSelectedTrayIndex(null);
                    setBombArmed((prev) => !prev);
                  }
                }}
                disabled={bombCharges === 0}
                className={`h-9 px-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
                  bombArmed
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : bombCharges > 0
                      ? 'text-amber-400 border-amber-400/50'
                      : tMuted
                }`}
                style={bombArmed ? undefined : { backgroundColor: theme.surface }}
              >
                <Bomb className="w-3.5 h-3.5 shrink-0" />
                {bombArmed ? 'Tap' : bombCharges > 0 ? bombCharges : `${bombMeter}/${BOMB_METER_MAX}`}
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={!undoSnapshot || undoCharges === 0}
                className={`h-9 px-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${tSecondary}`}
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                <Undo2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {undoCharges}
              </button>
            </div>

            {/* 3-SLOT PIECE TRAY */}
            <div className="w-full max-w-[464px] shrink-0 grid grid-cols-3 gap-2 sm:gap-3 pt-0.5 pb-1 min-h-[96px] sm:min-h-[112px] items-center">
              {tray.map((piece, idx) => {
                const isDraggingThis = drag?.trayIndex === idx;
                const isSelected = selectedTrayIndex === idx;
                const isHintPiece = hintMove?.trayIndex === idx && !drag;
                const fits = pieceFitsMap[idx];
                return (
                  <button
                    key={piece.uid}
                    type="button"
                    disabled={piece.used}
                    onPointerDown={(e) => handleTrayPointerDown(e, idx)}
                    aria-label={piece.used ? 'Empty slot' : `Piece ${idx + 1}`}
                    className={`relative h-[92px] sm:h-[108px] rounded-2xl flex items-center justify-center touch-none transition-all duration-150 ${
                      piece.used
                        ? 'opacity-0 pointer-events-none'
                        : 'border cursor-grab active:cursor-grabbing'
                    } ${
                      isSelected || isHintPiece
                        ? 'border-amber-400 ring-2 ring-amber-400/50 -translate-y-1'
                        : ''
                    } ${isHintPiece ? 'animate-clear-preview' : ''} ${
                      isDraggingThis ? 'opacity-20 scale-90' : ''
                    } ${!piece.used && !isDraggingThis && !isHintPiece ? 'animate-tray-deal' : ''}`}
                    style={{
                      backgroundColor: piece.used ? undefined : theme.surface,
                      borderColor: isSelected || isHintPiece ? '#FBBF24' : theme.surfaceBorder,
                      animationDelay: `${dealToken >= 0 ? idx * 50 : 0}ms`,
                    }}
                  >
                    {!piece.used && (
                      <PiecePreview
                        piece={piece}
                        cellSize={trayCellSize}
                        gap={3}
                        dimmed={!fits && gameState === 'PLAYING'}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT SIDE RAIL (Desktop Studio Layout) */}
          <aside className={`hidden lg:flex flex-col gap-5 py-3 border-l pl-7 ${tDivider}`}>
            <div>
              <div className="text-xl font-extrabold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                SnapBlock
              </div>
              <div className={`text-xs mt-0.5 ${tMuted}`}>
                {mode === 'classic'
                  ? 'Classic endless'
                  : mode === 'daily'
                    ? `Daily · ${todayKey}`
                    : `Stage ${stageNumber} · ${activeStage.title}`}
              </div>
            </div>

            {/* Mode Switch */}
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
              style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
            >
              {(['classic', 'adventure', 'daily'] as GameMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => startNewGame(m, m === 'adventure' ? persisted.highestStage : 1)}
                  className={`h-8 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    mode === m
                      ? isLight
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-900'
                      : tSecondary
                  }`}
                >
                  {m === 'classic' ? 'Classic' : m === 'adventure' ? 'Stages' : 'Daily'}
                </button>
              ))}
            </div>

            {/* Live Stats Stack */}
            <div className={`divide-y text-sm ${tDivider}`}>
              {(mode === 'adventure' || mode === 'daily') && (
                <div className="pb-3.5">
                  <div className={`flex items-center justify-between text-xs mb-1.5 ${tMuted}`}>
                    <span>{activeStage.objectiveType === 'score' ? 'Score goal' : 'Gem goal'}</span>
                    <span className="font-semibold text-amber-400 tabular-nums">
                      {activeStage.objectiveType === 'score'
                        ? `${score} / ${activeStage.targetScore}`
                        : `${gemsCollected} / ${activeStage.targetGems}`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all duration-200"
                      style={{ width: `${stageProgressPct}%` }}
                    />
                  </div>
                  {activeStage.objectiveType === 'gems' && (
                    <div className={`mt-1 text-[11px] tabular-nums ${tMuted}`}>
                      {gemsRemainingOnBoard} gem{gemsRemainingOnBoard === 1 ? '' : 's'} left on grid
                    </div>
                  )}
                </div>
              )}

              <div className="py-2.5 flex items-center justify-between tabular-nums">
                <span className={tMuted}>Best score</span>
                <span className="font-semibold">{Math.max(persisted.bestScore, score).toLocaleString()}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between tabular-nums">
                <span className={tMuted}>Lines cleared</span>
                <span className="font-semibold">{linesCleared}</span>
              </div>
              <div className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1.5 ${tMuted}`}>
                    <Flame className={`w-4 h-4 ${combo > 0 ? 'text-amber-400' : tMuted}`} />
                    Streak
                  </span>
                  <span className={`font-bold tabular-nums ${combo > 0 ? 'text-amber-400' : tMuted}`}>
                    {combo > 0 ? `×${combo}` : 'Ready'}
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {Array.from({ length: COMBO_GRACE_MAX }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 rounded-full transition-colors ${
                        i < comboGrace ? 'bg-amber-400' : isLight ? 'bg-slate-300' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1.5 ${tMuted}`}>
                    <Zap className={`w-4 h-4 ${isFever ? 'text-amber-400' : tMuted}`} />
                    Fever (2×)
                  </span>
                  <span className={`font-bold text-xs tabular-nums ${isFever ? 'text-amber-400' : tMuted}`}>
                    {isFever ? `${feverTurns} turns` : `${feverMeter}/${FEVER_METER_MAX}`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-black/25 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${isFever ? 'bg-amber-300' : 'bg-amber-500/85'}`}
                    style={{ width: `${feverPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Active Mini-Missions Stack */}
            <div className={`border-t pt-3 ${tDivider}`}>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className={`font-semibold inline-flex items-center gap-1.5 ${tSecondary}`}>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Missions
                </span>
                <span className={`tabular-nums text-[11px] ${tMuted}`}>
                  Rank {rankInfo.rank} · {rankInfo.progressPct}%
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {missions.map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                  return (
                    <div key={m.id} className="text-[11px]">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`truncate pr-2 ${tSecondary}`}>{m.label}</span>
                        <span className="font-bold text-amber-400 tabular-nums shrink-0">
                          {m.progress}/{m.target}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-black/25 overflow-hidden">
                        <div
                          className="h-full bg-amber-400/90 transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Boosters Stack */}
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={handleRotatePiece}
                  disabled={rotateCharges === 0}
                  title="Rotate piece (R)"
                  className={`h-9 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${tSecondary}`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                  {rotateCharges}
                </button>
                <button
                  type="button"
                  onClick={handleRefreshTray}
                  disabled={refreshCharges === 0}
                  title="Swap tray (F)"
                  className={`h-9 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${tSecondary}`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                  {refreshCharges}
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!undoSnapshot || undoCharges === 0}
                  title="Undo move (U)"
                  className={`h-9 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${tSecondary}`}
                  style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                >
                  <Undo2 className="w-3.5 h-3.5 text-amber-400" />
                  {undoCharges}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (bombCharges > 0) {
                    setSelectedTrayIndex(null);
                    setBombArmed((prev) => !prev);
                  }
                }}
                disabled={bombCharges === 0}
                className={`w-full h-10 px-4 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed border ${
                  bombArmed
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : bombCharges > 0
                      ? 'text-amber-400 border-amber-400/45'
                      : tMuted
                }`}
                style={bombArmed ? undefined : { backgroundColor: theme.surface }}
              >
                <span className="inline-flex items-center gap-2">
                  <Bomb className="w-4 h-4" />
                  {bombArmed ? 'Select 3×3 target' : 'Blast Bomb'}
                </span>
                <span className="tabular-nums">×{bombCharges}</span>
              </button>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-black/25 overflow-hidden">
                  <div
                    className="h-full bg-amber-400/85 transition-all duration-200"
                    style={{ width: `${bombPct}%` }}
                  />
                </div>
                <span className={`text-[11px] tabular-nums whitespace-nowrap ${tMuted}`}>
                  {bombMeter}/{BOMB_METER_MAX}
                </span>
              </div>
            </div>

            {/* Utility Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSmartHint}
                className={`flex-1 h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  hintMove ? 'text-amber-400 border-amber-400' : tSecondary
                }`}
                style={{ backgroundColor: theme.surface, borderColor: hintMove ? '#FBBF24' : theme.surfaceBorder }}
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                Hint
              </button>
              <button
                type="button"
                onClick={() => startNewGame(mode, stageNumber)}
                aria-label="Restart"
                className={`h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer ${tSecondary}`}
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOverlay('milestones')}
                aria-label="Milestones"
                className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer text-amber-400"
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                <Award className="w-4 h-4" />
              </button>
            </div>
            <p className={`text-[11px] leading-relaxed ${tMuted}`}>
              Keys: <span className={`font-semibold ${tSecondary}`}>H</span> hint ·{' '}
              <span className={`font-semibold ${tSecondary}`}>R</span> rotate ·{' '}
              <span className={`font-semibold ${tSecondary}`}>U</span> undo ·{' '}
              <span className={`font-semibold ${tSecondary}`}>B</span> bomb
            </p>
          </aside>
        </div>
      )}

      {/* FLOATING DRAG PIECE OVERLAY */}
      {drag && floatingDragStyle && (() => {
        const cur = dragRef.current ?? drag;
        const scaleCell = floatingDragStyle.scaleCell;
        const w = cur.piece.cols * scaleCell + (cur.piece.cols - 1) * boardGap;
        const h = cur.piece.rows * scaleCell + (cur.piece.rows - 1) * boardGap;
        const touchLift =
          cur.pointerType === 'touch'
            ? Math.max(78, scaleCell * 1.65 + cur.piece.rows * scaleCell * 0.42)
            : 0;
        return (
          <div
            ref={dragOverlayRef}
            className="fixed left-0 top-0 z-40 pointer-events-none will-change-transform"
            style={{
              transform: `translate3d(${cur.clientX - w / 2}px, ${cur.clientY - touchLift - h / 2}px, 0)`,
            }}
          >
            <PiecePreview
              piece={cur.piece}
              cellSize={scaleCell}
              gap={boardGap}
              elevated
            />
          </div>
        );
      })()}

      {/* STAGE PICKER OVERLAY */}
      {overlay === 'stages' && (
        <div className="fixed inset-0 z-50 bg-slate-950/82 flex items-center justify-center p-safe-modal overflow-y-auto">
          <div className={`animate-modal-enter w-full max-w-md rounded-3xl border p-6 shadow-2xl max-h-[82dvh] flex flex-col ${modalBg}`}>
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div>
                <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                  Adventure Stages
                </h2>
                <p className={`text-xs ${tMuted}`}>
                  Crack ice blocks, collect target gems, and earn 3 stars.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                aria-label="Close"
                className="w-10 h-10 rounded-xl hover:bg-black/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 overflow-y-auto pr-1">
              {ADVENTURE_STAGES.map((stg) => {
                const unlocked = stg.stage <= persisted.highestStage;
                const stars = persisted.stageStars[stg.stage] ?? 0;
                return (
                  <button
                    key={stg.stage}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => startNewGame('adventure', stg.stage)}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all ${
                      unlocked
                        ? 'cursor-pointer hover:border-amber-400 active:scale-[0.97]'
                        : 'opacity-45 cursor-not-allowed'
                    }`}
                    style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
                  >
                    {unlocked ? (
                      <>
                        <span className="text-lg font-extrabold tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
                          {stg.stage}
                        </span>
                        <span className={`text-[10px] truncate max-w-full ${tMuted}`}>
                          {stg.objectiveType === 'gems' ? 'Gems' : 'Score'}
                        </span>
                        <div className="flex items-center gap-0.5 mt-0.5">
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={`w-3 h-3 ${
                                n <= stars ? 'text-amber-400 fill-amber-400' : 'opacity-25'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4 opacity-70" />
                        <span className="text-xs font-semibold tabular-nums">{stg.stage}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MILESTONES OVERLAY */}
      {overlay === 'milestones' && (
        <div className="fixed inset-0 z-50 bg-slate-950/82 flex items-center justify-center p-safe-modal overflow-y-auto">
          <div className={`animate-modal-enter w-full max-w-sm rounded-3xl border p-6 shadow-2xl max-h-[82dvh] flex flex-col ${modalBg}`}>
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div>
                <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                  Milestones
                </h2>
                <p className={`text-xs tabular-nums ${tMuted}`}>
                  {persisted.achievements.length} of {ACHIEVEMENTS.length} unlocked · {persisted.totalLinesCleared} total lines
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                aria-label="Close"
                className="w-10 h-10 rounded-xl hover:bg-black/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className={`divide-y overflow-y-auto pr-1 ${tDivider}`}>
              {ACHIEVEMENTS.map((ach) => {
                const done = persisted.achievements.includes(ach.id);
                return (
                  <div key={ach.id} className="py-3 flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        done ? 'bg-amber-400 text-slate-950' : 'bg-black/20 opacity-50'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4 stroke-[3]" /> : <Award className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-sm font-bold leading-tight ${done ? '' : 'opacity-70'}`}>
                        {ach.title}
                      </div>
                      <div className={`text-xs leading-snug ${tMuted}`}>{ach.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-50 bg-slate-950/78 flex items-center justify-center p-safe-modal overflow-y-auto">
          <div className={`animate-modal-enter w-full max-w-xs rounded-3xl border p-6 shadow-2xl ${modalBg}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                Paused
              </h2>
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                aria-label="Close"
                className="w-10 h-10 rounded-xl hover:bg-black/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`divide-y mb-4 text-sm ${tDivider}`}>
              <button
                type="button"
                onClick={toggleMusic}
                className="w-full py-2.5 flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Music className={`w-4 h-4 ${persisted.musicEnabled ? 'text-amber-400' : tMuted}`} />
                  Background music
                </span>
                <span className={`text-xs font-semibold ${tMuted}`}>
                  {persisted.musicEnabled ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={toggleSound}
                className="w-full py-2.5 flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  {persisted.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-amber-400" />
                  ) : (
                    <VolumeX className={`w-4 h-4 ${tMuted}`} />
                  )}
                  Sound effects
                </span>
                <span className={`text-xs font-semibold ${tMuted}`}>
                  {persisted.soundEnabled ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={toggleHaptics}
                className="w-full py-2.5 flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Vibrate className={`w-4 h-4 ${persisted.hapticsEnabled ? 'text-amber-400' : tMuted}`} />
                  Vibration
                </span>
                <span className={`text-xs font-semibold ${tMuted}`}>
                  {persisted.hapticsEnabled ? 'On' : 'Off'}
                </span>
              </button>
              {canShowPrivacyOptions() && (
                <button
                  type="button"
                  onClick={() => void openPrivacyOptionsForm()}
                  className="w-full py-2.5 flex items-center justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">Ad privacy choices</span>
                  <span className={`text-xs font-semibold ${tMuted}`}>Manage</span>
                </button>
              )}
              <div className="py-3">
                <div className={`text-xs mb-2 ${tMuted}`}>Board theme</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {THEME_ORDER.map((id) => {
                    const tm = GAME_THEMES[id];
                    const active = persisted.theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectTheme(id)}
                        title={tm.label}
                        className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-all ${
                          active ? 'border-amber-400 ring-2 ring-amber-400/40' : 'border-slate-500/40'
                        }`}
                        style={{ backgroundColor: tm.swatch }}
                      >
                        {active && <Check className={`w-3.5 h-3.5 ${tm.isLight ? 'text-slate-900' : 'text-amber-300'}`} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                className="w-full h-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-base cursor-pointer"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => startNewGame(mode, stageNumber)}
                className={`w-full h-10 rounded-xl font-semibold text-sm border cursor-pointer ${tSecondary}`}
                style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
              >
                Restart
              </button>
              <button
                type="button"
                onClick={goHome}
                className={`w-full h-9 rounded-xl font-medium text-sm cursor-pointer ${tMuted}`}
              >
                Back to menu
              </button>
              <a
                href="https://srfrzabbas.github.io/snapblock/privacy.html"
                className="mt-1 text-center text-[11px] font-medium text-slate-400 hover:text-slate-200 underline underline-offset-2 transition-colors"
              >
                Privacy Policy
              </a>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR MODAL */}
      {gameState === 'STAGE_CLEAR' && (
        <div className="fixed inset-0 z-50 bg-slate-950/82 flex items-center justify-center p-safe-modal overflow-y-auto">
          <div className={`animate-modal-enter w-full max-w-xs rounded-3xl border border-amber-400/50 overflow-hidden text-center shadow-2xl ${modalBg}`}>
            <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-amber-500/30 via-slate-900 to-amber-400/20">
              <img
                src={bannerVictoryImg}
                alt="Victory celebration banner"
                width={640}
                height={357}
                decoding="async"
                loading="lazy"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  background: isLight
                    ? 'linear-gradient(to top, rgba(255,255,255,1) 2%, rgba(255,255,255,0.45) 48%, rgba(15,23,42,0.18) 100%)'
                    : 'linear-gradient(to top, rgba(15,23,42,0.98) 2%, rgba(15,23,42,0.42) 52%, rgba(15,23,42,0.15) 100%)',
                }}
              />
              <div className="absolute inset-x-0 bottom-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase drop-shadow">
                {mode === 'daily' ? 'Daily Complete' : `Stage ${stageNumber} Complete`}
              </div>
            </div>
            <div className="px-6 pb-6 pt-1">
              <h2 className="text-3xl font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
                {activeStage.title}
              </h2>
            <div className="mt-3 flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-7 h-7 transition-transform ${
                    n <= earnedStars ? 'text-amber-400 fill-amber-400 scale-110' : 'opacity-25'
                  }`}
                />
              ))}
            </div>
            <div className={`mt-4 py-4 border-y grid grid-cols-2 gap-4 tabular-nums ${tDivider}`}>
              <div>
                <div className={`text-xs ${tMuted}`}>Score</div>
                <div className="text-2xl font-bold">{score.toLocaleString()}</div>
              </div>
              <div>
                <div className={`text-xs ${tMuted}`}>Max Combo</div>
                <div className="text-2xl font-bold text-amber-400">×{Math.max(1, maxCombo)}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              {mode === 'daily' ? (
                <button
                  type="button"
                  onClick={() => startNewGame('adventure', persisted.highestStage)}
                  className="w-full h-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-base cursor-pointer"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Play Adventure
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startNewGame('adventure', stageNumber + 1)}
                  className="w-full h-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-base cursor-pointer"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Next Stage ({stageNumber + 1})
                </button>
              )}
              <button
                type="button"
                onClick={goHome}
                className={`w-full h-10 rounded-xl font-medium text-sm cursor-pointer ${tMuted}`}
              >
                Back to menu
              </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {gameState === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 bg-slate-950/82 flex items-center justify-center p-safe-modal overflow-y-auto">
          <div className={`animate-modal-enter w-full max-w-xs rounded-3xl border overflow-hidden text-center shadow-2xl ${isNewBest ? 'border-amber-400/60' : ''} ${modalBg}`}>
            {isNewBest && (
              <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-amber-500/30 via-slate-900 to-amber-400/20">
                <img
                  src={bannerVictoryImg}
                  alt="New best score celebration banner"
                  width={640}
                  height={357}
                  decoding="async"
                  loading="lazy"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: isLight
                      ? 'linear-gradient(to top, rgba(255,255,255,1) 2%, rgba(255,255,255,0.4) 52%, rgba(15,23,42,0.12) 100%)'
                      : 'linear-gradient(to top, rgba(15,23,42,0.98) 2%, rgba(15,23,42,0.38) 56%, rgba(15,23,42,0.12) 100%)',
                  }}
                />
              </div>
            )}
            <div className={isNewBest ? 'px-6 pb-6 pt-1' : 'p-6'}>
              <div className={`text-xs font-semibold tracking-wider uppercase ${isNewBest ? 'text-amber-400' : tMuted}`}>
                {isNewBest ? 'New Best Score' : 'No Moves Left'}
              </div>
              <div className="mt-1 text-5xl font-extrabold tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
                {score.toLocaleString()}
              </div>
            {mode === 'classic' && !isNewBest && bestAtRunStart > score && bestAtRunStart - score <= 450 && (
              <div className="mt-1.5 text-xs font-semibold text-amber-400 tabular-nums">
                Just {(bestAtRunStart - score).toLocaleString()} away from your best!
              </div>
            )}
            <div className={`mt-4 py-4 border-y grid grid-cols-3 gap-2 tabular-nums ${tDivider}`}>
              <div>
                <div className={`text-[11px] ${tMuted}`}>Best</div>
                <div className="text-lg font-bold text-amber-400">
                  {Math.max(persisted.bestScore, score).toLocaleString()}
                </div>
              </div>
              <div>
                <div className={`text-[11px] ${tMuted}`}>Lines</div>
                <div className="text-lg font-bold">{linesCleared}</div>
              </div>
              <div>
                <div className={`text-[11px] ${tMuted}`}>Combo</div>
                <div className="text-lg font-bold">×{Math.max(1, maxCombo)}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              {!reviveUsed && (
                <button
                  type="button"
                  onClick={() => void handleRevive()}
                  disabled={adBusy}
                  className="w-full h-12 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] disabled:opacity-60 text-slate-950 font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <Sparkles className="w-4 h-4" />
                  {adBusy
                    ? 'Loading ad...'
                    : nativeAds
                      ? 'Watch Ad to Revive'
                      : 'Clear Center & Continue'}
                </button>
              )}
              <button
                type="button"
                onClick={() => startNewGame(mode, stageNumber)}
                className={`w-full h-11 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  reviveUsed
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : `${tSecondary} border`
                }`}
                style={
                  reviveUsed
                    ? { fontFamily: 'var(--font-display)' }
                    : { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }
                }
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={goHome}
                className={`w-full h-9 rounded-xl font-medium text-sm cursor-pointer ${tMuted}`}
              >
                Back to menu
              </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
