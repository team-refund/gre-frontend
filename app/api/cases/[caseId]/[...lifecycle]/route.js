import { proxyError, relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

const ACTIONS = {
  GET: new Set(['replies/threads']),
  POST: new Set(['replies/analyze', 'replies/check', 'replies/threads', 'refund-confirmation', 'close']),
};

async function handleRequest(request, { params }) {
  const { caseId, lifecycle } = await params;
  const action = lifecycle.join('/');
  if (!/^[1-9]\d{0,18}$/.test(caseId) || !ACTIONS[request.method]?.has(action)) {
    return proxyError(404, '사건 작업 경로를 찾을 수 없어요.');
  }
  return relayBackendResponse(
    await requestBackend(request, `/api/cases/${caseId}/${action}${request.nextUrl.search}`),
  );
}

export { handleRequest as GET, handleRequest as POST };
