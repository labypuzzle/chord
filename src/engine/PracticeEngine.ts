import { useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  ALL_KEYS,
  DEFAULT_SETTINGS,
  MAJOR_KEYS,
  MAX_INTERVAL,
  MINOR_KEYS,
  MIN_INTERVAL,
  PROGRESSION_PRESETS,
} from '../constants/music';
import {
  buildChordFromRomanToken,
  buildDiatonicChord,
  getDefaultRomanForDegree,
  splitRomanProgression,
} from '../lib/musicTheory';
import {
  ConcreteChordComplexity,
  GroupRateStat,
  KeyOption,
  PracticeAttempt,
  PracticeRound,
  PracticeSettings,
  PracticeState,
  PracticeStats,
  RateStat,
} from '../types';

type Action =
  | { type: 'UPDATE_SETTINGS'; patch: Partial<PracticeSettings> }
  | { type: 'TOGGLE_KEY_SELECTION'; keyId: string }
  | { type: 'SET_RUNNING'; running: boolean }
  | { type: 'NEXT' }
  | { type: 'MARK_RESULT'; success: boolean };

interface RandomCandidate {
  key: KeyOption;
  degree: number;
  complexity: ConcreteChordComplexity;
  symbol: string;
  itemId: string;
  weight: number;
}

interface ProgressionCandidate {
  key: KeyOption;
  complexity: ConcreteChordComplexity;
  itemId: string;
  weight: number;
}

interface CreateRoundOptions {
  excludeRandomSymbol?: string;
}

function clampInterval(value: number): number {
  if (Number.isNaN(value)) {
    return DEFAULT_SETTINGS.intervalSec;
  }

  return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, value));
}

function unique(items: string[]): string[] {
  return Array.from(new Set(items));
}

function normalizeSettings(settings: PracticeSettings): PracticeSettings {
  return {
    ...settings,
    intervalSec: clampInterval(settings.intervalSec),
    selectedKeyIds: unique(settings.selectedKeyIds),
  };
}

function patchAffectsRound(patch: Partial<PracticeSettings>): boolean {
  return (
    'mode' in patch ||
    'keySelectionMode' in patch ||
    'selectedKeyIds' in patch ||
    'scaleType' in patch ||
    'complexity' in patch ||
    'progressionPresetId' in patch ||
    'customProgression' in patch
  );
}

function pickRandom<T>(items: T[]): T {
  const idx = Math.floor(Math.random() * items.length);
  return items[idx];
}

function weightedPick<T extends { weight: number }>(items: T[]): T {
  const safeTotal = items.reduce((sum, item) => sum + Math.max(0.0001, item.weight), 0);
  if (safeTotal <= 0) {
    return pickRandom(items);
  }

  let roll = Math.random() * safeTotal;

  for (const item of items) {
    roll -= Math.max(0.0001, item.weight);
    if (roll <= 0) {
      return item;
    }
  }

  return items[items.length - 1];
}

function getKeysByScale(scaleType: PracticeSettings['scaleType']): KeyOption[] {
  switch (scaleType) {
    case 'major':
      return MAJOR_KEYS;
    case 'minor':
      return MINOR_KEYS;
    case 'both':
    default:
      return ALL_KEYS;
  }
}

function getKeyPool(settings: PracticeSettings): KeyOption[] {
  const byScale = getKeysByScale(settings.scaleType);

  if (settings.keySelectionMode === 'all') {
    return byScale;
  }

  const selected = byScale.filter((key) => settings.selectedKeyIds.includes(key.id));
  return selected.length > 0 ? selected : byScale;
}

function getAllowedComplexities(setting: PracticeSettings['complexity']): ConcreteChordComplexity[] {
  return setting === 'both' ? ['triad', 'seventh'] : [setting];
}

function makeRandomItemId(
  keyId: string,
  degree: number,
  complexity: ConcreteChordComplexity,
  scaleType: PracticeSettings['scaleType'],
): string {
  return `mode1|${keyId}|${degree + 1}|${complexity}|${scaleType}`;
}

function makeProgressionItemId(
  keyId: string,
  progressionId: string,
  complexity: ConcreteChordComplexity,
  scaleType: PracticeSettings['scaleType'],
): string {
  return `mode2|${keyId}|${progressionId}|${complexity}|${scaleType}`;
}

function fallbackRound(settings: PracticeSettings, keyPool: KeyOption[]): PracticeRound {
  const key = keyPool[0];
  const complexity = getAllowedComplexities(settings.complexity)[0];
  const degree = 0;
  const chord = buildDiatonicChord(key, degree, complexity);

  return {
    mode: 'random',
    key,
    complexityUsed: complexity,
    itemId: makeRandomItemId(key.id, degree, complexity, settings.scaleType),
    progressionId: 'fallback',
    progressionLabel: '기본',
    degree,
    chords: [
      {
        ...chord,
        roman: getDefaultRomanForDegree(key.kind, degree),
      },
    ],
  };
}

function buildRandomCandidates(
  settings: PracticeSettings,
  keyPool: KeyOption[],
  weights: Record<string, number>,
): RandomCandidate[] {
  const complexities = getAllowedComplexities(settings.complexity);
  const candidates: RandomCandidate[] = [];

  for (const key of keyPool) {
    for (let degree = 0; degree < 7; degree += 1) {
      for (const complexity of complexities) {
        const chord = buildDiatonicChord(key, degree, complexity);
        const itemId = makeRandomItemId(key.id, degree, complexity, settings.scaleType);

        candidates.push({
          key,
          degree,
          complexity,
          symbol: chord.symbol,
          itemId,
          weight: weights[itemId] ?? 1,
        });
      }
    }
  }

  return candidates;
}

function randomRound(
  settings: PracticeSettings,
  keyPool: KeyOption[],
  weights: Record<string, number>,
  excludeSymbol?: string,
): PracticeRound {
  const allCandidates = buildRandomCandidates(settings, keyPool, weights);

  const hasAlternativeSymbol =
    excludeSymbol !== undefined && allCandidates.some((candidate) => candidate.symbol !== excludeSymbol);

  const candidates = hasAlternativeSymbol
    ? allCandidates.filter((candidate) => candidate.symbol !== excludeSymbol)
    : allCandidates;

  const picked = weightedPick(candidates);
  const chord = buildDiatonicChord(picked.key, picked.degree, picked.complexity);

  return {
    mode: 'random',
    key: picked.key,
    complexityUsed: picked.complexity,
    itemId: picked.itemId,
    progressionId: 'random',
    progressionLabel: '랜덤 코드',
    degree: picked.degree,
    chords: [
      {
        ...chord,
        roman: getDefaultRomanForDegree(picked.key.kind, picked.degree),
      },
    ],
  };
}

function resolveProgressionSource(settings: PracticeSettings): { id: string; label: string; roman: string } {
  if (settings.progressionPresetId === 'custom') {
    return {
      id: 'custom',
      label: '커스텀',
      roman: settings.customProgression,
    };
  }

  const preset = PROGRESSION_PRESETS.find((item) => item.id === settings.progressionPresetId);
  if (preset) {
    return preset;
  }

  return PROGRESSION_PRESETS[0];
}

function buildProgressionCandidates(
  settings: PracticeSettings,
  keyPool: KeyOption[],
  progressionId: string,
  weights: Record<string, number>,
): ProgressionCandidate[] {
  const complexities = getAllowedComplexities(settings.complexity);
  const candidates: ProgressionCandidate[] = [];

  for (const key of keyPool) {
    for (const complexity of complexities) {
      const itemId = makeProgressionItemId(key.id, progressionId, complexity, settings.scaleType);
      candidates.push({
        key,
        complexity,
        itemId,
        weight: weights[itemId] ?? 1,
      });
    }
  }

  return candidates;
}

function progressionRound(
  settings: PracticeSettings,
  keyPool: KeyOption[],
  weights: Record<string, number>,
): PracticeRound {
  const source = resolveProgressionSource(settings);
  const tokens = splitRomanProgression(source.roman);

  const candidates = buildProgressionCandidates(settings, keyPool, source.id, weights);
  const picked = weightedPick(candidates);

  const builtChords = tokens
    .map((token) => buildChordFromRomanToken(token, picked.key, picked.complexity))
    .filter((chord): chord is NonNullable<typeof chord> => chord !== null);

  const chords = builtChords.length > 0 ? builtChords : [buildDiatonicChord(picked.key, 0, picked.complexity)];

  return {
    mode: 'progression',
    key: picked.key,
    complexityUsed: picked.complexity,
    itemId: picked.itemId,
    progressionId: source.id,
    progressionLabel: source.label,
    degree: null,
    chords,
  };
}

function createRound(
  settings: PracticeSettings,
  weights: Record<string, number>,
  options: CreateRoundOptions = {},
): PracticeRound {
  const keyPool = getKeyPool(settings);
  if (keyPool.length === 0) {
    return fallbackRound(settings, MAJOR_KEYS);
  }

  if (settings.mode === 'random') {
    return randomRound(settings, keyPool, weights, options.excludeRandomSymbol);
  }

  return progressionRound(settings, keyPool, weights);
}

function computeRate(success: number, total: number): RateStat {
  return {
    success,
    total,
    rate: total === 0 ? 0 : success / total,
  };
}

function toSortedGroupStats(table: Record<string, { success: number; total: number }>): GroupRateStat[] {
  return Object.entries(table)
    .map(([id, value]) => ({
      id,
      ...computeRate(value.success, value.total),
    }))
    .sort((a, b) => b.total - a.total || b.rate - a.rate || a.id.localeCompare(b.id));
}

function buildStats(attempts: PracticeAttempt[]): PracticeStats {
  const byKeyTable: Record<string, { success: number; total: number }> = {};
  const byProgressionTable: Record<string, { success: number; total: number }> = {};

  let overallSuccess = 0;

  for (const attempt of attempts) {
    if (attempt.success) {
      overallSuccess += 1;
    }

    if (!byKeyTable[attempt.keyId]) {
      byKeyTable[attempt.keyId] = { success: 0, total: 0 };
    }

    byKeyTable[attempt.keyId].total += 1;
    if (attempt.success) {
      byKeyTable[attempt.keyId].success += 1;
    }

    if (attempt.mode === 'progression') {
      if (!byProgressionTable[attempt.progressionId]) {
        byProgressionTable[attempt.progressionId] = { success: 0, total: 0 };
      }

      byProgressionTable[attempt.progressionId].total += 1;
      if (attempt.success) {
        byProgressionTable[attempt.progressionId].success += 1;
      }
    }
  }

  const recent = attempts.slice(-20);
  const recentSuccess = recent.filter((attempt) => attempt.success).length;

  return {
    overall: computeRate(overallSuccess, attempts.length),
    recent20: computeRate(recentSuccess, recent.length),
    byKey: toSortedGroupStats(byKeyTable),
    byProgression: toSortedGroupStats(byProgressionTable),
  };
}

function getCurrentChordKey(state: Pick<PracticeState, 'roundVersion' | 'currentIndex'>): string {
  return `${state.roundVersion}|${state.currentIndex}`;
}

function reduce(state: PracticeState, action: Action): PracticeState {
  switch (action.type) {
    case 'UPDATE_SETTINGS': {
      const nextSettings = normalizeSettings({
        ...state.settings,
        ...action.patch,
      });

      if (!patchAffectsRound(action.patch)) {
        return {
          ...state,
          settings: nextSettings,
        };
      }

      return {
        ...state,
        settings: nextSettings,
        round: createRound(nextSettings, state.weights, {
          excludeRandomSymbol: nextSettings.mode === 'random' ? state.round.chords[0]?.symbol : undefined,
        }),
        roundVersion: state.roundVersion + 1,
        currentIndex: 0,
      };
    }

    case 'TOGGLE_KEY_SELECTION': {
      const exists = state.settings.selectedKeyIds.includes(action.keyId);
      const selectedKeyIds = exists
        ? state.settings.selectedKeyIds.filter((keyId) => keyId !== action.keyId)
        : [...state.settings.selectedKeyIds, action.keyId];

      const nextSettings = normalizeSettings({
        ...state.settings,
        keySelectionMode: 'subset',
        selectedKeyIds,
      });

      return {
        ...state,
        settings: nextSettings,
        round: createRound(nextSettings, state.weights, {
          excludeRandomSymbol: nextSettings.mode === 'random' ? state.round.chords[0]?.symbol : undefined,
        }),
        roundVersion: state.roundVersion + 1,
        currentIndex: 0,
      };
    }

    case 'SET_RUNNING':
      return {
        ...state,
        isRunning: action.running,
      };

    case 'MARK_RESULT': {
      const currentChordKey = getCurrentChordKey(state);
      if (state.lastMarkedChordKey === currentChordKey) {
        return state;
      }

      const currentWeight = state.weights[state.round.itemId] ?? 1;
      const nextWeight = action.success ? Math.max(1, currentWeight * 0.95) : currentWeight + 1;

      const nextAttempt: PracticeAttempt = {
        itemId: state.round.itemId,
        mode: state.round.mode,
        keyId: state.round.key.id,
        progressionId: state.round.progressionId,
        success: action.success,
        timestamp: Date.now(),
      };

      return {
        ...state,
        attempts: [...state.attempts, nextAttempt],
        weights: {
          ...state.weights,
          [state.round.itemId]: nextWeight,
        },
        lastResult: action.success ? 'success' : 'fail',
        lastMarkedChordKey: currentChordKey,
      };
    }

    case 'NEXT': {
      if (state.settings.mode === 'progression' && state.currentIndex < state.round.chords.length - 1) {
        return {
          ...state,
          currentIndex: state.currentIndex + 1,
          lastResult: null,
        };
      }

      return {
        ...state,
        round: createRound(state.settings, state.weights, {
          excludeRandomSymbol: state.settings.mode === 'random' ? state.round.chords[0]?.symbol : undefined,
        }),
        roundVersion: state.roundVersion + 1,
        currentIndex: 0,
        lastResult: null,
      };
    }

    default:
      return state;
  }
}

function initState(): PracticeState {
  const settings = normalizeSettings(DEFAULT_SETTINGS);

  return {
    settings,
    isRunning: false,
    round: createRound(settings, {}),
    roundVersion: 1,
    currentIndex: 0,
    attempts: [],
    weights: {},
    lastResult: null,
    lastMarkedChordKey: null,
  };
}

export function usePracticeEngine() {
  const [state, dispatch] = useReducer(reduce, undefined, initState);

  const updateSettings = useCallback((patch: Partial<PracticeSettings>) => {
    dispatch({ type: 'UPDATE_SETTINGS', patch });
  }, []);

  const toggleKeySelection = useCallback((keyId: string) => {
    dispatch({ type: 'TOGGLE_KEY_SELECTION', keyId });
  }, []);

  const next = useCallback(() => {
    dispatch({ type: 'NEXT' });
  }, []);

  const setRunning = useCallback((running: boolean) => {
    dispatch({ type: 'SET_RUNNING', running });
  }, []);

  const markSuccess = useCallback(() => {
    dispatch({ type: 'MARK_RESULT', success: true });
  }, []);

  const markFail = useCallback(() => {
    dispatch({ type: 'MARK_RESULT', success: false });
  }, []);

  useEffect(() => {
    if (!state.isRunning) {
      return;
    }

    const intervalMs = state.settings.intervalSec * 1000;
    let timeoutId: number | undefined;
    let nextTickAt = performance.now() + intervalMs;

    const run = () => {
      const now = performance.now();

      while (now >= nextTickAt - 2) {
        dispatch({ type: 'NEXT' });
        nextTickAt += intervalMs;
      }

      const delay = Math.max(0, nextTickAt - performance.now());
      timeoutId = window.setTimeout(run, delay);
    };

    timeoutId = window.setTimeout(run, intervalMs);

    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [state.isRunning, state.settings.intervalSec]);

  const activeKeyPool = useMemo(() => getKeyPool(state.settings), [
    state.settings.keySelectionMode,
    state.settings.scaleType,
    state.settings.selectedKeyIds,
  ]);

  const stats = useMemo(() => buildStats(state.attempts), [state.attempts]);

  return {
    state,
    stats,
    activeKeyPool,
    updateSettings,
    toggleKeySelection,
    next,
    setRunning,
    markSuccess,
    markFail,
  };
}
