export const splashDeviceQuery = '(min-width: 768px) and (min-height: 600px), (min-width: 1024px) and (pointer: fine)';
export const splashSessionKey = 'territory-opening-splash-v1';

export function openingSplashEligible(reducedMotion: boolean, seen: boolean) {
  return !reducedMotion && !seen;
}

export function openingSplashVariant(desktopLayout: boolean, coarsePointer: boolean, screenShortEdge: number) {
  // A phone stays on its portrait asset even when rotated into a wide viewport.
  return coarsePointer && screenShortEdge > 0 && screenShortEdge < 600
    ? 'mobile' : desktopLayout ? 'desktop' : 'mobile';
}
