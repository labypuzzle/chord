export type PracticeMode = 'random' | 'progression';

export type ScaleType = 'major' | 'minor' | 'both';

export type KeySelectionMode = 'all' | 'subset';
export type KeyOrderMode = 'fifths' | 'fifths-reverse' | 'random' | 'custom';

export type DisplayMode = 'single' | 'show-all';

export type ConcreteChordComplexity = 'triad' | 'seventh';

export type ChordComplexity = ConcreteChordComplexity | 'both';

export type ChordSymbolStyle = 'maj7' | 'M7' | 'triangle7';
export type SeventhRhVoicingMode = '735' | '357';

export type KeyKind = 'major' | 'minor';

export type AccidentalPreference = 'sharp' | 'flat';

export interface KeyOption {
  id: string;
  label: string;
  tonicLabel: string;
  tonicPc: number;
  kind: KeyKind;
  accidentalPreference: AccidentalPreference;
}

export interface ProgressionPreset {
  id: string;
  label: string;
  roman: string;
}

export interface PracticeSettings {
  mode: PracticeMode;
  keySelectionMode: KeySelectionMode;
  selectedKeyIds: string[];
  keyOrderMode: KeyOrderMode;
  customKeyOrderIds: string[];
  scaleType: ScaleType;
  intervalSec: number;
  displayMode: DisplayMode;
  showKeyLabel: boolean;
  scoringEnabled: boolean;
  learningMode: boolean;
  showProgressionNameInMainDisplay: boolean;
  showChordTones: boolean;
  showScore: boolean;
  showKeyboardVoicing: boolean;
  showKeyboardNoteLabels: boolean;
  allowRhInversion: boolean;
  seventhRhVoicingMode: SeventhRhVoicingMode;
  chordSymbolStyle: ChordSymbolStyle;
  complexity: ChordComplexity;
  audioEnabled: boolean;
  countInEnabled: boolean;
  progressionPresetId: string;
  customProgression: string;
}

export interface GeneratedChord {
  symbol: string;
  roman: string;
  rootPc: number;
  pitchClasses: number[];
  isSecondaryDominant: boolean;
}

export interface PracticeRound {
  mode: PracticeMode;
  key: KeyOption;
  complexityUsed: ConcreteChordComplexity;
  itemId: string;
  progressionId: string;
  progressionLabel: string;
  degree: number | null;
  chords: GeneratedChord[];
}

export interface PracticeAttempt {
  itemId: string;
  mode: PracticeMode;
  keyId: string;
  progressionId: string;
  success: boolean;
  timestamp: number;
}

export interface RateStat {
  success: number;
  total: number;
  rate: number;
}

export interface GroupRateStat extends RateStat {
  id: string;
}

export interface PracticeStats {
  overall: RateStat;
  recent20: RateStat;
  byKey: GroupRateStat[];
  byProgression: GroupRateStat[];
}

export interface PracticeState {
  settings: PracticeSettings;
  isRunning: boolean;
  round: PracticeRound;
  roundVersion: number;
  currentIndex: number;
  attempts: PracticeAttempt[];
  weights: Record<string, number>;
  lastResult: 'success' | 'fail' | null;
  lastMarkedChordKey: string | null;
}
