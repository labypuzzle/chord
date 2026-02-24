import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { KEYBOARD_END_MIDI, KEYBOARD_START_MIDI } from '../lib/voicing';

interface KeyboardCanvasProps {
  activeNotes: number[];
  lhHighlightNote?: number | null;
  showNoteLabels?: boolean;
  noteLabelsByPc?: string[];
  startMidi?: number;
  endMidi?: number;
}

interface KeyRect {
  midi: number;
  x: number;
  y: number;
  width: number;
  height: number;
  isBlack: boolean;
}

const ACTIVE_OVERLAY_COLOR = '#ef4444';
const LH_OVERLAY_COLOR = '#ffb347';
const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function normalizePc(pc: number): number {
  return ((pc % 12) + 12) % 12;
}

function isBlackKey(pc: number): boolean {
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

function noteNameForMidi(midi: number, noteLabelsByPc?: string[]): string {
  const pc = normalizePc(midi);
  if (noteLabelsByPc && noteLabelsByPc[pc]) {
    return noteLabelsByPc[pc];
  }

  return NOTE_NAMES[pc];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function buildKeyboardRects(startMidi: number, endMidi: number, width: number, height: number): KeyRect[] {
  const whiteKeys = [];
  for (let midi = startMidi; midi <= endMidi; midi += 1) {
    if (!isBlackKey(normalizePc(midi))) {
      whiteKeys.push(midi);
    }
  }

  const whiteKeyWidth = width / whiteKeys.length;
  const blackKeyWidth = whiteKeyWidth * 0.62;
  const blackKeyHeight = height * 0.62;

  const rects: KeyRect[] = [];
  let whiteIndex = 0;

  for (let midi = startMidi; midi <= endMidi; midi += 1) {
    const pc = normalizePc(midi);
    const black = isBlackKey(pc);

    if (!black) {
      rects.push({
        midi,
        x: whiteIndex * whiteKeyWidth,
        y: 0,
        width: whiteKeyWidth,
        height,
        isBlack: false,
      });
      whiteIndex += 1;
      continue;
    }

    rects.push({
      midi,
      x: whiteIndex * whiteKeyWidth - blackKeyWidth / 2,
      y: 0,
      width: blackKeyWidth,
      height: blackKeyHeight,
      isBlack: true,
    });
  }

  return rects;
}

export default function KeyboardCanvas({
  activeNotes,
  lhHighlightNote = null,
  showNoteLabels = false,
  noteLabelsByPc,
  startMidi = KEYBOARD_START_MIDI,
  endMidi = KEYBOARD_END_MIDI,
}: KeyboardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [width, setWidth] = useState(0);

  const activeSet = useMemo(() => new Set(activeNotes), [activeNotes]);

  useLayoutEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const element = containerRef.current;
    const update = () => setWidth(Math.max(0, Math.floor(element.clientWidth)));
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    if (!canvasRef.current || width <= 0) {
      return;
    }

    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    const height = 150;
    const ratio = window.devicePixelRatio || 1;

    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = '100%';
    canvas.style.height = `${height}px`;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const rects = buildKeyboardRects(startMidi, endMidi, width, height);
    const whiteRects = rects.filter((rect) => !rect.isBlack);
    const blackRects = rects.filter((rect) => rect.isBlack);

    for (const rect of whiteRects) {
      const active = activeSet.has(rect.midi);
      const isLhHighlight = lhHighlightNote !== null && rect.midi === lhHighlightNote;
      if (isLhHighlight) {
        context.fillStyle = LH_OVERLAY_COLOR;
      } else {
        context.fillStyle = active ? ACTIVE_OVERLAY_COLOR : 'rgba(245, 248, 255, 0.95)';
      }
      context.fillRect(rect.x, rect.y, rect.width, rect.height);
      context.strokeStyle = 'rgba(20, 24, 32, 0.45)';
      context.lineWidth = 1;
      context.strokeRect(rect.x, rect.y, rect.width, rect.height);
    }

    for (const rect of blackRects) {
      const active = activeSet.has(rect.midi);
      const isLhHighlight = lhHighlightNote !== null && rect.midi === lhHighlightNote;
      if (isLhHighlight) {
        context.fillStyle = LH_OVERLAY_COLOR;
      } else {
        context.fillStyle = active ? ACTIVE_OVERLAY_COLOR : 'rgba(21, 25, 35, 0.96)';
      }
      context.fillRect(rect.x, rect.y, rect.width, rect.height);
      context.strokeStyle = 'rgba(6, 8, 12, 0.8)';
      context.lineWidth = 1;
      context.strokeRect(rect.x, rect.y, rect.width, rect.height);
    }

    if (!showNoteLabels) {
      return;
    }

    const activeRects = rects.filter((rect) => activeSet.has(rect.midi));
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '600 12px "Avenir Next", "Segoe UI", sans-serif';

    for (const rect of activeRects) {
      const label = noteNameForMidi(rect.midi, noteLabelsByPc);
      const textMetrics = context.measureText(label);
      const boxWidth = Math.max(26, textMetrics.width + 12);
      const boxHeight = 18;
      const idealY = rect.isBlack ? rect.height * 0.28 : rect.height * 0.72;
      const boxX = clamp(rect.x + rect.width / 2 - boxWidth / 2, 2, width - boxWidth - 2);
      const boxY = clamp(idealY, 2, height - boxHeight - 2);

      context.fillStyle = '#ffffff';
      drawRoundedRect(context, boxX, boxY, boxWidth, boxHeight, 7);
      context.fill();
      context.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      context.lineWidth = 1;
      context.stroke();

      context.fillStyle = '#111827';
      context.fillText(label, boxX + boxWidth / 2, boxY + boxHeight / 2 + 0.5);
    }
  }, [activeSet, endMidi, lhHighlightNote, noteLabelsByPc, showNoteLabels, startMidi, width]);

  return (
    <div ref={containerRef} className="keyboard-canvas-wrap">
      <canvas ref={canvasRef} className="keyboard-canvas" />
    </div>
  );
}
