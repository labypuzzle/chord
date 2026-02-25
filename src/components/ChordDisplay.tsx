import { ReactNode } from 'react';

interface ChordDisplayProps {
  displayText: string;
  contextText?: string;
  toneText?: string;
  showDisplayText?: boolean;
  onToggle?: () => void;
  isToggleEnabled?: boolean;
  displayNode?: ReactNode;
  backNode?: ReactNode;
}

export default function ChordDisplay({
  displayText,
  contextText,
  toneText,
  showDisplayText = true,
  onToggle,
  isToggleEnabled = false,
  displayNode,
  backNode,
}: ChordDisplayProps) {
  const interactive = isToggleEnabled && typeof onToggle === 'function';

  return (
    <section
      className={`chord-display ${interactive ? 'is-toggleable' : ''} ${showDisplayText ? '' : 'is-backside'} ${backNode ? 'has-back-node' : ''}`}
      aria-live="polite"
      onClick={interactive ? onToggle : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onToggle?.();
              }
            }
          : undefined
      }
    >
      {contextText && <p className="chord-context">{contextText}</p>}
      {showDisplayText ? (displayNode ?? <h1>{displayText}</h1>) : (backNode ?? null)}
      {toneText && <p className="chord-tones">{toneText}</p>}
    </section>
  );
}
