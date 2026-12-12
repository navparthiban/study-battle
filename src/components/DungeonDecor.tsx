import type { CSSProperties } from "react";
import {
  BLOOD_COLOR,
  BLOOD_SHADE,
  DECOR_PIECES,
  DECOR_SHEET,
  type BloodStreak,
  type DecorPiece,
} from "@/lib/battle/decor";

/** One art pixel on screen: the stage sets --px, like it does for the characters. */
const SCALE = "var(--px)";

function piecePosition({ placement }: DecorPiece): CSSProperties {
  return {
    left: "left" in placement ? `${placement.left}%` : undefined,
    right: "right" in placement ? `${placement.right}%` : undefined,
    top: "top" in placement ? `${placement.top}%` : undefined,
    bottom: "bottom" in placement ? `${placement.bottom}%` : undefined,
  };
}

/**
 * The windows, clock and other pieces on the dungeon wall (or another list, such as the home
 * banner's blood). Drawn first in the scene, so the boxes, fighters and effects all go over them;
 * screen readers skip them.
 */
export function DungeonDecor({ pieces = DECOR_PIECES }: { pieces?: DecorPiece[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {pieces.map((piece) => (
        <div
          key={piece.name}
          // `sm` is the same breakpoint where the stage's pixels grow (--px 4 to 6).
          className={piece.wideScreensOnly ? "absolute hidden sm:block" : "absolute"}
          style={{
            ...piecePosition(piece),
            width: `calc(${piece.width}px * ${SCALE})`,
            height: `calc(${piece.height}px * ${SCALE})`,
            backgroundImage: `url(${DECOR_SHEET.src})`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `calc(${DECOR_SHEET.width}px * ${SCALE}) calc(${DECOR_SHEET.height}px * ${SCALE})`,
            backgroundPosition: `calc(${-piece.x}px * ${SCALE}) calc(${-piece.y}px * ${SCALE})`,
            imageRendering: "pixelated",
          }}
        />
      ))}
    </div>
  );
}

/** `n` art pixels on screen. */
const artPixels = (n: number) => `calc(${n}px * ${SCALE})`;

/**
 * Blood running down from the top of the wall, drawn in code in the sheet's own reds: a stripe two
 * art pixels wide (lit on the left, shaded on the right) that ends in a drop four pixels wide.
 */
export function BloodStreaks({ streaks }: { streaks: BloodStreak[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {streaks.map(({ name, placement, length }) => (
        <div
          key={name}
          className="absolute top-0"
          style={{
            left: "left" in placement ? `${placement.left}%` : undefined,
            right: "right" in placement ? `${placement.right}%` : undefined,
            width: artPixels(2),
            height: artPixels(length),
            background: `linear-gradient(90deg, ${BLOOD_COLOR} 50%, ${BLOOD_SHADE} 50%)`,
          }}
        >
          <div
            className="absolute"
            style={{
              left: artPixels(-1),
              bottom: artPixels(-2),
              width: artPixels(4),
              height: artPixels(3),
              background: `linear-gradient(90deg, ${BLOOD_COLOR} 50%, ${BLOOD_SHADE} 50%)`,
            }}
          />
        </div>
      ))}
    </div>
  );
}
