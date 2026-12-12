import type { CSSProperties } from "react";

import { ARM_ART, GRASPING_ARMS } from "@/lib/battle/arms";

/**
 * The arms the Witch summons: they rise out of the platform around the knight, close on him and
 * sink back. Place it inside the knight's box, whose bottom edge is his feet: each arm is cut off
 * at that line, so it seems to come up through the platform. `dodged` means he leaped clear, so
 * the arms lean further and close on the empty spot without pulling anything down.
 */
export function GraspingArms({ dodged }: { dodged: boolean }) {
  return (
    <>
      {GRASPING_ARMS.map((arm) => {
        const style: CSSProperties & Record<string, string> = {
          width: `calc(var(--px) * ${ARM_ART.width}px)`,
          height: `calc(var(--px) * ${ARM_ART.height}px)`,
          marginLeft: `calc(var(--px) * ${arm.offset - ARM_ART.width / 2}px)`,
          "--arm-rest": `calc(var(--px) * ${ARM_ART.height - arm.height}px)`,
          // An arm on his left leans right, toward him, and one on his right leans left.
          "--arm-lean": `${arm.side === "left" ? arm.leanDegrees : -arm.leanDegrees}deg`,
        };
        return (
          <span
            key={arm.offset}
            aria-hidden="true"
            data-dodged={dodged}
            className="fx-arm-slot pointer-events-none absolute bottom-0 left-1/2"
            style={style}
          >
            <span className="fx-grasping-arm absolute inset-0 block">
              <i className="fx-arm-shape absolute inset-0 block" />
            </span>
          </span>
        );
      })}
    </>
  );
}
