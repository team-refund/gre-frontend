import { httpClient } from '@/lib/api/httpClient';

export async function retryCaseRun(runId) {
  const { data } = await httpClient(
    `/api/orchestrator-runs/${encodeURIComponent(runId)}/retry`,
    { method: 'POST' },
  );
  return data;
}
