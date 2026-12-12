import { CHARACTERS, SWORD, swordFramePosition } from "@/lib/battle/sprites";

/** The hero frame he stands in, which is where the sword leaves his hand when he falls. */
const STANDING_FRAME = 2;

/**
 * The knight's sword, drawn over his hand for the hero frame being shown. Frames with no hand
 * position get no sword, and none is drawn if the hero's own art already holds a weapon.
 * While `swinging`, it turns around the handle from raised to pointing down.
 * Once he has fallen, `dropped` takes over: "dropping" lets the sword fall from his hand to the floor,
 * and "lying" leaves it there. In victory (`raised`) it lifts until the blade points straight up,
 * and a glint slides up the blade every so often.
 * Place it inside a `relative` box whose top-left corner is the hero sprite's.
 */
export function SwordOverlay({
  frame,
  swinging = false,
  raised = false,
  dropped,
}: {
  frame: number;
  swinging?: boolean;
  raised?: boolean;
  dropped?: "dropping" | "lying";
}) {
  const hero = CHARACTERS.hero;
  if (hero.framesShowWeapon) return null;
  const standingHand = hero.hand?.[STANDING_FRAME];
  const hand = dropped ? SWORD.resting : hero.hand?.[frame];
  if (!hand || (dropped && !standingHand)) return null;

  const scale = `(var(--px) + ${hero.extraScale})`;
  const icon = swordFramePosition();
  const fallFrom = standingHand && {
    // How far the sword starts from where it ends up: in his hand, standing.
    ["--drop-from-x" as string]: `calc(${standingHand.x - hand.x}px * ${scale})`,
    ["--drop-from-y" as string]: `calc(${standingHand.y - hand.y}px * ${scale})`,
  };
  const motionClass = dropped
    ? dropped === "dropping"
      ? "fx-sword-drop"
      : "fx-sword-lying"
    : swinging
      ? "fx-sword-swing"
      : raised
        ? "fx-sword-raise"
        : "";
  return (
    // The outer box turns around the handle; the inner one holds the mirrored icon.
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute ${motionClass}`}
      style={{
        left: `calc(${hand.x - SWORD.grip.x}px * ${scale})`,
        top: `calc(${hand.y - SWORD.grip.y}px * ${scale})`,
        width: `calc(${SWORD.iconSize}px * ${scale})`,
        height: `calc(${SWORD.iconSize}px * ${scale})`,
        transformOrigin: `calc(${SWORD.grip.x}px * ${scale}) calc(${SWORD.grip.y}px * ${scale})`,
        ...fallFrom,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `url(${SWORD.src})`,
          backgroundRepeat: "no-repeat",
          backgroundSize: `calc(${SWORD.sheetWidth}px * ${scale}) calc(${SWORD.sheetHeight}px * ${scale})`,
          backgroundPosition: `calc(${-icon.x}px * ${scale}) calc(${-icon.y}px * ${scale})`,
          imageRendering: "pixelated",
          // The icon is drawn blade up-left; mirrored, it points up and forward for a knight facing right.
          transform: "scaleX(-1)",
        }}
      />
      {raised && !dropped && !swinging && (
        <span
          className="fx-sword-sheen absolute inset-0"
          style={{
            ["--sheen-unit" as string]: `calc${scale}`,
            ["--sheen-sheet" as string]: `calc(${-icon.x}px * ${scale}) calc(${-icon.y}px * ${scale})`,
            // The sword's own pixels, and a diagonal stripe whose lines run across the blade.
            maskImage: `url(${SWORD.src}), linear-gradient(135deg, transparent 0 44.79%, #000 44.79% 51.04%, transparent 51.04% 100%)`,
            maskSize: `calc(${SWORD.sheetWidth}px * ${scale}) calc(${SWORD.sheetHeight}px * ${scale}), calc(48px * ${scale}) calc(48px * ${scale})`,
            imageRendering: "pixelated",
            // Mirrored like the icon it lights up.
            transform: "scaleX(-1)",
          }}
        />
      )}
    </div>
  );
}
