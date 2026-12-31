import type { CSSProperties } from 'react';

// Deterministic, so server and client markup match
function noise(i: number, seed: number): number {
  const n = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const seedOf = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 97;
const CUTS = ['left', 'right', 'top', 'bottom'];

/** Title whose letters are cut in from red and white slices. */
export function GlitchTitle({ lines, as: Tag = 'h2', className = '', stagger = false }: {
  lines: string[];
  as?: 'h1' | 'h2' | 'p';
  className?: string;
  /** Indent every second line */
  stagger?: boolean;
}) {
  const seed = seedOf(lines.join(''));
  let i = 0;
  return (
    <Tag className={`gl-title ${className}`}>
      <span className="sr-only">{lines.join(' ')}</span>
      <span aria-hidden>
        {lines.map((line, l) => (
          <span key={l} className={`gl-line ${stagger && l % 2 ? 'is-indented' : ''}`}>
            {line.split(' ').map((word, w) => (
              <span key={w}>
                {w > 0 && ' '}
                <span className="gl-word">
                  {[...word].map((ch, c) => {
                    i++;
                    const style = { '--d': `${(0.1 + noise(i, seed) * 0.6).toFixed(2)}s` } as CSSProperties;
                    return (
                      <span key={c} className="gl-char" style={style}>
                        <span className="gl-red">{ch}</span>
                        <span className={`gl-front cut-${CUTS[Math.floor(noise(i, seed + 7) * 4)]}`}>{ch}</span>
                      </span>
                    );
                  })}
                </span>
              </span>
            ))}
          </span>
        ))}
      </span>
    </Tag>
  );
}

/** Paragraph that rises line by line while a few letters flicker in late. */
export function GlitchText({ lines, className = '' }: { lines: string[]; className?: string }) {
  const seed = seedOf(lines.join(''));
  let i = 0;
  return (
    <p className={className}>
      <span className="sr-only">{lines.join(' ')}</span>
      <span aria-hidden>
        {lines.map((line, l) => (
          <span key={l} className="gl-text-line" style={{ '--d': `${0.35 + l * 0.1}s` } as CSSProperties}>
            {[...line].map((ch, c) => {
              i++;
              const late = ch !== ' ' && noise(i, seed) < 0.25;
              return late
                ? <span key={c} className="gl-late" style={{ '--d': `${(0.6 + noise(i, seed + 3) * 0.9).toFixed(2)}s` } as CSSProperties}>{ch}</span>
                : ch;
            })}{' '}
          </span>
        ))}
      </span>
    </p>
  );
}

/** Label whose letters light up in random order when the parent `.gl-hover` is hovered or focused. */
export function GlitchLabel({ text }: { text: string }) {
  const seed = seedOf(text);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="whitespace-pre">
        {[...text].map((ch, i) => (
          <span key={i} className="gl-letter" style={{ '--d': `${(noise(i, seed) * 0.19).toFixed(2)}s` } as CSSProperties}>{ch}</span>
        ))}
      </span>
    </>
  );
}
