import * as React from 'react';

const MOBILE_BREAKPOINT = 768;

export function useIsMobile(breakpoint = MOBILE_BREAKPOINT) {
  // Read the width in a lazy initialiser rather than setting state inside the
  // effect. The original ran a second render on every mount purely to learn
  // something already knowable at first render, which `set-state-in-effect`
  // flags as a cascading render. This app is client-rendered, so `window` is
  // available during the initial render.
  const [isMobile, setIsMobile] = React.useState(() => window.innerWidth < breakpoint);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < breakpoint);
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [breakpoint]);

  return isMobile;
}
