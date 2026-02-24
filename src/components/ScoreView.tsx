import { useEffect, useMemo, useRef, useState } from 'react';
import { Accidental, Formatter, Renderer, Stave, StaveConnector, StaveNote, Stem, VexFlow, Voice } from 'vexflow';
import { buildScaleToneNames, noteNameForPc } from '../lib/musicTheory';
import { ChordVoicing } from '../lib/voicing';
import { KeyOption, PracticeMode } from '../types';

interface ScoreChordViewModel {
  symbol: string;
}

interface ScoreViewProps {
  mode: PracticeMode;
  keyOption: KeyOption;
  chords: ScoreChordViewModel[];
  voicings: ChordVoicing[];
  currentIndex: number;
}

interface ScoreMeasure {
  chord: ScoreChordViewModel;
  voicing: ChordVoicing;
  globalIndex: number;
}

const OUTER_PADDING_X = 18;
const MIN_MEASURE_WIDTH = 96;
const VERTICAL_PADDING = 14;
const SYSTEM_BLOCK_HEIGHT = 176;
const SYSTEM_GAP = 30;
const BASS_OFFSET_Y = 86;
const NOTE_COLOR = '#1f2937';
const ACTIVE_NOTE_COLOR = '#1f2937';

let isVexFlowFontConfigured = false;
const NATURAL_PITCH_CLASS_BY_LETTER: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function normalizePc(pc: number): number {
  return ((pc % 12) + 12) % 12;
}

function accidentalSemitoneOffset(accidentalText: string): number {
  let offset = 0;
  for (const char of accidentalText) {
    if (char === '#') {
      offset += 1;
    } else if (char === 'b') {
      offset -= 1;
    }
  }
  return offset;
}

function spelledToVexflowKey(spelled: string, midi: number): string {
  const normalized = spelled.replace('♯', '#').replace('♭', 'b');
  const letterUpper = normalized.charAt(0).toUpperCase();
  const letter = letterUpper.toLowerCase();
  const accidental = normalized.slice(1);
  const basePc = NATURAL_PITCH_CLASS_BY_LETTER[letterUpper] ?? 0;
  const semitoneOffset = accidentalSemitoneOffset(accidental);
  const octaveFloat = (midi - basePc - semitoneOffset) / 12 - 1;
  const octave = Number.isFinite(octaveFloat) ? Math.round(octaveFloat) : Math.floor(midi / 12) - 1;
  return `${letter}${accidental}/${octave}`;
}

function midiToVexflowKey(midi: number, keyOption: KeyOption): string {
  const note = noteNameForPc(normalizePc(midi), keyOption.accidentalPreference);
  return spelledToVexflowKey(note, midi);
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

function setNoteStyle(note: StaveNote, isCurrent: boolean): void {
  const color = isCurrent ? ACTIVE_NOTE_COLOR : NOTE_COLOR;
  note.setStyle({
    fillStyle: color,
    strokeStyle: color,
  });
}

function addAccidentalsForKeys(note: StaveNote, keys: string[]): void {
  keys.forEach((key, index) => {
    const keyHead = key.split('/')[0];
    if (!keyHead || keyHead.length <= 1) {
      return;
    }

    const accidental = keyHead.slice(1);
    if (accidental.length > 0) {
      note.addModifier(new Accidental(accidental), index);
    }
  });
}

function configureVexFlowFonts(): void {
  if (isVexFlowFontConfigured) {
    return;
  }

  try {
    VexFlow.setFonts('Bravura', 'Academico');
  } catch {
    try {
      VexFlow.setFonts();
    } catch {
      // Keep default fallback in environments where extra fonts are not available.
    }
  }

  isVexFlowFontConfigured = true;
}

export default function ScoreView({ mode, keyOption, chords, voicings, currentIndex }: ScoreViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const element = containerRef.current;
    const update = () => {
      const measured = Math.max(element.clientWidth, Math.floor(element.getBoundingClientRect().width));
      setWidth(Math.max(120, measured));
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  const measures = useMemo<ScoreMeasure[]>(() => {
    const paired = chords
      .slice(0, voicings.length)
      .map((chord, index) => ({
        chord,
        voicing: voicings[index],
        globalIndex: index,
      }));

    if (mode === 'progression') {
      return paired;
    }

    return paired.slice(0, 1);
  }, [chords, mode, voicings]);

  const scaleSpellingByPc = useMemo(() => {
    const map = new Map<number, string>();
    const names = buildScaleToneNames(keyOption).map((name) => name.replace('♯', '#').replace('♭', 'b'));
    names.forEach((name) => {
      map.set(pitchClassForSpelled(name), name);
    });
    return map;
  }, [keyOption]);

  const renderWidth = width;
  const contentWidth = Math.max(0, renderWidth - OUTER_PADDING_X * 2);
  const maxMeasuresPerSystem = Math.max(1, Math.floor(contentWidth / MIN_MEASURE_WIDTH));
  const systemCount = Math.max(1, Math.ceil(Math.max(1, measures.length) / maxMeasuresPerSystem));
  const renderHeight =
    VERTICAL_PADDING +
    (systemCount - 1) * (SYSTEM_BLOCK_HEIGHT + SYSTEM_GAP) +
    SYSTEM_BLOCK_HEIGHT +
    VERTICAL_PADDING;

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const root = containerRef.current;
    root.innerHTML = '';

    if (measures.length === 0 || renderWidth <= 0) {
      return;
    }

    configureVexFlowFonts();

    const renderer = new Renderer(root, Renderer.Backends.SVG);
    renderer.resize(renderWidth, renderHeight);
    const context = renderer.getContext();

    for (let systemIndex = 0; systemIndex < systemCount; systemIndex += 1) {
      const start = systemIndex * maxMeasuresPerSystem;
      const systemMeasures = measures.slice(start, start + maxMeasuresPerSystem);
      if (systemMeasures.length === 0) {
        continue;
      }

      const measureWidth = contentWidth / systemMeasures.length;
      const trebleY = VERTICAL_PADDING + systemIndex * (SYSTEM_BLOCK_HEIGHT + SYSTEM_GAP);
      const bassY = trebleY + BASS_OFFSET_Y;

      let firstTrebleStave: Stave | null = null;
      let firstBassStave: Stave | null = null;
      let lastTrebleStave: Stave | null = null;
      let lastBassStave: Stave | null = null;

      for (let measureIndex = 0; measureIndex < systemMeasures.length; measureIndex += 1) {
        const measure = systemMeasures[measureIndex];
        const x = OUTER_PADDING_X + measureIndex * measureWidth;
        const isCurrent = measure.globalIndex === currentIndex;

        const trebleStave = new Stave(x, trebleY, measureWidth);
        const bassStave = new Stave(x, bassY, measureWidth);

        if (measureIndex === 0) {
          trebleStave.addClef('treble');
          bassStave.addClef('bass');
        }

        trebleStave.setContext(context).draw();
        bassStave.setContext(context).draw();

        const rhKeys = measure.voicing.rh.map((midi) => {
          const pc = normalizePc(midi);
          if (scaleSpellingByPc.has(pc)) {
            const spelled = scaleSpellingByPc.get(pc)!;
            return spelledToVexflowKey(spelled, midi);
          }
          return midiToVexflowKey(midi, keyOption);
        });

        const lhKeys = [(() => {
          const midi = measure.voicing.lh;
          const pc = normalizePc(midi);
          if (scaleSpellingByPc.has(pc)) {
            const spelled = scaleSpellingByPc.get(pc)!;
            return spelledToVexflowKey(spelled, midi);
          }
          return midiToVexflowKey(midi, keyOption);
        })()];

        const trebleNote = new StaveNote({
          keys: rhKeys,
          duration: 'w',
          clef: 'treble',
          stemDirection: Stem.UP,
        });
        const bassNote = new StaveNote({
          keys: lhKeys,
          duration: 'w',
          clef: 'bass',
          stemDirection: Stem.DOWN,
        });

        addAccidentalsForKeys(trebleNote, rhKeys);
        addAccidentalsForKeys(bassNote, lhKeys);
        setNoteStyle(trebleNote, isCurrent);
        setNoteStyle(bassNote, isCurrent);

        const trebleVoice = new Voice({ numBeats: 4, beatValue: 4 })
          .setMode(Voice.Mode.SOFT)
          .addTickables([trebleNote]);
        const bassVoice = new Voice({ numBeats: 4, beatValue: 4 })
          .setMode(Voice.Mode.SOFT)
          .addTickables([bassNote]);

        new Formatter().joinVoices([trebleVoice]).formatToStave([trebleVoice], trebleStave);
        new Formatter().joinVoices([bassVoice]).formatToStave([bassVoice], bassStave);

        trebleVoice.draw(context, trebleStave);
        bassVoice.draw(context, bassStave);

        if (!firstTrebleStave) {
          firstTrebleStave = trebleStave;
          firstBassStave = bassStave;
        }
        lastTrebleStave = trebleStave;
        lastBassStave = bassStave;
      }

      if (firstTrebleStave && firstBassStave && lastTrebleStave && lastBassStave) {
        new StaveConnector(firstTrebleStave, firstBassStave).setType('brace').setContext(context).draw();
        new StaveConnector(firstTrebleStave, firstBassStave).setType('singleLeft').setContext(context).draw();
        new StaveConnector(lastTrebleStave, lastBassStave).setType('singleRight').setContext(context).draw();
      }
    }
  }, [
    contentWidth,
    currentIndex,
    keyOption,
    maxMeasuresPerSystem,
    measures,
    renderHeight,
    renderWidth,
    scaleSpellingByPc,
    systemCount,
  ]);

  return (
    <section className="score-panel" aria-label="악보 보기">
      <div ref={containerRef} className="score-canvas-wrap" />
    </section>
  );
}
