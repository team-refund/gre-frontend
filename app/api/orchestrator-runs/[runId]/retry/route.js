import { proxyError, relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function POST(request, { params }) {
  const { runId } = await params;
  if (!/^[1-9]\d{0,18}$/.test(runId)) {
    return proxyError(404, '실행 기록을 찾을 수 없어요.');
  }

  const upstream = await requestBackend(request, `/api/orchestrator-runs/${runId}/retry`);
  return relayBackendResponse(upstream);
}
