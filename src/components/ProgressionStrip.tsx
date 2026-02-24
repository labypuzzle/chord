interface ProgressionStripProps {
  chords: Array<{ symbol: string; roman: string }>;
  currentIndex: number;
}

export default function ProgressionStrip({ chords, currentIndex }: ProgressionStripProps) {
  return (
    <section className="progression-strip" aria-label="Chord progression">
      {chords.map((chord, index) => (
        <article
          key={`${chord.symbol}-${index}`}
          className={`progression-card ${index === currentIndex ? 'active' : ''}`}
        >
          <p className="progression-symbol">{chord.symbol}</p>
          <p className="progression-roman">{chord.roman}</p>
        </article>
      ))}
    </section>
  );
}
