import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

/**
 * Stops the user leaving a page with unsaved changes. Links and the back button
 * open whatever you render for `blocker` (see LeaveDialog); closing the tab gets
 * the browser's own question. Changing only the query string is not leaving.
 */
export function useLeaveGuard(hasUnsavedChanges: boolean) {
  const letThrough = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (letThrough.current) {
      letThrough.current = false;
      return false;
    }
    return hasUnsavedChanges && currentLocation.pathname !== nextLocation.pathname;
  });

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedChanges]);

  /** Call right before `navigate()` after a save, because the form still counts as changed then. */
  const allowNextNavigation = useCallback(() => {
    letThrough.current = true;
  }, []);

  return { blocker, allowNextNavigation };
}
