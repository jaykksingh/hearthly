import React from 'react';
import { useTranslation } from 'react-i18next';
import { Banner } from '@/shared/components';
import type { JobTracking } from './types';
import GateCard from './GateCard';
import MapPlaceholder from './MapPlaceholder';
import { arrivalState } from './logic';
import WorkerSummary from './WorkerSummary';

/** CUS-TRACK-01: map, ETA, worker, masked call, gate pass. */
export default function OnTheWayView({ job }: { job: JobTracking }) {
  const { t } = useTranslation();
  const state = arrivalState(job);
  return (
    <>
      <MapPlaceholder
        minutes={job.eta?.minutes ?? 0}
        distanceKm={job.eta?.distance_km ?? 0}
        destination={job.destination}
        arrived={state === 'arrived'}
      />
      <Banner
        tone={state === 'assigned' ? 'neutral' : 'info'}
        icon={state === 'arrived' ? 'success' : 'time'}
        message={t(`custJob.track.state_${state}`)}
        testID="arrival-state"
      />
      <WorkerSummary worker={job.worker} />
      <GateCard workerName={job.worker.name} code={job.gate.code} note={job.gate.note} />
    </>
  );
}
