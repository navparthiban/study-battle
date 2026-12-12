import { CRACK_LINES, CRACK_VIEWBOX, crackPath } from "@/lib/battle/cracks";

function CrackPaths() {
  return CRACK_LINES.map((line, index) => <path key={index} d={crackPath(line)} />);
}

/**
 * Cracks drawn over the boss's platform. It sits where the platform is (same position and size)
 * and clips itself to the platform's oval. By default the cracks are revealed from the middle
 * outward in hard steps (fx-platform-cracks in globals.css). While `glowing`, purple light seeps
 * through them and fades. Once `settled`, the cracks are simply there, with no motion: the scene
 * is over and the platform stays broken until the run starts again.
 */
export function PlatformCracks({
  glowing,
  settled,
}: {
  glowing: boolean;
  settled: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-[4%] bottom-[44%] h-[10%] w-[44%] overflow-hidden rounded-[50%]"
    >
      <svg
        viewBox={`0 0 ${CRACK_VIEWBOX.width} ${CRACK_VIEWBOX.height}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className={`size-full ${settled ? "" : "fx-platform-cracks"}`}
      >
        {/* A pale edge one step below each crack, then the dark crack on top, so they look cut in. */}
        <g className="fx-crack-edge" transform="translate(0 1)">
          <CrackPaths />
        </g>
        <g className="fx-crack-line">
          <CrackPaths />
        </g>
        {glowing && !settled && (
          <>
            {/* A wide faint halo, then a bright core, pulsing together. */}
            <g className="fx-crack-glow fx-crack-halo">
              <CrackPaths />
            </g>
            <g className="fx-crack-glow fx-crack-core">
              <CrackPaths />
            </g>
          </>
        )}
      </svg>
    </div>
  );
}
