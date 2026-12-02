import { proxyError, relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function POST(request, { params }) {
  const { caseId, interactionId } = await params;
  if (![caseId, interactionId].every((id) => /^[1-9]\d{0,18}$/.test(id))) {
    return proxyError(404, '질문을 찾을 수 없어요.');
  }
  return relayBackendResponse(
    await requestBackend(request, `/api/cases/${caseId}/interactions/${interactionId}/answer`),
  );
}
