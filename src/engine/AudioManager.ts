import { SplendidGrandPiano } from 'smplr';

interface ActiveSynthNote {
  osc: OscillatorNode;
  gain: GainNode;
}

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioManager {
  private context: AudioContext | null = null;

  private masterGain: GainNode | null = null;

  private piano: SplendidGrandPiano | null = null;

  private smplrLoadAttempted = false;

  private smplrUnavailable = false;

  private activeSynthNotes = new Set<ActiveSynthNote>();

  private async ensureContext(): Promise<AudioContext> {
    if (!this.context) {
      this.context = new AudioContext();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.context.destination);
    }

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }

    return this.context;
  }

  private async ensurePianoLoaded(): Promise<void> {
    if (this.smplrLoadAttempted || this.smplrUnavailable) {
      return;
    }

    this.smplrLoadAttempted = true;

    try {
      const context = await this.ensureContext();
      const instance = new SplendidGrandPiano(context, {
        volume: 100,
      });

      await instance.load;
      this.piano = instance;
    } catch {
      this.smplrUnavailable = true;
      this.piano = null;
    }
  }

  async prime(): Promise<void> {
    await this.ensureContext();
    await this.ensurePianoLoaded();
  }

  private tryPlayWithPiano(midi: number, durationSec: number, velocity: number): boolean {
    if (!this.piano) {
      return false;
    }

    try {
      this.piano.start({
        note: midi,
        duration: durationSec,
        velocity,
      });
      return true;
    } catch {
      return false;
    }
  }

  private playFallbackTone(context: AudioContext, midi: number, durationSec: number, velocity: number): void {
    if (!this.masterGain) {
      return;
    }

    const now = context.currentTime;
    const safeDuration = Math.max(0.08, durationSec);

    const osc = context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFrequency(midi), now);

    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.0017 * velocity), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const activeNote: ActiveSynthNote = { osc, gain };
    this.activeSynthNotes.add(activeNote);

    osc.start(now);
    osc.stop(now + safeDuration + 0.02);

    osc.onended = () => {
      gain.disconnect();
      filter.disconnect();
      osc.disconnect();
      this.activeSynthNotes.delete(activeNote);
    };
  }

  async playChord(midiNotes: number[], durationSec: number, velocity = 82): Promise<void> {
    if (midiNotes.length === 0) {
      return;
    }

    const context = await this.ensureContext();
    await this.ensurePianoLoaded();

    for (const midi of midiNotes) {
      const playedByPiano = this.tryPlayWithPiano(midi, durationSec, velocity);
      if (!playedByPiano) {
        this.playFallbackTone(context, midi, durationSec, velocity);
      }
    }
  }

  async playClick(strong = false): Promise<void> {
    const context = await this.ensureContext();

    if (!this.masterGain) {
      return;
    }

    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(strong ? 1800 : 1200, now);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(strong ? 0.18 : 0.11, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  stopAll(): void {
    for (const note of this.activeSynthNotes) {
      try {
        note.osc.stop();
      } catch {
        // ignore
      }

      note.gain.disconnect();
      note.osc.disconnect();
    }

    this.activeSynthNotes.clear();

    if (this.piano) {
      try {
        this.piano.stop();
      } catch {
        // ignore
      }
    }
  }
}
