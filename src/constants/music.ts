import { KeyOption, PracticeSettings, ProgressionPreset } from '../types';

export const MAJOR_KEYS: KeyOption[] = [
  { id: 'C-major', label: 'C', tonicLabel: 'C', tonicPc: 0, kind: 'major', accidentalPreference: 'sharp' },
  { id: 'G-major', label: 'G', tonicLabel: 'G', tonicPc: 7, kind: 'major', accidentalPreference: 'sharp' },
  { id: 'D-major', label: 'D', tonicLabel: 'D', tonicPc: 2, kind: 'major', accidentalPreference: 'sharp' },
  { id: 'A-major', label: 'A', tonicLabel: 'A', tonicPc: 9, kind: 'major', accidentalPreference: 'sharp' },
  { id: 'E-major', label: 'E', tonicLabel: 'E', tonicPc: 4, kind: 'major', accidentalPreference: 'sharp' },
  { id: 'B-major', label: 'B', tonicLabel: 'B', tonicPc: 11, kind: 'major', accidentalPreference: 'sharp' },
  { id: 'Gflat-major', label: 'Gb', tonicLabel: 'Gb', tonicPc: 6, kind: 'major', accidentalPreference: 'flat' },
  { id: 'Dflat-major', label: 'Db', tonicLabel: 'Db', tonicPc: 1, kind: 'major', accidentalPreference: 'flat' },
  { id: 'Aflat-major', label: 'Ab', tonicLabel: 'Ab', tonicPc: 8, kind: 'major', accidentalPreference: 'flat' },
  { id: 'Eflat-major', label: 'Eb', tonicLabel: 'Eb', tonicPc: 3, kind: 'major', accidentalPreference: 'flat' },
  { id: 'Bflat-major', label: 'Bb', tonicLabel: 'Bb', tonicPc: 10, kind: 'major', accidentalPreference: 'flat' },
  { id: 'F-major', label: 'F', tonicLabel: 'F', tonicPc: 5, kind: 'major', accidentalPreference: 'flat' },
];

export const MINOR_KEYS: KeyOption[] = [
  { id: 'A-minor', label: 'Am', tonicLabel: 'A', tonicPc: 9, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'E-minor', label: 'Em', tonicLabel: 'E', tonicPc: 4, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'B-minor', label: 'Bm', tonicLabel: 'B', tonicPc: 11, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'Fsharp-minor', label: 'F#m', tonicLabel: 'F#', tonicPc: 6, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'Csharp-minor', label: 'C#m', tonicLabel: 'C#', tonicPc: 1, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'Gsharp-minor', label: 'G#m', tonicLabel: 'G#', tonicPc: 8, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'Dsharp-minor', label: 'D#m', tonicLabel: 'D#', tonicPc: 3, kind: 'minor', accidentalPreference: 'sharp' },
  { id: 'Bflat-minor', label: 'Bbm', tonicLabel: 'Bb', tonicPc: 10, kind: 'minor', accidentalPreference: 'flat' },
  { id: 'F-minor', label: 'Fm', tonicLabel: 'F', tonicPc: 5, kind: 'minor', accidentalPreference: 'flat' },
  { id: 'C-minor', label: 'Cm', tonicLabel: 'C', tonicPc: 0, kind: 'minor', accidentalPreference: 'flat' },
  { id: 'G-minor', label: 'Gm', tonicLabel: 'G', tonicPc: 7, kind: 'minor', accidentalPreference: 'flat' },
  { id: 'D-minor', label: 'Dm', tonicLabel: 'D', tonicPc: 2, kind: 'minor', accidentalPreference: 'flat' },
];

export const ALL_KEYS: KeyOption[] = [...MAJOR_KEYS, ...MINOR_KEYS];

export const PROGRESSION_PRESETS: ProgressionPreset[] = [
  { id: 'ii-v-i', label: '2-5-1 진행', roman: 'ii-V-I' },
  { id: 'v-i', label: '5-1 진행', roman: 'V-I' },
  { id: 'iv-i', label: '4-1 진행', roman: 'IV-I' },
  { id: 'i-vi-ii-v', label: '1-6-2-5 진행', roman: 'I-vi-ii-V' },
  {
    id: 'dominant-chain',
    label: '도미넌트 체인 (7단계, ...-5-1)',
    roman: 'V/VII-V/III-V/VI-V/II-V/V-V-I',
  },
  { id: 'diatonic-up', label: '다이아토닉 상행 (1-2-3-4-5-6-7)', roman: 'I-ii-iii-IV-V-vi-viio' },
  { id: 'vi-iv-i-v', label: '6-4-1-5 진행', roman: 'vi-IV-I-V' },
  { id: 'custom', label: '커스텀 입력', roman: '' },
];

export const DEFAULT_SETTINGS: PracticeSettings = {
  mode: 'random',
  keySelectionMode: 'all',
  selectedKeyIds: [],
  keyOrderMode: 'random',
  customKeyOrderIds: [],
  scaleType: 'major',
  intervalSec: 3,
  displayMode: 'single',
  showKeyLabel: true,
  scoringEnabled: false,
  learningMode: false,
  showProgressionNameInMainDisplay: false,
  showChordTones: false,
  showScore: false,
  showKeyboardVoicing: false,
  showKeyboardNoteLabels: false,
  allowRhInversion: false,
  seventhRhVoicingMode: '735',
  chordSymbolStyle: 'maj7',
  complexity: 'triad',
  audioEnabled: true,
  countInEnabled: false,
  progressionPresetId: 'ii-v-i',
  customProgression: 'ii-V-I',
};

export const MIN_INTERVAL = 0.5;
export const MAX_INTERVAL = 10;
