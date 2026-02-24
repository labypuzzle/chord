import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChordDisplay from './components/ChordDisplay';
import KeyboardCanvas from './components/KeyboardCanvas';
import ProgressionStrip from './components/ProgressionStrip';
import ScoreView from './components/ScoreView';
import SettingsPanel from './components/SettingsPanel';
import { ALL_KEYS, MAX_INTERVAL, MIN_INTERVAL, PROGRESSION_PRESETS } from './constants/music';
import { AudioManager } from './engine/AudioManager';
import { usePracticeEngine } from './engine/PracticeEngine';
import { buildScaleToneNames, formatChordSymbol, noteNameForPc } from './lib/musicTheory';
import { buildChordVoicings } from './lib/voicing';
import { RateStat } from './types';

const COUNT_IN_BEATS = 3;
const COUNT_IN_BEAT_MS = 1000;
const DEFAULT_MANUAL_CHORD_DURATION_SEC = 1.2;
const MIN_RUNNING_CHORD_DURATION_SEC = 0.35;
const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function clampInterval(value: number): number {
  return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, value));
}

function formatRate(stat: RateStat): string {
  if (stat.total === 0) {
    return '-';
  }

  return `${(stat.rate * 100).toFixed(1)}% (${stat.success}/${stat.total})`;
}

function formatMidiNote(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pc]}${octave}`;
}

function formatEnglishKeyLabel(tonicLabel: string, kind: 'major' | 'minor'): string {
  return `${tonicLabel} ${kind}`;
}

function normalizePc(pc: number): number {
  return ((pc % 12) + 12) % 12;
}

function pitchClassForSpelled(spelled: string): number {
  const letter = spelled.charAt(0).toUpperCase();
  const basePcMap: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let pc = basePcMap[letter] ?? 0;

  for (const accidental of spelled.slice(1)) {
    if (accidental === '#') {
      pc += 1;
    } else if (accidental === 'b') {
      pc -= 1;
    }
  }

  return normalizePc(pc);
}

export default function App() {
  const {
    state,
    stats,
    activeKeyPool,
    updateSettings,
    toggleKeySelection,
    next,
    setRunning,
    markSuccess,
    markFail,
  } = usePracticeEngine();

  const currentChord = state.round.chords[state.currentIndex];

  const audioManagerRef = useRef(new AudioManager());
  const countInTimerRef = useRef<number | null>(null);
  const lastChordPlaybackKeyRef = useRef<string | null>(null);
  const manualPreviewRequestRef = useRef(false);
  const wasRunningRef = useRef(false);

  const [countInBeatsLeft, setCountInBeatsLeft] = useState<number | null>(null);

  const keyLabelById = useMemo(
    () => Object.fromEntries(ALL_KEYS.map((key) => [key.id, key.label])),
    [],
  );

  const progressionLabelById = useMemo(
    () => Object.fromEntries(PROGRESSION_PRESETS.map((preset) => [preset.id, preset.label])),
    [],
  );

  const isCountInActive = countInBeatsLeft !== null;
  const isTransportActive = state.isRunning || isCountInActive;
  const currentChordResultKey = `${state.roundVersion}|${state.currentIndex}`;
  const isCurrentChordAlreadyMarked = state.lastMarkedChordKey === currentChordResultKey;
  const isProgressionNameDisplayMode =
    state.settings.mode === 'progression' && state.settings.showProgressionNameInMainDisplay;
  const displayedChords = useMemo(
    () =>
      state.round.chords.map((chord) => ({
        ...chord,
        symbol: formatChordSymbol(chord.symbol, state.settings.chordSymbolStyle),
      })),
    [state.round.chords, state.settings.chordSymbolStyle],
  );
  const displayedCurrentChord = displayedChords[state.currentIndex] ?? currentChord;
  const mainDisplayText = isProgressionNameDisplayMode ? displayedCurrentChord.roman : displayedCurrentChord.symbol;
  const mainDisplayContextText = isProgressionNameDisplayMode
    ? `${state.round.key.tonicLabel} ${state.round.key.kind === 'major' ? '메이저' : '마이너'} 키`
    : undefined;
  const chordToneText = useMemo(() => {
    if (!state.settings.showChordTones) {
      return undefined;
    }

    const tones = currentChord.pitchClasses
      .map((pc) => noteNameForPc(pc, state.round.key.accidentalPreference))
      .filter((tone, index, list) => list.indexOf(tone) === index);

    return tones.length > 0 ? tones.join(' - ') : undefined;
  }, [currentChord.pitchClasses, state.round.key.accidentalPreference, state.settings.showChordTones]);
  const keyboardNoteLabelsByPc = useMemo(() => {
    const labels = Array.from({ length: 12 }, (_, pc) => noteNameForPc(pc, state.round.key.accidentalPreference));
    const diatonicSpellings = buildScaleToneNames(state.round.key).map((name) =>
      name.replace('♯', '#').replace('♭', 'b'),
    );

    diatonicSpellings.forEach((spelling) => {
      labels[pitchClassForSpelled(spelling)] = spelling;
    });

    return labels;
  }, [state.round.key]);
  const chordVoicings = useMemo(
    () =>
      buildChordVoicings(state.round.chords, {
        mode: state.settings.mode,
        complexity: state.round.complexityUsed,
        allowRhInversion: state.settings.allowRhInversion,
        seventhRhVoicingMode: state.settings.seventhRhVoicingMode,
      }),
    [
      state.round.chords,
      state.round.complexityUsed,
      state.settings.allowRhInversion,
      state.settings.mode,
      state.settings.seventhRhVoicingMode,
    ],
  );
  const currentVoicing = chordVoicings[state.currentIndex] ?? null;
  const displayedKeyLabel = useMemo(
    () => formatEnglishKeyLabel(state.round.key.tonicLabel, state.round.key.kind),
    [state.round.key.kind, state.round.key.tonicLabel],
  );
  const scoreChords = useMemo(() => [displayedCurrentChord], [displayedCurrentChord]);
  const scoreVoicings = useMemo(() => (currentVoicing ? [currentVoicing] : []), [currentVoicing]);
  const isScoreVisible = state.settings.showScore && scoreChords.length > 0 && scoreVoicings.length > 0;
  const isKeyboardVisible = state.settings.showKeyboardVoicing && currentVoicing !== null;
  const inlineInfoRowClassName = useMemo(() => {
    if (isScoreVisible && isKeyboardVisible) {
      return 'inline-info-row both';
    }
    if (isScoreVisible) {
      return 'inline-info-row score-only';
    }
    if (isKeyboardVisible) {
      return 'inline-info-row keyboard-only';
    }
    return 'inline-info-row';
  }, [isKeyboardVisible, isScoreVisible]);
  const voicingText = useMemo(() => {
    if (!currentVoicing) {
      return null;
    }

    const lh = formatMidiNote(currentVoicing.lh);
    const rh = currentVoicing.rh.map((note) => formatMidiNote(note)).join(' - ');
    return `LH ${lh} | RH ${rh}`;
  }, [currentVoicing]);

  const currentChordMidi = useMemo(() => currentVoicing?.notes ?? [], [currentVoicing]);

  const chordPlaybackKey = useMemo(
    () => `${state.round.key.id}|${state.currentIndex}|${currentChord.symbol}|${currentChordMidi.join(',')}`,
    [currentChord.symbol, currentChordMidi, state.currentIndex, state.round.key.id],
  );

  const clearCountIn = useCallback(() => {
    if (countInTimerRef.current !== null) {
      window.clearTimeout(countInTimerRef.current);
      countInTimerRef.current = null;
    }

    setCountInBeatsLeft(null);
  }, []);

  const stopTransport = useCallback(() => {
    clearCountIn();
    setRunning(false);
    audioManagerRef.current.stopAll();
  }, [clearCountIn, setRunning]);

  const startWithCountIn = useCallback(() => {
    clearCountIn();
    setRunning(false);

    let beatsLeft = COUNT_IN_BEATS;
    const beatMs = COUNT_IN_BEAT_MS;

    setCountInBeatsLeft(beatsLeft);

    void audioManagerRef.current
      .prime()
      .then(() => audioManagerRef.current.playClick(true))
      .catch(() => undefined);

    const tick = () => {
      beatsLeft -= 1;

      if (beatsLeft <= 0) {
        clearCountIn();
        setRunning(true);
        return;
      }

      setCountInBeatsLeft(beatsLeft);
      void audioManagerRef.current.playClick(beatsLeft === 1).catch(() => undefined);
      countInTimerRef.current = window.setTimeout(tick, beatMs);
    };

    countInTimerRef.current = window.setTimeout(tick, beatMs);
  }, [clearCountIn, setRunning]);

  const startImmediate = useCallback(() => {
    void audioManagerRef.current.prime().catch(() => undefined);
    setRunning(true);
  }, [setRunning]);

  const handleStartStop = useCallback(() => {
    if (isTransportActive) {
      stopTransport();
      return;
    }

    if (state.settings.countInEnabled) {
      startWithCountIn();
      return;
    }

    startImmediate();
  }, [isTransportActive, startImmediate, startWithCountIn, state.settings.countInEnabled, stopTransport]);

  const handleNext = useCallback(() => {
    if (!state.isRunning && !isCountInActive) {
      manualPreviewRequestRef.current = true;
    }

    void audioManagerRef.current.prime().catch(() => undefined);
    next();
  }, [isCountInActive, next, state.isRunning]);

  const handleMarkSuccess = useCallback(() => {
    if (!state.settings.scoringEnabled || isCurrentChordAlreadyMarked || isCountInActive) {
      return;
    }

    markSuccess();
  }, [isCountInActive, isCurrentChordAlreadyMarked, markSuccess, state.settings.scoringEnabled]);

  const handleMarkFail = useCallback(() => {
    if (!state.settings.scoringEnabled || isCurrentChordAlreadyMarked || isCountInActive) {
      return;
    }

    markFail();
  }, [isCountInActive, isCurrentChordAlreadyMarked, markFail, state.settings.scoringEnabled]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isFormInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if (isFormInput) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        handleStartStop();
        return;
      }

      if (event.code === 'ArrowRight') {
        event.preventDefault();
        handleNext();
        return;
      }

      if (event.code === 'ArrowUp') {
        event.preventDefault();
        updateSettings({ intervalSec: clampInterval(state.settings.intervalSec + 0.5) });
        return;
      }

      if (event.code === 'ArrowDown') {
        event.preventDefault();
        updateSettings({ intervalSec: clampInterval(state.settings.intervalSec - 0.5) });
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleNext, handleStartStop, state.settings.intervalSec, updateSettings]);

  useEffect(() => {
    if (!state.settings.audioEnabled) {
      lastChordPlaybackKeyRef.current = chordPlaybackKey;
      manualPreviewRequestRef.current = false;
      audioManagerRef.current.stopAll();
      return;
    }

    const previous = lastChordPlaybackKeyRef.current;
    lastChordPlaybackKeyRef.current = chordPlaybackKey;
    const hasManualPreviewRequest = manualPreviewRequestRef.current;

    if (previous === null || previous === chordPlaybackKey) {
      if (hasManualPreviewRequest) {
        manualPreviewRequestRef.current = false;
      }
      return;
    }

    if (!state.isRunning && !hasManualPreviewRequest) {
      return;
    }

    const durationSec = state.isRunning
      ? Math.max(MIN_RUNNING_CHORD_DURATION_SEC, state.settings.intervalSec * 0.82)
      : DEFAULT_MANUAL_CHORD_DURATION_SEC;

    if (currentChordMidi.length === 0) {
      return;
    }

    manualPreviewRequestRef.current = false;
    void audioManagerRef.current.playChord(currentChordMidi, durationSec).catch(() => undefined);
  }, [
    chordPlaybackKey,
    currentChordMidi,
    state.isRunning,
    state.settings.audioEnabled,
    state.settings.intervalSec,
  ]);

  useEffect(() => {
    if (!state.settings.audioEnabled) {
      wasRunningRef.current = state.isRunning;
      return;
    }

    if (!wasRunningRef.current && state.isRunning) {
      if (currentChordMidi.length === 0) {
        wasRunningRef.current = state.isRunning;
        return;
      }

      const durationSec = Math.max(MIN_RUNNING_CHORD_DURATION_SEC, state.settings.intervalSec * 0.82);
      void audioManagerRef.current.playChord(currentChordMidi, durationSec).catch(() => undefined);
    }

    wasRunningRef.current = state.isRunning;
  }, [currentChordMidi, state.isRunning, state.settings.audioEnabled, state.settings.intervalSec]);

  useEffect(() => {
    return () => {
      if (countInTimerRef.current !== null) {
        window.clearTimeout(countInTimerRef.current);
      }

      audioManagerRef.current.stopAll();
    };
  }, []);

  return (
    <div className="app-shell">
      <section className="transport-panel">
        <div className="control-buttons">
          <button
            type="button"
            className={`transport-toggle-btn ${isTransportActive ? 'running' : 'stopped'}`}
            onClick={handleStartStop}
            aria-label={isTransportActive ? '정지' : '시작'}
            title={isTransportActive ? '정지' : '시작'}
          >
            {isTransportActive ? '⏸️' : '▶️'}
          </button>
        </div>
        <p className="setting-help">Space: 시작/정지, ↑↓: 인터벌 ±0.5초, →: 다음 코드로 넘기기</p>
      </section>

      <SettingsPanel
        settings={state.settings}
        activeKeyCount={activeKeyPool.length}
        onPatchSettings={updateSettings}
        onToggleKey={toggleKeySelection}
      />

      <main className="main-panel">
        {state.settings.showKeyLabel && (
          <section className="main-top-row">
            <p className="context-key-label">
              <strong>{displayedKeyLabel}</strong>
            </p>
          </section>
        )}

        <section className={`display-score-layout ${isScoreVisible ? 'score-visible' : ''}`}>
          <ChordDisplay displayText={mainDisplayText} contextText={mainDisplayContextText} toneText={chordToneText} />
          {(isScoreVisible || isKeyboardVisible) && (
            <div className={inlineInfoRowClassName}>
              {isScoreVisible && (
                <div className="inline-score-panel">
                  <ScoreView
                    mode={state.settings.mode}
                    keyOption={state.round.key}
                    chords={scoreChords}
                    voicings={scoreVoicings}
                    currentIndex={0}
                  />
                </div>
              )}
              {isKeyboardVisible && currentVoicing && (
                <section className="keyboard-panel inline-keyboard-panel">
                  <KeyboardCanvas
                    activeNotes={currentVoicing.notes}
                    lhHighlightNote={state.round.complexityUsed === 'seventh' ? currentVoicing.lh : null}
                    showNoteLabels={state.settings.showKeyboardNoteLabels}
                    noteLabelsByPc={keyboardNoteLabelsByPc}
                  />
                  {voicingText && <p className="keyboard-voicing-text">{voicingText}</p>}
                </section>
              )}
            </div>
          )}
        </section>

        {state.settings.mode === 'progression' && (
          <section className="progression-row">
            <ProgressionStrip chords={displayedChords} currentIndex={state.currentIndex} />
          </section>
        )}

        {state.settings.scoringEnabled && (
          <>
            <section className="result-panel">
              <button
                type="button"
                className="success-btn"
                onClick={handleMarkSuccess}
                disabled={isCountInActive || isCurrentChordAlreadyMarked}
              >
                성공
              </button>
              <button
                type="button"
                className="fail-btn"
                onClick={handleMarkFail}
                disabled={isCountInActive || isCurrentChordAlreadyMarked}
              >
                실패
              </button>
              {state.lastResult && (
                <p className="result-hint">
                  최근 기록: {state.lastResult === 'success' ? '성공' : '실패'}
                </p>
              )}
            </section>

            <section className="stats-panel">
              <h3>통계</h3>
              <p>전체 성공률: {formatRate(stats.overall)}</p>
              <p>최근 20개 성공률: {formatRate(stats.recent20)}</p>

              <div className="stats-grid">
                <article>
                  <h4>키별 성공률</h4>
                  {stats.byKey.length === 0 ? (
                    <p className="setting-help">아직 기록이 없습니다.</p>
                  ) : (
                    <ul>
                      {stats.byKey.slice(0, 12).map((item) => (
                        <li key={item.id}>
                          {keyLabelById[item.id] ?? item.id}: {formatRate(item)}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>

                <article>
                  <h4>진행별 성공률</h4>
                  {stats.byProgression.length === 0 ? (
                    <p className="setting-help">진행 모드 기록이 없습니다.</p>
                  ) : (
                    <ul>
                      {stats.byProgression.map((item) => (
                        <li key={item.id}>
                          {progressionLabelById[item.id] ?? item.id}: {formatRate(item)}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </div>
            </section>
          </>
        )}

        <section className="status-panel">
          <p>
            <strong>상태:</strong> {state.isRunning ? '실행 중' : isCountInActive ? '카운트인' : '정지'}
          </p>
          <p>
            <strong>현재:</strong> {state.currentIndex + 1} / {state.round.chords.length}
          </p>
          {isCountInActive && (
            <p>
              <strong>카운트인:</strong> {countInBeatsLeft}
            </p>
          )}
          <button type="button" onClick={stopTransport} disabled={!isTransportActive}>
            정지 유지
          </button>
        </section>
      </main>
    </div>
  );
}
