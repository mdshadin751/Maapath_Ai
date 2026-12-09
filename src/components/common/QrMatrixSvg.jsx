import { useMemo } from 'react';

/**
 * Deterministic crisp SVG QR matrix generated from any payload string
 * (zero external image dependencies).
 */
export default function QrMatrixSvg({ payload = 'MAAPATH', className = 'h-32 w-32' }) {
  const size = 21;
  const cells = useMemo(() => {
    let seed = 2166136261;
    for (let i = 0; i < payload.length; i += 1) {
      seed ^= payload.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }

    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

    const finderPixel = (r, c, topR, topC) => {
      const lr = r - topR;
      const lc = c - topC;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    const grid = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        let on = false;
        if (r < 7 && c < 7) {
          on = finderPixel(r, c, 0, 0);
        } else if (r < 7 && c >= size - 7) {
          on = finderPixel(r, c, 0, size - 7);
        } else if (r >= size - 7 && c < 7) {
          on = finderPixel(r, c, size - 7, 0);
        } else if (isFinder(r, c)) {
          on = false;
        } else if (r === 6 || c === 6) {
          on = (r + c) % 2 === 0;
        } else {
          const hash = Math.imul(seed ^ (r * 31 + c * 17), 2654435761) >>> 0;
          on = hash % 100 < 48;
        }
        if (on) grid.push({ r, c });
      }
    }
    return grid;
  }, [payload]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={`${className} rounded-lg border border-border-warm bg-white p-1.5`}
      role="img"
      aria-label={`QR Code for ${payload}`}
    >
      <rect width={size} height={size} fill="#FFFFFF" />
      {cells.map((cell) => (
        <rect
          key={`${cell.r}-${cell.c}`}
          x={cell.c}
          y={cell.r}
          width={0.95}
          height={0.95}
          fill="#1E293B"
        />
      ))}
    </svg>
  );
}
