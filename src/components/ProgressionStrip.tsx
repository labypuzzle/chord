interface ProgressionStripProps {
  chords: Array<{ symbol: string; roman: string }>;
  currentIndex: number;
  highlightActive?: boolean;
  className?: string;
}

export default function ProgressionStrip({
  chords,
  currentIndex,
  highlightActive = true,
  className,
}: ProgressionStripProps) {
  return (
    <section className={`progression-strip ${className ?? ''}`.trim()} aria-label="Chord progression">
      {chords.map((chord, index) => (
        <article
          key={`${chord.symbol}-${index}`}
          className={`progression-card ${highlightActive && index === currentIndex ? 'active' : ''}`}
        >
          <p className="progression-symbol">{chord.symbol}</p>
          <p className="progression-roman">{chord.roman}</p>
        </article>
      ))}
    </section>
  );
}
