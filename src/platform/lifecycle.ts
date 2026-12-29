/**
 * Cross-platform pause/resume lifecycle adapter for desktop, mobile WebViews, and browsers.
 * Ensures simulation/audio pause on backgrounding and resume cleanly on foregrounding.
 */

export interface LifecycleHandlers {
  readonly onPause?: () => void;
  readonly onResume?: () => void;
}

export type UnsubscribeLifecycle = () => void;

export function attachLifecycleHandlers(handlers: LifecycleHandlers): UnsubscribeLifecycle {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let paused = false;

  const pause = () => {
    if (paused) return;
    paused = true;
    handlers.onPause?.();
  };

  const resume = () => {
    if (!paused) return;
    paused = false;
    handlers.onResume?.();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      pause();
    } else if (document.visibilityState === 'visible') {
      resume();
    }
  };

  const onPageHide = () => pause();
  const onPageShow = () => {
    if (document.visibilityState !== 'hidden') {
      resume();
    }
  };
  const onBlur = () => pause();
  const onFocus = () => {
    if (document.visibilityState !== 'hidden') {
      resume();
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
  };
}
