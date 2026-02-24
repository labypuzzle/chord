import { ChordSymbolStyle, ConcreteChordComplexity, GeneratedChord, KeyKind, KeyOption } from '../types';

const SHARP_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE_INTERVALS = [0, 2, 3, 5, 7, 8, 10];

const MAJOR_TRIAD_SUFFIXES = ['', 'm', 'm', '', '', 'm', 'dim'];
const MAJOR_SEVENTH_SUFFIXES = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'];

const MINOR_TRIAD_SUFFIXES = ['m', 'dim', '', 'm', 'm', '', ''];
const MINOR_SEVENTH_SUFFIXES = ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'];

const MAJOR_ROMAN_BY_DEGREE = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const MINOR_ROMAN_BY_DEGREE = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];

const NATURAL_PITCH_CLASS_BY_LETTER: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const LETTER_ORDER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

const ROMAN_TO_DEGREE: Record<string, number> = {
  I: 0,
  II: 1,
  III: 2,
  IV: 3,
  V: 4,
  VI: 5,
  VII: 6,
};

export interface ParsedRomanToken {
  type: 'diatonic' | 'secondary-dominant';
  degree: number;
  targetDegree?: number;
}

function getScaleIntervals(kind: KeyKind): number[] {
  return kind === 'major' ? MAJOR_SCALE_INTERVALS : MINOR_SCALE_INTERVALS;
}

function getSuffixByQuality(kind: KeyKind, complexity: ConcreteChordComplexity): string[] {
  if (kind === 'major') {
    return complexity === 'triad' ? MAJOR_TRIAD_SUFFIXES : MAJOR_SEVENTH_SUFFIXES;
  }

  return complexity === 'triad' ? MINOR_TRIAD_SUFFIXES : MINOR_SEVENTH_SUFFIXES;
}

export function getDefaultRomanForDegree(kind: KeyKind, degree: number): string {
  return kind === 'major' ? MAJOR_ROMAN_BY_DEGREE[degree] : MINOR_ROMAN_BY_DEGREE[degree];
}

export function noteNameForPc(pc: number, prefer: 'sharp' | 'flat'): string {
  const wrapped = ((pc % 12) + 12) % 12;
  return prefer === 'flat' ? FLAT_NOTE_NAMES[wrapped] : SHARP_NOTE_NAMES[wrapped];
}

function accidentalToText(accidental: number): string {
  if (accidental === 0) {
    return '';
  }
  if (accidental > 0) {
    return '#'.repeat(accidental);
  }
  return 'b'.repeat(Math.abs(accidental));
}

function normalizeSignedSemitoneDelta(delta: number): number {
  let value = ((delta % 12) + 12) % 12;
  if (value > 6) {
    value -= 12;
  }

  if (value > 2) {
    value -= 12;
  } else if (value < -2) {
    value += 12;
  }

  return value;
}

function tonicLetterIndex(tonicLabel: string): number {
  const letter = tonicLabel.charAt(0).toUpperCase();
  const index = LETTER_ORDER.indexOf(letter as (typeof LETTER_ORDER)[number]);
  return index >= 0 ? index : 0;
}

export function buildScaleToneNames(key: KeyOption): string[] {
  const intervals = getScaleIntervals(key.kind);
  const tonicIndex = tonicLetterIndex(key.tonicLabel);

  return intervals.map((semitoneOffset, degreeIndex) => {
    const letter = LETTER_ORDER[(tonicIndex + degreeIndex) % LETTER_ORDER.length];
    const targetPc = (key.tonicPc + semitoneOffset) % 12;
    const naturalPc = NATURAL_PITCH_CLASS_BY_LETTER[letter];
    const delta = normalizeSignedSemitoneDelta(targetPc - naturalPc);
    return `${letter}${accidentalToText(delta)}`;
  });
}

function romanToDegree(roman: string): number | null {
  const normalized = roman.toUpperCase();
  return ROMAN_TO_DEGREE[normalized] ?? null;
}

export function splitRomanProgression(input: string): string[] {
  return input
    .split('-')
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

export function formatChordSymbol(symbol: string, style: ChordSymbolStyle): string {
  if (style === 'maj7') {
    return symbol;
  }

  if (style === 'M7') {
    return symbol.replace(/maj7/g, 'M7');
  }

  let jazz = symbol;
  jazz = jazz.replace(/maj7/g, '△7');
  jazz = jazz.replace(/m7b5/g, 'ø7');
  jazz = jazz.replace(/dim/g, '°');
  jazz = jazz.replace(/m7/g, '-7');
  jazz = jazz.replace(/m$/, '-');
  return jazz;
}

export function parseRomanToken(token: string): ParsedRomanToken | null {
  const raw = token.trim();
  if (!raw) {
    return null;
  }

  const normalized = raw.replace(/°/g, 'o').replace(/\s+/g, '');

  const secondaryMatch = normalized.match(/^(?:V|5)(?:7)?\/([ivIV]+|[1-7])$/);
  if (secondaryMatch) {
    const targetToken = secondaryMatch[1];
    const targetDegree = /^[1-7]$/.test(targetToken)
      ? Number(targetToken) - 1
      : romanToDegree(targetToken);
    if (targetDegree === null) {
      return null;
    }

    return {
      type: 'secondary-dominant',
      degree: 4,
      targetDegree,
    };
  }

  const numericMatch = normalized.match(/^([1-7])(?:o|dim|maj7|m7b5|m7|7)?$/i);
  if (numericMatch) {
    return {
      type: 'diatonic',
      degree: Number(numericMatch[1]) - 1,
    };
  }

  const diatonicMatch = normalized.match(/^([ivIV]+)(?:o)?(?:maj7|m7b5|m7|7)?$/i);
  if (!diatonicMatch) {
    return null;
  }

  const degree = romanToDegree(diatonicMatch[1]);
  if (degree === null) {
    return null;
  }

  return {
    type: 'diatonic',
    degree,
  };
}

export function buildDiatonicChord(
  key: KeyOption,
  degree: number,
  complexity: ConcreteChordComplexity,
): GeneratedChord {
  const scale = getScaleIntervals(key.kind);
  const scaleToneNames = buildScaleToneNames(key);
  const suffixes = getSuffixByQuality(key.kind, complexity);
  const rootPc = (key.tonicPc + scale[degree]) % 12;

  const steps = complexity === 'triad' ? [0, 2, 4] : [0, 2, 4, 6];
  const pitchClasses = steps.map((step) => {
    const degreeIndex = (degree + step) % 7;
    return (key.tonicPc + scale[degreeIndex]) % 12;
  });

  return {
    symbol: `${scaleToneNames[degree]}${suffixes[degree]}`,
    roman: getDefaultRomanForDegree(key.kind, degree),
    rootPc,
    pitchClasses,
    isSecondaryDominant: false,
  };
}

export function buildSecondaryDominantChord(
  key: KeyOption,
  targetDegree: number,
  complexity: ConcreteChordComplexity,
): GeneratedChord {
  const scale = getScaleIntervals(key.kind);
  const targetPc = (key.tonicPc + scale[targetDegree]) % 12;
  const rootPc = (targetPc + 7) % 12;

  const pitchClasses = complexity === 'triad'
    ? [rootPc, (rootPc + 4) % 12, (rootPc + 7) % 12]
    : [rootPc, (rootPc + 4) % 12, (rootPc + 7) % 12, (rootPc + 10) % 12];

  return {
    symbol: `${noteNameForPc(rootPc, key.accidentalPreference)}${complexity === 'seventh' ? '7' : ''}`,
    roman: `V/${getDefaultRomanForDegree(key.kind, targetDegree)}`,
    rootPc,
    pitchClasses,
    isSecondaryDominant: true,
  };
}

export function buildChordFromRomanToken(
  token: string,
  key: KeyOption,
  complexity: ConcreteChordComplexity,
): GeneratedChord | null {
  const parsed = parseRomanToken(token);
  if (!parsed) {
    return null;
  }

  if (parsed.type === 'secondary-dominant') {
    return buildSecondaryDominantChord(key, parsed.targetDegree!, complexity);
  }

  const chord = buildDiatonicChord(key, parsed.degree, complexity);
  return {
    ...chord,
    roman: getDefaultRomanForDegree(key.kind, parsed.degree),
  };
}
