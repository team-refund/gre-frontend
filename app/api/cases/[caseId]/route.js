import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function GET(request, { params }) {
  const { caseId } = await params;
  return relayBackendResponse(
    await requestBackend(request, `/api/cases/${encodeURIComponent(caseId)}`),
  );
}
