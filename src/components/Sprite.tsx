"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  CHARACTERS,
  framePosition,
  type AnimationName,
  type CharacterId,
} from "@/lib/battle/sprites";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

type SpriteProps = {
  character: CharacterId;
  animation?: AnimationName;
  /** Which way the character looks on screen. It is mirrored when the art faces the other way. */
  faces: "left" | "right";
  /** Holds a breathing pose still, for example while a cutscene plays. */
  paused?: boolean;
  /** Sinks the picture a little and greys it, to show the character has been defeated. The sword is not affected. */
  defeated?: boolean;
  /**
   * Drawn over the sprite, with the sprite's top-left corner as the origin (the knight's sword).
   * It is not mirrored with the art, and it moves with the upper body of a breathing pose.
   */
  children?: ReactNode;
};

function SpriteClip({
  character,
  animation = "idle",
  faces,
  paused = false,
  defeated = false,
  children,
}: SpriteProps) {
  const sheet = CHARACTERS[character];
  const clip = sheet.clips[animation] ?? sheet.clips.idle;
  const [step, setStep] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const loops = animation === "idle";

  useEffect(() => {
    if (reducedMotion || clip.frames.length < 2) return;
    const timer = setInterval(
      () => setStep((current) => (loops ? (current + 1) % clip.frames.length : Math.min(current + 1, clip.frames.length - 1))),
      1000 / clip.framesPerSecond,
    );
    return () => clearInterval(timer);
  }, [clip, loops, reducedMotion]);

  const { x, y } = framePosition(sheet, clip.frames[reducedMotion ? 0 : step]);
  // The stage sets --px (whole pixels per art pixel) so characters stay crisp at every screen size.
  const scale = `(var(--px) + ${sheet.extraScale})`;
  const picture: CSSProperties = {
    backgroundImage: `url(${sheet.src})`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `calc(${sheet.sheetWidth}px * ${scale}) calc(${sheet.sheetHeight}px * ${scale})`,
    backgroundPosition: `calc(${-x}px * ${scale}) calc(${-y}px * ${scale})`,
    imageRendering: "pixelated",
    transform: sheet.facesNaturally === faces ? undefined : "scaleX(-1)",
  };

  const breath = clip.breath;
  const breathes = breath !== undefined && !reducedMotion && !paused;
  // The legs show from the split row down; the upper body is everything above it.
  const legs: CSSProperties | undefined = breath && {
    clipPath: `inset(calc(${breath.splitRow}px * ${scale}) 0 0 0)`,
  };
  const upperBody: CSSProperties | undefined = breath && {
    clipPath: `inset(0 0 calc(${sheet.frameHeight - breath.splitRow}px * ${scale}) 0)`,
  };

  return (
    <div
      aria-hidden="true"
      className="relative"
      style={{
        width: `calc(${sheet.frameWidth}px * ${scale})`,
        height: `calc(${sheet.frameHeight}px * ${scale})`,
        marginBottom: `calc(${-sheet.feetGap}px * ${scale})`,
        // How far one breath moves things: a single art pixel.
        ["--sprite-scale" as string]: `calc${scale}`,
      }}
    >
      <div
        className={`absolute inset-0 ${defeated ? "fx-sprite-defeated" : ""}`}
        style={{ ...picture, ...legs }}
      />
      {breath ? (
        <div className={`absolute inset-0 ${breathes ? "fx-knight-breathe" : ""}`}>
          <div
            className={`absolute inset-0 ${defeated ? "fx-sprite-defeated" : ""}`}
            style={{ ...picture, ...upperBody }}
          />
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

/** One character playing one animation. A new animation starts from its first frame. */
export function Sprite(props: SpriteProps) {
  return <SpriteClip key={`${props.character}-${props.animation ?? "idle"}`} {...props} />;
}
