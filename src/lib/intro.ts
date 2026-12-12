/** The intro plays once per browser tab session, and never for people who ask for less motion. */
export function shouldPlayIntro({
  alreadySeen,
  prefersReducedMotion,
}: {
  alreadySeen: boolean;
  prefersReducedMotion: boolean;
}) {
  return !alreadySeen && !prefersReducedMotion;
}
