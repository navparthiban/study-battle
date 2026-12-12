import type { CSSProperties } from "react";

import { DungeonDecor } from "@/components/DungeonDecor";
import { PixelBurst } from "@/components/PixelBurst";
import { Sprite } from "@/components/Sprite";
import { SwordOverlay } from "@/components/SwordOverlay";
import { healthPercent, hpBarColor } from "@/lib/battle/describe";
import type { Outcome } from "@/lib/battle/engine";
import { enemyEnding, type CutsceneAction, type Playback } from "@/lib/battle/sequences";
import type { AnimationName, EnemyId } from "@/lib/battle/sprites";
import { GooSplat } from "./GooSplat";
import { GraspingArms } from "./GraspingArms";
import { PlatformCracks } from "./PlatformCracks";
import { KNIGHT_PHONE_SHIFT_PERCENT, KNIGHT_PLATFORM, PLAYER_BOX } from "./stageLayout";

const KNIGHT_PLATFORM_STYLE: CSSProperties = {
  left: `${KNIGHT_PLATFORM.leftPercent}%`,
  width: `${KNIGHT_PLATFORM.widthPercent}%`,
};
// Padding on the right edge moves the centered knight left by half of it. Percent padding is a
// percent of the scene's width, so a shift of N% of the scene needs 2N% of padding. Phones only.
const KNIGHT_STANDING_STYLE = {
  ...KNIGHT_PLATFORM_STYLE,
  ["--knight-pad" as string]: `${KNIGHT_PHONE_SHIFT_PERCENT * 2}%`,
} as CSSProperties;
const PLAYER_BOX_STYLE: CSSProperties = {
  right: `${PLAYER_BOX.rightPx}px`,
  width: `${PLAYER_BOX.widthPercent}%`,
};

type Combatant = {
  name: string;
  hp: number;
  maxHp: number;
  isActive: boolean;
  /** How long the health bar takes to move to its new value. */
  drainMs: number;
  /** Enemy turns of poison left. Zero or missing when the fighter is not poisoned. */
  poisonTurnsLeft?: number;
};

const HP_BAR_COLORS = {
  green: "bg-(--pixel-hp-green)",
  yellow: "bg-(--pixel-hp-yellow)",
  red: "bg-(--pixel-hp-red)",
  poisoned: "pixel-hp-poisoned",
};

/** Where the poison drops hang along the filled part of the bar, as a share of its length. */
const POISON_DRIP_POSITIONS = [0.2, 0.5, 0.8];

/** The hero frame the sword is drawn on while he stands (the ready pose he breathes in). */
const KNIGHT_STANDING_FRAME = 2;

/** A name, an optional small label, and a health bar. It is marked while it is that fighter's turn. */
function InfoBox({
  name,
  hp,
  maxHp,
  isActive,
  drainMs,
  poisonTurnsLeft = 0,
  label,
  className,
  style,
}: Combatant & { label?: string; className: string; style?: CSSProperties }) {
  const percent = healthPercent(hp, maxHp);
  const isPoisoned = poisonTurnsLeft > 0;
  return (
    <div data-active={isActive} className={`pixel-box absolute p-3 ${className}`} style={style}>
      <p className="flex items-center gap-2 text-2xl leading-tight">
        {isActive && <span aria-hidden="true" className="pixel-arrow-right shrink-0" />}
        <span className="min-w-0 truncate">{name}</span>
      </p>
      {label && <p className="text-base leading-tight">{label}</p>}
      <div className="mt-2 flex items-center gap-2">
        <span aria-hidden="true" className="text-base">
          HP
        </span>
        <div
          role="progressbar"
          aria-label={`${name} health`}
          aria-valuemin={0}
          aria-valuemax={maxHp}
          aria-valuenow={hp}
          className="pixel-hp-track relative flex-1"
        >
          <div
            className={`pixel-hp-fill ${HP_BAR_COLORS[isPoisoned ? "poisoned" : hpBarColor(percent)]}`}
            style={{ width: `${percent}%`, transitionDuration: `${drainMs}ms` }}
          />
          {isPoisoned &&
            POISON_DRIP_POSITIONS.map((position, index) => (
              <span
                key={position}
                aria-hidden="true"
                className="fx-bar-drip pointer-events-none absolute top-full"
                style={{ left: `${percent * position}%`, animationDelay: `${index * 400}ms` }}
              />
            ))}
        </div>
      </div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-lg leading-tight">
        <span className="whitespace-nowrap text-(--pixel-poison)">
          {isPoisoned ? `Poisoned (${poisonTurnsLeft})` : null}
        </span>
        <span className="ml-auto whitespace-nowrap">
          {hp} / {maxHp}
        </span>
      </p>
    </div>
  );
}

/** The hero frame that holds the swing pose (the sheet's punch frame). */
const KNIGHT_SWING_FRAME = 4;

/** What the cutscene is showing on the stage, as `useCutscene` reports it. */
export type StageCutscene = Playback & {
  outcome: Outcome;
  /** The number floated over whoever was hit. */
  damage: number;
  /** The number floated over the knight when the poison ticks. */
  poisonDamage: number;
};

/** Text that jumps upward over a fighter: a damage number, or "Dodged!". */
function FloatingText({ text, colorClass }: { text: string; colorClass: string }) {
  return (
    <span
      aria-hidden="true"
      className={`fx-damage-number font-pixel pointer-events-none absolute top-0 left-1/2 z-10 text-4xl ${colorClass}`}
    >
      {text}
    </span>
  );
}

/** The three arrows of the Skeleton's special, by the height they fly at: his head, chest and feet. */
const ARROW_LANES = ["high", "mid", "low"] as const;

/** How the knight moves for each of his cutscene actions that move the whole figure. */
const KNIGHT_MOTION: Partial<Record<CutsceneAction, string>> = {
  sidestep: "fx-knight-sidestep",
  "hop-over": "fx-knight-hop-over",
  "hop-back": "fx-knight-hop-back",
  "leap-up": "fx-knight-leap-up",
  "flash-shake": "fx-flash-shake",
  "poison-flash": "fx-poison-flash",
  dragged: "fx-knight-dragged",
  victory: "fx-knight-hop",
};

/** The greens of the Slime's body, which its bits are made of when it bursts. */
const SLIME_BIT_COLORS = ["#58c55f", "#2f7a4b", "#9be28d"];

/** The purples of the Witch's magic (the same as her bolt), which her sparks are made of when she shatters. */
const WITCH_BIT_COLORS = ["#e0b3ff", "#9b4dff", "#4b2680"];

/** How the enemy moves for each of its cutscene actions. */
const ENEMY_MOTION: Partial<Record<CutsceneAction, string>> = {
  "flash-shake": "fx-flash-shake",
  burst: "fx-slime-burst",
  shatter: "fx-witch-shatter",
  sidestep: "fx-enemy-sidestep",
  // The Slime's engulf is drawn by a second Slime flying over the stage; this one waits out of sight.
  engulf: "invisible",
  // So is its explosion special: the charging Slime flies over the stage and blows up at the knight.
  charge: "invisible",
  dash: "fx-enemy-dash",
  slam: "fx-zombie-slam",
  shoot: "fx-enemy-recoil",
  cast: "fx-enemy-recoil",
  summon: "fx-witch-summon",
};

/** Which of the enemy's own frames play. A sheet without that clip (the Slime's attack) stays on idle. */
const ENEMY_SPRITE_ANIMATION: Partial<Record<CutsceneAction, AnimationName>> = {
  "flash-shake": "hurt",
  fall: "fall",
  dash: "attack",
  slam: "attack",
  shoot: "attack",
  cast: "attack",
  summon: "attack",
};

/**
 * The fight as a scene, laid out like a Pokémon battle: the enemy far away at the upper
 * right with its box at the upper left, and the knight near at the lower left with your box
 * at the lower right. It grows to fill the height it is given. `--px` is how many screen
 * pixels one art pixel gets: whole numbers only, so the pixel art stays sharp.
 * While a cutscene plays, the fighters move and effects appear; clicking the scene skips it.
 */
export function BattleStage({
  player,
  enemy,
  enemyCharacter,
  enemyDown = false,
  knightDown = false,
  roomLabel,
  cutscene,
  onSkip,
}: {
  player: Combatant;
  enemy: Combatant;
  enemyCharacter: EnemyId;
  /**
   * The enemy was beaten and no scene is playing: it stays collapsed, or gone if it burst or
   * shattered, and the knight stays in his victory pose with the sword raised.
   */
  enemyDown?: boolean;
  /** The knight lost and no scene is playing: he stays on the ground. */
  knightDown?: boolean;
  roomLabel: string;
  cutscene?: StageCutscene;
  onSkip?: () => void;
}) {
  const knightAction = cutscene?.knight;
  const enemyAction = cutscene?.enemy;
  const isSwinging = knightAction === "swing" || knightAction === "whiff";
  const isKnightAway = isSwinging || knightAction === "dash-in";
  const effects = cutscene?.effects ?? [];
  const damageOnEnemy = cutscene?.outcome === "hit" && effects.includes("damage-number");
  const poisonOnKnight = effects.includes("poison-number");
  // The poison's number takes the hit's place over the knight, so the two never overlap.
  const damageOnKnight =
    cutscene?.outcome === "hurt" && effects.includes("damage-number") && !poisonOnKnight;
  const knightMotion = (knightAction && KNIGHT_MOTION[knightAction]) || "";
  // A shot that was dodged flies on past the knight; one that hit stops at him.
  const projectile = effects.includes("arrow") ? "fx-arrow" : effects.includes("bolt") ? "fx-bolt" : null;
  // A beaten enemy that collapses stays on its last frame; one that bursts or shatters is gone.
  // So is an enemy with no health left after the knight lost: only the Slime's explosion does that.
  const enemyIsGone =
    (enemyDown && enemyEnding(enemyCharacter) !== "fall") || (knightDown && enemy.hp === 0);
  // The boss's platform stays cracked once she has shattered and the scene is over.
  const witchFell = enemyDown && enemyEnding(enemyCharacter) === "shatter";
  const enemyAnimation: AnimationName =
    (enemyAction && ENEMY_SPRITE_ANIMATION[enemyAction]) || (enemyDown ? "fall" : "idle");
  const knightIsDown = knightAction === "fall" || knightDown;
  const knightAnimation: AnimationName = isSwinging ? "attack" : knightIsDown ? "fall" : "ready";

  return (
    <div
      onClick={onSkip}
      className={`pixel-scene relative min-h-[24rem] flex-1 overflow-hidden [--px:4] sm:[--px:6] ${
        effects.includes("screen-shake")
          ? // The slam's crash and the Slime's blast are short jolts; only the boss's shatter uses the long one.
            effects.includes("dust-ring") || effects.includes("explosion")
            ? "fx-slam-shake"
            : "fx-screen-shake"
          : ""
      }`}
    >
      <DungeonDecor />
      <InfoBox {...enemy} label={roomLabel} className="top-3 left-3 w-[48%]" />

      <div className="pixel-platform absolute right-[4%] bottom-[44%] h-[10%] w-[44%]" />
      {(effects.includes("platform-cracks") || witchFell) && (
        <PlatformCracks glowing={effects.includes("platform-glow")} settled={witchFell} />
      )}
      <div className="absolute right-[4%] bottom-[47%] flex w-[44%] items-end justify-center">
        <div className="relative">
          <div
            className={
              enemyIsGone ? "invisible" : enemyAction ? ENEMY_MOTION[enemyAction] : undefined
            }
          >
            <Sprite character={enemyCharacter} animation={enemyAnimation} faces="left" />
          </div>
          {enemyAction === "burst" && (
            <PixelBurst colors={SLIME_BIT_COLORS} bits={8} spread={11} centerY={16} />
          )}
          {enemyAction === "shatter" && (
            // The Witch is drawn two art pixels bigger than the stage's pixel size, and her body
            // is centered about row 14 of her frame. Her sparks wait for the last purple flash (1000 ms).
            <PixelBurst
              colors={WITCH_BIT_COLORS}
              bits={14}
              spread={20}
              centerY={14}
              scale="(var(--px) + 2)"
              delayMs={1000}
            />
          )}
          {effects.includes("slash") && (
            <span
              aria-hidden="true"
              className="fx-slash pointer-events-none absolute top-1/2 left-1/2"
            />
          )}
          {damageOnEnemy && (
            <FloatingText text={`-${cutscene.damage}`} colorClass="text-(--pixel-hp-yellow)" />
          )}
        </div>
      </div>

      <div className="pixel-platform absolute bottom-[7%] h-[12%]" style={KNIGHT_PLATFORM_STYLE} />
      {effects.includes("summon-glow") && (
        <span
          aria-hidden="true"
          className="fx-summon-glow pointer-events-none absolute bottom-[7%] h-[12%]"
          style={KNIGHT_PLATFORM_STYLE}
        />
      )}
      <div
        className="absolute bottom-[10%] flex items-end justify-center pr-(--knight-pad) sm:pr-0"
        style={KNIGHT_STANDING_STYLE}
      >
        <div className="relative">
          <div data-away={isKnightAway} className={`fx-knight-pose relative ${knightMotion}`}>
            {/* He holds still while a cutscene plays, then breathes again. */}
            <Sprite
              character="hero"
              animation={knightAnimation}
              faces="right"
              paused={cutscene !== undefined}
              defeated={knightIsDown}
            >
              <SwordOverlay
                frame={isSwinging ? KNIGHT_SWING_FRAME : KNIGHT_STANDING_FRAME}
                swinging={isSwinging}
                raised={knightAction === "victory" || enemyDown}
                dropped={knightAction === "fall" ? "dropping" : knightDown ? "lying" : undefined}
              />
            </Sprite>
          </div>
          {effects.includes("dust-ring") && (
            <span
              aria-hidden="true"
              className="fx-dust-ring pointer-events-none absolute bottom-0 left-1/2"
            />
          )}
          {effects.includes("grasping-arms") && (
            <GraspingArms dodged={cutscene?.outcome === "dodge"} />
          )}
          {effects.includes("explosion") && (
            <>
              <span
                aria-hidden="true"
                className="fx-explosion-blast pointer-events-none absolute left-1/2"
              />
              <PixelBurst colors={SLIME_BIT_COLORS} bits={14} spread={16} centerY={8} delayMs={60} />
            </>
          )}
          {damageOnKnight && (
            <FloatingText text={`-${cutscene.damage}`} colorClass="text-(--pixel-hp-yellow)" />
          )}
          {poisonOnKnight && (
            <FloatingText text={`-${cutscene?.poisonDamage ?? 0}`} colorClass="text-(--pixel-hp-green)" />
          )}
          {(knightAction === "sidestep" ||
            knightAction === "hop-over" ||
            knightAction === "hop-back" ||
            knightAction === "leap-up") && (
            <FloatingText text="Dodged!" colorClass="text-(--pixel-accent)" />
          )}
        </div>
      </div>

      {enemyAction === "engulf" && (
        <span
          aria-hidden="true"
          data-dodged={cutscene?.outcome === "dodge"}
          className="fx-slime-flight pointer-events-none absolute"
        >
          <Sprite character="slime" faces="left" />
        </span>
      )}

      {enemyAction === "charge" && (
        <span aria-hidden="true" className="fx-slime-charge pointer-events-none absolute">
          <Sprite character="slime" faces="left" />
        </span>
      )}

      {projectile && (
        <span
          aria-hidden="true"
          data-passes={cutscene?.outcome === "dodge"}
          className={`${projectile} pointer-events-none absolute`}
        />
      )}

      {effects.includes("triple-arrow") &&
        ARROW_LANES.map((lane) => (
          <span
            key={lane}
            aria-hidden="true"
            data-lane={lane}
            data-passes={cutscene?.outcome === "dodge"}
            className="fx-triple-arrow pointer-events-none absolute"
          />
        ))}

      <InfoBox {...player} className="bottom-3" style={PLAYER_BOX_STYLE} />

      {effects.includes("goo-splat") && (
        <GooSplat light={cutscene?.outcome === "dodge"} colors={SLIME_BIT_COLORS} />
      )}

      {effects.includes("screen-flash") && (
        <span aria-hidden="true" className="fx-screen-flash pointer-events-none absolute inset-0 z-20" />
      )}
    </div>
  );
}
