interface ChordDisplayProps {
  displayText: string;
  contextText?: string;
  toneText?: string;
}

export default function ChordDisplay({ displayText, contextText, toneText }: ChordDisplayProps) {
  return (
    <section className="chord-display" aria-live="polite">
      {contextText && <p className="chord-context">{contextText}</p>}
      <h1>{displayText}</h1>
      {toneText && <p className="chord-tones">{toneText}</p>}
    </section>
  );
}
