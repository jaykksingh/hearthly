import { useEffect, useState } from 'react';

/** Re-renders every `ms` and returns the device time in ms. */
export function useNow(ms = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * Local countdown: whole seconds left, starting at `seconds` when the
 * component mounts and ticking down to 0 (no server clock).
 */
export function useCountdown(seconds: number) {
  const [deadline] = useState(() => Date.now() + seconds * 1000);
  const now = useNow(250);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
