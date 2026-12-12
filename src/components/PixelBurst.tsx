import type { CSSProperties } from "react";
import { burstBits } from "@/lib/battle/burst";

/**
 * Square bits that fly out from a point and fall away, in hard steps: a character bursting apart.
 * Place it inside a `relative` box; `centerY` is how far down the box the burst starts, in art
 * pixels, and it starts in the middle across. Sizes and distances are art pixels, scaled by
 * `scale` (the stage's `--px` unless a character is drawn bigger), so the burst keeps its
 * proportions at every screen size. `delayMs` holds the bits back, for example until a flash ends.
 */
export function PixelBurst({
  colors,
  bits,
  spread,
  centerY,
  scale = "var(--px)",
  delayMs = 100,
}: {
  colors: string[];
  bits: number;
  spread: number;
  centerY: number;
  scale?: string;
  delayMs?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 z-10"
      style={{ top: `calc(${centerY}px * ${scale})` }}
    >
      {burstBits(bits, spread).map((bit, index) => {
        const style: CSSProperties & Record<string, string> = {
          width: `calc(${bit.size}px * ${scale})`,
          height: `calc(${bit.size}px * ${scale})`,
          marginLeft: `calc(${-bit.size / 2}px * ${scale})`,
          marginTop: `calc(${-bit.size / 2}px * ${scale})`,
          background: colors[index % colors.length],
          "--bit-x": `calc(${bit.dx}px * ${scale})`,
          "--bit-y": `calc(${bit.dy}px * ${scale})`,
          "--bit-delay": `${delayMs}ms`,
        };
        return <i key={index} className="fx-burst-bit absolute block" style={style} />;
      })}
    </span>
  );
}
