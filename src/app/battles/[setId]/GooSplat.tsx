import type { CSSProperties } from "react";

import { gooBlobs } from "@/lib/battle/goo";

/**
 * Goo from the Slime's explosion, splattered on the screen as if on a camera lens, which drips
 * down and off the bottom of the stage. Each drip is a splat with a thin trail above it. Place it
 * over the whole stage; where the drips land and when comes from `gooBlobs`. `light` is a dodge:
 * fewer, smaller drips. The drips are drawn in `colors`, taking turns.
 */
export function GooSplat({ light, colors }: { light: boolean; colors: string[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {gooBlobs(light ? "light" : "full").map((blob, index) => {
        const color = colors[index % colors.length];
        const style: CSSProperties & Record<string, string> = {
          left: `${blob.leftPercent}%`,
          width: `calc(var(--px) * ${blob.size}px)`,
          height: `calc(var(--px) * ${blob.size}px)`,
          marginLeft: `calc(var(--px) * ${-blob.size / 2}px)`,
          marginTop: `calc(var(--px) * ${-blob.size / 2}px)`,
          "--goo-top": `${blob.topPercent}%`,
          animationDelay: `${blob.delayMs}ms`,
          animationDuration: `${blob.durationMs}ms`,
        };
        return (
          <span key={index} className="fx-goo-drip absolute" style={style}>
            <i className="fx-goo-tail absolute block" style={{ background: color }} />
            <i className="fx-goo-splat absolute inset-0 block" style={{ background: color }} />
          </span>
        );
      })}
    </div>
  );
}
