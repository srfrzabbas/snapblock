import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bomb,
  Flame,
  Home,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BlockTile } from './components/BlockTile';
import { EffectsCanvas, type EffectsHandle } from './components/EffectsCanvas';
import { PiecePreview } from './components/PiecePreview';
import {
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
} from './game/engine';
import {
  BLOCK_PALETTES,
  buildShowcaseBoard,
  generateSmartTray,
} from './game/shapes';
import {
  setHapticsEnabled,
  setSoundEnabled,
  sfxAllClear,
  sfxBomb,
  sfxClear,
  sfxGameOver,
  sfxInvalid,
  sfxPickup,
  sfxPlace,
  sfxStageClear,
} from './game/sound';
import { getStageConfig } from './game/stages';
import { loadPersistedData, savePersistedData } from './game/storage';
import {
  BOARD_SIZE,
  BOMB_METER_MAX,
  COMBO_GRACE_MAX,
  MAX_BOMB_CHARGES,
  type Board,
  type DragState,
  type GameMode,
  type GameState,
  type PersistedData,
  type TrayPiece,
} from './game/types';

export default function App() {
  const initialData = useMemo(() => loadPersistedData(), []);
  const [persisted, setPersisted] = useState<PersistedData>(initialData);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('classic');
  const [stageNumber, setStageNumber] = useState<number>(initialData.highestStage);
  const [board, setBoard] = useState<Board>(() => buildShowcaseBoard());
  const [tray, setTray] = useState<TrayPiece[]>([]);
  const [dealToken, setDealToken] = useState<number>(0);

  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [comboGrace, setComboGrace] = useState<number>(0);
  const [linesCleared, setLinesCleared] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [gemsCollected, setGemsCollected] = useState<number>(0);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  const [bombCharges, setBombCharges] = useState<number>(1);
  const [bombMeter, setBombMeter] = useState<number>(0);
  const [bombArmed, setBombArmed] = useState<boolean>(false);
  const [bombHover, setBombHover] = useState<{ r: number; c: number } | null>(null);

  const [selectedTrayIndex, setSelectedTrayIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [shakeClass, setShakeClass] = useState<string>('');
  const [boardCellSize, setBoardCellSize] = useState<number>(42);
  const [trayCellSize, setTrayCellSize] = useState<number>(20);
  const [boardGap, setBoardGap] = useState<number>(4);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const effectsRef = useRef<EffectsHandle | null>(null);
  const stampRef = useRef<number>(2);
  const gameOverTimerRef = useRef<number | null>(null);
  const stageClearTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const pointerMovedRef = useRef<boolean>(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const isDragging = drag !== null;

  const activeStage = useMemo(() => getStageConfig(stageNumber), [stageNumber]);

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

  // Sync audio & haptics settings
  useEffect(() => {
    setSoundEnabled(persisted.soundEnabled);
    setHapticsEnabled(persisted.hapticsEnabled);
  }, [persisted.soundEnabled, persisted.hapticsEnabled]);

  // Cleanup pending timers on unmount
  useEffect(() => {
    return () => {
      if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
      if (stageClearTimerRef.current) window.clearTimeout(stageClearTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  // Measure board & tray cell dimensions dynamically for crisp pixel alignment
  useEffect(() => {
    const measure = () => {
      const el = boardRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const pad = 10; // matches p-[10px]
        const gap = rect.width < 320 ? 3 : 4;
        setBoardGap(gap);
        const inner = rect.width - pad * 2 - gap * (BOARD_SIZE - 1);
        setBoardCellSize(Math.max(24, inner / BOARD_SIZE));
      }
      const w = window.innerWidth;
      if (w < 380) setTrayCellSize(16);
      else if (w < 500) setTrayCellSize(19);
      else if (w < 1024) setTrayCellSize(22);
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

  const triggerShake = useCallback((strong: boolean) => {
    setShakeClass('');
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    requestAnimationFrame(() => {
      setShakeClass(strong ? 'animate-shake-hard' : 'animate-shake-soft');
      shakeTimerRef.current = window.setTimeout(() => setShakeClass(''), 360);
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

  // Start fresh Classic or Adventure run
  const startNewGame = useCallback(
    (targetMode: GameMode, targetStage?: number) => {
      clearTimers();
      effectsRef.current?.clear();
      const chosenStage = targetStage ?? (targetMode === 'adventure' ? persisted.highestStage : 1);
      const nextBoard =
        targetMode === 'adventure'
          ? createStageBoard(getStageConfig(chosenStage))
          : createEmptyBoard();
      const nextTray = generateSmartTray(nextBoard);

      setMode(targetMode);
      setStageNumber(chosenStage);
      setBoard(nextBoard);
      setTray(nextTray);
      setDealToken((t) => t + 1);
      setScore(0);
      setCombo(0);
      setComboGrace(0);
      setLinesCleared(0);
      setMaxCombo(0);
      setGemsCollected(0);
      setIsNewBest(false);
      setBombCharges(1);
      setBombMeter(0);
      setBombArmed(false);
      setBombHover(null);
      setSelectedTrayIndex(null);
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
            stage: 1,
            gemsCollected: 0,
          },
        }));
      }
    },
    [persisted.highestStage, updatePersisted],
  );

  // Resume saved Classic game
  const resumeClassic = useCallback(() => {
    const s = persisted.classicSession;
    if (!s) {
      startNewGame('classic');
      return;
    }
    clearTimers();
    effectsRef.current?.clear();
    setMode('classic');
    setBoard(s.board);
    setTray(s.tray);
    setScore(s.score);
    setCombo(s.combo);
    setComboGrace(s.comboGrace);
    setLinesCleared(s.linesCleared);
    setMaxCombo(s.maxCombo);
    setBombCharges(s.bombCharges);
    setBombMeter(s.bombMeter);
    setGemsCollected(0);
    setIsNewBest(false);
    setBombArmed(false);
    setSelectedTrayIndex(null);
    setDrag(null);
    setGameState('PLAYING');
  }, [persisted.classicSession, startNewGame]);

  const goHome = useCallback(() => {
    clearTimers();
    setBombArmed(false);
    setSelectedTrayIndex(null);
    setDrag(null);
    setGameState('TITLE_MENU');
    setBoard(buildShowcaseBoard());
  }, []);

  // Compute screen coordinates for a given board cell center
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

  // Commit a valid piece placement onto the board
  const commitPlacement = useCallback(
    (trayIndex: number, anchorRow: number, anchorCol: number) => {
      const piece = tray[trayIndex];
      if (!piece || piece.used) return false;
      if (!canPlacePiece(board, piece, anchorRow, anchorCol)) return false;

      stampRef.current += 1;
      const result = applyPlacement(
        board,
        piece,
        anchorRow,
        anchorCol,
        stampRef.current,
      );
      const linesCount = result.clearedRows.length + result.clearedCols.length;

      let nextCombo = combo;
      let nextGrace = comboGrace;
      if (linesCount > 0) {
        nextCombo = comboGrace > 0 || combo === 0 ? combo + 1 : 1;
        nextGrace = COMBO_GRACE_MAX;
      } else {
        if (comboGrace > 0) {
          nextGrace = comboGrace - 1;
          if (nextGrace === 0) nextCombo = 0;
        } else {
          nextCombo = 0;
        }
      }

      const pts = calculateScore(
        result.placedCount,
        linesCount,
        nextCombo,
        result.isAllClear,
      );
      const nextScore = score + pts.total;
      const nextLines = linesCleared + linesCount;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const nextGems = gemsCollected + result.gemsCollected;

      // Update bomb charge meter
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

      // Deal a fresh smart 3-piece tray if all 3 are used
      let nextTray = tray.map((p, i) => (i === trayIndex ? { ...p, used: true } : p));
      let dealtFresh = false;
      if (nextTray.every((p) => p.used)) {
        nextTray = generateSmartTray(result.nextBoard);
        dealtFresh = true;
      }

      setBoard(result.nextBoard);
      setTray(nextTray);
      if (dealtFresh) setDealToken((t) => t + 1);
      setScore(nextScore);
      setCombo(nextCombo);
      setComboGrace(nextGrace);
      setLinesCleared(nextLines);
      setMaxCombo(nextMaxCombo);
      setGemsCollected(nextGems);
      setBombCharges(nextBombCharges);
      setBombMeter(nextBombMeter);
      setSelectedTrayIndex(null);

      // Visual & Audio Juice
      const fx = effectsRef.current;
      const originCenter = getCellCenter(
        anchorRow + Math.floor(piece.rows / 2),
        anchorCol + Math.floor(piece.cols / 2),
      );

      if (linesCount > 0) {
        sfxClear(linesCount, nextCombo);
        if (result.isAllClear) {
          sfxAllClear();
          triggerShake(true);
          fx?.spawnCelebration(
            (originCenter.boardLeft ?? window.innerWidth / 2 - 140) +
              (originCenter.boardInner ?? 280) / 2,
            (originCenter.boardTop ?? window.innerHeight / 2 - 140) +
              (originCenter.boardInner ?? 280) / 2,
          );
        } else {
          triggerShake(linesCount >= 2 || nextCombo >= 3);
        }

        const paletteColor = BLOCK_PALETTES[piece.color].light;
        // Row & Column light sweep beams
        for (const r of result.clearedRows) {
          const left = getCellCenter(r, 0);
          fx?.spawnLineBeam(
            left.boardLeft ?? left.x - left.cellSize / 2,
            left.y - left.cellSize / 2,
            left.boardInner ?? left.cellSize * 8,
            left.cellSize,
            '#FFFFFF',
          );
        }
        for (const c of result.clearedCols) {
          const top = getCellCenter(0, c);
          fx?.spawnLineBeam(
            top.x - top.cellSize / 2,
            top.boardTop ?? top.y - top.cellSize / 2,
            top.cellSize,
            top.boardInner ?? top.cellSize * 8,
            '#FFFFFF',
          );
        }
        // Individual cell shatters
        for (const cell of result.clearedCells) {
          const cc = getCellCenter(cell.r, cell.c);
          fx?.spawnCellShatter(
            cc.x,
            cc.y,
            cell.gem ? '#FFFFFF' : BLOCK_PALETTES[cell.color].particle,
            cc.cellSize,
          );
        }

        const label = result.isAllClear
          ? 'ALL CLEAR!'
          : linesCount >= 4
            ? 'QUAD CLEAR!'
            : linesCount === 3
              ? 'TRIPLE!'
              : linesCount === 2
                ? 'DOUBLE!'
                : undefined;
        const subtext = nextCombo >= 2 ? `COMBO ×${nextCombo}` : label;
        const displayColor = result.isAllClear
          ? '#FCD34D'
          : nextCombo >= 3
            ? '#FBBF24'
            : paletteColor;
        fx?.spawnText(
          originCenter.x,
          originCenter.y - 10,
          `+${pts.total}`,
          displayColor,
          result.isAllClear ? 1.25 : linesCount >= 2 ? 1.15 : 1.0,
          subtext ?? (earnedBomb ? 'BOMB READY' : undefined),
        );
      } else {
        sfxPlace();
        fx?.spawnText(originCenter.x, originCenter.y - 8, `+${pts.total}`, '#E2E8F0', 0.72);
      }

      // Check Adventure Stage completion
      const stg = getStageConfig(stageNumber);
      const isStageWon =
        mode === 'adventure' &&
        ((stg.objectiveType === 'score' && nextScore >= (stg.targetScore ?? 0)) ||
          (stg.objectiveType === 'gems' && nextGems >= (stg.targetGems ?? 0)));

      // Persist stats & Classic auto-save
      const beatBest = mode === 'classic' && nextScore > persisted.bestScore;
      if (beatBest) setIsNewBest(true);

      updatePersisted((prev) => ({
        ...prev,
        bestScore: mode === 'classic' ? Math.max(prev.bestScore, nextScore) : prev.bestScore,
        maxComboAllTime: Math.max(prev.maxComboAllTime, nextMaxCombo),
        totalLinesCleared: prev.totalLinesCleared + linesCount,
        highestStage: isStageWon
          ? Math.max(prev.highestStage, stageNumber + 1)
          : prev.highestStage,
        classicSession:
          mode === 'classic'
            ? {
                mode: 'classic',
                board: result.nextBoard,
                tray: nextTray,
                score: nextScore,
                combo: nextCombo,
                comboGrace: nextGrace,
                linesCleared: nextLines,
                maxCombo: nextMaxCombo,
                bombCharges: nextBombCharges,
                bombMeter: nextBombMeter,
                stage: 1,
                gemsCollected: 0,
              }
            : prev.classicSession,
      }));

      if (isStageWon) {
        sfxStageClear();
        const center = getCellCenter(3.5, 3.5);
        fx?.spawnCelebration(center.x, center.y);
        stageClearTimerRef.current = window.setTimeout(() => {
          setGameState('STAGE_CLEAR');
        }, 540);
        return true;
      }

      // Check Game Over (no unused piece fits anywhere)
      if (!hasAnyValidMove(result.nextBoard, nextTray)) {
        if (mode === 'classic') {
          updatePersisted((prev) => ({ ...prev, classicSession: null }));
        }
        gameOverTimerRef.current = window.setTimeout(() => {
          sfxGameOver();
          setGameState('GAME_OVER');
        }, 520);
      }

      return true;
    },
    [
      board,
      bombCharges,
      bombMeter,
      combo,
      comboGrace,
      gemsCollected,
      getCellCenter,
      linesCleared,
      maxCombo,
      mode,
      persisted.bestScore,
      score,
      stageNumber,
      tray,
      triggerShake,
      updatePersisted,
    ],
  );

  // Detonate 3x3 bomb at target board cell
  const fireBomb = useCallback(
    (centerRow: number, centerCol: number) => {
      if (bombCharges <= 0) return;
      const blast = applyBombBlast(board, centerRow, centerCol);
      const nextCharges = bombCharges - 1;
      setBoard(blast.nextBoard);
      setBombCharges(nextCharges);
      setBombArmed(false);
      setBombHover(null);

      const bonusPts = blast.clearedCells.length * 12 + (blast.isAllClear ? 300 : 0);
      const nextScore = score + bonusPts;
      const nextGems = gemsCollected + blast.gemsCollected;
      setScore(nextScore);
      setGemsCollected(nextGems);

      sfxBomb();
      triggerShake(true);

      const cc = getCellCenter(centerRow, centerCol);
      effectsRef.current?.spawnShockwave(cc.x, cc.y, cc.cellSize * 2.4, '#FBBF24');
      for (const cell of blast.clearedCells) {
        const pos = getCellCenter(cell.r, cell.c);
        effectsRef.current?.spawnCellShatter(
          pos.x,
          pos.y,
          BLOCK_PALETTES[cell.color].particle,
          pos.cellSize,
        );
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

      const stg = getStageConfig(stageNumber);
      const isStageWon =
        mode === 'adventure' &&
        ((stg.objectiveType === 'score' && nextScore >= (stg.targetScore ?? 0)) ||
          (stg.objectiveType === 'gems' && nextGems >= (stg.targetGems ?? 0)));

      if (mode === 'classic' && nextScore > persisted.bestScore) {
        setIsNewBest(true);
      }

      updatePersisted((prev) => ({
        ...prev,
        bestScore: mode === 'classic' ? Math.max(prev.bestScore, nextScore) : prev.bestScore,
        highestStage: isStageWon
          ? Math.max(prev.highestStage, stageNumber + 1)
          : prev.highestStage,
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
                stage: 1,
                gemsCollected: 0,
              }
            : prev.classicSession,
      }));

      if (isStageWon) {
        sfxStageClear();
        stageClearTimerRef.current = window.setTimeout(() => {
          setGameState('STAGE_CLEAR');
        }, 520);
      } else if (!hasAnyValidMove(blast.nextBoard, tray)) {
        gameOverTimerRef.current = window.setTimeout(() => {
          sfxGameOver();
          setGameState('GAME_OVER');
        }, 520);
      }
    },
    [
      board,
      bombCharges,
      bombMeter,
      combo,
      comboGrace,
      gemsCollected,
      getCellCenter,
      linesCleared,
      maxCombo,
      mode,
      persisted.bestScore,
      score,
      stageNumber,
      tray,
      triggerShake,
      updatePersisted,
    ],
  );

  // Compute drag snap position against the 8x8 board
  const computeDragTarget = useCallback(
    (clientX: number, clientY: number, pointerType: string, piece: TrayPiece) => {
      const el = boardRef.current;
      if (!el) {
        return { targetRow: null, targetCol: null, isValid: false, previewClearRows: [], previewClearCols: [] };
      }
      const rect = el.getBoundingClientRect();
      const pad = 10;
      const gap = rect.width < 320 ? 3 : 4;
      const cellSize = (rect.width - pad * 2 - gap * (BOARD_SIZE - 1)) / BOARD_SIZE;
      const step = cellSize + gap;

      // Lift dragged piece cleanly above finger on touch screens
      const touchLift = pointerType === 'touch' ? Math.max(78, cellSize * 1.65 + piece.rows * cellSize * 0.42) : 0;
      const floatingCenterX = clientX;
      const floatingCenterY = clientY - touchLift;

      const pieceWidth = piece.cols * cellSize + (piece.cols - 1) * gap;
      const pieceHeight = piece.rows * cellSize + (piece.rows - 1) * gap;

      const rawCol = (floatingCenterX - pieceWidth / 2 - (rect.left + pad)) / step;
      const rawRow = (floatingCenterY - pieceHeight / 2 - (rect.top + pad)) / step;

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

  // Pointer drag start from tray slot
  const handleTrayPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (gameState !== 'PLAYING') return;
    const piece = tray[index];
    if (!piece || piece.used) return;
    e.preventDefault();
    setBombArmed(false);
    setBombHover(null);
    sfxPickup();

    pointerMovedRef.current = false;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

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

  // Global window pointer move/up listeners bound once per active drag gesture
  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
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
      const updated: DragState = {
        ...current,
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
        ...nextTarget,
      };
      dragRef.current = updated;
      setDrag(updated);
    };

    const handleUp = () => {
      const current = dragRef.current;
      dragRef.current = null;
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
        // Short tap toggles tap-to-place selection mode
        setSelectedTrayIndex((prev) =>
          prev === current.trayIndex ? null : current.trayIndex,
        );
      }
    };

    const handleCancel = () => {
      dragRef.current = null;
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

  // Tap-to-place or Bomb tap handler on board cells
  const handleBoardCellClick = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;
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

  // Escape pauses / disarms bomb
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (bombArmed) setBombArmed(false);
        else if (selectedTrayIndex !== null) setSelectedTrayIndex(null);
        else if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      } else if ((e.key === 'b' || e.key === 'B') && gameState === 'PLAYING' && bombCharges > 0) {
        setBombArmed((prev) => !prev);
      } else if (['1', '2', '3'].includes(e.key) && gameState === 'PLAYING') {
        const idx = Number(e.key) - 1;
        if (tray[idx] && !tray[idx].used) {
          setBombArmed(false);
          setSelectedTrayIndex((prev) => (prev === idx ? null : idx));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bombArmed, bombCharges, gameState, selectedTrayIndex, tray]);

  // Precompute preview cells for fast board rendering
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

  const previewClearRowsSet = useMemo(
    () => new Set(drag?.previewClearRows ?? []),
    [drag?.previewClearRows],
  );
  const previewClearColsSet = useMemo(
    () => new Set(drag?.previewClearCols ?? []),
    [drag?.previewClearCols],
  );

  // Compute floating dragged piece position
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
    if (mode !== 'adventure') return 0;
    if (activeStage.objectiveType === 'score') {
      return Math.min(100, Math.round((score / (activeStage.targetScore ?? 1)) * 100));
    }
    return Math.min(100, Math.round((gemsCollected / (activeStage.targetGems ?? 1)) * 100));
  }, [activeStage, gemsCollected, mode, score]);

  const toggleSound = () =>
    updatePersisted((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));

  const toggleHaptics = () =>
    updatePersisted((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }));

  const bombPct = Math.min(100, Math.round((bombMeter / BOMB_METER_MAX) * 100));

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden select-none text-slate-50 flex flex-col"
      style={{
        background:
          'radial-gradient(circle at 50% 0%, #243352 0%, #152036 52%, #0F1727 100%)',
      }}
    >
      {/* Subtle geometric dot grain backdrop (keeps 60% dominant calm surface) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />

      {/* Full-screen 60fps effects canvas */}
      <EffectsCanvas ref={effectsRef} />

      {/* TITLE MENU */}
      {gameState === 'TITLE_MENU' && (
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-8 gap-6 max-w-5xl w-full mx-auto lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          {/* Live showcase board visual anchor */}
          <div className="w-full max-w-[330px] sm:max-w-[360px] lg:max-w-[420px] mx-auto order-2 lg:order-1">
            <div className="board-well rounded-2xl bg-[#0D1422]/90 border border-slate-700/60 p-3 aspect-square grid grid-cols-8 grid-rows-8 gap-1.5">
              {board.map((row, r) =>
                row.map((cell, c) => (
                  <div
                    key={`${r}-${c}`}
                    className="rounded-[20%] bg-[#18233A] cell-empty overflow-hidden"
                  >
                    {cell && <BlockTile color={cell.color} />}
                  </div>
                )),
              )}
            </div>
          </div>

          {/* Clean floating title & primary actions */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left order-1 lg:order-2 w-full max-w-sm mx-auto lg:mx-0">
            <div className="text-xs font-medium tracking-wider text-amber-300/90 uppercase mb-2">
              8×8 Block Puzzle
            </div>
            <h1
              className="text-5xl sm:text-6xl font-extrabold tracking-tight text-white leading-none"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              SnapBlock
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300/90 leading-relaxed max-w-xs">
              Drag shapes onto the grid, clear full rows and columns, and chain combos for huge scores.
            </p>

            {/* Unboxed metadata stats row */}
            <div className="mt-5 flex items-center gap-3 text-sm text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                <Trophy className="w-4 h-4" />
                Best {persisted.bestScore.toLocaleString()}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>Stage {persisted.highestStage}</span>
            </div>

            {/* Segmented Mode Selector */}
            <div className="mt-6 w-full grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900/75 border border-slate-700/60">
              <button
                type="button"
                onClick={() => setMode('classic')}
                className={`h-11 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  mode === 'classic'
                    ? 'bg-slate-100 text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => setMode('adventure')}
                className={`h-11 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  mode === 'adventure'
                    ? 'bg-slate-100 text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Adventure
              </button>
            </div>

            {/* Primary CTA(s) */}
            <div className="mt-4 w-full flex flex-col gap-2.5">
              {mode === 'classic' && persisted.classicSession ? (
                <>
                  <button
                    type="button"
                    onClick={resumeClassic}
                    className="w-full h-14 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-lg shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <Play className="w-5 h-5 fill-current" />
                    Continue ({persisted.classicSession.score.toLocaleString()})
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewGame('classic')}
                    className="w-full h-11 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 font-semibold text-sm border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap"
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
                  className="w-full h-14 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-lg shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <Play className="w-5 h-5 fill-current" />
                  {mode === 'adventure'
                    ? `Play Stage ${persisted.highestStage}`
                    : 'Play Classic'}
                </button>
              )}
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
        <div className="relative z-10 flex-1 w-full max-w-5xl mx-auto flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8 lg:items-center px-3 sm:px-5 pt-safe pb-safe overflow-hidden">
          {/* LEFT / MAIN COLUMN: HUD + 8x8 Board + Thumb-zone Piece Tray */}
          <div className="flex-1 flex flex-col items-center justify-between lg:justify-center gap-2 sm:gap-3 lg:gap-4 min-h-0 w-full">
            {/* Compact Mobile Top HUD (<12% mobile viewport height) */}
            <header className="w-full max-w-[460px] lg:max-w-[480px] flex items-center justify-between gap-2 shrink-0 min-h-[48px]">
              <button
                type="button"
                onClick={goHome}
                aria-label="Home"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800/75 hover:bg-slate-700/80 border border-slate-700/50 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
              >
                <Home className="w-5 h-5" />
              </button>

              {/* Central Score Display */}
              <div className="flex flex-col items-center justify-center min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-300/90 tabular-nums whitespace-nowrap">
                  {mode === 'classic' ? (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>{Math.max(persisted.bestScore, score).toLocaleString()}</span>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-amber-300">
                        Stage {stageNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span>
                        {activeStage.objectiveType === 'score'
                          ? `${score}/${activeStage.targetScore}`
                          : `${gemsCollected}/${activeStage.targetGems} gems`}
                      </span>
                    </>
                  )}
                </div>
                <div
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-none tabular-nums"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {score.toLocaleString()}
                </div>
              </div>

              {/* Right Quick Controls (Audio + Pause) */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={persisted.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800/75 hover:bg-slate-700/80 border border-slate-700/50 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                >
                  {persisted.soundEnabled ? (
                    <Volume2 className="w-5 h-5" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-slate-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('PAUSED')}
                  aria-label="Pause"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800/75 hover:bg-slate-700/80 border border-slate-700/50 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                >
                  <Pause className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Compact Adventure Progress / Combo Grace Bar (only on mobile) */}
            <div className="lg:hidden w-full max-w-[460px] flex items-center justify-between gap-3 px-1 shrink-0 min-h-[22px]">
              {mode === 'adventure' ? (
                <div className="flex-1 flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-slate-900/90 overflow-hidden border border-slate-700/50">
                    <div
                      className="h-full bg-amber-400 transition-all duration-200"
                      style={{ width: `${stageProgressPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                    {stageProgressPct}%
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums whitespace-nowrap">
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      combo > 0 ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  />
                  <span className={combo > 0 ? 'font-bold text-amber-300' : 'text-slate-400'}>
                    {combo > 0 ? `Combo ×${combo}` : 'No streak'}
                  </span>
                  {combo > 0 && (
                    <div className="flex items-center gap-1" aria-label="Streak turns left">
                      {Array.from({ length: COMBO_GRACE_MAX }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-2 h-2 rounded-full transition-colors ${
                            i < comboGrace ? 'bg-amber-400' : 'bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Mobile Bomb Booster Button */}
              <button
                type="button"
                onClick={() => {
                  if (bombCharges > 0) {
                    setSelectedTrayIndex(null);
                    setBombArmed((prev) => !prev);
                  }
                }}
                disabled={bombCharges === 0}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  bombArmed
                    ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                    : bombCharges > 0
                      ? 'bg-slate-800/90 text-amber-300 border border-amber-400/45 hover:bg-slate-700'
                      : 'bg-slate-800/60 text-slate-400 border border-slate-700/50'
                }`}
              >
                <Bomb className="w-3.5 h-3.5" />
                <span>
                  {bombArmed
                    ? 'Tap board'
                    : bombCharges > 0
                      ? `Bomb ×${bombCharges}`
                      : `${bombMeter}/${BOMB_METER_MAX}`}
                </span>
              </button>
            </div>

            {/* 8x8 TACTILE BOARD */}
            <div className="flex-1 min-h-0 w-full flex items-center justify-center">
              <div
                ref={boardRef}
                className={`board-well relative rounded-2xl bg-[#0D1422]/95 border p-[10px] aspect-square touch-none ${
                  bombArmed
                    ? 'border-amber-400/85 ring-2 ring-amber-400/35'
                    : 'border-slate-700/60'
                } ${shakeClass}`}
                style={{
                  width: 'min(calc(100vw - 24px), calc(100dvh - 252px), 472px)',
                  maxWidth: '100%',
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
                    const willClear =
                      drag?.isValid &&
                      (previewClearRowsSet.has(r) || previewClearColsSet.has(c));
                    const inBombBlast =
                      bombArmed &&
                      bombHover !== null &&
                      Math.abs(r - bombHover.r) <= 1 &&
                      Math.abs(c - bombHover.c) <= 1;

                    return (
                      <div
                        key={key}
                        onClick={() => handleBoardCellClick(r, c)}
                        onPointerEnter={() => {
                          if (bombArmed) setBombHover({ r, c });
                        }}
                        className={`relative rounded-[20%] bg-[#18233A] cell-empty overflow-hidden transition-colors duration-75 ${
                          bombArmed || selectedTrayIndex !== null ? 'cursor-pointer' : ''
                        } ${inBombBlast ? 'ring-2 ring-amber-400 z-10' : ''}`}
                      >
                        {cell && (
                          <BlockTile
                            color={cell.color}
                            gem={cell.gem}
                            clearPreview={Boolean(willClear)}
                            pop={cell.stamp === stampRef.current}
                          />
                        )}
                        {isGhost && drag && (
                          <div className="absolute inset-0">
                            <BlockTile
                              color={drag.piece.color}
                              ghost
                              invalid={!ghostValid}
                            />
                          </div>
                        )}
                        {inBombBlast && !cell && (
                          <div className="absolute inset-0 bg-amber-400/20" />
                        )}
                        {inBombBlast && cell && (
                          <div className="absolute inset-0 bg-amber-400/28 pointer-events-none" />
                        )}
                      </div>
                    );
                  }),
                )}
              </div>
            </div>

            {/* 3-SLOT PIECE TRAY (Bottom Natural Thumb Zone) */}
            <div className="w-full max-w-[472px] shrink-0 grid grid-cols-3 gap-2 sm:gap-3 pt-1 pb-1 min-h-[104px] sm:min-h-[120px] items-center">
              {tray.map((piece, idx) => {
                const isDraggingThis = drag?.trayIndex === idx;
                const isSelected = selectedTrayIndex === idx;
                const fits = pieceFitsMap[idx];
                return (
                  <button
                    key={piece.uid}
                    type="button"
                    disabled={piece.used}
                    onPointerDown={(e) => handleTrayPointerDown(e, idx)}
                    aria-label={piece.used ? 'Empty slot' : `Piece ${idx + 1}`}
                    className={`relative h-[96px] sm:h-[112px] rounded-2xl flex items-center justify-center touch-none transition-all duration-150 ${
                      piece.used
                        ? 'opacity-0 pointer-events-none'
                        : 'bg-[#18233A]/75 hover:bg-[#1E2C47]/90 border cursor-grab active:cursor-grabbing'
                    } ${
                      isSelected
                        ? 'border-amber-400 bg-[#20304F] ring-2 ring-amber-400/35 -translate-y-1'
                        : 'border-slate-700/50'
                    } ${isDraggingThis ? 'opacity-20 scale-90' : ''} ${
                      !piece.used && !isDraggingThis ? 'animate-tray-deal' : ''
                    }`}
                    style={{
                      animationDelay: `${dealToken >= 0 ? idx * 55 : 0}ms`,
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

          {/* RIGHT SIDE RAIL (Desktop studio layout — clean, single elevation) */}
          <aside className="hidden lg:flex flex-col gap-6 py-4 border-l border-slate-700/45 pl-7">
            <div>
              <div className="text-xl font-extrabold tracking-tight text-white" style={{ fontFamily: 'var(--font-display)' }}>
                SnapBlock
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {mode === 'classic' ? 'Classic endless' : `Stage ${stageNumber} · ${activeStage.title}`}
              </div>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/75 border border-slate-700/50">
              <button
                type="button"
                onClick={() => startNewGame('classic')}
                className={`h-9 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  mode === 'classic'
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => startNewGame('adventure', persisted.highestStage)}
                className={`h-9 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  mode === 'adventure'
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Adventure
              </button>
            </div>

            {/* Stats Stack (unboxed hairline dividers) */}
            <div className="divide-y divide-slate-700/45 text-sm">
              {mode === 'adventure' && (
                <div className="pb-4">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                    <span>
                      {activeStage.objectiveType === 'score'
                        ? 'Score target'
                        : 'Gem target'}
                    </span>
                    <span className="font-semibold text-amber-300 tabular-nums">
                      {activeStage.objectiveType === 'score'
                        ? `${score} / ${activeStage.targetScore}`
                        : `${gemsCollected} / ${activeStage.targetGems}`}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700/50">
                    <div
                      className="h-full bg-amber-400 transition-all duration-200"
                      style={{ width: `${stageProgressPct}%` }}
                    />
                  </div>
                  {activeStage.objectiveType === 'gems' && (
                    <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
                      {gemsRemainingOnBoard} gem{gemsRemainingOnBoard === 1 ? '' : 's'} left on grid
                    </div>
                  )}
                </div>
              )}

              <div className="py-3 flex items-center justify-between tabular-nums">
                <span className="text-slate-400">Best score</span>
                <span className="font-semibold text-white">
                  {Math.max(persisted.bestScore, score).toLocaleString()}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between tabular-nums">
                <span className="text-slate-400">Lines cleared</span>
                <span className="font-semibold text-white">{linesCleared}</span>
              </div>
              <div className="py-3 flex items-center justify-between tabular-nums">
                <span className="text-slate-400">Best streak</span>
                <span className="font-semibold text-white">×{Math.max(1, maxCombo)}</span>
              </div>
              <div className="py-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 inline-flex items-center gap-1.5">
                    <Flame
                      className={`w-4 h-4 ${
                        combo > 0 ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    />
                    Streak
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      combo > 0 ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {combo > 0 ? `×${combo}` : 'Ready'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {Array.from({ length: COMBO_GRACE_MAX }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 rounded-full transition-colors ${
                        i < comboGrace ? 'bg-amber-400' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Bomb Booster Card */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  if (bombCharges > 0) {
                    setSelectedTrayIndex(null);
                    setBombArmed((prev) => !prev);
                  }
                }}
                disabled={bombCharges === 0}
                className={`w-full h-12 px-4 rounded-xl text-sm font-semibold flex items-center justify-between transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  bombArmed
                    ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                    : bombCharges > 0
                      ? 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/40'
                      : 'bg-slate-800/60 text-slate-400 border border-slate-700/50'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Bomb className="w-4 h-4" />
                  {bombArmed ? 'Select 3×3 target' : 'Blast Bomb'}
                </span>
                <span className="tabular-nums">×{bombCharges}</span>
              </button>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-amber-400/85 transition-all duration-200"
                    style={{ width: `${bombPct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                  {bombMeter}/{BOMB_METER_MAX} lines
                </span>
              </div>
            </div>

            {/* Utility Footer Actions */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => startNewGame(mode, stageNumber)}
                className="flex-1 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700/50 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
              <button
                type="button"
                onClick={toggleHaptics}
                aria-label="Toggle vibration"
                className={`h-10 w-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                  persisted.hapticsEnabled
                    ? 'bg-slate-800/80 border-slate-700/50 text-slate-200'
                    : 'bg-slate-900/60 border-slate-800 text-slate-500'
                }`}
              >
                <Vibrate className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400/90 leading-relaxed">
              Drag any piece onto the grid, or press <span className="text-slate-200 font-medium">1–3</span> and tap a cell. Press <span className="text-slate-200 font-medium">B</span> for the 3×3 bomb.
            </p>
          </aside>
        </div>
      )}

      {/* FLOATING DRAG PIECE OVERLAY */}
      {drag && floatingDragStyle && (
        <div
          className="fixed z-40 pointer-events-none"
          style={{
            left: floatingDragStyle.left,
            top: floatingDragStyle.top,
          }}
        >
          <PiecePreview
            piece={drag.piece}
            cellSize={floatingDragStyle.scaleCell}
            gap={boardGap}
            elevated
          />
        </div>
      )}

      {/* PAUSE MODAL */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="animate-modal-enter w-full max-w-xs rounded-3xl bg-[#18233A] border border-slate-700/70 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2
                className="text-2xl font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Paused
              </h2>
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                aria-label="Close"
                className="w-10 h-10 rounded-xl hover:bg-slate-700/70 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-700/50 mb-5 text-sm">
              <button
                type="button"
                onClick={toggleSound}
                className="w-full py-3 flex items-center justify-between text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  {persisted.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  Sound effects
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  {persisted.soundEnabled ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={toggleHaptics}
                className="w-full py-3 flex items-center justify-between text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Vibrate
                    className={`w-4 h-4 ${
                      persisted.hapticsEnabled ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  />
                  Vibration
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  {persisted.hapticsEnabled ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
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
                className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700/60 cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={goHome}
                className="w-full h-10 rounded-xl text-slate-300 hover:text-white font-medium text-sm cursor-pointer"
              >
                Back to menu
              </button>
              <a
                href="https://srfrzabbas.github.io/snapblock/privacy.html"
                className="text-[11px] font-medium text-slate-400 hover:text-slate-200 underline underline-offset-2 transition-colors"
              >
                Privacy Policy
              </a>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR MODAL */}
      {gameState === 'STAGE_CLEAR' && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="animate-modal-enter w-full max-w-xs rounded-3xl bg-[#18233A] border border-amber-400/40 p-6 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              Stage {stageNumber} Complete
            </div>
            <h2
              className="mt-1 text-3xl font-extrabold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {activeStage.title}
            </h2>
            <div className="mt-5 py-4 border-y border-slate-700/50 grid grid-cols-2 gap-4 tabular-nums">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="text-2xl font-bold text-white">
                  {score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Max Combo</div>
                <div className="text-2xl font-bold text-amber-300">
                  ×{Math.max(1, maxCombo)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => startNewGame('adventure', stageNumber + 1)}
                className="w-full h-13 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-base cursor-pointer"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Next Stage ({stageNumber + 1})
              </button>
              <button
                type="button"
                onClick={goHome}
                className="w-full h-10 rounded-xl text-slate-300 hover:text-white font-medium text-sm cursor-pointer"
              >
                Back to menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {gameState === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="animate-modal-enter w-full max-w-xs rounded-3xl bg-[#18233A] border border-slate-700/70 p-6 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              {isNewBest ? 'New Best Score' : 'No Moves Left'}
            </div>
            <div
              className="mt-1 text-5xl font-extrabold text-white tabular-nums"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {score.toLocaleString()}
            </div>
            <div className="mt-5 py-4 border-y border-slate-700/50 grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <div className="text-[11px] text-slate-400">Best</div>
                <div className="text-lg font-bold text-amber-300">
                  {Math.max(persisted.bestScore, score).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Lines</div>
                <div className="text-lg font-bold text-white">{linesCleared}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Combo</div>
                <div className="text-lg font-bold text-white">
                  ×{Math.max(1, maxCombo)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => startNewGame(mode, stageNumber)}
                className="w-full h-13 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={goHome}
                className="w-full h-10 rounded-xl text-slate-300 hover:text-white font-medium text-sm cursor-pointer"
              >
                Back to menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
