import { useEffect, useState } from 'react';
import { arrangeSubstitute, newJob, tickEta } from './data';
import type { JobTracking } from './types';

const ETA_TICK_MS = 8000;
const SUBSTITUTE_AFTER_MS = 4000;

/**
 * The demo job lives in local state: the ETA counts down, a call-off turns
 * into an arranged substitute after a few seconds, and a 1 s clock drives the
 * running timer. The demo control moves it between stages.
 */
export function useJobState(id: string) {
  const [job, setJob] = useState<JobTracking>(() => newJob(id, Date.now()));
  const [now, setNow] = useState(Date.now());
  const live = job.stage !== 'paid' && job.stage !== 'skipped';
  useEffect(() => {
    if (!live) {
      return;
    }
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const eta = setInterval(() => setJob(j => tickEta(j, Date.now())), ETA_TICK_MS);
    return () => {
      clearInterval(tick);
      clearInterval(eta);
    };
  }, [live]);
  const searching = job.call_off?.state === 'searching';
  useEffect(() => {
    if (!searching) {
      return;
    }
    const timer = setTimeout(
      () => setJob(j => arrangeSubstitute(j, Date.now())),
      SUBSTITUTE_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, [searching]);
  return { job, setJob, now };
}
