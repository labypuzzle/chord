import {
  ConcreteChordComplexity,
  GeneratedChord,
  PracticeMode,
  SeventhRhVoicingMode,
} from '../types';

export const KEYBOARD_START_MIDI = 48; // C3
export const KEYBOARD_END_MIDI = 83; // B5
export const VOICE_LEADING_ALPHA = 0.3;

export interface ChordVoicing {
  lh: number;
  rh: number[];
  notes: number[];
}

interface VoicingBuildOptions {
  mode: PracticeMode;
  complexity: ConcreteChordComplexity;
  allowRhInversion: boolean;
  seventhRhVoicingMode: SeventhRhVoicingMode;
  alpha?: number;
}

interface ChordVoicingContext {
  lh: number;
  defaultRh: number[];
  candidates: number[][];
}

function normalizePc(pc: number): number {
  return ((pc % 12) + 12) % 12;
}

function getLhRootMidi(rootPc: number): number {
  return KEYBOARD_START_MIDI + normalizePc(rootPc);
}

function getRhPitchClasses(
  chord: GeneratedChord,
  complexity: ConcreteChordComplexity,
  seventhRhVoicingMode: SeventhRhVoicingMode,
): number[] {
  const pcs = chord.pitchClasses.map(normalizePc);

  if (complexity === 'seventh' && pcs.length >= 4) {
    if (seventhRhVoicingMode === '735') {
      return [pcs[3], pcs[1], pcs[2]];
    }

    return [pcs[1], pcs[2], pcs[3]];
  }

  return [pcs[0], pcs[1], pcs[2]];
}

function midiForPcAtOrAbove(pc: number, minMidi: number): number {
  let midi = normalizePc(pc);
  while (midi < minMidi) {
    midi += 12;
  }
  return midi;
}

function buildDefaultRhVoicing(rhPcs: number[], lh: number, rootPc: number): number[] {
  let previous = lh - 1;

  return rhPcs.map((pc, index) => {
    const minTarget = index === 0 ? (normalizePc(pc) === rootPc ? lh + 12 : lh) : previous + 1;
    const midi = midiForPcAtOrAbove(pc, minTarget);
    previous = midi;
    return midi;
  });
}

function buildMidiCandidatesForPc(pc: number, low: number, high: number): number[] {
  const values: number[] = [];
  let midi = midiForPcAtOrAbove(pc, low);

  while (midi <= high) {
    values.push(midi);
    midi += 12;
  }

  return values;
}

function distanceToLh(notes: number[], lh: number): number {
  return notes.reduce((sum, midi) => sum + Math.abs(midi - lh), 0);
}

function voiceLeadingCost(previous: number[], current: number[]): number {
  return (
    Math.abs(previous[0] - current[0]) +
    Math.abs(previous[1] - current[1]) +
    Math.abs(previous[2] - current[2])
  );
}

function generateRhCandidates(rhPcs: number[], lh: number, rootPc: number): number[][] {
  const upperBound = Math.min(KEYBOARD_END_MIDI, lh + 24);
  const choices = rhPcs.map((pc) => {
    const low = normalizePc(pc) === rootPc ? lh + 12 : lh;
    return buildMidiCandidatesForPc(pc, low, upperBound);
  });

  if (choices.some((items) => items.length === 0)) {
    return [];
  }

  const unique = new Map<string, number[]>();

  for (const a of choices[0]) {
    for (const b of choices[1]) {
      for (const c of choices[2]) {
        const sorted = [a, b, c].sort((x, y) => x - y);
        if (sorted[0] < lh || sorted[0] > lh + 24) {
          continue;
        }
        if (sorted[2] > upperBound) {
          continue;
        }

        unique.set(sorted.join(','), sorted);
      }
    }
  }

  return Array.from(unique.values()).sort((left, right) => {
    const lhDistance = distanceToLh(left, lh) - distanceToLh(right, lh);
    if (lhDistance !== 0) {
      return lhDistance;
    }

    return left[2] - left[0] - (right[2] - right[0]);
  });
}

function toChordVoicing(context: ChordVoicingContext, rh: number[]): ChordVoicing {
  return {
    lh: context.lh,
    rh,
    notes: [context.lh, ...rh],
  };
}

function buildContexts(
  chords: GeneratedChord[],
  complexity: ConcreteChordComplexity,
  seventhRhVoicingMode: SeventhRhVoicingMode,
): ChordVoicingContext[] {
  return chords.map((chord) => {
    const lh = getLhRootMidi(chord.rootPc);
    const rootPc = normalizePc(chord.rootPc);
    const rhPcs = getRhPitchClasses(chord, complexity, seventhRhVoicingMode);
    const defaultRh = buildDefaultRhVoicing(rhPcs, lh, rootPc);
    const candidates = generateRhCandidates(rhPcs, lh, rootPc);

    return {
      lh,
      defaultRh,
      candidates: candidates.length > 0 ? candidates : [defaultRh],
    };
  });
}

export function buildChordVoicings(chords: GeneratedChord[], options: VoicingBuildOptions): ChordVoicing[] {
  if (chords.length === 0) {
    return [];
  }

  const contexts = buildContexts(
    chords,
    options.complexity,
    options.seventhRhVoicingMode,
  );
  const shouldUseDp = options.mode === 'progression' && options.allowRhInversion;

  if (!shouldUseDp) {
    return contexts.map((context) => toChordVoicing(context, context.defaultRh));
  }

  const alpha = options.alpha ?? VOICE_LEADING_ALPHA;
  const costs: number[][] = contexts.map((context) => new Array(context.candidates.length).fill(Infinity));
  const backtrack: number[][] = contexts.map((context) => new Array(context.candidates.length).fill(-1));

  for (let idx = 0; idx < contexts[0].candidates.length; idx += 1) {
    const candidate = contexts[0].candidates[idx];
    costs[0][idx] = alpha * distanceToLh(candidate, contexts[0].lh);
  }

  // Dynamic programming over progression steps, O(N * M^2).
  for (let step = 1; step < contexts.length; step += 1) {
    const current = contexts[step];
    const previous = contexts[step - 1];

    for (let currentIdx = 0; currentIdx < current.candidates.length; currentIdx += 1) {
      const currentCandidate = current.candidates[currentIdx];
      const distanceCost = alpha * distanceToLh(currentCandidate, current.lh);

      for (let previousIdx = 0; previousIdx < previous.candidates.length; previousIdx += 1) {
        const previousCandidate = previous.candidates[previousIdx];
        const candidateCost =
          costs[step - 1][previousIdx] +
          voiceLeadingCost(previousCandidate, currentCandidate) +
          distanceCost;

        if (candidateCost < costs[step][currentIdx]) {
          costs[step][currentIdx] = candidateCost;
          backtrack[step][currentIdx] = previousIdx;
        }
      }
    }
  }

  const selectedIndexes = new Array(contexts.length).fill(0);
  let bestLastIndex = 0;

  for (let idx = 1; idx < contexts[contexts.length - 1].candidates.length; idx += 1) {
    if (costs[contexts.length - 1][idx] < costs[contexts.length - 1][bestLastIndex]) {
      bestLastIndex = idx;
    }
  }

  selectedIndexes[contexts.length - 1] = bestLastIndex;

  for (let step = contexts.length - 1; step > 0; step -= 1) {
    selectedIndexes[step - 1] = backtrack[step][selectedIndexes[step]];
  }

  return contexts.map((context, step) => toChordVoicing(context, context.candidates[selectedIndexes[step]]));
}
